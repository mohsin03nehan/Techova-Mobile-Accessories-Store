
-- ROLES
CREATE TYPE public.app_role AS ENUM ('admin', 'customer');

CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role app_role NOT NULL DEFAULT 'customer',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;

CREATE POLICY "users view own roles" ON public.user_roles FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "admins view all roles" ON public.user_roles FOR SELECT USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admins manage roles" ON public.user_roles FOR ALL USING (public.has_role(auth.uid(), 'admin'));

-- PROFILES
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT,
  phone TEXT,
  address TEXT,
  city TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own profile select" ON public.profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "own profile upsert" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);
CREATE POLICY "own profile update" ON public.profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "admins view all profiles" ON public.profiles FOR SELECT USING (public.has_role(auth.uid(), 'admin'));

-- Auto-create profile + customer role on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE PLPGSQL SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name) VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'full_name', ''));
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'customer');
  RETURN NEW;
END;
$$;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- updated_at helper
CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS TRIGGER LANGUAGE PLPGSQL AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

CREATE TRIGGER profiles_touch BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- CATEGORIES
CREATE TABLE public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "categories public read" ON public.categories FOR SELECT USING (true);
CREATE POLICY "categories admin write" ON public.categories FOR ALL USING (public.has_role(auth.uid(), 'admin'));

-- PHONE BRANDS / MODELS
CREATE TABLE public.phone_brands (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE public.phone_models (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  brand_id UUID NOT NULL REFERENCES public.phone_brands(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (brand_id, name)
);
CREATE INDEX idx_phone_models_brand ON public.phone_models(brand_id);
ALTER TABLE public.phone_brands ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.phone_models ENABLE ROW LEVEL SECURITY;
CREATE POLICY "brands public read" ON public.phone_brands FOR SELECT USING (true);
CREATE POLICY "brands admin write" ON public.phone_brands FOR ALL USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "models public read" ON public.phone_models FOR SELECT USING (true);
CREATE POLICY "models admin write" ON public.phone_models FOR ALL USING (public.has_role(auth.uid(), 'admin'));

-- PRODUCTS
CREATE TABLE public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT,
  price NUMERIC(10,2) NOT NULL CHECK (price >= 0),
  stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
  brand TEXT,
  image_url TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_products_category ON public.products(category_id);
CREATE INDEX idx_products_active ON public.products(is_active);
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
CREATE POLICY "products public read" ON public.products FOR SELECT USING (true);
CREATE POLICY "products admin write" ON public.products FOR ALL USING (public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER products_touch BEFORE UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- COMPATIBILITY
CREATE TABLE public.product_compatibility (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  model_id UUID NOT NULL REFERENCES public.phone_models(id) ON DELETE CASCADE,
  UNIQUE (product_id, model_id)
);
CREATE INDEX idx_compat_model ON public.product_compatibility(model_id);
CREATE INDEX idx_compat_product ON public.product_compatibility(product_id);
ALTER TABLE public.product_compatibility ENABLE ROW LEVEL SECURITY;
CREATE POLICY "compat public read" ON public.product_compatibility FOR SELECT USING (true);
CREATE POLICY "compat admin write" ON public.product_compatibility FOR ALL USING (public.has_role(auth.uid(), 'admin'));

-- CART
CREATE TABLE public.cart_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, product_id)
);
CREATE INDEX idx_cart_user ON public.cart_items(user_id);
ALTER TABLE public.cart_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own cart all" ON public.cart_items FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- ORDERS
CREATE TYPE public.order_status AS ENUM ('pending', 'processing', 'shipped', 'delivered', 'cancelled');

CREATE TABLE public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status order_status NOT NULL DEFAULT 'pending',
  total_amount NUMERIC(10,2) NOT NULL CHECK (total_amount >= 0),
  shipping_name TEXT NOT NULL,
  shipping_phone TEXT NOT NULL,
  shipping_address TEXT NOT NULL,
  shipping_city TEXT NOT NULL,
  payment_method TEXT NOT NULL DEFAULT 'cod',
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_orders_user ON public.orders(user_id);
CREATE INDEX idx_orders_status ON public.orders(status);
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own orders read" ON public.orders FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "own orders create" ON public.orders FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "admins read all orders" ON public.orders FOR SELECT USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admins update orders" ON public.orders FOR UPDATE USING (public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER orders_touch BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
  product_name TEXT NOT NULL,
  unit_price NUMERIC(10,2) NOT NULL CHECK (unit_price >= 0),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_order_items_order ON public.order_items(order_id);
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own order items read" ON public.order_items FOR SELECT
  USING (EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.user_id = auth.uid()));
CREATE POLICY "own order items create" ON public.order_items FOR INSERT
  WITH CHECK (EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.user_id = auth.uid()));
