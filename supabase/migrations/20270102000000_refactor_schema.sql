-- CarbsFit Refactor Migration: Meal planning, food diary editing, weight logs,
-- immutable XP ledger, chat deletion, profile preferences, and stricter RLS.
-- Safe and idempotent: preserves all existing user data.

-- 1. Profile preference & safety columns
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS water_goal_l NUMERIC,
  ADD COLUMN IF NOT EXISTS notifications_enabled BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS avatar_url TEXT;

-- Default new profiles to the light pastel design system (existing rows untouched).
ALTER TABLE public.profiles ALTER COLUMN theme SET DEFAULT 'light';

-- Additional safety bounds (NOT VALID leaves legacy rows intact).
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'profiles_health_bounds') THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_health_bounds CHECK (
        (age IS NULL OR age BETWEEN 13 AND 120)
        AND (height_cm IS NULL OR height_cm BETWEEN 90 AND 250)
        AND (weight_kg IS NULL OR weight_kg BETWEEN 25 AND 300)
        AND (target_weight_kg IS NULL OR target_weight_kg BETWEEN 25 AND 300)
        AND (water_goal_l IS NULL OR water_goal_l BETWEEN 1 AND 8)
        AND (height_unit IS NULL OR height_unit IN ('cm', 'ft'))
        AND (weight_unit IS NULL OR weight_unit IN ('kg', 'lbs'))
        AND (theme IS NULL OR theme IN ('light', 'dark'))
        AND (avatar_url IS NULL OR char_length(avatar_url) <= 500)
      ) NOT VALID;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'profiles' AND policyname = 'Users can delete own profile'
  ) THEN
    CREATE POLICY "Users can delete own profile" ON public.profiles
      FOR DELETE TO authenticated USING (auth.uid() = id);
  END IF;
END $$;
GRANT DELETE ON public.profiles TO authenticated;

-- 2. Recipes catalog (curated + optional user-saved AI/custom recipes)
CREATE TABLE IF NOT EXISTS public.recipes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE,
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
  description TEXT CHECK (description IS NULL OR char_length(description) <= 400),
  meal_type TEXT NOT NULL CHECK (meal_type IN ('breakfast', 'lunch', 'dinner', 'snack')),
  image_url TEXT CHECK (image_url IS NULL OR char_length(image_url) <= 500),
  calories INT NOT NULL CHECK (calories BETWEEN 0 AND 3000),
  protein INT NOT NULL CHECK (protein BETWEEN 0 AND 300),
  carbs INT NOT NULL CHECK (carbs BETWEEN 0 AND 500),
  fat INT NOT NULL CHECK (fat BETWEEN 0 AND 200),
  fiber INT NOT NULL DEFAULT 0 CHECK (fiber BETWEEN 0 AND 100),
  prep_time_min INT NOT NULL DEFAULT 15 CHECK (prep_time_min BETWEEN 1 AND 240),
  servings_default NUMERIC NOT NULL DEFAULT 1 CHECK (servings_default > 0 AND servings_default <= 20),
  serving_unit TEXT NOT NULL DEFAULT 'serving' CHECK (char_length(serving_unit) <= 40),
  ingredients JSONB NOT NULL DEFAULT '[]'::jsonb,
  instructions JSONB NOT NULL DEFAULT '[]'::jsonb,
  dietary_tags TEXT[] NOT NULL DEFAULT '{}',
  is_ai_estimate BOOLEAN NOT NULL DEFAULT false,
  is_curated BOOLEAN NOT NULL DEFAULT false,
  created_by UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS recipes_meal_type_idx ON public.recipes (meal_type);
ALTER TABLE public.recipes ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'recipes' AND policyname = 'recipes_select') THEN
    CREATE POLICY recipes_select ON public.recipes
      FOR SELECT TO authenticated USING (is_curated = true OR created_by = auth.uid());
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'recipes' AND policyname = 'recipes_insert_own') THEN
    CREATE POLICY recipes_insert_own ON public.recipes
      FOR INSERT TO authenticated WITH CHECK (is_curated = false AND created_by = auth.uid());
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'recipes' AND policyname = 'recipes_update_own') THEN
    CREATE POLICY recipes_update_own ON public.recipes
      FOR UPDATE TO authenticated USING (created_by = auth.uid()) WITH CHECK (created_by = auth.uid() AND is_curated = false);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'recipes' AND policyname = 'recipes_delete_own') THEN
    CREATE POLICY recipes_delete_own ON public.recipes
      FOR DELETE TO authenticated USING (created_by = auth.uid());
  END IF;
