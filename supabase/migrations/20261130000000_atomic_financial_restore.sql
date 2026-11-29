-- Atomic, authenticated replacement of one user's financial dataset.
-- Missing settings reset explicitly: initialBalance and each account opening become 0;
-- accountTrackingStartedAt becomes NULL. User preferences and profile fields are unchanged.
-- SECURITY INVOKER preserves the caller's table privileges and RLS policies.
begin;

create or replace function public.replace_financial_dataset(p_expected_user_id uuid, p_payload jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $function$
declare
  c_max_payload_bytes constant integer := 10485760;
  c_max_transactions constant integer := 10000;
  v_user_id uuid := auth.uid();
  v_transactions jsonb;
  v_item jsonb;
  v_id text;
  v_amount numeric;
  v_initial_balance numeric := 0;
  v_openings jsonb := '{"cash":0,"upi":0,"bank":0}'::jsonb;
  v_cash numeric := 0;
  v_upi numeric := 0;
  v_bank numeric := 0;
  v_tracking_at bigint := null;
  v_type text;
  v_category text;
  v_description text;
  v_payment_method text;
  v_account text;
  v_transfer_to text;
  v_date text;
  v_created_at numeric;
  v_key text;
  v_setting numeric;
begin
  if v_user_id is null then
    raise exception 'Authentication is required.' using errcode = '28000';
  end if;
  -- This is only a stale-session guard. All ownership predicates below still use auth.uid().
  if p_expected_user_id is distinct from v_user_id then
    raise exception 'The signed-in account changed before replacement.' using errcode = '42501';
  end if;
  if p_payload is null or jsonb_typeof(p_payload) <> 'object' then
    raise exception 'Restore payload must be a JSON object.' using errcode = '22023';
  end if;

  v_transactions := p_payload -> 'transactions';
  if v_transactions is null or jsonb_typeof(v_transactions) <> 'array' then
    raise exception 'Restore payload must include a transactions array.' using errcode = '22023';
  end if;
  if octet_length(p_payload::text) > c_max_payload_bytes then
    raise exception 'Restore payload exceeds the 10 MiB limit.' using errcode = '22023';
  end if;
  if jsonb_array_length(v_transactions) > c_max_transactions then
    raise exception 'Restore payload exceeds the 10000 transaction limit.' using errcode = '22023';
  end if;

  -- Hash/group duplicate IDs in one set operation instead of scanning an array per row.
  select entries.value ->> 'id'
    into v_id
    from jsonb_array_elements(v_transactions) as entries(value)
   where jsonb_typeof(entries.value -> 'id') = 'string'
     and length(btrim(entries.value ->> 'id')) > 0
   group by entries.value ->> 'id'
  having count(*) > 1
   limit 1;
  if found then
    raise exception 'Duplicate transaction id: %.', v_id using errcode = '22023';
  end if;

  -- Missing settings reset to explicit defaults; present but malformed values fail.
  if p_payload ? 'initialBalance' then
    if jsonb_typeof(p_payload -> 'initialBalance') is distinct from 'number' then
      raise exception 'initialBalance must be a number.' using errcode = '22023';
    end if;
    v_initial_balance := (p_payload ->> 'initialBalance')::numeric;
    if abs(v_initial_balance) >= 1000000000000 or v_initial_balance <> round(v_initial_balance, 2) then
      raise exception 'initialBalance is outside supported range or precision.' using errcode = '22023';
    end if;
  end if;

  if p_payload ? 'accountOpeningBalances' then
    if jsonb_typeof(p_payload -> 'accountOpeningBalances') is distinct from 'object' then
      raise exception 'accountOpeningBalances must be an object.' using errcode = '22023';
    end if;
    v_openings := jsonb_build_object(
      'cash', coalesce(p_payload -> 'accountOpeningBalances' -> 'cash', '0'::jsonb),
      'upi', coalesce(p_payload -> 'accountOpeningBalances' -> 'upi', '0'::jsonb),
      'bank', coalesce(p_payload -> 'accountOpeningBalances' -> 'bank', '0'::jsonb)
    );
    for v_key in select jsonb_object_keys(p_payload -> 'accountOpeningBalances') loop
      if v_key not in ('cash', 'upi', 'bank') then
        raise exception 'Unsupported account opening key: %.', v_key using errcode = '22023';
      end if;
    end loop;
    foreach v_key in array array['cash', 'upi', 'bank'] loop
      if jsonb_typeof(v_openings -> v_key) is distinct from 'number' then
        raise exception 'Account opening balance for % must be a number.', v_key using errcode = '22023';
      end if;
      v_setting := (v_openings ->> v_key)::numeric;
      if abs(v_setting) >= 1000000000000 or v_setting <> round(v_setting, 2) then
        raise exception 'Account opening balance for % is outside supported range or precision.', v_key using errcode = '22023';
      end if;
    end loop;
  end if;
  v_cash := (v_openings ->> 'cash')::numeric;
  v_upi := (v_openings ->> 'upi')::numeric;
  v_bank := (v_openings ->> 'bank')::numeric;

  if p_payload ? 'accountTrackingStartedAt' and p_payload -> 'accountTrackingStartedAt' <> 'null'::jsonb then
    if jsonb_typeof(p_payload -> 'accountTrackingStartedAt') is distinct from 'number' then
      raise exception 'accountTrackingStartedAt must be a positive integer or null.' using errcode = '22023';
    end if;
    v_created_at := (p_payload ->> 'accountTrackingStartedAt')::numeric;
    if v_created_at <= 0 or v_created_at > 9007199254740991 or v_created_at <> trunc(v_created_at) then
      raise exception 'accountTrackingStartedAt must be a positive safe integer or null.' using errcode = '22023';
    end if;
    v_tracking_at := v_created_at::bigint;
  end if;

  -- Validate every transaction before issuing any data-changing statement.
  for v_item in select value from jsonb_array_elements(v_transactions) as entries(value) loop
    if jsonb_typeof(v_item) <> 'object' then
      raise exception 'Every transaction must be an object.' using errcode = '22023';
    end if;
    if jsonb_typeof(v_item -> 'id') is distinct from 'string' or length(btrim(v_item ->> 'id')) = 0 then
      raise exception 'Every transaction must have a non-empty string id.' using errcode = '22023';
    end if;
    v_id := v_item ->> 'id';

    if jsonb_typeof(v_item -> 'amount') is distinct from 'number' then
      raise exception 'Transaction % amount must be a number.', v_id using errcode = '22023';
    end if;
    v_amount := (v_item ->> 'amount')::numeric;
    if v_amount <= 0 or v_amount >= 1000000000000 or v_amount <> round(v_amount, 2) then
      raise exception 'Transaction % amount must be positive with supported range and two-decimal precision.', v_id using errcode = '22023';
    end if;

    v_type := v_item ->> 'type';
    if jsonb_typeof(v_item -> 'type') is distinct from 'string' or v_type not in ('income', 'expense', 'transfer') then
      raise exception 'Transaction % has an unsupported type.', v_id using errcode = '22023';
    end if;
    if jsonb_typeof(v_item -> 'category') is distinct from 'string' or length(btrim(v_item ->> 'category')) = 0 then
      raise exception 'Transaction % must have a category.', v_id using errcode = '22023';
    end if;
    if jsonb_typeof(v_item -> 'description') is distinct from 'string' then
      raise exception 'Transaction % description must be a string.', v_id using errcode = '22023';
    end if;
    if jsonb_typeof(v_item -> 'paymentMethod') is distinct from 'string'
       or v_item ->> 'paymentMethod' not in ('UPI', 'UPI / GPay', 'Cash', 'Card', 'Bank Transfer', 'Bank Account') then
      raise exception 'Transaction % has an unsupported payment method.', v_id using errcode = '22023';
    end if;
    v_category := v_item ->> 'category';
    v_description := v_item ->> 'description';
    v_payment_method := v_item ->> 'paymentMethod';

    v_account := nullif(v_item ->> 'account', '');
    if v_account is not null and v_account not in ('cash', 'upi', 'bank', 'unassigned') then
      raise exception 'Transaction % has an unsupported account.', v_id using errcode = '22023';
    end if;
    v_transfer_to := nullif(v_item ->> 'transferToAccount', '');
    if v_type = 'transfer' then
      if v_account is null or v_account = 'unassigned' or v_account not in ('cash', 'upi', 'bank')
         or v_transfer_to is null or v_transfer_to not in ('cash', 'upi', 'bank') or v_transfer_to = v_account then
        raise exception 'Transfer % must have two different tracked accounts.', v_id using errcode = '22023';
      end if;
    elsif v_transfer_to is not null then
      raise exception 'Non-transfer % cannot have transferToAccount.', v_id using errcode = '22023';
    end if;

    if jsonb_typeof(v_item -> 'date') is distinct from 'string' then
      raise exception 'Transaction % date must be an ISO date or timestamp string.', v_id using errcode = '22023';
    end if;
    v_date := v_item ->> 'date';
    if v_date !~ '^\d{4}-\d{2}-\d{2}($|[Tt ]([01][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9](\.\d+)?([Zz]|[+-]([01][0-9]|2[0-3])(:?[0-5][0-9])?)?$)' then
      raise exception 'Transaction % date must be an ISO date or timestamp string.', v_id using errcode = '22023';
    end if;
    perform v_date::timestamptz;

    if jsonb_typeof(v_item -> 'createdAt') is distinct from 'number' then
      raise exception 'Transaction % createdAt must be a non-negative millisecond timestamp.', v_id using errcode = '22023';
    end if;
    v_created_at := (v_item ->> 'createdAt')::numeric;
    if v_created_at < 0 or v_created_at > 9007199254740991 or v_created_at <> trunc(v_created_at) then
      raise exception 'Transaction % createdAt must be a non-negative safe integer.', v_id using errcode = '22023';
    end if;
  end loop;

  -- All payload values are valid. RLS remains enabled and this function runs with
  -- the authenticated caller's privileges; every affected row is scoped to auth.uid().
  -- Serialize simultaneous replacements for this account.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_user_id::text, 0));
  delete from public.transactions where user_id = v_user_id;
  for v_item in select value from jsonb_array_elements(v_transactions) as entries(value) loop
    insert into public.transactions (
      user_id, source_id, amount, transaction_type, category, description,
      payment_method, account, transfer_to_account, transaction_date, created_at_ms, source_payload
    ) values (
      v_user_id,
      v_item ->> 'id',
      (v_item ->> 'amount')::numeric,
      v_item ->> 'type',
      v_item ->> 'category',
      v_item ->> 'description',
      v_item ->> 'paymentMethod',
      nullif(v_item ->> 'account', ''),
      nullif(v_item ->> 'transferToAccount', ''),
      v_item ->> 'date',
      (v_item ->> 'createdAt')::bigint,
      v_item
    );
  end loop;

  delete from public.account_opening_balances where user_id = v_user_id;
  insert into public.account_opening_balances (user_id, account_id, amount, tracking_started_at_ms)
  values
    (v_user_id, 'cash', v_cash, v_tracking_at),
    (v_user_id, 'upi', v_upi, v_tracking_at),
    (v_user_id, 'bank', v_bank, v_tracking_at);

  insert into public.financial_settings (user_id, initial_balance, tracking_started_at_ms)
  values (v_user_id, v_initial_balance, v_tracking_at)
  on conflict (user_id) do update set
    initial_balance = excluded.initial_balance,
    tracking_started_at_ms = excluded.tracking_started_at_ms,
    updated_at = now();
end;
$function$;

revoke all on function public.replace_financial_dataset(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.replace_financial_dataset(uuid, jsonb) to authenticated;

commit;
