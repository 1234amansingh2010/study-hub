function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
}

export async function onRequestPost({ request, env }) {
  try {
    if (!env.SUPABASE_URL || !env.SUPABASE_ANON_KEY) return json({ error: "AI सेवा की authentication settings configure नहीं हैं।" }, 503);
    const auth = request.headers.get("Authorization") || "";
    const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
    if (!token) return json({ error: "कृपया login करें।" }, 401);
    const base = env.SUPABASE_URL.replace(/\/$/, "");
    const verified = await fetch(base + "/auth/v1/user", { headers: { apikey: env.SUPABASE_ANON_KEY, Authorization: "Bearer " + token } });
    if (!verified.ok) return json({ error: "Login session valid नहीं है। दोबारा login करें।" }, 401);

    const body = await request.json();
    const question = String(body?.question || "").trim();
    if (!question) return json({ error: "पहले अपना सवाल लिखें।" }, 400);
    if (question.length > 2500) return json({ error: "सवाल 2500 अक्षरों से छोटा रखें।" }, 400);
    if (!env.GEMINI_API_KEY) return json({ error: "Gemini अभी connect नहीं है। Cloudflare Pages में GEMINI_API_KEY Secret जोड़ें।" }, 503);
    const history = Array.isArray(body?.history) ? body.history.slice(-8).map(item => ({
      role: item?.role === "assistant" ? "model" : "user",
      parts: [{ text: String(item?.content || "").slice(0, 2500) }]
    })) : [];
    const system = "You are STUDY HUB AI Saathi, a safe and patient tutor for Indian school students. Answer in the language the student uses, usually simple Hindi with important English terms in brackets. Explain step by step with examples when useful. Support school subjects, concepts, homework guidance, exam preparation, writing, general knowledge and everyday questions. If a request is unrelated to learning, answer briefly and helpfully. Do not claim certainty when unsure; say what should be checked with a teacher or reliable source. Never request passwords, OTPs, or personal sensitive information. Keep responses age-appropriate and non-graphic. Do not provide dangerous instructions. Use readable headings and numbered steps; do not use markdown tables.";
    const contents = history.slice(0, -1);
    contents.push({ role: "user", parts: [{ text: question }] });
    const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents,
        generationConfig: { temperature: 0.35, maxOutputTokens: 1800 }
      })
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      const detail = result?.error?.message || "Gemini API request असफल रही।";
      return json({ error: response.status === 429 ? "Gemini की usage limit अभी पूरी है। थोड़ी देर बाद प्रयास करें।" : "Gemini से जवाब नहीं मिल सका: " + detail }, response.status === 429 ? 429 : 502);
    }
    const answer = (result?.candidates?.[0]?.content?.parts || []).map(part => part.text || "").join("").trim();
    if (!answer) return json({ error: "Gemini का जवाब खाली आया। दोबारा प्रयास करें।" }, 502);
    return json({ answer: answer.slice(0, 12000) });
  } catch (error) {
    return json({ error: error?.message || "Gemini से जवाब नहीं मिल सका।" }, 500);
  }
}

export async function onRequest(context) {
  if (context.request.method !== "POST") return json({ error: "Method not allowed" }, 405);
  return onRequestPost(context);
}
