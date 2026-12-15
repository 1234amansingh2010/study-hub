
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

function base64url(data: Uint8Array | string): string {
  const bytes = typeof data === "string"
    ? new TextEncoder().encode(data)
    : data;

  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);

  return btoa(binary)
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

async function getGoogleAccessToken(account: {
  client_email: string;
  private_key: string;
}) {
  const now = Math.floor(Date.now() / 1000);

  const header = base64url(JSON.stringify({
    alg: "RS256",
    typ: "JWT",
  }));

  const claim = base64url(JSON.stringify({
    iss: account.client_email,
    scope: "https://www.googleapis.com/auth/firebase.messaging",
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 3600,
  }));

  const unsigned = `${header}.${claim}`;

  const pem = account.private_key
    .replace(/-----BEGIN PRIVATE KEY-----/g, "")
    .replace(/-----END PRIVATE KEY-----/g, "")
    .replace(/\s/g, "");

  const binary = atob(pem);
  const keyBytes = Uint8Array.from(binary, c => c.charCodeAt(0));

  const privateKey = await crypto.subtle.importKey(
    "pkcs8",
    keyBytes,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"],
  );

  const signature = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    privateKey,
    new TextEncoder().encode(unsigned),
  );

  const assertion = `${unsigned}.${base64url(new Uint8Array(signature))}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  let response: Response;
  try {
    response = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      signal: controller.signal,
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
        assertion,
      }),
    });
  } catch {
    throw new Error("Google authentication request failed");
  } finally {
    clearTimeout(timeout);
  }

  const result = await response.json().catch(() => ({}));

  if (
    !response.ok ||
    typeof result.access_token !== "string" ||
    !result.access_token
  ) {
    throw new Error("Google authentication failed");
  }

  return result.access_token;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") return json({ error: "POST required" }, 405);

  let recoveryClient: any = null;
  let recoveryId: string | null = null;

  try {
    const url = Deno.env.get("SUPABASE_URL");
    const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const accountSecret = Deno.env.get("FIREBASE_SERVICE_ACCOUNT_JSON");

    if (!url || !key || !accountSecret) {
      return json({ error: "Server configuration missing" }, 500);
    }

    const supabase = createClient(url, key, {
      auth: { persistSession: false },
    });
    recoveryClient = supabase;

    const cronSecret = Deno.env.get("NOTIFICATION_CRON_SECRET");
    const suppliedCronSecret = req.headers.get("x-cron-secret");
    const isCron = Boolean(cronSecret && suppliedCronSecret === cronSecret);

    if (!isCron) {
      const auth = req.headers.get("Authorization");
      if (!auth?.startsWith("Bearer ")) {
        return json({ error: "Login required" }, 401);
      }

      const { data: authData, error: authError } =
        await supabase.auth.getUser(auth.slice(7));

      if (authError || !authData.user) {
        return json({ error: "Invalid session" }, 401);
      }

      const { data: caller } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", authData.user.id)
        .single();

      if (caller?.role !== "owner") {
        return json({ error: "Owner access only" }, 403);
      }
    }

    const body = await req.json();
    const id = body?.notification_id;

    if (typeof id !== "string" || !id.trim()) {
      return json({ error: "Notification ID required" }, 400);
    }

    const { data: notification, error: notificationError } =
      await supabase
        .from("notifications")
        .select("*")
        .eq("id", id)
        .single();

    if (notificationError || !notification) {
      return json({ error: "Notification not found" }, 404);
    }

    if (!["draft", "scheduled"].includes(notification.status)) {
      return json({ error: "Notification is not ready to send" }, 409);
    }

    if (
      notification.scheduled_at &&
      new Date(notification.scheduled_at).getTime() > Date.now()
    ) {
      return json({ error: "Scheduled time has not arrived" }, 409);
    }

    const { data: claimed, error: claimError } = await supabase
      .from("notifications")
      .update({ status: "processing" })
      .eq("id", id)
      .in("status", ["draft", "scheduled"])
      .select("id")
      .maybeSingle();

    if (claimError || !claimed) {
      return json({ error: "Notification is already being processed" }, 409);
    }

    recoveryId = id;

    const { data: students, error: studentsError } = await supabase
      .from("profiles")
      .select("id, board, class_name, course")
      .eq("role", "student");

    if (studentsError) throw new Error("Student lookup failed");

    const matchingStudents = (students || []).filter((student) => {
      if (notification.target_type === "all") return true;
      if (notification.target_type === "board") {
        return student.board === notification.target_board;
      }
      if (notification.target_type === "class") {
        return student.class_name === notification.target_class;
      }
      if (notification.target_type === "board_class") {
        return student.board === notification.target_board &&
          student.class_name === notification.target_class;
      }
      if (notification.target_type === "course") {
        return student.course === notification.target_course;
      }
      return false;
    });

    const studentIds = matchingStudents.map((student) => student.id);

    if (!studentIds.length) {
      const { error: noStudentsUpdateError } = await supabase
        .from("notifications")
        .update({ status: "failed" })
        .eq("id", id)
        .eq("status", "processing");

      if (noStudentsUpdateError) {
        throw new Error("Could not update notification status");
      }

      return json({ error: "No matching students found" }, 404);
    }

    const { data: devices, error: devicesError } = await supabase
      .from("device_tokens")
      .select("student_id, token")
      .in("student_id", studentIds)
      .eq("enabled", true);

    if (devicesError) throw new Error("Device lookup failed");

    if (!devices?.length) {
      const { error: noDevicesUpdateError } = await supabase
        .from("notifications")
        .update({ status: "failed" })
        .eq("id", id)
        .eq("status", "processing");

      if (noDevicesUpdateError) {
        throw new Error("Could not update notification status");
      }

      return json({ error: "No registered devices found" }, 404);
    }

    const account = JSON.parse(accountSecret);

    if (
      !account ||
      typeof account.project_id !== "string" ||
      !account.project_id.trim() ||
      typeof account.client_email !== "string" ||
      !account.client_email.trim() ||
      typeof account.private_key !== "string" ||
      !account.private_key.trim()
    ) {
      throw new Error("Firebase service account is invalid");
    }

    const accessToken = await getGoogleAccessToken(account);
    let sent = 0;
    let failed = 0;

    for (const device of devices) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15000);

      let response: Response | null = null;
      let requestError = "";

      try {
        response = await fetch(
          `https://fcm.googleapis.com/v1/projects/${account.project_id}/messages:send`,
          {
            method: "POST",
            signal: controller.signal,
            headers: {
              Authorization: `Bearer ${accessToken}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              message: {
                token: device.token,
                notification: {
                  title: notification.title_hi,
                  body: notification.body_hi,
                },
                data: {
                  notification_id: String(id),
                  action_url: String(notification.action_url || ""),
                  title_hi: String(notification.title_hi || ""),
                  body_hi: String(notification.body_hi || ""),
                  title_en: String(notification.title_en || ""),
                  body_en: String(notification.body_en || ""),
                },
              },
            }),
          },
        );
      } catch (error) {
        requestError = error instanceof Error
          ? error.message
          : "FCM request failed";
      } finally {
        clearTimeout(timeout);
      }

      const result = response
        ? await response.json().catch(() => ({}))
        : {};

      if (!response) {
        failed++;

        const { error: timeoutEventError } = await supabase
          .from("notification_events")
          .insert({
            notification_id: id,
            student_id: device.student_id,
            event_type: "failed",
            error_message: requestError.slice(0, 500),
          });

        if (timeoutEventError) {
          console.error("Timeout event logging failed:", timeoutEventError);
        }

        continue;
      }

      if (response.ok) {
        sent++;
        const { error: sentEventError } = await supabase
          .from("notification_events")
          .insert({
            notification_id: id,
            student_id: device.student_id,
            event_type: "sent",
          });

        if (sentEventError) {
          console.error("Sent event logging failed:", sentEventError);
        }
      } else {
        failed++;

        const invalidToken =
          result?.error?.details?.some((item: any) =>
            item.errorCode === "UNREGISTERED"
          );

        if (invalidToken) {
          await supabase.from("device_tokens")
            .update({ enabled: false })
            .eq("token", device.token);
        }

        const { error: failedEventError } = await supabase
          .from("notification_events")
          .insert({
            notification_id: id,
            student_id: device.student_id,
            event_type: "failed",
            error_message: String(result?.error?.message || "FCM send failed")
              .slice(0, 500),
          });

        if (failedEventError) {
          console.error("Failed event logging failed:", failedEventError);
        }
      }
    }

    const finalStatus = sent > 0 ? "sent" : "failed";

    const { error: statusUpdateError } = await supabase
      .from("notifications")
      .update({
        status: finalStatus,
        sent_at: sent > 0 ? new Date().toISOString() : null,
      })
      .eq("id", id)
      .eq("status", "processing");

    if (statusUpdateError) {
      console.error("Notification status update failed:", statusUpdateError);
      throw new Error("Notification status update failed");
    }

    return json({
      success: sent > 0,
      sent,
      failed,
      total_devices: devices.length,
      message: "FCM processing completed",
    });
  } catch (error) {
    console.error("FCM sender error:", error);

    if (recoveryClient && recoveryId) {
      const { error: recoveryError } = await recoveryClient
        .from("notifications")
        .update({ status: "failed" })
        .eq("id", recoveryId)
        .eq("status", "processing");

      if (recoveryError) {
        console.error("Notification recovery failed:", recoveryError);
      }
    }

    return json({ error: "Push sending failed; check server logs" }, 500);
  }
});
