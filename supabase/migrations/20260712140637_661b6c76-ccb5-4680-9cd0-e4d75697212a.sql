
CREATE TABLE public.scanned_products (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  barcode text NOT NULL UNIQUE,
  name text,
  brand text,
  serving_g numeric,
  kcal_100g numeric,
  protein_100g numeric,
  fat_100g numeric,
  carb_100g numeric,
  fiber_100g numeric,
  sodium_100g numeric,
  image_url text,
  nutriscore text,
  ingredients text,
  raw_data jsonb,
  cached_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.scanned_products TO anon, authenticated;
GRANT ALL ON public.scanned_products TO service_role;

ALTER TABLE public.scanned_products ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public full access scanned_products"
  ON public.scanned_products
  FOR ALL
  TO public
  USING (true)
  WITH CHECK (true);
