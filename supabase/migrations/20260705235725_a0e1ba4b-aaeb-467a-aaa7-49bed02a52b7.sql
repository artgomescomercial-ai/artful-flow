
-- Daily log per date
CREATE TABLE public.daily_logs (
  date DATE PRIMARY KEY,
  morning_writing TEXT NOT NULL DEFAULT '',
  day_reflection TEXT NOT NULL DEFAULT '',
  gratitude TEXT NOT NULL DEFAULT '',
  energy_rating INT,
  closed BOOLEAN NOT NULL DEFAULT false,
  ritual_done BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.daily_logs TO anon, authenticated;
GRANT ALL ON public.daily_logs TO service_role;
ALTER TABLE public.daily_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public full access daily_logs" ON public.daily_logs FOR ALL USING (true) WITH CHECK (true);

CREATE TABLE public.daily_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  date DATE NOT NULL,
  text TEXT NOT NULL,
  done BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX daily_tasks_date_idx ON public.daily_tasks(date);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.daily_tasks TO anon, authenticated;
GRANT ALL ON public.daily_tasks TO service_role;
ALTER TABLE public.daily_tasks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public full access daily_tasks" ON public.daily_tasks FOR ALL USING (true) WITH CHECK (true);

CREATE TABLE public.habit_logs (
  date DATE NOT NULL,
  habit_key TEXT NOT NULL,
  done BOOLEAN NOT NULL DEFAULT false,
  PRIMARY KEY (date, habit_key)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.habit_logs TO anon, authenticated;
GRANT ALL ON public.habit_logs TO service_role;
ALTER TABLE public.habit_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public full access habit_logs" ON public.habit_logs FOR ALL USING (true) WITH CHECK (true);

CREATE TABLE public.alter_ego_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  date DATE NOT NULL,
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX alter_ego_date_idx ON public.alter_ego_messages(date DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.alter_ego_messages TO anon, authenticated;
GRANT ALL ON public.alter_ego_messages TO service_role;
ALTER TABLE public.alter_ego_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public full access alter_ego" ON public.alter_ego_messages FOR ALL USING (true) WITH CHECK (true);

CREATE TABLE public.knowledge_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category TEXT NOT NULL CHECK (category IN ('fe','cocriacao')),
  source TEXT,
  title TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.knowledge_entries TO anon, authenticated;
GRANT ALL ON public.knowledge_entries TO service_role;
ALTER TABLE public.knowledge_entries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public full access knowledge" ON public.knowledge_entries FOR ALL USING (true) WITH CHECK (true);

CREATE TABLE public.plan_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_key TEXT NOT NULL,
  order_index INT NOT NULL,
  text TEXT NOT NULL,
  done BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX plan_items_key_idx ON public.plan_items(plan_key, order_index);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.plan_items TO anon, authenticated;
GRANT ALL ON public.plan_items TO service_role;
ALTER TABLE public.plan_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public full access plan_items" ON public.plan_items FOR ALL USING (true) WITH CHECK (true);
