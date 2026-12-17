-- STUDY HUB security and notification visibility fixes.
-- Missing admin permission rows must not silently grant upload/delete access.
CREATE OR REPLACE FUNCTION public.has_study_material_permission(permission_name text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = (SELECT auth.uid())
      AND (
        p.role = 'owner'
        OR (
          p.role = 'admin'
          AND COALESCE(
            (
              SELECT CASE
                WHEN permission_name = 'upload' THEN ap.can_upload
                WHEN permission_name = 'delete' THEN ap.can_delete
                ELSE false
              END
              FROM public.admin_permissions ap
              WHERE ap.admin_id = p.id
            ),
            false
          )
        )
      )
  );
$function$;

-- can_view_premium is an explicit owner-controlled admin permission.
-- Individual premium grants continue to work for both students and admins.
CREATE OR REPLACE FUNCTION public.can_access_study_material(p_file_path text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT CASE
    WHEN (SELECT auth.uid()) IS NULL THEN FALSE
    WHEN EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (SELECT auth.uid()) AND p.role = 'owner'
    ) THEN TRUE
    WHEN EXISTS (
      SELECT 1
      FROM public.profiles p
      JOIN public.admin_permissions ap ON ap.admin_id = p.id
      JOIN public.materials m ON m.file_url = p_file_path
      WHERE p.id = (SELECT auth.uid())
        AND p.role = 'admin'
        AND ap.can_view_premium = TRUE
        AND COALESCE(m.is_premium, FALSE) = TRUE
    ) THEN TRUE
    WHEN EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (SELECT auth.uid()) AND p.role IN ('student', 'admin')
    ) THEN EXISTS (
      SELECT 1
      FROM public.materials m
      WHERE m.file_url = p_file_path
        AND (
          COALESCE(m.is_premium, FALSE) = FALSE
          OR EXISTS (
            SELECT 1 FROM public.subscriptions s
            WHERE s.user_id = (SELECT auth.uid())
              AND s.active = TRUE
              AND (s.expires_at IS NULL OR s.expires_at > NOW())
          )
          OR EXISTS (
            SELECT 1 FROM public.premium_access_grants g
            WHERE g.user_id = (SELECT auth.uid())
              AND (g.grant_all_premium = TRUE OR g.material_id = m.id)
          )
        )
    )
    ELSE FALSE
  END;
$function$;

-- RLS must allow the board + class audience that the notification UI supports.
-- Course matching is normalized to support values such as "JEE" and "JEE Preparation".
DROP POLICY IF EXISTS "Students read matching sent notifications" ON public.notifications;
CREATE POLICY "Students read matching sent notifications"
ON public.notifications
FOR SELECT
TO authenticated
USING (
  status = 'sent'
  AND EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = (SELECT auth.uid())
      AND p.role = 'student'
      AND (
        notifications.target_type = 'all'
        OR (
          notifications.target_type = 'board'
          AND notifications.target_board = p.board
        )
        OR (
          notifications.target_type = 'class'
          AND notifications.target_class = p.class_name
        )
        OR (
          notifications.target_type = 'board_class'
          AND notifications.target_board = p.board
          AND notifications.target_class = p.class_name
        )
        OR (
          notifications.target_type = 'course'
          AND regexp_replace(
            trim(regexp_replace(lower(coalesce(notifications.target_course, '')), '\s+preparation$', '')),
            '[^a-z0-9]+', ' ', 'g'
          ) = regexp_replace(
            trim(regexp_replace(lower(coalesce(p.course, '')), '\s+preparation$', '')),
            '[^a-z0-9]+', ' ', 'g'
          )
        )
      )
  )
);
