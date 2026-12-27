import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "POST required" }, 405);

  let supabase: any = null;
  let claimedId: string | null = null;

  try {
    const url = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !serviceKey) return json({ error: "Server configuration missing" }, 500);

    supabase = createClient(url, serviceKey, { auth: { persistSession: false } });

    const cronSecret = Deno.env.get("NOTIFICATION_CRON_SECRET");
    const suppliedCronSecret = req.headers.get("x-cron-secret");
    const isCron = Boolean(cronSecret && suppliedCronSecret === cronSecret);

    if (!isCron) {
      const auth = req.headers.get("Authorization");
      if (!auth?.startsWith("Bearer ")) return json({ error: "Login required" }, 401);
      const { data: authData, error: authError } = await supabase.auth.getUser(auth.slice(7));
      if (authError || !authData.user) return json({ error: "Invalid session" }, 401);

      const { data: caller, error: callerError } = await supabase
        .from("profiles").select("role").eq("id", authData.user.id).single();
      if (callerError || caller?.role !== "owner") return json({ error: "Owner access only" }, 403);
    }

    const body = await req.json();
    const id = body?.notification_id;
    if (typeof id !== "string" || !id.trim()) return json({ error: "Notification ID required" }, 400);

    const { data: notification, error: notificationError } = await supabase
      .from("notifications").select("*").eq("id", id).single();
    if (notificationError || !notification) return json({ error: "Notification not found" }, 404);
    if (!["draft", "scheduled"].includes(notification.status)) {
      return json({ error: "Notification is not ready to publish", status: notification.status }, 409);
    }
    if (notification.scheduled_at && new Date(notification.scheduled_at).getTime() > Date.now()) {
      return json({ error: "Scheduled time has not arrived" }, 409);
    }

    const { data: claimed, error: claimError } = await supabase
      .from("notifications")
      .update({ status: "processing" })
      .eq("id", id)
      .in("status", ["draft", "scheduled"])
      .select("id").maybeSingle();
    if (claimError || !claimed) return json({ error: "Notification is already being processed or was already published" }, 409);
    claimedId = id;

    const { data: students, error: studentsError } = await supabase
      .from("profiles").select("id, board, class_name, course").eq("role", "student");
    if (studentsError) throw new Error("Student lookup failed: " + studentsError.message);

    const matchingStudents = (students || []).filter((student: any) => {
      if (notification.target_type === "all") return true;
      if (notification.target_type === "board") return student.board === notification.target_board;
      if (notification.target_type === "class") return student.class_name === notification.target_class;
      if (notification.target_type === "board_class") {
        return student.board === notification.target_board && student.class_name === notification.target_class;
      }
      if (notification.target_type === "course") return student.course === notification.target_course;
      return false;
    });

    if (!matchingStudents.length) {
      await supabase.from("notifications").update({ status: "failed" }).eq("id", id).eq("status", "processing");
      claimedId = null;
      return json({ success: false, error: "No matching students found for this notification" }, 404);
    }

    const sentAt = new Date().toISOString();
    const { data: published, error: publishError } = await supabase
      .from("notifications")
      .update({ status: "sent", sent_at: sentAt })
      .eq("id", id).eq("status", "processing")
      .select("id").maybeSingle();
    if (publishError || !published) throw new Error("Could not publish notification");

    claimedId = null;

    // Delivery here means published to the in-website notification centre, not a device push.
    for (let offset = 0; offset < matchingStudents.length; offset += 500) {
      const rows = matchingStudents.slice(offset, offset + 500).map((student: any) => ({
        notification_id: id,
        student_id: student.id,
        event_type: "sent",
      }));
      const { error: eventError } = await supabase.from("notification_events").insert(rows);
      if (eventError) console.error("Notification event logging failed:", eventError.message);
    }

    let pushSent = 0;
    let pushFailed = 0;
    const vapidPublicKey = (Deno.env.get("VAPID_PUBLIC_KEY") || "").trim().replace(/\\s+/g, "").replace(/=+$/g, "");
    const vapidPrivateKey = (Deno.env.get("VAPID_PRIVATE_KEY") || "").trim().replace(/\\s+/g, "").replace(/=+$/g, "");
    const vapidSubject = Deno.env.get("VAPID_SUBJECT") || "mailto:admin@studyhub.app";
    const vapidConfigured = /^[A-Za-z0-9_-]{87}$/.test(vapidPublicKey) && /^[A-Za-z0-9_-]{43}$/.test(vapidPrivateKey);
    if (vapidConfigured) {
      try {
        webpush.setVapidDetails(vapidSubject, vapidPublicKey, vapidPrivateKey);
        const studentIds = matchingStudents.map((student: any) => student.id);
        for (let offset = 0; offset < studentIds.length; offset += 500) {
          const ids = studentIds.slice(offset, offset + 500);
          const { data: subscriptions, error: subscriptionError } = await supabase
            .from("web_push_subscriptions")
            .select("student_id,endpoint,subscription")
            .in("student_id", ids);
          if (subscriptionError) throw subscriptionError;

          for (let batch = 0; batch < (subscriptions || []).length; batch += 25) {
            const group = subscriptions.slice(batch, batch + 25);
            const results = await Promise.all(group.map(async (entry: any) => {
              try {
                await webpush.sendNotification(entry.subscription, JSON.stringify({
                  notification_id: id,
                  title_hi: notification.title_hi,
                  title_en: notification.title_en,
                  body_hi: notification.body_hi,
                  body_en: notification.body_en,
                  action_url: notification.action_url || "/",
                }), { TTL: 3600 });
                pushSent += 1;
              } catch (pushError: any) {
                pushFailed += 1;
                const statusCode = pushError?.statusCode;
                if (statusCode === 404 || statusCode === 410) {
                  await supabase.from("web_push_subscriptions")
                    .delete().eq("endpoint", entry.endpoint);
                } else {
                  console.error("Web Push delivery failed:", statusCode, pushError?.message || pushError);
                }
              }
            }));
          }
        }
      } catch (pushSetupError) {
        // Device push is optional: never turn a successful in-site publish into a failed notification.
        console.warn("Web Push delivery was skipped; in-site notification remains published:", pushSetupError instanceof Error ? pushSetupError.message : "Push setup error");
        pushFailed += 1;
      }
    } else {
      console.warn("Web Push keys are missing or malformed; notification was published to the website centre only.");
    }

    return json({
      success: true,
      channel: vapidConfigured ? "website+web_push" : "website",
      published: true,
      recipients: matchingStudents.length,
      push_configured: vapidConfigured,
      push_sent: pushSent,
      push_failed: pushFailed,
      sent_at: sentAt,
      message: "Notification published to the STUDY HUB website notification centre and web push delivery attempted.",
    });
  } catch (error) {
    console.error("Website notification publish failed:", error);
    if (supabase && claimedId) {
      await supabase.from("notifications").update({ status: "failed" })
        .eq("id", claimedId).eq("status", "processing");
    }
    return json({ error: error instanceof Error ? error.message : "Website notification publish failed" }, 500);
  }
});
