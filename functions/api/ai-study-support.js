function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
}

export async function onRequestPost({ request, env }) {
  try {
    if (!env.AI) return json({ error: "AI सेवा अभी उपलब्ध नहीं है। Cloudflare Workers AI binding जाँचें।" }, 503);
    if (!env.SUPABASE_URL || !env.SUPABASE_ANON_KEY) return json({ error: "AI सेवा की authentication settings configure नहीं हैं।" }, 503);
    const auth = request.headers.get("Authorization") || "";
    const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
    if (!token) return json({ error: "कृपया login करें।" }, 401);
    const base = env.SUPABASE_URL.replace(/\/$/, "");
    const verified = await fetch(base + "/auth/v1/user", { headers: { apikey: env.SUPABASE_ANON_KEY, Authorization: "Bearer " + token } });
    if (!verified.ok) return json({ error: "Login session valid नहीं है। दोबारा login करें।" }, 401);
    const user = await verified.json();
    const body = await request.json();
    const question = String(body?.question || "").trim();
    if (!question) return json({ error: "पहले अपना सवाल लिखें।" }, 400);
    if (question.length > 2500) return json({ error: "सवाल 2500 अक्षरों से छोटा रखें।" }, 400);
    const history = Array.isArray(body?.history) ? body.history.slice(-8).map(item => ({ role: item?.role === "assistant" ? "assistant" : "user", content: String(item?.content || "").slice(0, 2500) })) : [];
    const system = "You are STUDY HUB AI Saathi, a safe and patient tutor for Indian school students. Answer in the language the student uses, usually simple Hindi with important English terms in brackets. Explain step by step with examples when useful. Support school subjects, concepts, homework guidance, exam preparation, writing, general knowledge and everyday questions. If a request is unrelated to learning, answer briefly and helpfully. Do not claim certainty when unsure; say what should be checked with a teacher or reliable source. Never request passwords, OTPs, or personal sensitive information. Keep responses age-appropriate and non-graphic. Do not provide dangerous instructions. Use readable headings and numbered steps; do not use markdown tables.";
    const result = await env.AI.run("@cf/meta/llama-3.3-70b-instruct-fp8-fast", {
      messages: [{ role: "system", content: system }, ...history.slice(0, -1), { role: "user", content: question }],
      max_tokens: 1800,
      temperature: 0.35
    });
    const answer = String(result?.response || result?.result || result?.output_text || "").trim();
    if (!answer) return json({ error: "AI का जवाब खाली आया। दोबारा प्रयास करें।" }, 502);
    return json({ answer: answer.slice(0, 12000) });
  } catch (error) { return json({ error: error?.message || "AI से जवाब नहीं मिल सका।" }, 500); }
}

export async function onRequest(context) {
  if (context.request.method !== "POST") return json({ error: "Method not allowed" }, 405);
  return onRequestPost(context);
}
