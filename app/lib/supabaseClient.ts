import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://jmlicolicejtorgwkjuh.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImptbGljb2xpY2VqdG9yZ3dranVoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTU1MzQ1NzAsImV4cCI6MjA3MTExMDU3MH0.E9F1MXwkSZ-ZTMfvYqGy7BA-1FoxVCK3eTX0hqMWRC0';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
