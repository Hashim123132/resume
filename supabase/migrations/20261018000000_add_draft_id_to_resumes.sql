-- Migration: Link ATS analysis records to their originating Resume Builder draft
-- Additive only: adds one nullable column to `resumes`, a guarded foreign key,
-- and a supporting index. It does NOT modify, drop, or rewrite any existing
-- column, row, table, or RLS policy.
--
-- Run the pre-checks below in the Supabase SQL editor BEFORE applying this file.
-- Apply via SQL editor or `supabase db push` before deploying code that writes
-- `draft_id` from the builder-initiated analysis flow.
--
-- ── Pre-check (read-only) ──────────────────────────────────────────────────
-- 1. resume_drafts.id type (expect: uuid)
-- SELECT table_name, column_name, data_type
-- FROM information_schema.columns
-- WHERE table_name = 'resume_drafts' AND column_name = 'id';
--
-- 2. RLS state of the two tables (informational; this migration does not change it)
-- SELECT c.relname, c.relrowsecurity
-- FROM pg_class c
-- WHERE c.relname IN ('resumes', 'resume_drafts');
--
-- 3. Existing constraints on resumes (expect none referencing draft_id)
-- SELECT conname, pg_get_constraintdef(oid)
-- FROM pg_constraint
-- WHERE conrelid = 'public.resumes'::regclass;
--
-- ── Semantics ──────────────────────────────────────────────────────────────
-- draft_id is nullable: external PDF uploads, legacy analyses, and anonymous
-- flows keep NULL and fall back to PDF-import on "Improve in Builder".
-- ON DELETE SET NULL: deleting a draft never deletes the analysis; Improve
-- then offers the analyzed-PDF import instead.

ALTER TABLE public.resumes ADD COLUMN IF NOT EXISTS draft_id uuid;

-- Add the foreign key only if resume_drafts.id is uuid (the base table was
-- created outside this repo) and the constraint does not already exist.
DO $$
BEGIN
  IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'resume_drafts'
          AND column_name = 'id'
          AND data_type = 'uuid'
      )
      AND NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'public.resumes'::regclass
          AND conname = 'resumes_draft_id_fkey'
      ) THEN
    ALTER TABLE public.resumes
      ADD CONSTRAINT resumes_draft_id_fkey
      FOREIGN KEY (draft_id)
      REFERENCES public.resume_drafts(id)
      ON DELETE SET NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_resumes_draft_id ON public.resumes(draft_id);

-- Post-apply verification (read-only):
-- SELECT column_name, data_type, is_nullable
-- FROM information_schema.columns
-- WHERE table_name = 'resumes' AND column_name = 'draft_id';
-- SELECT conname FROM pg_constraint WHERE conrelid = 'public.resumes'::regclass;
