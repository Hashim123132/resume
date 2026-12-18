-- Migration: Add socials field to existing resume drafts
-- Note: This is optional since resume_data is jsonb and flexible
-- The socials field will be automatically added when users save their drafts

-- Option 1: Update existing records to have an empty socials array
-- (Only if you want existing drafts to show the socials field immediately)
UPDATE resume_drafts
SET resume_data = jsonb_set(
    resume_data,
    '{personalDetails,socials}',
    '[]'::jsonb,
    true
)
WHERE resume_data->'personalDetails' IS NOT NULL
  AND resume_data->'personalDetails'->'socials' IS NULL;

-- Option 2: If you have a updated_at trigger, you may want to prevent it from firing
-- Uncomment if needed:
-- ALTER TABLE resume_drafts DISABLE TRIGGER IF EXISTS update_resume_drafts_updated_at;
-- [run the update above]
-- ALTER TABLE resume_drafts ENABLE TRIGGER IF EXISTS update_resume_drafts_updated_at;

-- Verify the migration
SELECT 
    id,
    resume_data->'personalDetails'->>'fullName' as full_name,
    resume_data->'personalDetails'->'socials' as socials
FROM resume_drafts
LIMIT 5;
