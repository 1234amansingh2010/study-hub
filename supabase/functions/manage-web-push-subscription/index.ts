import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { ...corsHeaders, "Content-Type": "application/json" },
});

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "POST required" }, 405);

  try {
    const url = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !serviceKey) return json({ error: "Server configuration missing" }, 500);

    const authorization = req.headers.get("Authorization");
    if (!authorization?.startsWith("Bearer ")) return json({ error: "Login required" }, 401);

    const supabase = createClient(url, serviceKey, { auth: { persistSession: false } });
    const { data: authData, error: authError } = await supabase.auth.getUser(authorization.slice(7));
    if (authError || !authData.user) return json({ error: "Invalid session" }, 401);

    const { data: profile } = await supabase.from("profiles")
      .select("role,student_access").eq("id", authData.user.id).single();
    const canUseStudentPortal = profile?.role === "student" || profile?.role === "owner" || profile?.student_access === true;
    if (!canUseStudentPortal) return json({ error: "Student portal access only" }, 403);

    const body = await req.json();
    if (body?.action === "public-key") {
      const publicKey = (Deno.env.get("VAPID_PUBLIC_KEY") || "").trim().replace(/\\s+/g, "").replace(/=+$/g, "");
      const validPublicKey = /^[A-Za-z0-9_-]{87}$/.test(publicKey);
      if (!validPublicKey) {
        // Keep the website notification centre working even when device-push keys need repair.
        return json({ success: false, configured: false, message: "मोबाइल Push सेवा का Server Key सही तरह configure नहीं है। Website के अंदर की सूचनाएँ चालू हैं।" });
      }
      return json({ success: true, configured: true, publicKey });
    }

    if (body?.action === "subscribe") {
      const subscription = body.subscription;
      if (!subscription?.endpoint || !subscription?.keys?.p256dh || !subscription?.keys?.auth) {
        return json({ error: "Invalid browser subscription" }, 400);
      }
      const { error } = await supabase.from("web_push_subscriptions").upsert({
        student_id: authData.user.id,
        endpoint: subscription.endpoint,
        subscription,
        updated_at: new Date().toISOString(),
      }, { onConflict: "endpoint" });
      if (error) return json({ error: error.message }, 400);
      return json({ success: true });
    }

    if (body?.action === "unsubscribe") {
      const endpoint = body.endpoint;
      if (typeof endpoint !== "string" || !endpoint) return json({ error: "Endpoint required" }, 400);
      const { error } = await supabase.from("web_push_subscriptions")
        .delete().eq("student_id", authData.user.id).eq("endpoint", endpoint);
      if (error) return json({ error: error.message }, 400);
      return json({ success: true });
    }

    return json({ error: "Invalid action" }, 400);
  } catch (error) {
    console.error("manage-web-push-subscription error:", error);
    return json({ error: error instanceof Error ? error.message : "Server error" }, 500);
  }
});