CREATE POLICY "admins read all order items" ON public.order_items FOR SELECT USING (public.has_role(auth.uid(), 'admin'));

-- Seed data
INSERT INTO public.categories (name, slug, description) VALUES
  ('Earbuds', 'earbuds', 'Wireless and wired earbuds'),
  ('Chargers', 'chargers', 'Fast chargers and adapters'),
  ('Power Banks', 'power-banks', 'Portable power solutions'),
  ('Phone Covers', 'phone-covers', 'Protective cases'),
  ('Handsfree', 'handsfree', 'Wired handsfree headsets'),
  ('Cables', 'cables', 'USB and lightning cables');

INSERT INTO public.phone_brands (name) VALUES ('Apple'), ('Samsung'), ('Xiaomi'), ('OnePlus'), ('Google');

INSERT INTO public.phone_models (brand_id, name)
SELECT id, m FROM public.phone_brands, UNNEST(ARRAY['Model A','Model B','Model C']) AS m
WHERE name = 'Apple';

INSERT INTO public.phone_models (brand_id, name)
SELECT b.id, m FROM public.phone_brands b,
  UNNEST(ARRAY['iPhone 15 Pro','iPhone 15','iPhone 14','iPhone 13']) AS m
WHERE b.name = 'Apple' AND NOT EXISTS (SELECT 1 FROM public.phone_models pm WHERE pm.brand_id = b.id AND pm.name = m);

INSERT INTO public.phone_models (brand_id, name)
SELECT b.id, m FROM public.phone_brands b,
  UNNEST(ARRAY['Galaxy S24 Ultra','Galaxy S24','Galaxy A55','Galaxy Z Fold 5']) AS m
WHERE b.name = 'Samsung';

INSERT INTO public.phone_models (brand_id, name)
SELECT b.id, m FROM public.phone_brands b,
  UNNEST(ARRAY['Redmi Note 13','13 Pro','Mi 14']) AS m
WHERE b.name = 'Xiaomi';

INSERT INTO public.phone_models (brand_id, name)
SELECT b.id, m FROM public.phone_brands b,
  UNNEST(ARRAY['12 Pro','12','Nord 4']) AS m
WHERE b.name = 'OnePlus';

INSERT INTO public.phone_models (brand_id, name)
SELECT b.id, m FROM public.phone_brands b,
  UNNEST(ARRAY['Pixel 9 Pro','Pixel 9','Pixel 8a']) AS m
WHERE b.name = 'Google';

-- Sample products
INSERT INTO public.products (name, slug, description, price, stock, category_id, brand, image_url)
SELECT
  p.name, p.slug, p.description, p.price, p.stock,
  (SELECT id FROM public.categories WHERE slug = p.cat),
  p.brand, p.image_url
FROM (VALUES
  ('Techova Pulse Pro Earbuds','pulse-pro-earbuds','Active noise cancelling true wireless earbuds with 36h battery.', 89.00, 50, 'earbuds', 'Techova', null),
  ('Techova Pulse Lite Earbuds','pulse-lite-earbuds','Lightweight wireless earbuds with crystal-clear sound.', 39.00, 80, 'earbuds', 'Techova', null),
  ('Volt 65W GaN Charger','volt-65w-gan','Compact 65W GaN charger with USB-C PD fast charging.', 49.00, 120, 'chargers', 'Techova', null),
  ('Volt 20W USB-C Adapter','volt-20w-adapter','Reliable 20W fast adapter for daily charging.', 19.00, 200, 'chargers', 'Techova', null),
  ('Power Vault 20K','power-vault-20k','20,000mAh power bank with dual USB-C PD.', 59.00, 65, 'power-banks', 'Techova', null),
  ('Power Vault 10K Slim','power-vault-10k','Slim 10,000mAh power bank, fits any pocket.', 29.00, 90, 'power-banks', 'Techova', null),
  ('ArmorFlex Clear Case','armorflex-clear-case','Crystal clear shockproof case with raised lips.', 14.00, 300, 'phone-covers', 'Techova', null),
  ('ArmorFlex Leather Case','armorflex-leather-case','Premium vegan leather case with magnetic ring.', 24.00, 150, 'phone-covers', 'Techova', null),
  ('SoundWire Handsfree','soundwire-handsfree','In-ear wired handsfree with mic and remote.', 12.00, 220, 'handsfree', 'Techova', null),
  ('CoreLink USB-C to USB-C Cable 2m','corelink-cc-2m','Braided 100W USB-C cable, 2 meters.', 9.00, 400, 'cables', 'Techova', null),
  ('CoreLink Lightning Cable 1m','corelink-lightning-1m','MFi lightning cable, 1 meter.', 11.00, 350, 'cables', 'Techova', null)
) AS p(name, slug, description, price, stock, cat, brand, image_url);
