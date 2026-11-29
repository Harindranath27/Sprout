begin;
create extension if not exists pgtap with schema extensions;
select plan(47);

-- Fixtures are created by the local database test runner and rolled back below.
insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at)
values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'authenticated', 'authenticated', 'sprout-a@example.invalid', '', now(), now(), now()),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'authenticated', 'authenticated', 'sprout-b@example.invalid', '', now(), now(), now()),
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'authenticated', 'authenticated', 'sprout-c@example.invalid', '', now(), now(), now())
on conflict (id) do nothing;

insert into public.transactions
  (user_id, source_id, amount, transaction_type, category, description, payment_method, transaction_date, created_at_ms)
values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'local-a', 100, 'expense', 'Food & Dining', 'A row', 'Cash', '2026-01-01', 1767225600000),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'local-b', 200, 'income', 'Salary', 'B row', 'Bank Transfer', '2026-01-02', 1767312000000);
insert into public.account_opening_balances (user_id, account_id, amount)
values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'cash', 100), ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'cash', 500);
insert into public.financial_settings (user_id, initial_balance)
values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 100), ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 500);
insert into public.balance_adjustments (user_id, source_id, amount, effective_at_ms)
values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'adjust-a', 1, 1767225600000), ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'adjust-b', 5, 1767312000000);
insert into public.user_preferences (user_id, preference_key, preference_value)
values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'theme', '"cream"'::jsonb), ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'theme', '"green"'::jsonb);

-- No API table privileges are granted to anon (RLS is a second boundary).
set local role anon;
select throws_ok($$select * from public.profiles$$, '42501', null, 'anon cannot read profiles');
select throws_ok($$select * from public.transactions$$, '42501', null, 'anon cannot read transactions');
select throws_ok($$select * from public.account_opening_balances$$, '42501', null, 'anon cannot read account openings');
select throws_ok($$select * from public.financial_settings$$, '42501', null, 'anon cannot read financial settings');
select throws_ok($$select * from public.balance_adjustments$$, '42501', null, 'anon cannot read balance adjustments');
select throws_ok($$select * from public.user_preferences$$, '42501', null, 'anon cannot read preferences');
reset role;

