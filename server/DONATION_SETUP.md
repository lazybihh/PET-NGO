# Kind Pet Soul — Donation module setup

## Files and routes

- `models/DonationPage.js` — editable donation page defaults and `$setOnInsert` initialization.
- `models/Donation.js` — donation records, attempts, refunds, consent, receipt, status history and reconciliation retry metadata.
- `models/PaymentEvent.js` — optional legacy webhook event deduplication. Not used for normal payment completion.
- `routes/donationRoutes.js` — public donation APIs and authenticated admin content, listing, detail, export, reconciliation and demo-refund APIs.
- `utils/payment.js` — server-side payment mode selection, reconciliation settings and donation input validation.
- `utils/donationGateway.js` — Razorpay order recovery, verification helpers, payment/refund recording, API reconciliation and scheduler.
- `tests/donation.test.js` and `tests/donationPayments.test.js` — configuration, validation, mocked Razorpay flow, reconciliation and persistence/concurrency tests.

Public endpoints:

- `GET /api/donation`
- `GET /api/donation/config` — returns `enabled`, `provider`, `mode` and `keyId` only. It never returns the key secret.
- `POST /api/donation/order` — validates the donation and creates the Razorpay order server-side.
- `POST /api/donation/demo/complete` — demo mode only. Never usable for Razorpay donations.
- `POST /api/donation/verify` — Razorpay checkout signature verification plus independent payment fetch.
- `GET /api/donation/status/:reference` — requires `X-Donation-Access`.
- `GET /api/donation/receipt/:reference` — requires `X-Donation-Access`; available only after verified successful payment.
- `POST /api/donation/webhook` — optional legacy endpoint; returns `503` unless `RAZORPAY_WEBHOOKS_ENABLED=true` and `RAZORPAY_WEBHOOK_SECRET` are set. Not required.

Admin endpoints:

- `GET /api/admin/donation`
- `PUT /api/admin/donation`
- `GET /api/admin/donations` — supports mode, status, provider, `unresolved=1`, purpose, date and search filters.
- `GET /api/admin/donations/export`
- `GET /api/admin/donations/:id`
- `POST /api/admin/donations/:id/reconcile` — fetches and verifies actual Razorpay payment records. There is no manual "Mark as Paid" action.
- `POST /api/admin/donations/:id/refund` — simulated demo refunds only; Razorpay refunds remain disabled.
- `GET /api/admin/donations/:id/receipt`

## Environment configuration

Add these to the server `.env` (never commit real credentials and do not put them in frontend code):

```env
PAYMENT_MODE=auto
RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
RAZORPAY_ALLOW_TEST_IN_PRODUCTION=false
RAZORPAY_LIVE_ENABLED=false
RAZORPAY_RECONCILE_ENABLED=true
RAZORPAY_RECONCILE_INTERVAL_MS=60000
RAZORPAY_RECONCILE_BATCH_SIZE=25
RAZORPAY_RECONCILE_LOOKBACK_HOURS=168
RAZORPAY_API_TIMEOUT_MS=8000
```

Optional legacy webhook variables (leave disabled by default):

```env
RAZORPAY_WEBHOOKS_ENABLED=false
RAZORPAY_WEBHOOK_SECRET=
```

Example placeholders only: `RAZORPAY_KEY_ID=rzp_test_XXXXXXXXXXXXXX` or `rzp_live_XXXXXXXXXXXXXX`, and `RAZORPAY_KEY_SECRET=your_key_secret`. Only the key ID and key secret are required for Razorpay. No webhook URL, webhook secret or webhook event is required.

### Mode selection

- `PAYMENT_MODE=auto` (default):
  - Development with no credentials: demo payments.
  - Development with a valid `rzp_test_` key pair: Razorpay test checkout.
  - Development with incomplete or invalid credentials: configuration error, never a demo fallback.
  - Production with no credentials: donations disabled.
  - Production with test credentials: configuration error unless `RAZORPAY_ALLOW_TEST_IN_PRODUCTION=true`.
  - Production with live credentials: disabled unless `RAZORPAY_LIVE_ENABLED=true`.
- `PAYMENT_MODE=demo`: simulated payments in non-production only. Production demo is always disabled.
- `PAYMENT_MODE=razorpay`: requires a complete valid key pair.
- `PAYMENT_MODE=disabled`: disables checkout.

Key ID and key secret must be supplied together. Key ID prefixes must match: `rzp_test_` is test mode, `rzp_live_` is live mode. Live credentials are rejected outside production. The backend decides the provider and mode; the frontend cannot choose or override them. The key secret stays on the server and is not included in public APIs, logs or error responses.

## Webhook-free payment architecture

1. The backend validates the amount, purpose, donor details and policy consent. It creates the Razorpay order server-side and stores the expected amount, currency, mode and order ID on the donation.
2. The frontend opens Razorpay Checkout using the public key ID and order ID. Card, UPI PIN and banking data are handled only by Razorpay Checkout and are never collected or stored by this website.
3. On callback, `POST /api/donation/verify` verifies the Razorpay signature against the original stored order ID. It then fetches the payment from Razorpay and checks that the payment ID, order ID, exact amount and currency match.
4. A donation becomes `successful` only when Razorpay reports the payment as captured (`captured: true`). An `authorized` but uncaptured payment becomes `processing`, not successful.
5. Duplicate and concurrent verification requests are safe: database filters and unique indexes allow one captured payment and one receipt only. Repeated requests return the existing verified result.
6. If the browser closes before verification, the server-side reconciliation job recovers the payment from Razorpay APIs.

