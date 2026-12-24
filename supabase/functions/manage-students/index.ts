import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const json = (data: unknown, status = 200) =>
    new Response(JSON.stringify(data), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!serviceKey) return json({ error: "Server configuration missing" }, 500);
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) return json({ error: "Login required" }, 401);

    const adminClient = createClient(url, serviceKey, { auth: { persistSession: false } });
    const { data: authData, error: authError } = await adminClient.auth.getUser(authHeader.slice(7));
    if (authError || !authData.user) return json({ error: "Invalid login session" }, 401);

    const body = await req.json();

    // Every signed-in user may check only their own account status.
    if (body.action === "check_self") {
      const { data: selfProfile } = await adminClient.from("profiles")
        .select("role").eq("id", authData.user.id).maybeSingle();
      if (!selfProfile) return json({ blocked: true, reason: "account_unavailable" });
      const { data: ownAuth, error: ownError } = await adminClient.auth.admin.getUserById(authData.user.id);
      const blocked = Boolean(ownError) || Boolean(ownAuth?.user?.banned_until &&
        new Date(ownAuth.user.banned_until).getTime() > Date.now());
      return json({ blocked, reason: blocked ? "account_blocked" : null });
    }

    const { data: caller, error: callerError } = await adminClient
      .from("profiles").select("role").eq("id", authData.user.id).single();
    if (callerError || !["owner", "admin"].includes(caller?.role || "")) {
      return json({ error: "Only Owner/Admin can manage student accounts" }, 403);
    }

    if (body.action === "create") {
      const fullName = typeof body.full_name === "string" ? body.full_name.trim() : "";
      const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
      const password = typeof body.password === "string" ? body.password : "";
      const mobile = typeof body.mobile === "string" ? body.mobile.trim() : "";
      const board = typeof body.board === "string" ? body.board : "";
      const className = typeof body.class_name === "string" ? body.class_name : "";
      const course = typeof body.course === "string" ? body.course : "";
      const allowedBoards = ["UP Board", "Bihar Board", "CBSE"];
      const allowedClasses = ["Class 6", "Class 7", "Class 8", "Class 9", "Class 10", "Class 11", "Class 12", "12th Pass Out"];
      const allowedCourses = [
        "Class 6–8 Foundation", "Class 9–10 Foundation", "Class 11–12 Science",
        "Class 11–12 Commerce", "Class 11–12 Humanities", "JEE Preparation",
        "NEET Preparation", "NDA Preparation", "CUET Preparation", "UPSC"
      ];
      if (!fullName || fullName.length > 100) return json({ error: "Student का सही नाम दर्ज करें।" }, 400);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return json({ error: "सही Gmail/Email address दर्ज करें।" }, 400);
      if (password.length < 8 || password.length > 72) return json({ error: "Temporary Password कम से कम 8 और अधिकतम 72 अक्षरों का होना चाहिए।" }, 400);
      if (!allowedBoards.includes(board) || !allowedClasses.includes(className) || !allowedCourses.includes(course)) {
        return json({ error: "Board, Class या Course का चयन सही नहीं है।" }, 400);
      }
      if (mobile && !/^[0-9+\-() ]{7,18}$/.test(mobile)) return json({ error: "Mobile Number सही नहीं है।" }, 400);

      const { data: created, error: createError } = await adminClient.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: fullName, board, mobile, class_name: className, course, created_by_staff: true }
      });
      if (createError) {
        const message = /already|registered|exists/i.test(createError.message)
          ? "यह Email पहले से registered है। Student को Login या Password Reset कराएँ।"
          : createError.message;
        return json({ error: message }, 400);
      }
      if (!created.user) return json({ error: "Student account create नहीं हुआ।" }, 500);

      const { data: profileRow, error: profileError } = await adminClient
        .from("profiles").select("id, role").eq("id", created.user.id).maybeSingle();
      if (profileError || !profileRow || profileRow.role !== "student") {
        await adminClient.auth.admin.deleteUser(created.user.id);
        return json({ error: "Student profile सुरक्षित रूप से create नहीं हुआ। कोई अधूरा account नहीं रखा गया।" }, 500);
      }
      return json({
        success: true,
        student: { id: created.user.id, email: created.user.email, full_name: fullName },
        message: "Student account बन गया। Email verified है और विद्यार्थी सीधे Login कर सकता है।"
      });
    }

    if (caller?.role !== "owner") return json({ error: "Only Owner can manage existing student records" }, 403);

    if (body.action === "list") {
      const { data: rows, error } = await adminClient.from("profiles")
        .select("id,full_name,board,mobile,class_name,course,created_at")
        .eq("role", "student").order("full_name");
      if (error) return json({ error: error.message }, 400);

      const students = await Promise.all((rows || []).map(async (student) => {
        const { data: authResult, error: userError } = await adminClient.auth.admin.getUserById(student.id);
        const user = authResult?.user;
        const blocked = !userError && Boolean(user?.banned_until) &&
          new Date(user!.banned_until!).getTime() > Date.now();
        return { ...student, email: user?.email || "Unavailable", status: userError ? "Unknown" : blocked ? "Blocked" : "Active" };
      }));
      return json({ success: true, students });
    }

    const id = body.id;
    if (typeof id !== "string" || !id.trim()) return json({ error: "Valid Student ID required" }, 400);
    const { data: target, error: targetError } = await adminClient.from("profiles")
      .select("id,role").eq("id", id).single();
    if (targetError || target?.role !== "student") return json({ error: "Student not found" }, 404);

    if (body.action === "block") {
      const { error } = await adminClient.auth.admin.updateUserById(id, { ban_duration: "876000h" });
      if (error) return json({ error: error.message }, 400);
      return json({ success: true, message: "Student blocked. New sign-ins and token refresh are disabled." });
    }
    if (body.action === "unblock") {
      const { error } = await adminClient.auth.admin.updateUserById(id, { ban_duration: "none" });
      if (error) return json({ error: error.message }, 400);
      return json({ success: true, message: "Student unblocked successfully." });
    }
    if (body.action === "delete") {
      const { error } = await adminClient.auth.admin.deleteUser(id);
      if (error) return json({ error: error.message }, 400);
      const { error: grantsError } = await adminClient.from("premium_access_grants").delete().eq("user_id", id);
      if (grantsError) console.error("Premium grant cleanup warning:", grantsError.message);
      return json({ success: true, message: "Student registration deleted. The same email can be registered again." });
    }
    return json({ error: "Invalid action" }, 400);
  } catch (error) {
    console.error("manage-students error:", error);
    return json({ error: "Server error" }, 500);
  }
});