END $$;

REVOKE ALL ON public.recipes FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.recipes TO authenticated;

-- 3. Upgrade meals table for full Food Diary support
ALTER TABLE public.meals
  ADD COLUMN IF NOT EXISTS meal_type TEXT NOT NULL DEFAULT 'snack',
  ADD COLUMN IF NOT EXISTS servings NUMERIC NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS image_url TEXT,
  ADD COLUMN IF NOT EXISTS recipe_id UUID REFERENCES public.recipes(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS is_ai_estimate BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS notes TEXT;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'meals_meal_type_check') THEN
    ALTER TABLE public.meals ADD CONSTRAINT meals_meal_type_check CHECK (meal_type IN ('breakfast', 'lunch', 'dinner', 'snack'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'meals_servings_check') THEN
    ALTER TABLE public.meals ADD CONSTRAINT meals_servings_check CHECK (servings > 0 AND servings <= 20);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'meals_image_url_check') THEN
    ALTER TABLE public.meals ADD CONSTRAINT meals_image_url_check CHECK (image_url IS NULL OR char_length(image_url) <= 500);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'meals_notes_check') THEN
    ALTER TABLE public.meals ADD CONSTRAINT meals_notes_check CHECK (notes IS NULL OR char_length(notes) <= 400);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS meals_user_day_type_idx ON public.meals (user_id, day, meal_type);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'meals' AND policyname = 'own_update') THEN
    CREATE POLICY own_update ON public.meals
      FOR UPDATE TO authenticated
      USING (auth.uid() = user_id)
      WITH CHECK (auth.uid() = user_id AND day BETWEEN current_date - 7 AND current_date + 1);
  END IF;
END $$;
GRANT UPDATE ON public.meals TO authenticated;

-- 4. Meal plan entries
CREATE TABLE IF NOT EXISTS public.meal_plan_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  day DATE NOT NULL,
  meal_type TEXT NOT NULL CHECK (meal_type IN ('breakfast', 'lunch', 'dinner', 'snack')),
  recipe_id UUID NOT NULL REFERENCES public.recipes(id) ON DELETE CASCADE,
  servings NUMERIC NOT NULL DEFAULT 1 CHECK (servings > 0 AND servings <= 20),
  logged_meal_id UUID REFERENCES public.meals(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS meal_plan_entries_user_day_idx ON public.meal_plan_entries (user_id, day);
ALTER TABLE public.meal_plan_entries ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'meal_plan_entries' AND policyname = 'own_select') THEN
    CREATE POLICY own_select ON public.meal_plan_entries FOR SELECT TO authenticated USING (auth.uid() = user_id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'meal_plan_entries' AND policyname = 'own_insert') THEN
    CREATE POLICY own_insert ON public.meal_plan_entries FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id AND day BETWEEN current_date - 7 AND current_date + 14);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'meal_plan_entries' AND policyname = 'own_update') THEN
    CREATE POLICY own_update ON public.meal_plan_entries FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id AND day BETWEEN current_date - 7 AND current_date + 14);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'meal_plan_entries' AND policyname = 'own_delete') THEN
    CREATE POLICY own_delete ON public.meal_plan_entries FOR DELETE TO authenticated USING (auth.uid() = user_id);
  END IF;
END $$;

REVOKE ALL ON public.meal_plan_entries FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.meal_plan_entries TO authenticated;

-- 5. Weight check-in logs for Progress screen
CREATE TABLE IF NOT EXISTS public.weight_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  day DATE NOT NULL,
  weight_kg NUMERIC NOT NULL CHECK (weight_kg BETWEEN 25 AND 300),
  note TEXT CHECK (note IS NULL OR char_length(note) <= 200),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, day)
);

