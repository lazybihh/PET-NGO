import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getPaymentConfig, validateDonationInput } from '../utils/payment.js';
import { donationPageDefaults } from '../models/DonationPage.js';

const env = overrides => ({ NODE_ENV: 'development', PAYMENT_MODE: 'auto', ...overrides });

test('payment provider selection is deterministic and never silently simulates production payments', () => {
  assert.equal(getPaymentConfig(env({})).provider, 'demo');
  assert.equal(getPaymentConfig(env({ RAZORPAY_KEY_ID: 'rzp_test_fixture', RAZORPAY_KEY_SECRET: 'secret', RAZORPAY_WEBHOOK_SECRET: 'hook' })).mode, 'test');
  assert.equal(getPaymentConfig(env({ NODE_ENV: 'production' })).enabled, false);
  assert.equal(getPaymentConfig(env({ NODE_ENV: 'production', RAZORPAY_KEY_ID: 'rzp_live_testfixture', RAZORPAY_KEY_SECRET: 'secret', RAZORPAY_WEBHOOK_SECRET: 'hook' })).mode, 'live');
  assert.equal(getPaymentConfig(env({ PAYMENT_MODE: 'demo' })).provider, 'demo');
  assert.equal(getPaymentConfig(env({ NODE_ENV: 'production', PAYMENT_MODE: 'demo' })).enabled, false);
  assert.equal(getPaymentConfig(env({ NODE_ENV: 'production', PAYMENT_MODE: 'demo', DEMO_PAYMENTS_ALLOWED: 'true' })).enabled, false);
  assert.equal(getPaymentConfig(env({ PAYMENT_MODE: 'disabled', RAZORPAY_KEY_ID: 'rzp_test_testfixture', RAZORPAY_KEY_SECRET: 'secret', RAZORPAY_WEBHOOK_SECRET: 'hook' })).enabled, false);
  assert.throws(() => getPaymentConfig(env({ RAZORPAY_KEY_ID: 'key' })), /incomplete/);
  assert.throws(() => getPaymentConfig(env({ RAZORPAY_KEY_ID: 'key', RAZORPAY_KEY_SECRET: 'secret' })), /incomplete/);
  assert.throws(() => getPaymentConfig(env({ PAYMENT_MODE: 'razorpay' })), /requires complete/);
  assert.throws(() => getPaymentConfig(env({ RAZORPAY_KEY_ID: 'invalid_key', RAZORPAY_KEY_SECRET: 'secret', RAZORPAY_WEBHOOK_SECRET: 'hook' })), /valid Razorpay/);
  assert.throws(() => getPaymentConfig(env({ NODE_ENV: 'development', RAZORPAY_KEY_ID: 'rzp_live_fixture', RAZORPAY_KEY_SECRET: 'secret', RAZORPAY_WEBHOOK_SECRET: 'hook' })), /cannot use live/);
  assert.throws(() => getPaymentConfig(env({ NODE_ENV: 'production', RAZORPAY_KEY_ID: 'rzp_test_fixture', RAZORPAY_KEY_SECRET: 'secret', RAZORPAY_WEBHOOK_SECRET: 'hook' })), /cannot use Razorpay test/);
  assert.equal(getPaymentConfig(env({ NODE_ENV: 'production', PAYMENT_MODE: 'demo', DEMO_PAYMENTS_ALLOWED: 'true', DEMO_ACCESS_KEY: 'demo-secret' })).enabled, false);
  assert.throws(() => getPaymentConfig(env({ PAYMENT_MODE: 'unknown' })), /PAYMENT_MODE/);
});

test('donation validation enforces rupee limits, active purposes, consent and Indian mobile numbers', () => {
  const body = { requestId: 'b20c1b17-b59e-4f72-b29d-42fcb7f8c3b9', name: 'Test Donor', email: 'donor@example.com', phone: '+91 9876543210', amount: 500, purposeId: 'general', anonymous: true, consent: true, accessToken: 'x'.repeat(64) };
  const result = validateDonationInput(body, donationPageDefaults);
  assert.equal(result.amountPaise, 50000);
  assert.equal(result.donor.phone, '9876543210');
  assert.equal(result.purposeLabel, 'Wherever needed most');
  assert.throws(() => validateDonationInput({ ...body, amount: 1 }, donationPageDefaults), /between/);
  assert.throws(() => validateDonationInput({ ...body, purposeId: 'deleted-purpose' }, donationPageDefaults), /available donation purpose/);
  assert.throws(() => validateDonationInput({ ...body, consent: false }, donationPageDefaults), /consent/);
  assert.throws(() => validateDonationInput({ ...body, phone: '12345' }, donationPageDefaults), /mobile/);
  assert.throws(() => validateDonationInput({ ...body, amount: 500.5 }, donationPageDefaults), /between/);
});
