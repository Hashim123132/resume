import { createClient } from '@supabase/supabase-js';

// Service-role client — bypasses RLS and storage policies. Every caller must
// enforce ownership itself (.eq("user_id", ...) / path checks).
const supabaseUrl = process.env.SUPABASE_URL || 'https://jmlicolicejtorgwkjuh.supabase.co';
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!serviceRoleKey) {
  throw new Error(
    'SUPABASE_SERVICE_ROLE_KEY is not set. Refusing to start: this client must never fall back to the anon key.'
  );
}

export const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});
