-- Sprout financial foundation. Additive: creates new cloud tables and policies only.
-- It does not read, modify, or delete browser LocalStorage/IndexedDB data.
begin;

create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  currency text not null default 'INR' check (currency = 'INR'),
  setup_completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  source_id text not null check (length(btrim(source_id)) > 0),
  amount numeric(14, 2) not null check (amount > 0),
  transaction_type text not null check (transaction_type in ('expense', 'income', 'transfer')),
  category text not null,
  description text not null default '',
  payment_method text not null,
  account text check (account is null or account in ('cash', 'upi', 'bank', 'unassigned')),
  transfer_to_account text check (transfer_to_account is null or transfer_to_account in ('cash', 'upi', 'bank')),
  -- Text preserves the exact local ISO date/timestamp representation.
  transaction_date text not null check (length(transaction_date) > 0),
  created_at_ms bigint not null check (created_at_ms >= 0),
  source_payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint transactions_owner_source_id_key unique (user_id, source_id),
  constraint transactions_transfer_accounts_check check (
    transaction_type <> 'transfer'
    or transfer_to_account is null
    or account is null
    or account = 'unassigned'
    or account <> transfer_to_account
  )
);

create table if not exists public.account_opening_balances (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  account_id text not null check (account_id in ('cash', 'upi', 'bank')),
  amount numeric(14, 2) not null,
  tracking_started_at_ms bigint check (tracking_started_at_ms is null or tracking_started_at_ms > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint account_opening_balances_owner_account_key unique (user_id, account_id)
);

create table if not exists public.financial_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  initial_balance numeric(14, 2) not null default 0,
  tracking_started_at_ms bigint check (tracking_started_at_ms is null or tracking_started_at_ms > 0),
  updated_at timestamptz not null default now()
);

create table if not exists public.balance_adjustments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  source_id text,
  amount numeric(14, 2) not null,
  reason text not null default '',
  effective_at_ms bigint not null check (effective_at_ms >= 0),
  created_at timestamptz not null default now(),
  constraint balance_adjustments_owner_source_key unique (user_id, source_id)
);

create table if not exists public.user_preferences (
  user_id uuid not null references auth.users(id) on delete cascade,
  preference_key text not null check (length(btrim(preference_key)) > 0),
  preference_value jsonb not null default 'null'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, preference_key)
);

create index if not exists transactions_owner_date_idx on public.transactions (user_id, transaction_date desc);
create index if not exists transactions_owner_type_date_idx on public.transactions (user_id, transaction_type, transaction_date desc);
create index if not exists transactions_owner_category_idx on public.transactions (user_id, category);
create index if not exists balance_adjustments_owner_effective_idx on public.balance_adjustments (user_id, effective_at_ms desc);

alter table public.profiles enable row level security;
alter table public.transactions enable row level security;
alter table public.account_opening_balances enable row level security;
alter table public.financial_settings enable row level security;
alter table public.balance_adjustments enable row level security;
alter table public.user_preferences enable row level security;

revoke all on public.profiles, public.transactions, public.account_opening_balances,
  public.financial_settings, public.balance_adjustments, public.user_preferences
  from public, anon, authenticated;
grant select, insert, update, delete on public.profiles, public.transactions,
  public.account_opening_balances, public.financial_settings,
  public.balance_adjustments, public.user_preferences to authenticated;

create policy profiles_select_own on public.profiles for select to authenticated using (user_id = (select auth.uid()));
create policy profiles_insert_own on public.profiles for insert to authenticated with check (user_id = (select auth.uid()));
create policy profiles_update_own on public.profiles for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy profiles_delete_own on public.profiles for delete to authenticated using (user_id = (select auth.uid()));

create policy transactions_select_own on public.transactions for select to authenticated using (user_id = (select auth.uid()));
create policy transactions_insert_own on public.transactions for insert to authenticated with check (user_id = (select auth.uid()));
create policy transactions_update_own on public.transactions for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy transactions_delete_own on public.transactions for delete to authenticated using (user_id = (select auth.uid()));

create policy account_openings_select_own on public.account_opening_balances for select to authenticated using (user_id = (select auth.uid()));
create policy account_openings_insert_own on public.account_opening_balances for insert to authenticated with check (user_id = (select auth.uid()));
create policy account_openings_update_own on public.account_opening_balances for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy account_openings_delete_own on public.account_opening_balances for delete to authenticated using (user_id = (select auth.uid()));

create policy financial_settings_select_own on public.financial_settings for select to authenticated using (user_id = (select auth.uid()));
create policy financial_settings_insert_own on public.financial_settings for insert to authenticated with check (user_id = (select auth.uid()));
create policy financial_settings_update_own on public.financial_settings for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy financial_settings_delete_own on public.financial_settings for delete to authenticated using (user_id = (select auth.uid()));

create policy balance_adjustments_select_own on public.balance_adjustments for select to authenticated using (user_id = (select auth.uid()));
create policy balance_adjustments_insert_own on public.balance_adjustments for insert to authenticated with check (user_id = (select auth.uid()));
create policy balance_adjustments_update_own on public.balance_adjustments for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy balance_adjustments_delete_own on public.balance_adjustments for delete to authenticated using (user_id = (select auth.uid()));

create policy preferences_select_own on public.user_preferences for select to authenticated using (user_id = (select auth.uid()));
create policy preferences_insert_own on public.user_preferences for insert to authenticated with check (user_id = (select auth.uid()));
create policy preferences_update_own on public.user_preferences for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy preferences_delete_own on public.user_preferences for delete to authenticated using (user_id = (select auth.uid()));

create or replace function public.handle_new_user_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (user_id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'))
  on conflict (user_id) do nothing;
  return new;
end;
$$;

revoke all on function public.handle_new_user_profile() from public, anon, authenticated;
drop trigger if exists on_auth_user_created_sprout_profile on auth.users;
create trigger on_auth_user_created_sprout_profile
  after insert on auth.users
  for each row execute function public.handle_new_user_profile();

commit;
