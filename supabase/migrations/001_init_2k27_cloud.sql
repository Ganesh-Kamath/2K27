-- 2K27 Cloud Schema, Row-Level Security, and Private Media Storage
-- Apply this migration in your Supabase SQL Editor or via Supabase CLI.

-- 1. Unified user_records table
CREATE TABLE IF NOT EXISTS public.user_records (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  table_name text NOT NULL,
  record_id text NOT NULL,
  payload jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz NULL,
  PRIMARY KEY (user_id, table_name, record_id)
);

CREATE INDEX IF NOT EXISTS idx_user_records_user_updated
  ON public.user_records (user_id, updated_at);

-- 2. Enable strict Row-Level Security
ALTER TABLE public.user_records ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can select own records" ON public.user_records;
CREATE POLICY "Users can select own records"
  ON public.user_records
  FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own records" ON public.user_records;
CREATE POLICY "Users can insert own records"
  ON public.user_records
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own records" ON public.user_records;
CREATE POLICY "Users can update own records"
  ON public.user_records
  FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own records" ON public.user_records;
CREATE POLICY "Users can delete own records"
  ON public.user_records
  FOR DELETE
  USING (auth.uid() = user_id);

-- 3. Private Media Storage Bucket & Policies
INSERT INTO storage.buckets (id, name, public)
VALUES ('user-media', 'user-media', false)
ON CONFLICT (id) DO UPDATE SET public = false;

DROP POLICY IF EXISTS "Users can view own media" ON storage.objects;
CREATE POLICY "Users can view own media"
  ON storage.objects
  FOR SELECT
  USING (
    bucket_id = 'user-media'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "Users can upload own media" ON storage.objects;
CREATE POLICY "Users can upload own media"
  ON storage.objects
  FOR INSERT
  WITH CHECK (
    bucket_id = 'user-media'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "Users can update own media" ON storage.objects;
CREATE POLICY "Users can update own media"
  ON storage.objects
  FOR UPDATE
  USING (
    bucket_id = 'user-media'
    AND (storage.foldername(name))[1] = auth.uid()::text
  )
  WITH CHECK (
    bucket_id = 'user-media'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "Users can delete own media" ON storage.objects;
CREATE POLICY "Users can delete own media"
  ON storage.objects
  FOR DELETE
  USING (
    bucket_id = 'user-media'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );
