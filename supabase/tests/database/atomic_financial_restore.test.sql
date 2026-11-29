begin;
create extension if not exists pgtap with schema extensions;
select plan(31);

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at)
values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'authenticated', 'authenticated', 'restore-a@example.invalid', '', now(), now(), now()),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'authenticated', 'authenticated', 'restore-b@example.invalid', '', now(), now(), now())
on conflict (id) do nothing;

insert into public.transactions (user_id, source_id, amount, transaction_type, category, description, payment_method, transaction_date, created_at_ms)
values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'before-restore-a', 10, 'expense', 'Other', 'old A', 'Cash', '2026-01-01', 1767225600000),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'private-b', 20, 'expense', 'Other', 'B stays', 'Cash', '2026-01-02', 1767312000000);
insert into public.financial_settings (user_id, initial_balance) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 7),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 99);
insert into public.account_opening_balances (user_id, account_id, amount) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'cash', 7),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'cash', 99);

set local role anon;
select throws_ok($$select public.replace_financial_dataset('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid, '{}'::jsonb)$$, '42501', null, 'anon cannot execute the replacement RPC');
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub', '', true);
select throws_ok($$select public.replace_financial_dataset('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid, '{"transactions":[]}'::jsonb)$$, '28000', null, 'authenticated role without a user identity is rejected');
select set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', true);

select throws_ok($$select public.replace_financial_dataset('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid, jsonb_build_object('transactions', '[]'::jsonb, 'padding', repeat('x', 10485761)))$$, '22023', 'Restore payload exceeds the 10 MiB limit.', 'oversized payload is rejected');
select throws_ok($$select public.replace_financial_dataset('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid, jsonb_build_object('transactions', (select jsonb_agg('null'::jsonb) from generate_series(1, 10001))))$$, '22023', 'Restore payload exceeds the 10000 transaction limit.', 'transaction count above the limit is rejected');
select is((select source_id from public.transactions where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 'before-restore-a', 'size and count rejection leave existing transactions unchanged');

select lives_ok($$select public.replace_financial_dataset('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid, $payload${
  "user_id":"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  "transactions":[{"id":"restored-a","amount":12.50,"type":"income","category":"Salary","description":"pay","paymentMethod":"Bank Account","account":"bank","date":"2026-05-01","createdAt":1777593600000}],
  "initialBalance":25.75,
  "accountOpeningBalances":{"cash":100,"upi":200,"bank":300},
  "accountTrackingStartedAt":1777593600000
}$payload$::jsonb)$$, 'A complete replacement is accepted; payload owner field is not authority');
select throws_ok($$select public.replace_financial_dataset('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'::uuid, '{"transactions":[]}'::jsonb)$$, '42501', 'The signed-in account changed before replacement.', 'stale destination identity is rejected against auth.uid()');
select is((select source_id from public.transactions where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 'restored-a', 'stale identity rejection leaves User A data unchanged');
select is((select count(*)::int from public.transactions where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 1, 'User A transaction set is replaced');
select is((select source_id from public.transactions where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 'restored-a', 'RPC derives replacement owner from auth.uid()');
select is((select count(*)::int from public.transactions where user_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' and source_id = 'private-b'), 1, 'User A cannot replace User B transaction');
select is((select initial_balance from public.financial_settings where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 25.75::numeric, 'Initial balance is replaced');
select is((select amount from public.account_opening_balances where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' and account_id = 'cash'), 100::numeric, 'Cash opening is replaced');
select is((select amount from public.account_opening_balances where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' and account_id = 'upi'), 200::numeric, 'UPI opening is replaced');
select is((select amount from public.account_opening_balances where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' and account_id = 'bank'), 300::numeric, 'Bank opening is replaced');
select is((select tracking_started_at_ms from public.financial_settings where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 1777593600000::bigint, 'Tracking timestamp is replaced');

select throws_ok($$select public.replace_financial_dataset('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid, '{"transactions":[{"id":"bad","amount":-1,"type":"expense","category":"Other","description":"bad","paymentMethod":"Cash","date":"2026-05-01","createdAt":1}]}'::jsonb)$$, '22023', null, 'invalid transaction is rejected');
select is((select source_id from public.transactions where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 'restored-a', 'Invalid transaction is rejected before changing rows');
select is((select initial_balance from public.financial_settings where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 25.75::numeric, 'Invalid transaction leaves settings unchanged');
select throws_ok($$select public.replace_financial_dataset('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid, '{"transactions":[{"id":"dupe","amount":1,"type":"expense","category":"Other","description":"x","paymentMethod":"Cash","date":"2026-05-01","createdAt":1},{"id":"dupe","amount":2,"type":"income","category":"Salary","description":"y","paymentMethod":"Cash","date":"2026-05-01","createdAt":2}]}'::jsonb)$$, '22023', null, 'duplicate IDs are rejected');
select is((select count(*)::int from public.transactions where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 1, 'Duplicate IDs leave previous rows unchanged');

select lives_ok($$select public.replace_financial_dataset('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid, '{"transactions":[]}'::jsonb)$$, 'Missing settings have explicit reset behavior');
select is((select count(*)::int from public.transactions where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 0, 'Empty transaction array clears only User A transactions');
select is((select initial_balance from public.financial_settings where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 0::numeric, 'Missing initial balance resets to zero');
select is((select count(*)::int from public.account_opening_balances where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 3, 'Missing openings are written as explicit zero rows');
select is((select count(*)::int from public.account_opening_balances where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' and amount = 0 and tracking_started_at_ms is null), 3, 'Missing openings reset to zero and tracking to null');
select is((select tracking_started_at_ms from public.financial_settings where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), null::bigint, 'Missing tracking timestamp resets to null');

reset role;
create or replace function public.test_fail_atomic_restore()
returns trigger
language plpgsql
set search_path = ''
as $trigger$
begin
  if new.initial_balance = 55 then
    raise exception 'forced restore failure' using errcode = 'P0001';
  end if;
  return new;
end;
$trigger$;
create trigger test_fail_atomic_restore_before_settings
before insert or update on public.financial_settings
for each row execute function public.test_fail_atomic_restore();

set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', true);
select throws_ok($$select public.replace_financial_dataset('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid, '{"transactions":[{"id":"after-failure","amount":1,"type":"expense","category":"Other","description":"x","paymentMethod":"Cash","date":"2026-05-01","createdAt":1}],"initialBalance":55,"accountOpeningBalances":{"cash":5,"upi":6,"bank":7},"accountTrackingStartedAt":1777593600000}'::jsonb)$$, 'P0001', 'forced restore failure', 'write failure aborts the replacement');
select is((select count(*)::int from public.transactions where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 0, 'Failed replacement leaves transaction set intact');
select is((select initial_balance from public.financial_settings where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 0::numeric, 'Failed replacement rolls back settings');
select is((select count(*)::int from public.account_opening_balances where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' and amount = 0 and tracking_started_at_ms is null), 3, 'Failed replacement rolls back account openings');

reset role;
select * from finish();
rollback;
