-- Create cover_letter_drafts table
CREATE TABLE IF NOT EXISTS public.cover_letter_drafts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    latex_code TEXT,
    cover_letter_data JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create index for faster user lookups
CREATE INDEX IF NOT EXISTS idx_cover_letter_drafts_user_id 
ON public.cover_letter_drafts(user_id);

-- Enable Row Level Security
ALTER TABLE public.cover_letter_drafts ENABLE ROW LEVEL SECURITY;

-- Drop existing policy if exists (for idempotency)
DROP POLICY IF EXISTS "Users can only access their own cover letter drafts" ON public.cover_letter_drafts;

-- Create policy to allow users to only see their own cover letters
CREATE POLICY "Users can only access their own cover letter drafts"
ON public.cover_letter_drafts
FOR ALL
USING (auth.uid() = user_id);

-- Grant permissions to authenticated users
GRANT SELECT, INSERT, UPDATE, DELETE ON public.cover_letter_drafts TO authenticated;
