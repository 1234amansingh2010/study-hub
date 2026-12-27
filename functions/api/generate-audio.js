function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
  });
}

async function verifyStaff(request, env) {
  if (!env.SUPABASE_URL || !env.SUPABASE_ANON_KEY) throw new Error("Supabase runtime settings configure नहीं हैं।");
  const auth = request.headers.get("Authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!token) {
    const error = new Error("कृपया Owner/Admin account से login करें।");
    error.status = 401;
    throw error;
  }
  const base = env.SUPABASE_URL.replace(/\/$/, "");
  const verified = await fetch(base + "/auth/v1/user", {
    headers: { apikey: env.SUPABASE_ANON_KEY, Authorization: "Bearer " + token }
  });
  if (!verified.ok) {
    const error = new Error("Login session valid नहीं है। दोबारा login करें।");
    error.status = 401;
    throw error;
  }
  const user = await verified.json();
  const profileUrl = new URL(base + "/rest/v1/profiles");
  profileUrl.searchParams.set("select", "role");
  profileUrl.searchParams.set("id", "eq." + user.id);
  const profileResponse = await fetch(profileUrl, {
    headers: { apikey: env.SUPABASE_ANON_KEY, Authorization: "Bearer " + token }
  });
  if (!profileResponse.ok) throw new Error("Owner permission verify नहीं हो सकी।");
  const profiles = await profileResponse.json();
  const role = profiles?.[0]?.role;
  if (role === "owner") return { user, token, base };
  if (role !== "admin") {
    const error = new Error("Voice Generator केवल Owner और अनुमति वाले Admin इस्तेमाल कर सकते हैं।");
    error.status = 403;
    throw error;
  }
  const permissionUrl = new URL(base + "/rest/v1/admin_permissions");
  permissionUrl.searchParams.set("select", "can_upload");
  permissionUrl.searchParams.set("admin_id", "eq." + user.id);
  const permissionResponse = await fetch(permissionUrl, {
    headers: { apikey: env.SUPABASE_ANON_KEY, Authorization: "Bearer " + token }
  });
  if (!permissionResponse.ok) {
    const error = new Error("Admin की Upload permission verify नहीं हो सकी।");
    error.status = 403;
    throw error;
  }
  const permissions = await permissionResponse.json();
  if (permissions?.[0]?.can_upload !== true) {
    const error = new Error("इस Admin को Audio Upload permission नहीं मिली है।");
    error.status = 403;
    throw error;
  }
  return { user, token, base };
}

export async function onRequestPost({ request, env }) {
  try {
    if (!env.GEMINI_API_KEY) return json({ error: "Gemini TTS key नहीं मिली। Cloudflare Pages में GEMINI_API_KEY Secret configure करें।" }, 503);
    await verifyStaff(request, env);
    const body = await request.json().catch(() => ({}));
    const text = String(body?.text || "").trim();
    const voiceChoice = body?.voice === "male" ? "Puck" : "Kore";
    const language = body?.language === "English" ? "English" : "Hindi";
    if (text.length < 2) return json({ error: "Generate करने के लिए text लिखें।" }, 400);
    if (text.length > 4800) return json({ error: "एक बार में अधिकतम 4,800 characters भेजें।" }, 400);

    const response = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
      body: JSON.stringify({
        model: "gemini-3.8-flash-tts",
        input: [{
          type: "user_input",
          content: [{
            type: "text",
            text,
            annotations: [{
              type: "speech_metadata",
              style: language === "Hindi"
                ? "Speak in warm, expressive, natural Indian Hindi like an excellent classroom teacher. Use clear standard pronunciation, natural sentence melody, gentle emphasis on important terms, and short pauses at punctuation and between ideas. Keep a lively but unhurried pace; do not sound robotic, monotone, exaggerated, or overly dramatic. Read every supplied word faithfully without summarizing, skipping, or adding content."
                : "Speak in warm, expressive, natural Indian English like an excellent classroom teacher. Use clear Indian-English pronunciation, natural sentence melody, gentle emphasis on important terms, and short pauses at punctuation and between ideas. Keep a lively but unhurried pace; do not sound robotic, monotone, exaggerated, or overly dramatic. Read every supplied word faithfully without summarizing, skipping, or adding content."
            }]
          }]
        }],
        response_format: { type: "audio" },
        generation_config: { speech_config: [{ voice: voiceChoice }] }
      })
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      const detail = result?.error?.message || "Gemini TTS request असफल रही।";
      const status = response.status === 429 ? 429 : response.status === 401 || response.status === 403 ? 503 : 502;
      let retryAfterSeconds = Number(response.headers.get("Retry-After"));
      if (!Number.isFinite(retryAfterSeconds) || retryAfterSeconds <= 0) {
        const retryDetail = result?.error?.details?.find(item => item?.retryDelay)?.retryDelay;
        const parsedDelay = retryDetail ? Number.parseFloat(String(retryDetail)) : NaN;
        retryAfterSeconds = Number.isFinite(parsedDelay) && parsedDelay > 0 ? parsedDelay : null;
      }
      return json({
        error: response.status === 429
          ? "Gemini TTS की usage limit पूरी है। सुरक्षित Parts बने रहेंगे; quota reset होने पर Resume करें।"
          : "Gemini TTS error: " + detail,
        ...(response.status === 429 && retryAfterSeconds ? { retryAfterSeconds } : {})
      }, status);
    }

    let audioBase64 = result?.output_audio?.data || "";
    if (!audioBase64 && Array.isArray(result?.steps)) {
      for (let i = result.steps.length - 1; i >= 0 && !audioBase64; i--) {
        const content = result.steps[i]?.content;
        if (Array.isArray(content)) {
          const audioPart = content.find(part => part?.type === "audio" && part?.data);
          if (audioPart) audioBase64 = audioPart.data;
        }
      }
    }
    if (!audioBase64) return json({ error: "Gemini ने audio नहीं लौटाया। TTS model access या API key जाँचें।" }, 502);
    return json({ audioBase64, mimeType: "audio/wav", generatedBy: "gemini-3.8-flash-tts" });
  } catch (error) {
    return json({ error: error?.message || "Voice generation असफल रही।" }, error?.status || 500);
  }
}

export async function onRequest(context) {
  if (context.request.method !== "POST") return json({ error: "Method not allowed" }, 405);
  return onRequestPost(context);
}