CREATE INDEX IF NOT EXISTS weight_logs_user_day_idx ON public.weight_logs (user_id, day DESC);
ALTER TABLE public.weight_logs ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'weight_logs' AND policyname = 'own_select') THEN
    CREATE POLICY own_select ON public.weight_logs FOR SELECT TO authenticated USING (auth.uid() = user_id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'weight_logs' AND policyname = 'own_insert') THEN
    CREATE POLICY own_insert ON public.weight_logs FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id AND day BETWEEN current_date - 30 AND current_date + 1);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'weight_logs' AND policyname = 'own_update') THEN
    CREATE POLICY own_update ON public.weight_logs FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id AND day BETWEEN current_date - 30 AND current_date + 1);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'weight_logs' AND policyname = 'own_delete') THEN
    CREATE POLICY own_delete ON public.weight_logs FOR DELETE TO authenticated USING (auth.uid() = user_id);
  END IF;
END $$;

REVOKE ALL ON public.weight_logs FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.weight_logs TO authenticated;

-- 6. Allow deleting own chat messages (for clearing/deleting conversations)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'chat_messages' AND policyname = 'own_delete') THEN
    CREATE POLICY own_delete ON public.chat_messages
      FOR DELETE TO authenticated USING (auth.uid() = user_id);
  END IF;
END $$;
GRANT DELETE ON public.chat_messages TO authenticated;

-- 7. Tighten workout_plans UPDATE date range
DROP POLICY IF EXISTS own_update ON public.workout_plans;
CREATE POLICY own_update ON public.workout_plans FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id AND day BETWEEN current_date - 1 AND current_date + 1);

-- 8. Expand daily_totals view to include fat and fiber
DROP VIEW IF EXISTS public.daily_totals;
CREATE VIEW public.daily_totals WITH (security_invoker = true) AS
SELECT user_id, day,
  SUM(calories)::int AS calories,
  SUM(carbs)::int AS carbs,
  SUM(protein)::int AS protein,
  SUM(fat)::int AS fat,
  SUM(fiber)::int AS fiber,
  SUM(water)::float AS water,
  SUM(steps)::int AS steps,
  SUM(workout)::int AS workout,
  SUM(meals)::int AS meals
FROM (
  SELECT user_id, day, calories, carbs, protein, fat, fiber, 0::float AS water, 0 AS steps, 0 AS workout, 1 AS meals
  FROM public.meals
  UNION ALL
  SELECT user_id, day, 0, 0, 0, 0, 0,
    CASE WHEN kind = 'water' THEN amount ELSE 0 END,
    CASE WHEN kind = 'steps' THEN amount ELSE 0 END,
    CASE WHEN kind = 'workout' THEN amount ELSE 0 END,
    0
  FROM public.activity_logs
) x
GROUP BY user_id, day;

REVOKE ALL ON public.daily_totals FROM anon, authenticated;
GRANT SELECT ON public.daily_totals TO authenticated;

-- 9. Transaction-safe, immutable XP ledger (prevents target-edit retro-drift & reward farming)
CREATE TABLE IF NOT EXISTS public.xp_ledger (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  day DATE NOT NULL,
  event_key TEXT NOT NULL CHECK (char_length(event_key) BETWEEN 1 AND 80),
  amount INT NOT NULL CHECK (amount > 0 AND amount <= 500),
  label TEXT NOT NULL CHECK (char_length(label) BETWEEN 1 AND 120),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, day, event_key)
);

CREATE INDEX IF NOT EXISTS xp_ledger_user_day_idx ON public.xp_ledger (user_id, day DESC);
ALTER TABLE public.xp_ledger ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'xp_ledger' AND policyname = 'own_select') THEN
    CREATE POLICY own_select ON public.xp_ledger
      FOR SELECT TO authenticated USING (auth.uid() = user_id);
  END IF;
END $$;

-- Only SECURITY DEFINER RPC below may write to xp_ledger.
REVOKE ALL ON public.xp_ledger FROM anon, authenticated;
GRANT SELECT ON public.xp_ledger TO authenticated;

CREATE OR REPLACE FUNCTION public.sync_daily_xp(p_day DATE DEFAULT current_date)
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_prof public.profiles%ROWTYPE;
  v_water_target NUMERIC := 2.3;
  v_workout_target INT := 30;
  v_carbs_target INT := 200;
  v_bmr NUMERIC;
  v_tdee NUMERIC;
  v_mult NUMERIC := 1.5;
  v_cal NUMERIC;
  v_level TEXT;
  v_goal TEXT;
  v_meals INT := 0;
  v_carbs INT := 0;
  v_water NUMERIC := 0;
  v_steps INT := 0;
  v_workout INT := 0;
  v_i INT;
  v_total INT := 0;
