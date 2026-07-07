
CREATE TABLE public.food_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  date date NOT NULL,
  meal_type text NOT NULL,
  food_name text NOT NULL,
  quantity numeric,
  unit text DEFAULT 'g',
  kcal numeric NOT NULL DEFAULT 0,
  protein_g numeric NOT NULL DEFAULT 0,
  fat_g numeric NOT NULL DEFAULT 0,
  carb_g numeric NOT NULL DEFAULT 0,
  note text,
  logged_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.food_log TO anon, authenticated;
GRANT ALL ON public.food_log TO service_role;
ALTER TABLE public.food_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public full access food_log" ON public.food_log FOR ALL USING (true) WITH CHECK (true);
CREATE INDEX food_log_date_idx ON public.food_log (date);

CREATE TABLE public.pantry (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  category text NOT NULL,
  quantity numeric NOT NULL DEFAULT 0,
  unit text NOT NULL DEFAULT 'un',
  available boolean NOT NULL DEFAULT true,
  low_threshold numeric,
  expiry_date date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.pantry TO anon, authenticated;
GRANT ALL ON public.pantry TO service_role;
ALTER TABLE public.pantry ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public full access pantry" ON public.pantry FOR ALL USING (true) WITH CHECK (true);

CREATE OR REPLACE FUNCTION public.pantry_touch_updated_at() RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER pantry_updated_at
BEFORE UPDATE ON public.pantry
FOR EACH ROW EXECUTE FUNCTION public.pantry_touch_updated_at();
