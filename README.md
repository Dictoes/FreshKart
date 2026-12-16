# FreshKart — Farm-to-Table Online Grocery PH

Direct-from-farmer marketplace built with **React + Vite + TypeScript + Tailwind CSS v4** and powered 100% by **Supabase** (Auth, Postgres + Row-Level Security + Atomic RPCs + Triggers, Realtime, Storage, and Edge Functions).

## Architecture

- **Frontend SPA:** React 19, Vite, React Router (`src/App.tsx`), Tailwind CSS v4, Leaflet / OpenStreetMap (`vercel.json` configured for Vercel SPA routing).
- **Supabase Database (`jscrwdagknsqznynaynh`):**
  - 14 RLS-enabled tables (`users`, `collection_hubs`, `farms`, `produce_items`, `pricing_config`, `vouchers`, `orders`, `order_items`, `deliveries`, `order_messages`, `payouts`, `reviews_vouchers`, `disputes`, `ai_sessions`).
  - Atomic RPCs (`place_freshkart_order`, `claim_delivery_jobs`, `cancel_order_and_restore_stock`, `rider_pickup_delivery`, `complete_delivery`, `cancel_delivery_before_pickup`).
  - Automatic farm rating refresh trigger (`0006_farm_rating_trigger.sql`).
  - Storage buckets (`produce-images`, `delivery-proofs`) & Realtime subscriptions.
- **Supabase Edge Functions:**
  - `route-proxy`: Proxies OSRM street routing with caching and waypoint fallback.
  - `ai-assistant`: Handles Recipe-to-Cart, Farmer Chat-to-Listing & Demand Insights, Admin Dispute Triage, and Rider Route Summaries. Uses `GEMINI_API_KEY` when configured in Supabase Edge Function Secrets, or deterministic grounded fallbacks automatically.

## Local Development

1. Copy `.env.example` to `.env.local` and set your Supabase URL and publishable key:
   ```bash
   VITE_SUPABASE_URL=https://jscrwdagknsqznynaynh.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
   ```
2. Install dependencies and start the Vite dev server:
   ```bash
   npm install
   npm run dev
   ```

## Enabling Gemini AI Later

Set `GEMINI_API_KEY` in **Supabase Dashboard → Edge Functions → Secrets** (or via CLI `supabase secrets set GEMINI_API_KEY=...`). The deployed `ai-assistant` Edge Function automatically switches from deterministic fallback mode to Gemini 2.5 Flash without any frontend code changes.

## Deploying Frontend to Vercel

1. Connect the repository to Vercel (Framework Preset: **Vite**, Build Command: `npm run build`, Output Directory: `dist`).
2. Add environment variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`.
3. `vercel.json` handles client-side SPA route rewrites to `/index.html`.
