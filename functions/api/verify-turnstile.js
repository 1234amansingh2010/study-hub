function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
  });
}

const ALLOWED_HOSTS = new Set([
  "study-hub-cs4.pages.dev",
  "study-hub-1234amansingh2010.vercel.app"
]);

export async function onRequestPost({ request, env }) {
  try {
    if (!env.TURNSTILE_SECRET_KEY) {
      return json({ success: false, error: "Turnstile server Secret configure नहीं है।" }, 503);
    }

    const requestUrl = new URL(request.url);
    if (!ALLOWED_HOSTS.has(requestUrl.hostname)) {
      return json({ success: false, error: "यह वेबसाइट CAPTCHA verification के लिए अनुमति प्राप्त नहीं है।" }, 403);
    }

    const origin = request.headers.get("Origin");
    if (!origin || new URL(origin).origin !== requestUrl.origin) {
      return json({ success: false, error: "Invalid request origin." }, 403);
    }

    const body = await request.json().catch(() => ({}));
    const token = String(body?.token || "");
    if (!token || token.length > 2048) {
      return json({ success: false, error: "पहले CAPTCHA पूरा करें।" }, 400);
    }

    const form = new FormData();
    form.set("secret", env.TURNSTILE_SECRET_KEY);
    form.set("response", token);
    const ip = request.headers.get("CF-Connecting-IP");
    if (ip) form.set("remoteip", ip);

    const verifyResponse = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: form
    });
    const result = await verifyResponse.json().catch(() => ({}));

    if (!verifyResponse.ok || result?.success !== true) {
      return json({ success: false, error: "CAPTCHA verify नहीं हुआ। दोबारा प्रयास करें।" }, 400);
    }
    if (result.hostname !== requestUrl.hostname || result.action !== "signup") {
      return json({ success: false, error: "CAPTCHA की website या action जाँच सही नहीं हुई।" }, 403);
    }

    return json({ success: true });
  } catch {
    return json({ success: false, error: "CAPTCHA verification में समस्या हुई। फिर प्रयास करें।" }, 500);
  }
}

export async function onRequest(context) {
  if (context.request.method !== "POST") return json({ success: false, error: "Method not allowed." }, 405);
  return onRequestPost(context);
}
