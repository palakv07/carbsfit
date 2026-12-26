-- Per-user data. Every table is protected by row level security.
create table public.meals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  day date not null,
  name text not null check (char_length(name) <= 120),
  calories int not null check (calories between 0 and 5000),
  carbs int not null check (carbs between 0 and 1000),
  protein int not null check (protein between 0 and 500),
  fat int not null check (fat between 0 and 500),
  fiber int not null check (fiber between 0 and 200),
  portion text check (char_length(portion) <= 200),
  score text not null check (score in ('A','B','C')),
  created_at timestamptz not null default now()
);
create table public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  day date not null,
  kind text not null check (kind in ('water','steps','workout')),
  amount numeric not null check (amount > 0 and amount <= 20000),
  ref text check (char_length(ref) <= 80),
  created_at timestamptz not null default now(),
  unique (user_id, day, ref)
);
create table public.workout_plans (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  day date not null,
  plan jsonb not null check (pg_column_size(plan) < 20000),
  primary key (user_id, day)
);
create table public.chat_messages (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  role text not null check (role in ('user','assistant')),
  content text not null check (char_length(content) <= 2000),
  created_at timestamptz not null default now()
);
create table public.ai_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index on public.meals (user_id, day);
create index on public.activity_logs (user_id, day);
create index on public.chat_messages (user_id, id);
create index on public.ai_usage (user_id, created_at);

alter table public.meals enable row level security;
alter table public.activity_logs enable row level security;
alter table public.workout_plans enable row level security;
alter table public.chat_messages enable row level security;
alter table public.ai_usage enable row level security; -- no policies: only the function below touches it

-- New rows must be dated around today, so history cannot be back-filled for XP.
do $$
declare t text;
begin
  foreach t in array array['meals','activity_logs','workout_plans'] loop
    execute format('create policy own_select on public.%I for select to authenticated using (auth.uid() = user_id)', t);
    execute format('create policy own_insert on public.%I for insert to authenticated with check (auth.uid() = user_id and day between current_date - 1 and current_date + 1)', t);
    execute format('create policy own_delete on public.%I for delete to authenticated using (auth.uid() = user_id)', t);
  end loop;
end $$;
create policy own_update on public.workout_plans for update to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy own_select on public.chat_messages for select to authenticated using (auth.uid() = user_id);
create policy own_insert on public.chat_messages for insert to authenticated with check (auth.uid() = user_id);

create view public.daily_totals with (security_invoker = true) as
select user_id, day,
  sum(calories)::int calories, sum(carbs)::int carbs, sum(protein)::int protein,
  sum(water)::float water, sum(steps)::int steps, sum(workout)::int workout, sum(meals)::int meals
from (
  select user_id, day, calories, carbs, protein, 0 water, 0 steps, 0 workout, 1 meals from public.meals
  union all
  select user_id, day, 0, 0, 0,
    case when kind='water' then amount else 0 end,
    case when kind='steps' then amount else 0 end,
    case when kind='workout' then amount else 0 end, 0
  from public.activity_logs
) x group by user_id, day;

-- 30 AI calls per user per 24h.
create function public.consume_ai_quota() returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return false; end if;
  perform pg_advisory_xact_lock(hashtext(auth.uid()::text));
  if (select count(*) from ai_usage where user_id = auth.uid() and created_at > now() - interval '1 day') >= 30 then
    return false;
  end if;
  insert into ai_usage(user_id) values (auth.uid());
  return true;
end $$;
revoke execute on function public.consume_ai_quota() from public, anon;
grant execute on function public.consume_ai_quota() to authenticated;

-- Bound profile input (NOT VALID: existing rows are left alone).
alter table public.profiles
  add constraint profiles_bounds check (
    char_length(coalesce(full_name,'')) <= 80 and char_length(coalesce(gender,'')) <= 20
    and char_length(coalesce(primary_goal,'')) <= 80 and char_length(coalesce(activity_level,'')) <= 30
    and coalesce(array_length(workout_preferences,1),0) <= 12
    and char_length(coalesce(array_to_string(workout_preferences,','),'')) <= 300
  ) not valid;

-- Explicit API permissions: Supabase no longer grants these automatically on new tables.
revoke all on public.meals, public.activity_logs, public.workout_plans, public.chat_messages,
  public.ai_usage, public.daily_totals from anon, authenticated;
grant select, insert, delete on public.meals, public.activity_logs to authenticated;
grant select, insert, update, delete on public.workout_plans to authenticated;
grant select, insert on public.chat_messages to authenticated;
grant select on public.daily_totals to authenticated;
