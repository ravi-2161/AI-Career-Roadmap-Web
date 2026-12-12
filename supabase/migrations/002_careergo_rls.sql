-- ============================================================================
-- CareerGo Row Level Security (RLS) Policies (002_careergo_rls.sql)
-- Strict student ownership, college-scoped placement officer access,
-- authenticated read on published catalogs, and explicit super_admin controls.
-- ============================================================================

-- Helper functions executed as SECURITY DEFINER to avoid recursive RLS lookups
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.current_user_college_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT college_id FROM public.profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(public.current_user_role() = 'super_admin', FALSE);
$$;

CREATE OR REPLACE FUNCTION public.is_placement_officer_for(target_college_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT target_college_id IS NOT NULL
    AND COALESCE(public.current_user_role() = 'placement_officer', FALSE)
    AND public.current_user_college_id() = target_college_id;
$$;

-- Enable RLS on EVERY application table
ALTER TABLE public.colleges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.firebase_user_migrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.career_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skill_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recommendations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roadmaps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.progress_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resumes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.job_descriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.interviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.placement_drives ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.training_programs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.training_enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_usage ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- profiles: users can read own profile and update only display_name/photo_url
-- (role and college_id cannot be escalated by non-admins)
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS profiles_select_own_or_admin ON public.profiles;
CREATE POLICY profiles_select_own_or_admin ON public.profiles
  FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.is_super_admin() OR public.is_placement_officer_for(college_id));

DROP POLICY IF EXISTS profiles_insert_own_safe ON public.profiles;
CREATE POLICY profiles_insert_own_safe ON public.profiles
  FOR INSERT TO authenticated
  WITH CHECK (
    id = auth.uid()
    AND role = 'student'
    AND college_id IS NULL
  );

DROP POLICY IF EXISTS profiles_update_own_safe ON public.profiles;
CREATE POLICY profiles_update_own_safe ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = auth.uid())
  WITH CHECK (
    id = auth.uid()
    AND role = public.current_user_role()
    AND college_id IS NOT DISTINCT FROM public.current_user_college_id()
  );

DROP POLICY IF EXISTS profiles_admin_all ON public.profiles;
CREATE POLICY profiles_admin_all ON public.profiles
  FOR ALL TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

-- firebase_user_migrations: super_admin only
DROP POLICY IF EXISTS migrations_admin_only ON public.firebase_user_migrations;
CREATE POLICY migrations_admin_only ON public.firebase_user_migrations
  FOR ALL TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

-- ----------------------------------------------------------------------------
-- student_profiles: owner full access; placement officer read within college; super_admin all
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS student_profiles_select ON public.student_profiles;
CREATE POLICY student_profiles_select ON public.student_profiles
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_placement_officer_for(college_id) OR public.is_super_admin());

DROP POLICY IF EXISTS student_profiles_insert_own ON public.student_profiles;
CREATE POLICY student_profiles_insert_own ON public.student_profiles
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND (college_id IS NULL OR college_id = public.current_user_college_id()));

DROP POLICY IF EXISTS student_profiles_update_own ON public.student_profiles;
CREATE POLICY student_profiles_update_own ON public.student_profiles
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid() OR public.is_super_admin())
  WITH CHECK (user_id = auth.uid() OR public.is_super_admin());

DROP POLICY IF EXISTS student_profiles_delete_own ON public.student_profiles;
CREATE POLICY student_profiles_delete_own ON public.student_profiles
  FOR DELETE TO authenticated
  USING (user_id = auth.uid() OR public.is_super_admin());

-- ----------------------------------------------------------------------------
-- Catalog tables: authenticated read for published rows; admin-only writes
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS courses_read_published ON public.courses;
CREATE POLICY courses_read_published ON public.courses
  FOR SELECT TO authenticated
  USING (is_published = TRUE OR public.is_super_admin());

DROP POLICY IF EXISTS courses_admin_write ON public.courses;
CREATE POLICY courses_admin_write ON public.courses
  FOR ALL TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS career_roles_read_published ON public.career_roles;
CREATE POLICY career_roles_read_published ON public.career_roles
  FOR SELECT TO authenticated
  USING (is_published = TRUE OR public.is_super_admin());

DROP POLICY IF EXISTS career_roles_admin_write ON public.career_roles;
CREATE POLICY career_roles_admin_write ON public.career_roles
  FOR ALL TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS skill_catalog_read_published ON public.skill_catalog;
CREATE POLICY skill_catalog_read_published ON public.skill_catalog
  FOR SELECT TO authenticated
  USING (is_published = TRUE OR public.is_super_admin());

DROP POLICY IF EXISTS skill_catalog_admin_write ON public.skill_catalog;
CREATE POLICY skill_catalog_admin_write ON public.skill_catalog
  FOR ALL TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

-- resources: published readable by authenticated; college officers manage their college; admins manage all
DROP POLICY IF EXISTS resources_select ON public.resources;
CREATE POLICY resources_select ON public.resources
  FOR SELECT TO authenticated
  USING (
    is_published = TRUE
    OR owner_id = auth.uid()
    OR public.is_placement_officer_for(college_id)
    OR public.is_super_admin()
  );

DROP POLICY IF EXISTS resources_manage ON public.resources;
CREATE POLICY resources_manage ON public.resources
  FOR ALL TO authenticated
  USING (public.is_placement_officer_for(college_id) OR public.is_super_admin())
  WITH CHECK (public.is_placement_officer_for(college_id) OR public.is_super_admin());

