CREATE TABLE IF NOT EXISTS signup_attempts (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  ip_address TEXT NOT NULL,
  user_agent TEXT,
  email TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  successful BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE INDEX IF NOT EXISTS idx_signup_attempts_ip_created
  ON signup_attempts(ip_address, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_signup_attempts_ip_successful
  ON signup_attempts(ip_address, successful, created_at DESC);
