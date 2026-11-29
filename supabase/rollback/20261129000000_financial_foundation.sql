-- Manual rollback for the financial foundation migration.
-- This deliberately refuses to drop anything if any table contains data.
-- Back up and separately review data retention before any data-bearing rollback.
begin;

do $$
begin
  if exists (select 1 from public.profiles limit 1)
    or exists (select 1 from public.transactions limit 1)
    or exists (select 1 from public.account_opening_balances limit 1)
    or exists (select 1 from public.financial_settings limit 1)
    or exists (select 1 from public.balance_adjustments limit 1)
    or exists (select 1 from public.user_preferences limit 1) then
    raise exception 'Rollback refused: one or more Sprout tables contain rows. Export and review data before rollback.';
  end if;
end;
$$;

drop trigger if exists on_auth_user_created_sprout_profile on auth.users;
drop function if exists public.handle_new_user_profile();
drop table public.user_preferences;
drop table public.balance_adjustments;
drop table public.financial_settings;
drop table public.account_opening_balances;
drop table public.transactions;
drop table public.profiles;

commit;