BEGIN
  IF v_uid IS NULL THEN RETURN 0; END IF;
  IF p_day IS NULL OR p_day < current_date - 7 OR p_day > current_date THEN RETURN 0; END IF;

  PERFORM pg_advisory_xact_lock(hashtext('xp:' || v_uid::text));

  SELECT * INTO v_prof FROM public.profiles WHERE id = v_uid;
  IF FOUND THEN
    v_level := lower(coalesce(v_prof.activity_level, 'moderate'));
    v_goal := lower(coalesce(v_prof.primary_goal, ''));
    v_mult := CASE
      WHEN v_level LIKE '%very%' OR v_level = 'active' THEN 1.725
      WHEN v_level LIKE '%moderate%' THEN 1.55
      WHEN v_level LIKE '%light%' THEN 1.375
      WHEN v_level LIKE '%beginner%' THEN 1.3
      ELSE 1.2
    END;
    v_bmr := 10 * coalesce(v_prof.weight_kg, 70)
           + 6.25 * coalesce(v_prof.height_cm, 170)
           - 5 * coalesce(v_prof.age, 28)
           + CASE WHEN lower(coalesce(v_prof.gender, '')) LIKE 'f%' THEN -161 ELSE 5 END;
    v_tdee := v_bmr * v_mult;
    v_cal := CASE
      WHEN v_goal LIKE '%lose%' OR v_goal LIKE '%fat%' THEN GREATEST(CASE WHEN lower(coalesce(v_prof.gender, '')) LIKE 'f%' THEN 1200 ELSE 1500 END, v_tdee - 400)
      WHEN v_goal LIKE '%gain%' OR v_goal LIKE '%muscle%' OR v_goal LIKE '%bulk%' THEN v_tdee + 300
      ELSE v_tdee
    END;
    v_carbs_target := GREATEST(120, round((v_cal * 0.45) / 4)::int);
    v_water_target := GREATEST(2.0, LEAST(4.0, coalesce(v_prof.water_goal_l, round((coalesce(v_prof.weight_kg, 70) * 0.033)::numeric, 1))));
    v_workout_target := CASE
      WHEN v_level LIKE '%very%' OR v_level = 'active' THEN 45
      WHEN v_level LIKE '%moderate%' THEN 35
      WHEN v_level LIKE '%light%' THEN 25
      ELSE 20
    END;
  END IF;

  SELECT count(*)::int, coalesce(sum(carbs), 0)::int
    INTO v_meals, v_carbs
    FROM public.meals WHERE user_id = v_uid AND day = p_day;

  SELECT coalesce(sum(CASE WHEN kind = 'water' THEN amount ELSE 0 END), 0)::numeric,
         coalesce(sum(CASE WHEN kind = 'steps' THEN amount ELSE 0 END), 0)::int,
         coalesce(sum(CASE WHEN kind = 'workout' THEN amount ELSE 0 END), 0)::int
    INTO v_water, v_steps, v_workout
    FROM public.activity_logs WHERE user_id = v_uid AND day = p_day;

  -- Per-meal logging XP (capped at 5 meals/day, idempotent per ordinal slot)
  FOR v_i IN 1..LEAST(v_meals, 5) LOOP
    INSERT INTO public.xp_ledger (user_id, day, event_key, amount, label)
    VALUES (v_uid, p_day, 'meal:' || v_i, 10, 'Logged meal #' || v_i)
    ON CONFLICT (user_id, day, event_key) DO NOTHING;
  END LOOP;

  -- Workout minutes XP (5 XP per 5-minute block, capped at 120 min = 24 blocks/day)
  FOR v_i IN 1..LEAST(floor(v_workout / 5)::int, 24) LOOP
    INSERT INTO public.xp_ledger (user_id, day, event_key, amount, label)
    VALUES (v_uid, p_day, 'workout_5m:' || v_i, 25, 'Completed 5 min workout block')
    ON CONFLICT (user_id, day, event_key) DO NOTHING;
  END LOOP;

  -- Daily quest rewards (idempotent once earned)
  IF v_water >= v_water_target THEN
    INSERT INTO public.xp_ledger (user_id, day, event_key, amount, label)
    VALUES (v_uid, p_day, 'quest:water', 25, 'Daily hydration goal met')
    ON CONFLICT (user_id, day, event_key) DO NOTHING;
  END IF;

  IF v_steps >= 8000 THEN
    INSERT INTO public.xp_ledger (user_id, day, event_key, amount, label)
    VALUES (v_uid, p_day, 'quest:steps', 50, 'Daily step goal met')
    ON CONFLICT (user_id, day, event_key) DO NOTHING;
  END IF;

  IF v_workout >= v_workout_target THEN
    INSERT INTO public.xp_ledger (user_id, day, event_key, amount, label)
    VALUES (v_uid, p_day, 'quest:workout', 75, 'Daily workout goal met')
    ON CONFLICT (user_id, day, event_key) DO NOTHING;
  END IF;

  IF v_meals >= 3 THEN
    INSERT INTO public.xp_ledger (user_id, day, event_key, amount, label)
    VALUES (v_uid, p_day, 'quest:meals', 30, 'Logged 3 meals today')
    ON CONFLICT (user_id, day, event_key) DO NOTHING;
  END IF;

  -- Carb limit quest only awards after the day has ended.
  IF p_day < current_date AND v_meals >= 2 AND v_carbs <= v_carbs_target THEN
    INSERT INTO public.xp_ledger (user_id, day, event_key, amount, label)
    VALUES (v_uid, p_day, 'quest:carbs', 100, 'Stayed within carb goal')
    ON CONFLICT (user_id, day, event_key) DO NOTHING;
  END IF;

  SELECT coalesce(sum(amount), 0)::int INTO v_total FROM public.xp_ledger WHERE user_id = v_uid;
  RETURN v_total;
