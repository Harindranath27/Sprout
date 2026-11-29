# Sprout application to Supabase mapping

This mapping supports the authenticated cloud path. The repository queries rows with `user_id` filters and the database RLS policies remain the authorization boundary. No LocalStorage or IndexedDB values are read, copied, deleted, or merged by this phase.

| Existing app value | Supabase destination | Mapping / behavior |
| --- | --- | --- |
| `Transaction.id` | `transactions.source_id` | Kept verbatim; unique per owner with `(user_id, source_id)`. Generated database UUID `id` is internal and not substituted into the app model. |
| `Transaction.amount` | `transactions.amount` | Numeric; validated to fit the schema's two decimal places so Postgres cannot silently round imported amounts. |
| `type`, `category`, `description`, `paymentMethod` | `transaction_type`, `category`, `description`, `payment_method` | Labels and enum strings are preserved. |
| optional `account`, `transferToAccount` | `account`, `transfer_to_account` | Null remains absent; supported account IDs map directly. |
| `date`, `createdAt` | `transaction_date`, `created_at_ms` | Date text and millisecond timestamp are preserved without timezone conversion. `source_payload` retains the source object for traceability. |
| `initialBalance` | `financial_settings.initial_balance` | Kept separate from income. |
| account opening balance object | three `account_opening_balances` rows | One row each for cash, UPI, and bank; all carry the same tracking start timestamp. |
| `accountTrackingStartedAt` | each opening row's `tracking_started_at_ms` | Reassembled from account rows when loaded. The financial-settings timestamp is a fallback for rows created by earlier compatible clients. |
| onboarding completion | `profiles.setup_completed` | Replaces the previous browser-wide onboarding flag for new authenticated behavior; the old local value is not read or changed. |
| last selected account / last backup date | `user_preferences` keys `last_account` / `last_backup_date` | Saved per authenticated account; old browser preferences are not imported. |
| balance adjustment rows | `balance_adjustments` | Loaded into the cloud snapshot. The current UI/model has no balance-adjustment feature, so no adjustment CRUD or calculation was added. |

## Known boundaries

- `numeric(14,2)` supports at most two fractional digits. UI transaction entry already rounds to cents; imported values with extra decimal places are rejected with a visible save error rather than rounded. Starting and account opening balances receive the same validation.
- Supabase/PostgREST operations across different tables are not a single transaction. Multi-table onboarding, clear, and full restore operations are sequenced and surface failures; if a later request fails after an earlier request succeeded, reload from the cloud before retrying. Transaction imports and replacements are safe to retry through the owner/source ID uniqueness key.
- `balance_adjustments` exists in the database but is not represented by existing finance logic or UI, and remains excluded from balance calculations to preserve current semantics.
- User-specific backup exports use the loaded cloud snapshot. Restore continues to use the existing validation and duplicate-skip rules, but writes the accepted records to the signed-in user's cloud rows. It never writes to browser financial stores.