## Automatic API-based reconciliation

`startReconciliationScheduler()` runs inside the existing Express server after startup. It does not need Redis, a separate worker or webhooks.

- It scans unresolved Razorpay donations with stored order IDs (pending, processing, failed, cancelled or expired), restricted to the active mode and a configurable lookback window.
- It calls `GET /v1/orders/:id/payments` for each order, validates order, amount, currency and payment status, then updates donations through the same verified payment workflow used by `/donation/verify`.
- Captured payments are recovered even when no frontend callback was received. Receipts are generated only once through the atomic payment update.
- It handles multiple attempts: a captured or authorized payment is chosen ahead of failed attempts; failed attempts are recorded without overwriting a paid donation; a pending (`created`) attempt prevents premature failure marking.
- Refund statuses are reconciled from `GET /v1/payments/:id/refunds` for captured payments with refunds.
- Bounded batches (`RAZORPAY_RECONCILE_BATCH_SIZE`), interval (`RAZORPAY_RECONCILE_INTERVAL_MS`), lookback window (`RAZORPAY_RECONCILE_LOOKBACK_HOURS`) and API timeout (`RAZORPAY_API_TIMEOUT_MS`) limit gateway usage.
- Temporary Razorpay API errors or timeouts never mark a donation as failed. The donation keeps its status, records a safe retry message, and is retried with exponential backoff up to 30 minutes. Retry metadata is stored in MongoDB, so recovery continues after a server restart.
- Only one reconciliation run executes at a time in a process. Concurrent processes are still safe because payment, refund and receipt updates use atomic database filters and unique indexes.

## Razorpay dashboard prerequisites (no webhooks)

- Use test keys for testing and live keys only after the Razorpay account is activated and KYC is complete.
- Enable the payment methods you want to accept in the Razorpay dashboard.
- Configure payment capture settings on the Razorpay dashboard: **Account & Settings → Payments and refunds → Capture and refund settings** (or **Payment capture settings**). **Auto-capture all payments** is recommended. Capture settings apply to payments created with the Orders API, which this module uses.
- If you use manual capture, capture authorized payments from the Razorpay dashboard within the capture window. Uncaptured authorized payments are not marked successful by this module and Razorpay auto-refunds them after its capture timeout (currently up to 3 days in the dashboard capture settings documentation).
- No webhook URL or webhook events need to be configured in the Razorpay dashboard. Leave `RAZORPAY_WEBHOOKS_ENABLED=false` unless legacy webhook handling is explicitly wanted later.

## Diagnosing pending payments

- Open **Admin → Donations**, choose the matching payment mode, and use **Unresolved Razorpay** (or the `pending` / `processing` status filter).
- Open a donation record to see the gateway order ID, payment ID, attempts, status history, reconciliation attempts, last check time, next automatic check and last error.
- Use **Reconcile with Razorpay** to request an immediate API check. This fetches and verifies actual Razorpay records and cannot force a status manually.
- Check the Razorpay dashboard by order/payment ID to confirm whether the payment is captured, authorized, failed or refunded.
- Do not ask the donor to pay again while the original order is pending or processing.

## Production activation checklist

1. Publish the current Privacy Policy and Terms & Conditions in the admin policy editors. New donations are blocked until both are published.
2. Configure `NODE_ENV=production`, `CLIENT_ORIGIN` (HTTPS), MongoDB and `PAYMENT_MODE=auto` with live `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` on the server only.
3. Confirm Razorpay dashboard payment methods and auto-capture settings.
4. Set `RAZORPAY_LIVE_ENABLED=true` only after review and approval. Keep it false until ready.
5. Keep `RAZORPAY_ALLOW_TEST_IN_PRODUCTION=false` in production. If a staging deployment must use test keys, use an isolated non-production deployment or explicitly set the flag there.
6. Verify NGO legal/registration details, banking details and statutory receipt requirements. Receipt PDFs are acknowledgements, not statutory tax certificates. Demo and test receipts are marked as having no monetary or tax value.
7. Confirm logs, error responses and public APIs do not expose the key secret. Never commit `.env`.
8. Keep reconciliation enabled and monitor unresolved donations after launch.

## Safety boundaries

- Demo payments, result states, secure status lookup, demo receipts, admin listing/detail, CSV export and simulated demo refunds are implemented.
- Razorpay live refunds and gateway-initiated refunds are deliberately disabled. Only demo refunds can be initiated from the admin dashboard. Refund statuses reported by Razorpay are reconciled and displayed.
- Admin totals are separated by mode; demo and test transactions do not inflate live totals.
- Demo endpoints reject Razorpay donations and are unavailable in production or when Razorpay is configured.
- Automated payment tests use mocked Razorpay API responses and isolated MongoDB databases. They do not initiate real payments, refunds or Razorpay test-mode transactions. A real test-mode checkout must be verified separately with test keys.
