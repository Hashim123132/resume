-- ============================================================================
-- RezLens "resumes" bucket: owner-scoped storage policies (SELECT/INSERT/DELETE)
--
-- Supported production path conventions (do NOT invent others):
--   1. {userId}-{timestamp}-{filename}        web/mobile direct upload
--      (app/lib/supabaseUpload.ts, mobile upload flow)
--   2. temp/{userId}-{timestamp}-{filename}   improvement temp files
--      (ImproveResumeModal -> confirmResume move source)
--   3. resumes/{userId}/{timestamp}-resume.pdf  confirmResume move destination
--
-- NOTE: the Netlify functions use the service-role key, which BYPASSES all
-- storage policies and RLS. These policies govern only ANON/authenticated
-- client access (browser/mobile signed-URL creation, uploads, deletions).
--
-- This migration is idempotent. It only drops policies that are known-unsafe
-- or explicitly superseded; it does not touch unrelated policies.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- STEP 0 (manual, read-only — run BEFORE applying and keep the output):
--
-- Capture ALL policies on storage.objects, not just resumes-related ones:
-- a broad policy USING (true) has no 'resumes' text in its expression and
-- would be missed by a filtered query.
--
--   SELECT polname, polcmd,
--          ARRAY(SELECT pg_get_userbyid(r) FROM unnest(polroles) r) AS roles,
--          pg_get_expr(polqual, polrelid)      AS using_expr,
--          pg_get_expr(polwithcheck, polrelid) AS check_expr
--   FROM pg_policy
--   WHERE polrelid = 'storage.objects'::regclass
--   ORDER BY polcmd, polname;
--
-- Review the capture. If it shows ANY permissive SELECT/INSERT/DELETE policy
-- that is not owner-scoped (e.g. roles = all, or a USING clause with no
-- auth.uid()/role check, such as USING (true)) and whose name is not one of
-- the policies dropped below, add a targeted `DROP POLICY "<name>" ON
-- storage.objects;` for it in a follow-up migration. Do not leave broad
-- policies alongside these: permissive policies are OR-combined, so one
-- broad policy defeats all of them. Safe, owner-scoped policies found here
-- are left in place by this migration.
-- ----------------------------------------------------------------------------

-- 1. Drop the known-unsafe policy that let every authenticated user read all
--    temp objects, and the earlier (incorrect) foldername-based replacement,
--    and the superseded read_own_resume (its definition predates convention 3
--    and is replaced by the unified owner SELECT below).
DROP POLICY IF EXISTS "Allow temp folder read for authenticated users i5g8va_0" ON storage.objects;
DROP POLICY IF EXISTS "rezlens_temp_owner_read" ON storage.objects;
DROP POLICY IF EXISTS "read_own_resume" ON storage.objects;
DROP POLICY IF EXISTS "upload_own_resume" ON storage.objects;

-- 2. Drop the policies created below first, so re-running the whole
--    migration is safe (genuine idempotency).
DROP POLICY IF EXISTS "rezlens_resume_owner_select" ON storage.objects;
DROP POLICY IF EXISTS "rezlens_resume_owner_insert" ON storage.objects;
DROP POLICY IF EXISTS "rezlens_resume_owner_delete" ON storage.objects;

-- 3. Unified owner-scoped SELECT covering all three conventions.
--    Ownership is checked against the COMPLETE object name.
--    (storage.foldername(name)[2] is NULL for temp/{uid}-file.pdf because
--    foldername() returns only the folder parts — never index into it for
--    single-segment-prefix paths.)
CREATE POLICY "rezlens_resume_owner_select"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'resumes'
  AND auth.uid() IS NOT NULL
  AND (
         name LIKE ((auth.uid())::text || '-%')                       -- {uid}-timestamp-file
      OR name LIKE ('temp/' || (auth.uid())::text || '-%')            -- temp/{uid}-timestamp-file
      OR (split_part(name, '/', 1) = 'resumes'                        -- resumes/{uid}/file
          AND split_part(name, '/', 2) = (auth.uid())::text
          AND array_length(string_to_array(name, '/'), 1) >= 3)
  )
);

-- 4. Owner-scoped INSERT (upload) — covers conventions 1 and 2, which are the
--    only paths an anon/client ever uploads to. Convention 3 is written solely
--    by server-side storage.move(), which uses the service-role key and does
--    not consult this policy.
CREATE POLICY "rezlens_resume_owner_insert"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'resumes'
  AND auth.uid() IS NOT NULL
  AND (
         name LIKE ((auth.uid())::text || '-%')
      OR name LIKE ('temp/' || (auth.uid())::text || '-%')
  )
);

-- 5. Owner-scoped DELETE covering all three conventions (client-side cleanup
--    of uploads/failed imports; confirmed resumes deleted by owner only).
CREATE POLICY "rezlens_resume_owner_delete"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'resumes'
  AND auth.uid() IS NOT NULL
  AND (
         name LIKE ((auth.uid())::text || '-%')
      OR name LIKE ('temp/' || (auth.uid())::text || '-%')
      OR (split_part(name, '/', 1) = 'resumes'
          AND split_part(name, '/', 2) = (auth.uid())::text
          AND array_length(string_to_array(name, '/'), 1) >= 3)
  )
);

-- ----------------------------------------------------------------------------
-- APPLYING: never run this file by hand against production. Review it, commit
-- it, then apply via the Supabase CLI from a terminal authenticated to the
-- project:
--
--   supabase link --project-ref <project-ref>
--   supabase db push
--
-- Verify after applying (expect the three rezlens_resume_owner_* policies and
-- NO broad SELECT/INSERT/DELETE on bucket 'resumes'):
--
--   SELECT polname, polcmd, pg_get_expr(polqual, polrelid)
--   FROM pg_policy WHERE polrelid = 'storage.objects'::regclass;
-- ----------------------------------------------------------------------------
