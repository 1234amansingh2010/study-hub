import { createClient } from "npm:@supabase/supabase-js@2";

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

  let supabase: ReturnType<typeof createClient> | null = null;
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

    const matchingStudents = (students || []).filter((student) => {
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
      const rows = matchingStudents.slice(offset, offset + 500).map((student) => ({
        notification_id: id,
        student_id: student.id,
        event_type: "sent",
      }));
      const { error: eventError } = await supabase.from("notification_events").insert(rows);
      if (eventError) console.error("Notification event logging failed:", eventError.message);
    }

    return json({
      success: true,
      channel: "website",
      published: true,
      recipients: matchingStudents.length,
      sent_at: sentAt,
      message: "Notification published to the STUDY HUB website notification centre.",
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
