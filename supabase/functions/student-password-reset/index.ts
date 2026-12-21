import { createClient } from "npm:@supabase/supabase-js@2";

const allowedHosts = new Set([
  "study-hub-cs4.pages.dev",
  "study-hub-1234amansingh2010.vercel.app",
]);

Deno.serve(async (req) => {
  const origin = req.headers.get("origin") || "";
  let originHost = "";
  try { originHost = origin ? new URL(origin).hostname : ""; } catch {}
  const allowedOrigin = !origin || allowedHosts.has(originHost);
  const corsHeaders = {
    "Access-Control-Allow-Origin": allowedOrigin && origin ? origin : "https://study-hub-cs4.pages.dev",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), {
    status, headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

  try {
    if (!allowedOrigin) return json({ error: "Unapproved request origin." }, 403);
    const url = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const publicKey = Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
    const turnstileSecret = Deno.env.get("TURNSTILE_SECRET_KEY");
    if (!serviceKey || !publicKey || !turnstileSecret) {
      return json({ error: "Password reset security is not configured yet. Please try again later." }, 503);
    }

    const body = await req.json();
    const { email, captchaToken } = body || {};
    if (typeof email !== "string" || !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email.trim())) {
      return json({ error: "Valid Gmail address enter करें।" }, 400);
    }
    if (typeof captchaToken !== "string" || !captchaToken || captchaToken.length > 2048) {
      return json({ error: "पहले Cloudflare CAPTCHA पूरा करें।" }, 400);
    }

    const form = new FormData();
    form.set("secret", turnstileSecret);
    form.set("response", captchaToken);
    const ip = req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
    if (ip && ip.length < 80) form.set("remoteip", ip);
    const verifyResponse = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: form });
    const verification = await verifyResponse.json().catch(() => ({}));
    if (!verifyResponse.ok || verification?.success !== true) {
      return json({ error: "CAPTCHA verification failed. कृपया दोबारा verify करें।" }, 400);
    }
    if (!allowedHosts.has(verification.hostname) || verification.action !== "password-reset") {
      return json({ error: "CAPTCHA hostname या action match नहीं हुआ।" }, 403);
    }

    const normalized = email.trim().toLowerCase();
    const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
    let page = 1;
    let matchedUser: { id: string; email?: string } | null = null;
    while (page <= 20) {
      const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 500 });
      if (error) return json({ error: "Account lookup failed. Please try again later." }, 500);
      matchedUser = data.users.find((u) => (u.email || "").toLowerCase() === normalized) || null;
      if (matchedUser || data.users.length < 500) break;
      page++;
    }

    if (matchedUser) {
      const { data: profile } = await admin.from("profiles").select("id,role").eq("id", matchedUser.id).maybeSingle();
      if (profile?.role === "student") {
        const publicClient = createClient(url, publicKey, { auth: { persistSession: false } });
        const { error } = await publicClient.auth.resetPasswordForEmail(normalized, {
          redirectTo: "https://study-hub-1234amansingh2010.vercel.app/?auth_portal=student&reset_password=true",
        });
        if (error) {
          console.error("Student recovery email request failed:", error.message);
          return json({ error: "Reset email अभी नहीं भेजा जा सका। कुछ देर बाद फिर कोशिश करें।" }, 502);
        }
      }
    }
    return json({ success: true, message: "यदि यह Gmail STUDY HUB में Registered Student की है, तो Password Reset Link भेजने की प्रक्रिया शुरू हो गई है। Inbox और Spam जाँचें।" });
  } catch (error) {
    console.error("student-password-reset error:", error);
    return json({ error: "Request पूरी नहीं हो सकी। कृपया दोबारा कोशिश करें।" }, 500);
  }
});