-- ----------------------------------------------------------------------------
-- Strictly Private Student-Owned Tables
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'assessments', 'recommendations', 'roadmaps', 'saved_courses',
    'course_enrollments', 'progress_events', 'resumes',
    'job_descriptions', 'interviews', 'notifications'
  ]
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I_owner_select ON public.%I;', tbl, tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I_owner_insert ON public.%I;', tbl, tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I_owner_update ON public.%I;', tbl, tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I_owner_delete ON public.%I;', tbl, tbl);

    EXECUTE format(
      'CREATE POLICY %I_owner_select ON public.%I FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.is_super_admin());',
      tbl, tbl
    );
    EXECUTE format(
      'CREATE POLICY %I_owner_insert ON public.%I FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());',
      tbl, tbl
    );
    EXECUTE format(
      'CREATE POLICY %I_owner_update ON public.%I FOR UPDATE TO authenticated USING (user_id = auth.uid() OR public.is_super_admin()) WITH CHECK (user_id = auth.uid() OR public.is_super_admin());',
      tbl, tbl
    );
    EXECUTE format(
      'CREATE POLICY %I_owner_delete ON public.%I FOR DELETE TO authenticated USING (user_id = auth.uid() OR public.is_super_admin());',
      tbl, tbl
    );
  END LOOP;
END;
$$;

-- ----------------------------------------------------------------------------
-- Institutional Tables (colleges, departments, placement_drives, training_programs)
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS colleges_select ON public.colleges;
CREATE POLICY colleges_select ON public.colleges
  FOR SELECT TO authenticated
  USING (status = 'active' OR public.is_placement_officer_for(id) OR public.is_super_admin());

DROP POLICY IF EXISTS colleges_admin_write ON public.colleges;
CREATE POLICY colleges_admin_write ON public.colleges
  FOR ALL TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS departments_select ON public.departments;
CREATE POLICY departments_select ON public.departments
  FOR SELECT TO authenticated
  USING (
    college_id = public.current_user_college_id()
    OR public.is_placement_officer_for(college_id)
    OR public.is_super_admin()
  );

DROP POLICY IF EXISTS departments_manage ON public.departments;
CREATE POLICY departments_manage ON public.departments
  FOR ALL TO authenticated
  USING (public.is_placement_officer_for(college_id) OR public.is_super_admin())
  WITH CHECK (public.is_placement_officer_for(college_id) OR public.is_super_admin());

DROP POLICY IF EXISTS placement_drives_select ON public.placement_drives;
CREATE POLICY placement_drives_select ON public.placement_drives
  FOR SELECT TO authenticated
  USING (
    (status = 'published' AND college_id = public.current_user_college_id())
    OR public.is_placement_officer_for(college_id)
    OR public.is_super_admin()
  );

DROP POLICY IF EXISTS placement_drives_manage ON public.placement_drives;
CREATE POLICY placement_drives_manage ON public.placement_drives
  FOR ALL TO authenticated
  USING (public.is_placement_officer_for(college_id) OR public.is_super_admin())
  WITH CHECK (public.is_placement_officer_for(college_id) OR public.is_super_admin());

DROP POLICY IF EXISTS applications_select ON public.applications;
CREATE POLICY applications_select ON public.applications
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_placement_officer_for(college_id) OR public.is_super_admin());

DROP POLICY IF EXISTS applications_insert_own ON public.applications;
CREATE POLICY applications_insert_own ON public.applications
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS applications_update_authorized ON public.applications;
CREATE POLICY applications_update_authorized ON public.applications
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid() OR public.is_placement_officer_for(college_id) OR public.is_super_admin())
  WITH CHECK (user_id = auth.uid() OR public.is_placement_officer_for(college_id) OR public.is_super_admin());

DROP POLICY IF EXISTS applications_delete_own ON public.applications;
CREATE POLICY applications_delete_own ON public.applications
  FOR DELETE TO authenticated
  USING (user_id = auth.uid() OR public.is_super_admin());

DROP POLICY IF EXISTS training_programs_select ON public.training_programs;
CREATE POLICY training_programs_select ON public.training_programs
  FOR SELECT TO authenticated
  USING (
    (status = 'published' AND college_id = public.current_user_college_id())
    OR public.is_placement_officer_for(college_id)
    OR public.is_super_admin()
  );

DROP POLICY IF EXISTS training_programs_manage ON public.training_programs;
CREATE POLICY training_programs_manage ON public.training_programs
  FOR ALL TO authenticated
  USING (public.is_placement_officer_for(college_id) OR public.is_super_admin())
  WITH CHECK (public.is_placement_officer_for(college_id) OR public.is_super_admin());

DROP POLICY IF EXISTS training_enrollments_select ON public.training_enrollments;
CREATE POLICY training_enrollments_select ON public.training_enrollments
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_placement_officer_for(college_id) OR public.is_super_admin());

DROP POLICY IF EXISTS training_enrollments_manage_own ON public.training_enrollments;
CREATE POLICY training_enrollments_manage_own ON public.training_enrollments
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS training_enrollments_update_authorized ON public.training_enrollments;
CREATE POLICY training_enrollments_update_authorized ON public.training_enrollments
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid() OR public.is_placement_officer_for(college_id) OR public.is_super_admin())
  WITH CHECK (user_id = auth.uid() OR public.is_placement_officer_for(college_id) OR public.is_super_admin());

-- ----------------------------------------------------------------------------
-- Admin-Only Tables (ai_usage, system_settings, audit_logs)
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS ai_usage_admin_only ON public.ai_usage;
CREATE POLICY ai_usage_admin_only ON public.ai_usage
  FOR ALL TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS system_settings_admin_only ON public.system_settings;
CREATE POLICY system_settings_admin_only ON public.system_settings
  FOR ALL TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS audit_logs_admin_only ON public.audit_logs;
CREATE POLICY audit_logs_admin_only ON public.audit_logs
  FOR ALL TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());
