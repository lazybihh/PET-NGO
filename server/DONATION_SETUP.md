# Kind Pet Soul — Donation module setup

## Files and routes added

- `models/DonationPage.js` — editable donation page defaults and `$setOnInsert` initialization.
- `models/Donation.js` — unified donation transaction records, attempts, refunds, consent, receipt and status history.
- `models/PaymentEvent.js` — durable unique Razorpay webhook event IDs.
- `routes/donationRoutes.js` — public donation APIs and authenticated admin content, listing, detail, export and demo-refund APIs.
- `utils/payment.js` — server-side payment mode selection and donation input validation.
- `tests/donation.test.js` — provider configuration and input validation tests.

Public endpoints:

- `GET /api/donation`
- `GET /api/donation/config`
- `POST /api/donation/order`
- `POST /api/donation/demo/complete`
- `POST /api/donation/verify`
- `GET /api/donation/status/:reference` (requires `X-Donation-Access`)
- `GET /api/donation/receipt/:reference` (requires `X-Donation-Access`)
- `POST /api/donation/webhook` (Razorpay signature verified against raw body; payment captured/failed events handled)

Admin endpoints:

- `GET /api/admin/donation`
- `PUT /api/admin/donation`
- `GET /api/admin/donations`
- `GET /api/admin/donations/export`
- `GET /api/admin/donations/:id`
- `POST /api/admin/donations/:id/refund`
- `POST /api/admin/donations/:id/reconcile` (queries the existing Razorpay order; never accepts a manually supplied success status)
- `GET /api/admin/donations/:id/receipt`

## Environment configuration

Add these to the server `.env` (do not commit real credentials):

```env
PAYMENT_MODE=auto
RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
RAZORPAY_WEBHOOK_SECRET=
```

- `auto`: demo in development with no Razorpay credentials; Razorpay when all three credentials are present; disabled in production without credentials. Key IDs must use the matching `rzp_test_` or `rzp_live_` prefix.
- `demo`: simulated payments in non-production environments only. Production demo is disabled.
- `razorpay`: requires key ID, key secret and webhook secret.
- `disabled`: disables checkout.

The backend decides the provider. A client cannot choose or override the payment mode.

## Important activation requirements

1. Publish the current Privacy Policy and Terms & Conditions from the existing admin policy editors. New donation creation is deliberately blocked until both published versions exist; the exact published revisions are stored with donor consent.
2. Run `npm install` from the server directory to synchronize the lockfile and install the Razorpay SDK. The registry was unreachable in the implementation environment, so `package-lock.json` could not be regenerated here; do not use `npm ci` until after this synchronization.
3. Configure `CLIENT_ORIGIN`, MongoDB and the payment environment variables.
4. For Razorpay, configure the webhook URL as `https://YOUR_API_HOST/api/donation/webhook` and use the same webhook secret in the server environment. Configure payment captured/failed webhook events in the Razorpay dashboard.
5. Verify NGO legal/registration details, bank arrangements, donor eligibility and statutory receipt requirements before enabling live payments.

## Safety / current implementation boundaries

- Demo payments, result states, secure status lookup, demo receipts, admin listing/detail, CSV export and simulated demo refunds are implemented.
- Razorpay order creation, hosted Checkout, signature verification, independent payment fetch, and authenticated/deduplicated payment captured/failed/authorized webhooks are wired for test/live configuration.
- Live refunds and Razorpay test refunds are deliberately disabled. Only demo refunds can be initiated. Do not enable gateway refunds until dedicated role permissions, gateway initiation, webhook reconciliation and audit requirements are completed.
- Receipt PDFs are acknowledgement documents. No NGO registration number, address, tax exemption, FCRA claim or statutory certificate has been invented. Demo/test receipts are explicitly marked as having no monetary or tax value.
- The admin editor covers introduction and impact images, text, amounts, purposes, impact cards, notices and FAQs. Official bank-transfer details and receipt email delivery are not configured; no NGO banking or registration details have been invented.
- Admin reporting now includes financial summary statistics, a 12-month donation trend, purpose breakdown, provider/mode filters, multi-select and selected-record CSV export. CSV export is streamed and formula-protected. Razorpay orders can be reconciled directly against gateway payment records.
- Donation content validation and revision conflict checks are server-side. Historical purpose labels are snapshotted on each donation.
- The source ZIP supplied for the frontend did not include the frontend root package manifest, `public` assets or the full repository, so a frontend production build and browser end-to-end test could not be run from these uploads.
