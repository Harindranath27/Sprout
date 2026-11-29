# Sprout Supabase foundation (Phase 1)

This folder contains an additive PostgreSQL foundation. The migration creates cloud schema objects only. It does not connect to, inspect, modify, or migrate browser LocalStorage or IndexedDB.

## Schema

| Table | Purpose | Ownership / uniqueness |
| --- | --- | --- |
| `profiles` | User display name, currency, setup status | `user_id` primary key referencing `auth.users` |
| `transactions` | Income, expense, and transfer records | `user_id`; unique `(user_id, source_id)` preserves each browser transaction ID while making retries idempotent |
| `account_opening_balances` | Cash, UPI, and bank starting amounts | Unique `(user_id, account_id)` |
| `financial_settings` | Legacy aggregate opening balance and tracking timestamp | One row per `user_id`; opening balance remains separate from income |
| `balance_adjustments` | Explicit balance corrections with effective time | `user_id`; optional per-owner source ID for idempotency |
| `user_preferences` | Extensible JSON preferences | Primary key `(user_id, preference_key)` |

Every user-owned table references `auth.users(id)` with `ON DELETE CASCADE`. Deleting an auth user therefore deletes that user's cloud records; treat account deletion as a destructive data-retention operation. No account deletion workflow is implemented in this phase.

The transaction table stores `source_id` separately from its generated cloud UUID. The original date/timestamp string is kept in `transaction_date`, the millisecond creation time in `created_at_ms`, and the original object may be retained in `source_payload`. This avoids needing to replace local IDs or normalize historical date formats during migration. Monetary amounts use `numeric(14,2)`.

## Access controls

RLS is enabled on all six tables. `anon` has no table privileges; `authenticated` receives CRUD privileges gated by a matching `user_id = auth.uid()` policy. UPDATE checks both the existing row and the resulting row, preventing ownership transfer. The profile trigger only provisions a profile for a newly created auth user and creates no financial data. No service-role key is used or included.

Reports and backups are not separate tables: they must be computed/exported from the authenticated user's RLS-filtered rows in a later app phase. Any future server-side privileged report or backup endpoint must independently enforce ownership.

## Apply and verify

Use a disposable/local Supabase project first. With Supabase CLI and its local stack available:

```sh
supabase start
supabase migration up
supabase test db
```

The pgTAP suite at `tests/database/financial_rls.test.sql` exercises unauthenticated denial, own-row access, forged-owner insert denial, cross-owner update/delete denial, and RLS/policy presence. Fixtures are rolled back at the end. Review the migration against the target project's existing schema before applying remotely.

## Rollback

`rollback/20261129000000_financial_foundation.sql` is a manual, separate script and is never run by migration tooling. It refuses to run if any of these tables contain rows, then drops only objects created by this migration. Run only after confirming this foundation has no retained cloud data. The migration itself is transactional; if it fails before commit, PostgreSQL rolls back its DDL. Browser data is outside this database migration and remains unaffected by either script.

## Phase boundary

This phase creates no frontend auth, client code, local-data migration, OAuth configuration, or financial reports. It does not claim a live security test result unless the pgTAP suite has been run against a Supabase/PostgreSQL database.
