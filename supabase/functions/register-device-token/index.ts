import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const respond = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  if (req.method !== "POST") {
    return respond({ error: "Method not allowed" }, 405);
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return respond({ error: "Authentication required" }, 401);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!supabaseUrl || !serviceKey) {
      return respond({ error: "Server configuration error" }, 500);
    }

    const supabase = createClient(supabaseUrl, serviceKey);
    const token = authHeader.slice(7);

    const { data: authData, error: authError } =
      await supabase.auth.getUser(token);

    if (authError || !authData.user) {
      return respond({ error: "Invalid session" }, 401);
    }

    const studentId = authData.user.id;

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("id, role")
      .eq("id", studentId)
      .single();

    if (profileError || profile?.role !== "student") {
      return respond({ error: "Student access only" }, 403);
    }

    const body = await req.json();
    const deviceToken = body?.token;
    const platform = body?.platform;

    if (
      typeof deviceToken !== "string" ||
      deviceToken.length < 20 ||
      deviceToken.length > 4096
    ) {
      return respond({ error: "Invalid device token" }, 400);
    }

    if (!["android", "ios", "web"].includes(platform)) {
      return respond({ error: "Invalid platform" }, 400);
    }

    const { data: existing, error: lookupError } = await supabase
      .from("device_tokens")
      .select("id, student_id")
      .eq("token", deviceToken)
      .maybeSingle();

    if (lookupError) {
      return respond({ error: "Could not verify device token" }, 500);
    }

    if (existing && existing.student_id !== studentId) {
      return respond({ error: "Device token belongs to another account" }, 409);
    }

    if (existing) {
      const { error } = await supabase
        .from("device_tokens")
        .update({
          platform,
          enabled: true,
          updated_at: new Date().toISOString(),
        })
        .eq("id", existing.id)
        .eq("student_id", studentId);

      if (error) return respond({ error: "Token update failed" }, 500);
    } else {
      const { error } = await supabase
        .from("device_tokens")
        .insert({
          student_id: studentId,
          token: deviceToken,
          platform,
          enabled: true,
        });

      if (error) return respond({ error: "Token registration failed" }, 500);
    }

    return respond({ success: true, message: "Device registered" });
  } catch {
    return respond({ error: "Invalid request" }, 400);
  }
});