END $$;

REVOKE EXECUTE ON FUNCTION public.sync_daily_xp(DATE) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.sync_daily_xp(DATE) TO authenticated;

-- 10. Read-only AI quota status helper
CREATE OR REPLACE FUNCTION public.get_ai_quota_remaining()
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_used INT;
BEGIN
  IF auth.uid() IS NULL THEN RETURN 0; END IF;
  SELECT count(*)::int INTO v_used
  FROM public.ai_usage
  WHERE user_id = auth.uid() AND created_at > now() - interval '1 day';
  RETURN GREATEST(0, 30 - v_used);
END $$;

REVOKE EXECUTE ON FUNCTION public.get_ai_quota_remaining() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.get_ai_quota_remaining() TO authenticated;

-- 11. Seed curated balanced recipes (realistic USDA/IFCT-aligned estimates)
-- Macros satisfy approx 4*P + 4*C + 9*F ≈ calories.
INSERT INTO public.recipes (
  slug, title, description, meal_type, calories, protein, carbs, fat, fiber,
  prep_time_min, servings_default, serving_unit, ingredients, instructions, dietary_tags, is_ai_estimate, is_curated
) VALUES
(
  'masala-oats-bowl',
  'Savory Masala Oats Bowl',
  'Warm spiced rolled oats simmered with peas, carrots, tomato, and roasted peanuts.',
  'breakfast', 320, 11, 48, 9, 8, 12, 1, 'bowl (300g)',
  '["50g rolled oats","1/2 cup mixed peas and carrot","1 small tomato, chopped","1 tsp cold-pressed oil","1/2 tsp turmeric & cumin","1 tbsp roasted peanuts","Salt & coriander to taste"]'::jsonb,
  '["Heat oil in a pan and temper cumin seeds.","Saute tomato, peas, and carrots for 3 minutes.","Stir in oats, turmeric, salt, and 1.25 cups water.","Simmer 5-6 minutes until creamy and top with peanuts & coriander."]'::jsonb,
  ARRAY['vegetarian','indian','high-fiber'], false, true
),
(
  'moong-dal-chilla-paneer',
  'Moong Dal Chilla with Paneer',
  'Crisp protein-rich yellow lentil crepe stuffed with spiced crumbled paneer and herbs.',
  'breakfast', 360, 24, 34, 14, 7, 18, 2, 'chillas',
  '["80g soaked yellow moong dal","60g low-fat paneer, crumbled","1 inch ginger & 1 green chili","1/4 cup chopped onion & coriander","1 tsp ghee or oil","Pinch of turmeric & chaat masala"]'::jsonb,
  '["Blend soaked moong dal with ginger, chili, and a splash of water into a smooth batter.","Spread thin on a hot non-stick tawa and brush lightly with ghee.","Add spiced crumbled paneer, onion, and coriander on one half.","Cook until golden, fold, and serve with mint chutney."]'::jsonb,
  ARRAY['vegetarian','high-protein','gluten-free','indian'], false, true
),
(
  'greek-yogurt-berry-parfait',
  'Hung Curd & Berry Granola Cup',
  'Thick strained curd layered with fresh seasonal berries, chia seeds, and lightly toasted oats.',
  'breakfast', 290, 18, 32, 9, 6, 5, 1, 'cup (250g)',
  '["150g plain hung curd / Greek yogurt","60g mixed berries or sliced banana","1 tbsp chia seeds","2 tbsp unsweetened toasted oats","1 tsp honey (optional)"]'::jsonb,
  '["Spoon half the thick curd into a bowl or jar.","Layer berries and half the chia seeds.","Add remaining curd, berries, oats, and a light drizzle of honey."]'::jsonb,
  ARRAY['vegetarian','quick','high-protein'], false, true
),
(
  'paneer-tikka-quinoa-bowl',
  'Grilled Paneer Tikka Quinoa Bowl',
  'Smoky tandoori-spiced paneer cubes over fluffy quinoa with cucumber kachumber and mint dip.',
  'lunch', 490, 30, 44, 21, 7, 25, 1, 'bowl',
  '["100g paneer, cubed","60g dry quinoa (cooked)","1/2 cup bell peppers & red onion","2 tbsp curd + tikka spices for marinade","1/2 cucumber, diced","2 tbsp mint-coriander chutney"]'::jsonb,
  '["Marinate paneer and peppers in spiced curd for 10 minutes.","Air-fry or pan-sear until edges char lightly.","Cook quinoa in salted water for 12-15 minutes.","Assemble bowl with quinoa, tikka, kachumber, and mint dip."]'::jsonb,
  ARRAY['vegetarian','high-protein','gluten-free','indian'], false, true
),
(
  'dal-tadka-roti-salad',
  'Home-Style Dal Tadka & 2 Phulkas',
  'Comforting yellow toor dal tempered with garlic and cumin, paired with whole-wheat rotis and salad.',
  'lunch', 470, 20, 68, 12, 11, 25, 1, 'plate',
  '["70g dry toor dal","2 whole-wheat phulkas (60g atta)","1 tsp ghee for tadka","Garlic, cumin, tomato, turmeric","1 cup cucumber-carrot salad"]'::jsonb,
  '["Pressure-cook dal with turmeric and tomato until soft.","Prepare a light tadka of ghee, cumin, and sliced garlic; pour over dal.","Roll and puff 2 whole-wheat phulkas on a dry tawa.","Serve hot with crisp salad and lemon wedge."]'::jsonb,
  ARRAY['vegetarian','indian','high-fiber'], false, true
),
(
  'grilled-chicken-brown-rice',
  'Spiced Grilled Chicken & Rice Plate',
  'Lean herb-roasted chicken breast served with steamed brown rice and sauteed green beans.',
  'lunch', 510, 42, 50, 14, 6, 25, 1, 'plate',
  '["150g boneless chicken breast","60g dry brown rice (cooked)","100g green beans","1 tsp olive oil","Garlic, black pepper, paprika, lemon"]'::jsonb,
  '["Season chicken with garlic, paprika, pepper, lemon juice, and salt.","Grill or pan-sear 4-5 minutes per side until cooked through (74°C internal).","Steamed brown rice and lightly saute green beans in olive oil.","Slice chicken and plate together with fresh lemon."]'::jsonb,
  ARRAY['high-protein','gluten-free','balanced'], false, true
),
(
  'chana-palak-bowl',
  'Spinach Chickpea Curry (Chana Palak)',
  'Iron-rich spinach gravy simmered with tender chickpeas, ginger, and roasted cumin.',
  'dinner', 390, 17, 52, 12, 12, 22, 1, 'bowl (350g)',
  '["150g cooked chickpeas","150g fresh spinach, blanched & pureed","1 small onion & 1 tomato","1.5 tsp oil","Cumin, coriander powder, garam masala"]'::jsonb,
  '["Saute onion, ginger, and tomato with spices until soft.","Add pureed spinach and simmer 4 minutes.","Stir in cooked chickpeas and 1/4 cup water; cook 6 minutes.","Finish with a squeeze of lemon."]'::jsonb,
  ARRAY['vegan','vegetarian','high-fiber','gluten-free','indian'], false, true
),
(
  'egg-bhurji-multigrain-toast',
  'Masala Egg Bhurji & Multigrain Toast',
  'Quick scrambled eggs with onions, tomatoes, green chili, and coriander alongside crisp toast.',
  'dinner', 380, 22, 30, 18, 5, 10, 1, 'plate',
  '["3 whole eggs","2 slices multigrain bread","1 small onion & tomato, diced","1 tsp butter or oil","Turmeric, cumin, black pepper, coriander"]'::jsonb,
  '["Heat butter/oil and soften onion and tomato with spices.","Pour in whisked eggs and stir gently until softly scrambled.","Garnish with fresh coriander and serve with toasted bread."]'::jsonb,
  ARRAY['high-protein','quick','indian'], false, true
),
(
  'lemon-herb-fish-veggies',
  'Pan-Seared Fish & Roasted Veggies',
  'Flaky white fish fillet seared with lemon and garlic alongside broccoli and sweet potato.',
  'dinner', 410, 34, 34, 15, 6, 20, 1, 'plate',
  '["150g firm white fish fillet","120g sweet potato, cubed","100g broccoli florets","1.5 tsp olive oil","Lemon zest, garlic, thyme, salt"]'::jsonb,
  '["Toss sweet potato and broccoli with 1 tsp oil and roast at 200°C for 18 min.","Pat fish dry, season with lemon, garlic, and herbs.","Pan-sear fish 3 minutes per side until flaky.","Serve hot with roasted vegetables."]'::jsonb,
  ARRAY['high-protein','gluten-free','balanced'], false, true
),
(
  'roasted-makhana-trail-mix',
  'Spiced Makhana & Almond Crunch',
  'Lightly roasted fox nuts tossed with crunchy almonds and a pinch of black pepper and turmeric.',
  'snack', 180, 6, 20, 9, 3, 8, 1, 'cup (40g)',
  '["25g lotus seeds (makhana)","12g raw almonds","1/2 tsp ghee","Pinch of turmeric, black pepper, rock salt"]'::jsonb,
  '["Dry-roast makhana on low heat for 5 minutes until crisp.","Add ghee and spices; toss to coat evenly.","Cool slightly and mix in lightly toasted almonds."]'::jsonb,
  ARRAY['vegetarian','gluten-free','quick','indian'], false, true
),
(
  'sprouts-chaat-cup',
  'Tangy Moong Sprouts Chaat',
  'Crunchy sprouted green moong tossed with cucumber, pomegranate, tomato, and lime.',
  'snack', 190, 11, 30, 3, 8, 7, 1, 'bowl (200g)',
  '["120g steamed green moong sprouts","1/2 cucumber & 1 small tomato, diced","2 tbsp pomegranate seeds","1 tsp chaat masala & lime juice","Fresh coriander"]'::jsonb,
  '["Lightly steam sprouts for 3 minutes for easier digestion.","Combine with cucumber, tomato, and pomegranate in a bowl.","Toss with lime juice, chaat masala, and coriander."]'::jsonb,
  ARRAY['vegan','vegetarian','low-fat','high-fiber','indian'], false, true
),
(
  'apple-peanut-butter-bites',
  'Apple Slices & Peanut Butter',
  'Crisp apple wedges paired with unsweetened peanut butter and a dusting of cinnamon.',
  'snack', 210, 6, 26, 10, 5, 3, 1, 'plate',
  '["1 medium apple (160g), sliced","1 tbsp (18g) unsweetened peanut butter","Pinch of cinnamon"]'::jsonb,
  '["Wash, core, and slice the apple into even wedges.","Arrange with peanut butter for dipping.","Dust lightly with cinnamon before serving."]'::jsonb,
  ARRAY['vegan','vegetarian','gluten-free','quick'], false, true
)
ON CONFLICT (slug) DO NOTHING;
