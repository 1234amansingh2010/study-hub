import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  const json = (data: unknown, status = 200) =>
    new Response(JSON.stringify(data), {
      status,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") return json({ error: "POST required" }, 405);

  try {
    const url = Deno.env.get("SUPABASE_URL");
    const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!url || !key) return json({ error: "Server configuration missing" }, 500);

    const supabase = createClient(url, key, {
      auth: { persistSession: false },
    });

    const auth = req.headers.get("Authorization");
    if (!auth?.startsWith("Bearer ")) return json({ error: "Login required" }, 401);

    const { data: authData, error: authError } =
      await supabase.auth.getUser(auth.slice(7));

    if (authError || !authData.user) {
      return json({ error: "Invalid login session" }, 401);
    }

    const { data: caller, error: callerError } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", authData.user.id)
      .single();

    if (callerError || caller?.role !== "owner") {
      return json({ error: "Only Owner can manage notifications" }, 403);
    }

    const body = await req.json();
    const action = body.action;

    if (action === "list") {
      const { data, error } = await supabase
        .from("notifications")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(200);

      if (error) return json({ error: error.message }, 400);
      return json({ success: true, notifications: data });
    }

    if (action === "create") {
      const {
        title_hi, title_en, body_hi, body_en, category,
        target_type, target_board, target_class, target_course,
        action_url, scheduled_at, is_automatic, dedupe_key,
      } = body;

      if (
        !title_hi?.trim() || !title_en?.trim() ||
        !body_hi?.trim() || !body_en?.trim() ||
        !category ||
        !["all", "board", "class", "board_class", "course"].includes(target_type)
      ) {
        return json({ error: "Required notification details are missing" }, 400);
      }

      if (target_type === "board" && !target_board) {
        return json({ error: "Target board is required" }, 400);
      }
      if (target_type === "class" && !target_class) {
        return json({ error: "Target class is required" }, 400);
      }
      if (target_type === "board_class" && (!target_board || !target_class)) {
        return json({ error: "Both target board and class are required" }, 400);
      }
      if (target_type === "course" && !target_course) {
        return json({ error: "Target course is required" }, 400);
      }

      let status = "draft";
      if (scheduled_at) {
        const date = new Date(scheduled_at);
        if (Number.isNaN(date.getTime()) || date <= new Date()) {
          return json({ error: "Schedule time must be in the future" }, 400);
        }
        status = "scheduled";
      }

      const { data, error } = await supabase
        .from("notifications")
        .insert({
          title_hi: title_hi.trim(),
          title_en: title_en.trim(),
          body_hi: body_hi.trim(),
          body_en: body_en.trim(),
          category,
          target_type,
          target_board: ["board", "board_class"].includes(target_type) ? target_board : null,
          target_class: ["class", "board_class"].includes(target_type) ? target_class : null,
          target_course: target_type === "course" ? target_course : null,
          action_url: action_url || null,
          scheduled_at: scheduled_at || null,
          created_by: authData.user.id,
          status,
          is_automatic: is_automatic === true,
          dedupe_key: dedupe_key || null,
        })
        .select()
        .single();

      if (error) return json({ error: error.message }, 400);
      return json({ success: true, notification: data });
    }

    if (action === "update") {
      const { id, ...changes } = body;
      if (typeof id !== "string" || !id.trim()) {
        return json({ error: "Notification ID required" }, 400);
      }

      const allowed = [
        "title_hi", "title_en", "body_hi", "body_en", "category",
        "target_type", "target_board", "target_class", "target_course",
        "action_url", "scheduled_at",
      ];
      const patch: Record<string, unknown> = {};
      for (const field of allowed) {
        if (Object.hasOwn(changes, field)) patch[field] = changes[field];
      }
      if (!Object.keys(patch).length) {
        return json({ error: "No editable fields supplied" }, 400);
      }

      const { data: existing, error: findError } = await supabase
        .from("notifications")
        .select("status,target_type,target_board,target_class,target_course")
        .eq("id", id)
        .single();

      if (findError || !existing) return json({ error: "Notification not found" }, 404);
      if (!["draft", "scheduled", "sent", "failed", "processing"].includes(existing.status)) {
        return json({ error: "This notification cannot be edited in its current status" }, 409);
      }

      const effectiveType = String(patch.target_type ?? existing.target_type ?? "");
      const effectiveBoard = patch.target_board ?? existing.target_board;
      const effectiveClass = patch.target_class ?? existing.target_class;
      const effectiveCourse = patch.target_course ?? existing.target_course;

      if (!["all", "board", "class", "board_class", "course"].includes(effectiveType)) {
        return json({ error: "Invalid notification target" }, 400);
      }
      if (effectiveType === "board" && !effectiveBoard) {
        return json({ error: "Target board is required" }, 400);
      }
      if (effectiveType === "class" && !effectiveClass) {
        return json({ error: "Target class is required" }, 400);
      }
      if (effectiveType === "board_class" && (!effectiveBoard || !effectiveClass)) {
        return json({ error: "Both target board and class are required" }, 400);
      }
      if (effectiveType === "course" && !effectiveCourse) {
        return json({ error: "Target course is required" }, 400);
      }

      if (Object.hasOwn(patch, "target_type") ||
          Object.hasOwn(patch, "target_board") ||
          Object.hasOwn(patch, "target_class") ||
          Object.hasOwn(patch, "target_course")) {
        patch.target_board = ["board", "board_class"].includes(effectiveType) ? effectiveBoard : null;
        patch.target_class = ["class", "board_class"].includes(effectiveType) ? effectiveClass : null;
        patch.target_course = effectiveType === "course" ? effectiveCourse : null;
      }

      if (Object.hasOwn(patch, "scheduled_at")) {
        if (patch.scheduled_at === null || patch.scheduled_at === "") {
          patch.scheduled_at = null;
          patch.status = "draft";
        } else {
          const date = new Date(String(patch.scheduled_at));
          if (Number.isNaN(date.getTime()) || date <= new Date()) {
            return json({ error: "Schedule time must be in the future" }, 400);
          }
          patch.status = "scheduled";
        }
      }

      const { data, error } = await supabase
        .from("notifications")
        .update(patch)
        .eq("id", id)
        .in("status", ["draft", "scheduled", "sent", "failed", "processing"])
        .select()
        .single();

      if (error) return json({ error: error.message }, 400);
      return json({ success: true, notification: data });
    }

    if (action === "cancel") {
      const { id } = body;
      if (typeof id !== "string" || !id.trim()) {
        return json({ error: "Notification ID required" }, 400);
      }

      const { data, error } = await supabase
        .from("notifications")
        .update({ status: "cancelled" })
        .eq("id", id)
        .in("status", ["draft", "scheduled"])
        .select()
        .maybeSingle();

      if (error) return json({ error: error.message }, 400);
      if (!data) return json({ error: "Only draft or scheduled notifications can be cancelled" }, 409);
      return json({ success: true, notification: data });
    }


    if (action === "delete") {
      const { id } = body;
      if (typeof id !== "string" || !id.trim()) {
        return json({ error: "Notification ID required" }, 400);
      }

      // Remove per-student read and event rows first so the notice disappears
      // cleanly from every student's center without leaving orphaned records.
      const { error: readsError } = await supabase
        .from("notification_reads").delete().eq("notification_id", id);
      if (readsError) return json({ error: readsError.message }, 400);

      const { error: eventsError } = await supabase
        .from("notification_events").delete().eq("notification_id", id);
      if (eventsError) return json({ error: eventsError.message }, 400);

      const { data, error } = await supabase
        .from("notifications").delete().eq("id", id).select("id").maybeSingle();
      if (error) return json({ error: error.message }, 400);
      if (!data) return json({ error: "Notification not found" }, 404);
      return json({ success: true, deleted_id: data.id });
    }

    if (action === "send") {
      const notificationId = body.notification_id ?? body.id;

      if (typeof notificationId !== "string" || !notificationId.trim()) {
        return json({ error: "Notification ID required" }, 400);
      }

      const senderResponse = await fetch(
        `${url.replace(/\/$/, "")}/functions/v1/send-push-notification`,
        {
          method: "POST",
          headers: {
            Authorization: auth,
            apikey: key,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ notification_id: notificationId }),
        },
      );

      const senderResult = await senderResponse.json().catch(() => ({
        error: "Invalid response from push sender",
      }));

      return json(senderResult, senderResponse.status);
    }

    return json({ error: "Invalid action" }, 400);
  } catch (error) {
    console.error("manage-notifications error:", error);
    return json({ error: "Server error" }, 500);
  }
});
