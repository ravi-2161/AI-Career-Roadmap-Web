-- ============================================================================
-- CareerGo Supabase Private Storage Buckets & Policies (003_careergo_storage.sql)
-- Buckets:
--   - careergo-resumes            (private, 10 MB, PDF/DOCX/TXT)
--   - careergo-certificates       (private, 10 MB, PDF/PNG/JPEG/WebP)
--   - careergo-learning-materials (private, 15 MB, PDF/DOCX/TXT/PNG/JPEG/WebP)
--   - careergo-assets             (private, 5 MB,  PNG/JPEG/WebP)
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  (
    'careergo-resumes',
    'careergo-resumes',
    FALSE,
    10485760,
    ARRAY['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'text/plain']
  ),
  (
    'careergo-certificates',
    'careergo-certificates',
    FALSE,
    10485760,
    ARRAY['application/pdf', 'image/png', 'image/jpeg', 'image/webp']
  ),
  (
    'careergo-learning-materials',
    'careergo-learning-materials',
    FALSE,
    15728640,
    ARRAY['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'text/plain', 'image/png', 'image/jpeg', 'image/webp']
  ),
  (
    'careergo-assets',
    'careergo-assets',
    FALSE,
    5242880,
    ARRAY['image/png', 'image/jpeg', 'image/webp']
  )
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Strict UID-scoped object policies:
-- Every student object path must be: users/{auth.uid()}/{folder}/{filename}
DROP POLICY IF EXISTS careergo_storage_select_own ON storage.objects;
CREATE POLICY careergo_storage_select_own ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id IN ('careergo-resumes', 'careergo-certificates', 'careergo-learning-materials', 'careergo-assets')
    AND (
      (
        (storage.foldername(name))[1] = 'users'
        AND (storage.foldername(name))[2] = auth.uid()::text
      )
      OR public.is_super_admin()
    )
  );

DROP POLICY IF EXISTS careergo_storage_insert_own ON storage.objects;
CREATE POLICY careergo_storage_insert_own ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id IN ('careergo-resumes', 'careergo-certificates', 'careergo-learning-materials', 'careergo-assets')
    AND (storage.foldername(name))[1] = 'users'
    AND (storage.foldername(name))[2] = auth.uid()::text
  );

DROP POLICY IF EXISTS careergo_storage_update_own ON storage.objects;
CREATE POLICY careergo_storage_update_own ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id IN ('careergo-resumes', 'careergo-certificates', 'careergo-learning-materials', 'careergo-assets')
    AND (storage.foldername(name))[1] = 'users'
    AND (storage.foldername(name))[2] = auth.uid()::text
  )
  WITH CHECK (
    bucket_id IN ('careergo-resumes', 'careergo-certificates', 'careergo-learning-materials', 'careergo-assets')
    AND (storage.foldername(name))[1] = 'users'
    AND (storage.foldername(name))[2] = auth.uid()::text
  );

DROP POLICY IF EXISTS careergo_storage_delete_own ON storage.objects;
CREATE POLICY careergo_storage_delete_own ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id IN ('careergo-resumes', 'careergo-certificates', 'careergo-learning-materials', 'careergo-assets')
    AND (
      (
        (storage.foldername(name))[1] = 'users'
        AND (storage.foldername(name))[2] = auth.uid()::text
      )
      OR public.is_super_admin()
    )
  );
