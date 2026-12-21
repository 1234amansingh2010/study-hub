function hookError(message, status = 400) {
  return new Response(JSON.stringify({ error: { http_code: status, message } }), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
  });
}

function decodeBase64(value) {
  const binary = atob(value);
  return Uint8Array.from(binary, character => character.charCodeAt(0));
}

function constantTimeEqual(a, b) {
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return mismatch === 0;
}

async function verifySupabaseHook(request, rawBody, configuredSecret) {
  const secret = String(configuredSecret || "").replace(/^v1,whsec_/, "");
  if (!secret) return false;

  const id = request.headers.get("webhook-id") || "";
  const timestamp = request.headers.get("webhook-timestamp") || "";
  const signatures = request.headers.get("webhook-signature") || "";
  if (!id || !timestamp || !signatures) return false;

  const seconds = Number(timestamp);
  if (!Number.isFinite(seconds) || Math.abs(Date.now() / 1000 - seconds) > 300) return false;

  const key = await crypto.subtle.importKey(
    "raw",
    decodeBase64(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signed = new TextEncoder().encode(id + "." + timestamp + "." + rawBody);
  const digest = new Uint8Array(await crypto.subtle.sign("HMAC", key, signed));
  let binary = "";
  for (const byte of digest) binary += String.fromCharCode(byte);
  const expected = btoa(binary);

  return signatures.split(" ").some(entry => {
    const parts = entry.split(",");
    return parts.length === 2 && parts[0] === "v1" && constantTimeEqual(parts[1], expected);
  });
}

export async function onRequestPost({ request, env }) {
  try {
    const requestUrl = new URL(request.url);
    const allowedHosts = new Set([
      "study-hub-cs4.pages.dev",
      "study-hub-1234amansingh2010.vercel.app"
    ]);
    if (!allowedHosts.has(requestUrl.hostname)) return hookError("Unapproved hook hostname.", 403);
    if (!env.SUPABASE_AUTH_HOOK_SECRET || !env.TURNSTILE_SECRET_KEY) {
      return hookError("Signup verification is not configured.", 503);
    }

    const rawBody = await request.text();
    if (rawBody.length > 65536) return hookError("Invalid hook payload.", 413);
    const authentic = await verifySupabaseHook(request, rawBody, env.SUPABASE_AUTH_HOOK_SECRET);
    if (!authentic) return hookError("Invalid Supabase hook signature.", 401);

    const payload = JSON.parse(rawBody);
    const token = String(payload?.user?.user_metadata?.turnstile_token || "");
    if (!token || token.length > 2048) return hookError("Registration CAPTCHA is required.");

    const form = new FormData();
    form.set("secret", env.TURNSTILE_SECRET_KEY);
    form.set("response", token);
    const ip = payload?.metadata?.ip_address;
    if (typeof ip === "string" && ip.length < 80) form.set("remoteip", ip);

    const verifyResponse = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: form
    });
    const result = await verifyResponse.json().catch(() => ({}));

    if (!verifyResponse.ok || result?.success !== true) {
      return hookError("Cloudflare CAPTCHA verification failed. Please try again.");
    }
    if (result.hostname !== requestUrl.hostname || result.action !== "signup") {
      return hookError("CAPTCHA hostname or action did not match.", 403);
    }

    return new Response("{}", {
      status: 200,
      headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
    });
  } catch {
    return hookError("Registration security verification failed.", 400);
  }
}

export async function onRequest(context) {
  if (context.request.method !== "POST") return hookError("Method not allowed.", 405);
  return onRequestPost(context);
}
