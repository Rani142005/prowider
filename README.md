# Prowider mini lead distribution

## Run
1. Create a Postgres database (Neon or Supabase free tier).
2. `cp .env.example .env` and fill it in.
3. `npm install && npm run db:setup && npm run dev`

## Deploy (Vercel)
Push to GitHub, import into Vercel, set the three variables from `.env.example`, and run `npm run db:setup` once against the production database.

## API
| Route | Auth | Purpose |
|---|---|---|
| POST /api/leads `{name,mobile,city,service,description}` | public | 201, 400 or 409 |
| GET /api/dashboard `?q&service&p1..p8` | public | providers and leads |
| POST /api/subscribe `{providerId}` | `x-admin-key` | pending payment |
| POST /api/webhook/payment-success `{eventId,paymentId,type}` | `x-signature`: hex HMAC-SHA256 of raw body | success or `payment.failed` |
| POST /api/admin `{action,...}` | `x-admin-key` | test tools |

## Database design
`rules` holds who serves what and who is mandatory; `services.cursor` holds the rotation position. `leads` is unique on (mobile, service). `assignments` is keyed on (lead, provider). `providers.used` has a 0-10 check. `notifications` is an outbox. `payments`, `processed_events` and `payment_events` track payments.

## Distribution and concurrency
Each lead is saved and allocated in one transaction holding a Postgres advisory lock, so allocations run one at a time across all server instances. It assigns three providers or none; otherwise the lead stays pending with a reason. Optional providers rotate in id order from the stored cursor, skipping inactive or full ones. Quotas reset monthly (IST). Trade-off: the single lock limits throughput, which is acceptable at this scale.

## Webhook security
The signature is checked in constant time. The event id is inserted under a primary key in the same transaction as the quota reset, and only a pending payment can change, so replays have no effect. A failed payment is final; subscribe again.

## Notifications
Email is simulated. It is sent after commit, so a failure never loses a lead, and retry only updates the outbox.

## Limitations
No provider login, so the dashboard (including customer phone numbers) is public, as the assignment's testing view. Use test data only. Updates use 2-second polling. Subscription expiry is not modelled.
