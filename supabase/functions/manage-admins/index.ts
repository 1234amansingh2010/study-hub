
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const json = (data: unknown, status = 200) =>
    new Response(JSON.stringify(data), {
      status,
      headers: {
        ...corsHeaders,
        "Content-Type": "application/json",
      },
    });

  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!key) {
      return json({ error: "Server configuration missing" }, 500);
    }

    const supabase = createClient(url, key, {
      auth: { persistSession: false },
    });

    const authHeader = req.headers.get("Authorization");

    if (!authHeader?.startsWith("Bearer ")) {
      return json({ error: "Login required" }, 401);
    }

    const { data: authData, error: authError } =
      await supabase.auth.getUser(authHeader.slice(7));

    if (authError || !authData.user) {
      return json({ error: "Invalid login session" }, 401);
    }

    const { data: caller, error: callerError } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", authData.user.id)
      .single();

    if (callerError || caller?.role !== "owner") {
      return json({ error: "Only Owner can manage Admins" }, 403);
    }

    const body = await req.json();

    // LIST ADMINS
    if (body.action === "list") {
      const { data: admins, error } = await supabase
        .from("profiles")
        .select("id, full_name, role, student_access")
        .eq("role", "admin");

      if (error) {
        return json({ error: error.message }, 400);
      }

      const results = await Promise.all(
        (admins || []).map(async (admin) => {
          const { data: userData, error: userError } =
            await supabase.auth.admin.getUserById(admin.id);

          const { data: permission } = await supabase
            .from("admin_permissions")
            .select("can_upload, can_delete, can_view_premium")
            .eq("admin_id", admin.id)
            .maybeSingle();

          return {
            id: admin.id,
            full_name: admin.full_name,
            role: admin.role,
            student_access: admin.student_access === true,
            email: userData?.user?.email || "Unavailable",
            created_at: userData?.user?.created_at || null,
            status: userError
              ? "Unknown"
              : userData?.user?.banned_until &&
                new Date(userData.user.banned_until) > new Date()
              ? "Banned"
              : "Active",
            can_upload: permission?.can_upload ?? false,
            can_delete: permission?.can_delete ?? false,
            can_view_premium: permission?.can_view_premium ?? false,
          };
        })
      );

      return json({ success: true, admins: results });
    }

    // CHANGE A REGISTERED STUDENT/ADMIN ROLE. Owner only (checked above).
    if (body.action === "set_role") {
      const { id, role } = body;
      if (typeof id !== "string" || !id.trim() || !["student", "admin"].includes(role)) {
        return json({ error: "Valid user ID and role are required" }, 400);
      }

      const { data: target, error: targetError } = await supabase
        .from("profiles")
        .select("id, role, student_access")
        .eq("id", id)
        .single();

      if (targetError || !target || !["student", "admin"].includes(target.role)) {
        return json({ error: "Student/Admin account not found" }, 404);
      }
      if (target.role === role) {
        return json({ success: true, message: role === "admin" ? "यह account पहले से Admin है।" : "यह account पहले से Student है।" });
      }

      const { data: updated, error: updateError } = await supabase
        .from("profiles")
        .update({ role, student_access: role === "admin" })
        .eq("id", id)
        .eq("role", target.role)
        .select("id, role")
        .single();

      if (updateError || !updated || updated.role !== role) {
        return json({ error: updateError?.message || "Role update could not be verified" }, 400);
      }

      if (role === "admin") {
        const { error: permissionError } = await supabase
          .from("admin_permissions")
          .upsert({
            admin_id: id,
            can_upload: true,
            can_delete: true,
            can_view_premium: false,
            updated_at: new Date().toISOString(),
          });
        if (permissionError) {
          await supabase.from("profiles").update({ role: "student", student_access: false }).eq("id", id);
          return json({ error: "Admin permissions could not be initialized: " + permissionError.message }, 400);
        }
      } else {
        const { error: permissionError } = await supabase
          .from("admin_permissions")
          .delete()
          .eq("admin_id", id);
        if (permissionError) {
          await supabase.from("profiles").update({ role: "admin", student_access: true }).eq("id", id);
          return json({ error: "Old Admin permissions could not be removed: " + permissionError.message }, 400);
        }
      }

      return json({
        success: true,
        message: role === "admin" ? "Student promoted to Admin. Both Student and Admin login are now enabled." : "Admin access removed. Student login remains enabled; Admin login is disabled.",
      });
    }

    // UPDATE ADMIN PERMISSIONS
    if (body.action === "update_permissions") {
      const { id, can_upload, can_delete, can_view_premium } = body;

      if (
        typeof id !== "string" ||
        typeof can_upload !== "boolean" ||
        typeof can_delete !== "boolean" ||
        typeof can_view_premium !== "boolean"
      ) {
        return json({ error: "Invalid permission details" }, 400);
      }

      const { data: target, error: targetError } = await supabase
        .from("profiles")
        .select("id, role")
        .eq("id", id)
        .single();

      if (targetError || target?.role !== "admin") {
        return json({ error: "Admin not found" }, 404);
      }

      const { error: saveError } = await supabase
        .from("admin_permissions")
        .upsert({
          admin_id: id,
          can_upload,
          can_delete,
          can_view_premium,
          updated_at: new Date().toISOString(),
        });

      if (saveError) {
        return json({ error: saveError.message }, 400);
      }

      return json({
        success: true,
        message: "Admin permissions updated",
      });
    }

    // DELETE ADMIN
    if (body.action === "delete") {
      const id = body.id;

      if (typeof id !== "string" || !id.trim()) {
        return json({ error: "Valid Admin ID required" }, 400);
      }

      const { data: target, error: targetError } = await supabase
        .from("profiles")
        .select("id, role")
        .eq("id", id)
        .single();

      if (targetError || target?.role !== "admin") {
        return json({ error: "Admin not found" }, 404);
      }

      const { error: deleteError } =
        await supabase.auth.admin.deleteUser(id);

      if (deleteError) {
        return json({ error: deleteError.message }, 400);
      }

      return json({
        success: true,
        message: "Admin deleted successfully",
      });
    }

    return json({ error: "Invalid action" }, 400);

  } catch (error) {
    console.error("manage-admins error:", error);
    return json({ error: "Server error" }, 500);
  }
});

