import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "POST required" }, 405);

  const expected = Deno.env.get("NOTIFICATION_CRON_SECRET");
  const supplied = req.headers.get("x-cron-secret");
  if (!expected || !supplied || supplied !== expected) return json({ error: "Cron authentication failed" }, 401);

  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceKey) return json({ error: "Server configuration missing" }, 500);


const supabase = createClient(url, serviceKey, { auth: { persistSession: false } });
const dryRun = new URL(req.url).searchParams.get("dry_run") === "1";

// Annual fixed-date festival notifications (India timezone).
const dateParts = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "numeric",
  day: "numeric",
}).formatToParts(new Date());

const dateValues = Object.fromEntries(
  dateParts.filter((part) => part.type !== "literal")
    .map((part) => [part.type, Number(part.value)])
);

const year = dateValues.year;
const month = dateValues.month;
const day = dateValues.day;
const festivalResults = [];

const { data: festivals, error: festivalError } = await supabase
  .from("festival_schedule")
  .select("id, name_hi, name_en, title_hi, title_en, body_hi, body_en")
  .eq("enabled", true)
  .eq("month", month)
  .eq("day", day);

if (dryRun) {
  if (festivalError) return json({ success: false, dry_run: true, error: festivalError.message }, 500);
  return json({
    success: true,
    dry_run: true,
    date: { year, month, day, timezone: "Asia/Kolkata" },
    matchingFestivals: (festivals || []).map((festival) => ({
      id: festival.id,
      name_hi: festival.name_hi,
      name_en: festival.name_en,
    })),
    message: "Dry run only. No notifications created or sent.",
  });
}

if (festivalError) {
  console.error("Festival lookup failed:", festivalError.message);
} else {
  for (const festival of festivals || []) {
    const dedupeKey = `festival:${festival.id}:${year}`;

    // Upsert with ignoreDuplicates avoids generating a PostgreSQL 23505
    // error every minute when this year's festival notification already exists.
    const { data: created, error: upsertError } = await supabase
      .from("notifications")
      .upsert({
        title_hi: festival.title_hi,
        title_en: festival.title_en,
        body_hi: festival.body_hi,
        body_en: festival.body_en,
        category: "general",
        target_type: "all",
        status: "draft",
        is_automatic: true,
        dedupe_key: dedupeKey,
      }, { onConflict: "dedupe_key", ignoreDuplicates: true })
      .select("id")
      .maybeSingle();

    if (upsertError) {
      console.error("Festival notification upsert failed:", upsertError.message);
      festivalResults.push({
        festival: festival.name_en,
        status: "creation_failed",
      });
      continue;
    }

    let notificationId = created?.id;
    if (!notificationId) {
      const { data: existing, error: existingError } = await supabase
        .from("notifications")
        .select("id, status")
        .eq("dedupe_key", dedupeKey)
        .maybeSingle();

      if (existingError || !existing) {
        festivalResults.push({
          festival: festival.name_en,
          status: "existing_notification_lookup_failed",
        });
        continue;
      }

      if (existing.status !== "draft") {
        festivalResults.push({
          festival: festival.name_en,
          status: existing.status,
        });
        continue;
      }

      notificationId = existing.id;
    }

    if (!notificationId) continue;

    try {
      const response = await fetch(
        `${url.replace(/\/$/, "")}/functions/v1/send-push-notification`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "apikey": serviceKey,
            "x-cron-secret": expected,
          },
          body: JSON.stringify({ notification_id: notificationId }),
        },
      );

      const result = await response.json().catch(() => ({}));
      festivalResults.push({
        festival: festival.name_en,
        id: notificationId,
        status: response.status,
        result,
      });
    } catch (error) {
      festivalResults.push({
        festival: festival.name_en,
        id: notificationId,
        error: String(error),
      });
    }
  }
}

  const { data: due, error } = await supabase.from("notifications")
    .select("id").eq("status", "scheduled").lte("scheduled_at", new Date().toISOString())
    .order("scheduled_at", { ascending: true }).limit(25);
  if (error) return json({ error: error.message }, 500);

  const results = [];
  for (const item of due || []) {
    try {
      const response = await fetch(`${url.replace(/\/$/, "")}/functions/v1/send-push-notification`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "apikey": serviceKey, "x-cron-secret": expected },
        body: JSON.stringify({ notification_id: item.id }),
      });
      const result = await response.json().catch(() => ({}));
      results.push({ id: item.id, status: response.status, result });
    } catch (e) { results.push({ id: item.id, error: String(e) }); }
  }
  return json({ success: true, checked: due?.length || 0, results, festivalResults });
});
