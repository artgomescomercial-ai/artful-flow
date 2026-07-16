
ALTER TABLE public.daily_tasks
  ADD COLUMN IF NOT EXISTS rolled_over boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS original_date date,
  ADD COLUMN IF NOT EXISTS rollover_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'ativa',
  ADD COLUMN IF NOT EXISTS categoria text,
  ADD COLUMN IF NOT EXISTS estimativa_min integer,
  ADD COLUMN IF NOT EXISTS prioridade text NOT NULL DEFAULT 'media',
  ADD COLUMN IF NOT EXISTS suggested_by_art boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS public.daily_rollover_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  date date UNIQUE NOT NULL,
  executed_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.daily_rollover_log TO anon, authenticated;
GRANT ALL ON public.daily_rollover_log TO service_role;

ALTER TABLE public.daily_rollover_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public full access daily_rollover_log"
  ON public.daily_rollover_log FOR ALL
  USING (true) WITH CHECK (true);