-- User A can see only A rows, cannot forge ownership, and cannot affect B rows.
set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', true);
select is((select count(*)::int from public.profiles), 1, 'User A reads own profile only');
select is((select count(*)::int from public.transactions), 1, 'User A reads own transactions only');
select is((select count(*)::int from public.account_opening_balances), 1, 'User A reads own account openings only');
select is((select count(*)::int from public.financial_settings), 1, 'User A reads own financial settings only');
select is((select count(*)::int from public.balance_adjustments), 1, 'User A reads own adjustments only');
select is((select count(*)::int from public.user_preferences), 1, 'User A reads own preferences only');
select throws_ok($$insert into public.profiles (user_id) values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb')$$, '42501', null, 'User A cannot forge profile ownership');
select throws_ok($$insert into public.transactions (user_id, source_id, amount, transaction_type, category, payment_method, transaction_date, created_at_ms) values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'forged-b', 50, 'expense', 'Other', 'Cash', '2026-01-03', 1767398400000)$$, '42501', null, 'User A cannot insert a User B transaction');
select throws_ok($$insert into public.account_opening_balances (user_id, account_id, amount) values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'upi', 10)$$, '42501', null, 'User A cannot insert a User B account opening');
select throws_ok($$insert into public.financial_settings (user_id, initial_balance) values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 10)$$, '42501', null, 'User A cannot insert User B financial settings');
select throws_ok($$insert into public.balance_adjustments (user_id, source_id, amount, effective_at_ms) values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'forged-adjustment', 10, 1767398400000)$$, '42501', null, 'User A cannot insert a User B adjustment');
select throws_ok($$insert into public.user_preferences (user_id, preference_key, preference_value) values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'forged', 'true'::jsonb)$$, '42501', null, 'User A cannot insert a User B preference');
select lives_ok($$insert into public.transactions (user_id, source_id, amount, transaction_type, category, payment_method, transaction_date, created_at_ms) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'local-a-new', 50, 'expense', 'Other', 'Cash', '2026-01-03', 1767398400000)$$, 'User A can insert own transaction');
select throws_ok($$update public.transactions set user_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' where source_id = 'local-a'$$, '42501', null, 'User A cannot change transaction ownership to User B');
select is((select count(*)::int from public.transactions where source_id = 'local-a' and user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 1, 'Failed ownership change leaves transaction with User A');
select is((with changed as (update public.profiles set display_name = 'stolen' where user_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' returning 1) select count(*)::int from changed), 0, 'User A cannot update User B profile');
select is((with removed as (delete from public.profiles where user_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' returning 1) select count(*)::int from removed), 0, 'User A cannot delete User B profile');
select is((with changed as (update public.transactions set description = 'stolen' where source_id = 'local-b' returning 1) select count(*)::int from changed), 0, 'User A cannot update User B transaction');
select is((with removed as (delete from public.transactions where source_id = 'local-b' returning 1) select count(*)::int from removed), 0, 'User A cannot delete User B transaction');
select is((with changed as (update public.account_opening_balances set amount = 0 where user_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' returning 1) select count(*)::int from changed), 0, 'User A cannot update User B account opening');
select is((with removed as (delete from public.account_opening_balances where user_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' returning 1) select count(*)::int from removed), 0, 'User A cannot delete User B account opening');
select is((with changed as (update public.financial_settings set initial_balance = 0 where user_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' returning 1) select count(*)::int from changed), 0, 'User A cannot update User B financial settings');
select is((with removed as (delete from public.financial_settings where user_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' returning 1) select count(*)::int from removed), 0, 'User A cannot delete User B financial settings');
select is((with changed as (update public.balance_adjustments set reason = 'stolen' where source_id = 'adjust-b' returning 1) select count(*)::int from changed), 0, 'User A cannot update User B adjustment');
select is((with removed as (delete from public.balance_adjustments where source_id = 'adjust-b' returning 1) select count(*)::int from removed), 0, 'User A cannot delete User B adjustment');
select is((with changed as (update public.user_preferences set preference_value = '"stolen"'::jsonb where user_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' returning 1) select count(*)::int from changed), 0, 'User A cannot update User B preference');
select is((with removed as (delete from public.user_preferences where user_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' returning 1) select count(*)::int from removed), 0, 'User A cannot delete User B preference');
select ok((select count(*) = 6 from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relname in ('profiles','transactions','account_opening_balances','financial_settings','balance_adjustments','user_preferences') and c.relrowsecurity), 'RLS enabled on all six user-owned tables');
select ok((select count(*) = 24 from pg_policies where schemaname = 'public' and tablename in ('profiles','transactions','account_opening_balances','financial_settings','balance_adjustments','user_preferences')), 'Each user-owned table has SELECT, INSERT, UPDATE, DELETE policies');
reset role;

-- User B can read and update a row in each of the six tables.
set local role authenticated;
select set_config('request.jwt.claim.sub', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', true);
select is((select count(*)::int from public.profiles), 1, 'User B reads own profile');
select is((select count(*)::int from public.transactions), 1, 'User B reads own transaction');
select is((select count(*)::int from public.account_opening_balances), 1, 'User B reads own account opening');
select is((select count(*)::int from public.financial_settings), 1, 'User B reads own financial settings');
select is((select count(*)::int from public.balance_adjustments), 1, 'User B reads own adjustment');
select is((select count(*)::int from public.user_preferences), 1, 'User B reads own preference');
select is((with changed as (update public.profiles set display_name = 'B updated' where user_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' returning 1) select count(*)::int from changed), 1, 'User B updates own profile');
select is((with changed as (update public.transactions set description = 'B updated' where source_id = 'local-b' returning 1) select count(*)::int from changed), 1, 'User B updates own transaction');
select is((with changed as (update public.account_opening_balances set amount = 501 where user_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' returning 1) select count(*)::int from changed), 1, 'User B updates own account opening');
select is((with changed as (update public.financial_settings set initial_balance = 501 where user_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' returning 1) select count(*)::int from changed), 1, 'User B updates own financial settings');
select is((with changed as (update public.balance_adjustments set reason = 'B updated' where source_id = 'adjust-b' returning 1) select count(*)::int from changed), 1, 'User B updates own adjustment');
select is((with changed as (update public.user_preferences set preference_value = '"blue"'::jsonb where user_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' returning 1) select count(*)::int from changed), 1, 'User B updates own preference');
reset role;

select * from finish();
rollback;


