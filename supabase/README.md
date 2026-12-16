# FreshKart Dedicated Supabase Backend

FreshKart runs on an **isolated Supabase project** (`jscrwdagknsqznynaynh`, region `ap-southeast-1`) separate from any other application databases.

## Structure
- `migrations/0001_freshkart_schema.sql` — 14 core relational tables, B-tree FK indexes, `private.current_user_role()` helper, strict Row-Level Security (RLS) policies, atomic Postgres RPCs (`place_freshkart_order`, `claim_delivery_jobs`, `cancel_order_and_restore_stock`, `complete_delivery`, `cancel_delivery_before_pickup`), Storage buckets (`produce-images`, `delivery-proofs`), and Realtime publication.
- `seed.sql` — Philippine demo hubs, verified farms, 20+ produce items, vouchers, historical orders, and sample dispute.
