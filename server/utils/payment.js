const MODES = new Set(['auto', 'demo', 'razorpay', 'disabled']);
const TRUE_FLAGS = new Set(['1', 'true', 'yes', 'on']);

const REQUEST_ID_PATTERN = /^[a-f0-9-]{36}$/i;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const INDIAN_MOBILE_PATTERN = /^[6-9]\d{9}$/;

function configError(message) {
  const error = new Error(message);
  error.status = 503;
  error.code = 'PAYMENT_CONFIGURATION_ERROR';
  return error;
}

function validationError(message) {
  const error = new Error(message);
  error.status = 400;
  return error;
}

export function isGatewayAuthError(error) {
  const gatewayStatus = Number(error?.statusCode || error?.status || error?.response?.status);

  return gatewayStatus === 401 || gatewayStatus === 403;
}

export function gatewayFailureMessage(error, stage) {
  if (isGatewayAuthError(error)) {
    return 'Razorpay rejected the configured credentials. No payment was confirmed. Please contact the team before retrying this donation.';
  }

  if (stage === 'resume') {
    return 'Payment gateway is temporarily unavailable. Retry this same request later.';
  }

  return 'Order creation is unconfirmed. Retry the same request to check it.';
}

function isEnabled(value) {
  return TRUE_FLAGS.has(String(value || '').trim().toLowerCase());
}

function disabledPayments() {
  return { enabled: false, provider: 'disabled', mode: 'disabled' };
}

function demoPayments() {
  return { enabled: true, provider: 'demo', mode: 'demo' };
}

// Background checks recover payments if checkout closes before verification.
export function getReconciliationSettings() {
  return {
    enabled: true,
    intervalMs: 60000,
    initialDelayMs: 10000,
    batchSize: 25,
    lookbackHours: 168,
    timeoutMs: 8000,
    maxBackoffMs: 960000,
  };
}

export function getPaymentConfig(env = process.env) {
  const requestedMode = String(env.PAYMENT_MODE || 'auto').trim().toLowerCase();

  if (!MODES.has(requestedMode)) {
    throw configError('PAYMENT_MODE must be auto, demo, razorpay or disabled.');
  }
  if (requestedMode === 'disabled') {
    return disabledPayments();
  }

  const production = String(env.NODE_ENV || '').trim().toLowerCase() === 'production';
  const keyId = String(env.RAZORPAY_KEY_ID || '').trim();
  const secret = String(env.RAZORPAY_KEY_SECRET || '').trim();

  // Both credentials must be present together.
  if (Boolean(keyId) !== Boolean(secret)) {
    throw configError('Razorpay configuration is incomplete. Configure RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET together.');
  }

  const hasKeys = Boolean(keyId && secret);
  if (requestedMode === 'demo') {
    return production ? disabledPayments() : demoPayments();
  }
  if (requestedMode === 'razorpay' && !hasKeys) {
    throw configError('Razorpay mode requires RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.');
  }
  if (!hasKeys) {
    return production ? disabledPayments() : demoPayments();
  }

  // Razorpay key prefixes identify the payment environment.
  let keyMode;
  if (/^rzp_test_[A-Za-z0-9]+$/.test(keyId)) {
    keyMode = 'test';
  } else if (/^rzp_live_[A-Za-z0-9]+$/.test(keyId)) {
    keyMode = 'live';
  } else {
    throw configError('RAZORPAY_KEY_ID must be a valid Razorpay test or live key ID.');
  }

  // Live payments require explicit production activation.
  if (!production && keyMode === 'live') {
    throw configError('Non-production environments cannot use live Razorpay credentials.');
  }
  if (keyMode === 'test' && production && !isEnabled(env.RAZORPAY_ALLOW_TEST_IN_PRODUCTION)) {
    throw configError('Production cannot use Razorpay test credentials unless RAZORPAY_ALLOW_TEST_IN_PRODUCTION=true is explicitly set.');
  }
  if (keyMode === 'live' && !isEnabled(env.RAZORPAY_LIVE_ENABLED)) {
    return disabledPayments();
  }

  const webhookSecret = String(env.RAZORPAY_WEBHOOK_SECRET || '').trim();
  const webhookEnabled = isEnabled(env.RAZORPAY_WEBHOOKS_ENABLED) && Boolean(webhookSecret);
  const settings = getReconciliationSettings();

  return {
    enabled: true,
    provider: 'razorpay',
    mode: keyMode,
    keyId,
    secret,
    webhookEnabled,
    webhookSecret: webhookEnabled ? webhookSecret : '',
    apiTimeoutMs: settings.timeoutMs,
  };
}

export function validateDonationInput(body, page) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw validationError('Invalid donation details.');
  }

  const {
    requestId,
    name,
    email = '',
    phone,
    amount,
    purposeId,
    anonymous,
    consent,
  } = body;

  // The request ID lets the server recognize a retried donation.
  if (typeof requestId !== 'string' || !REQUEST_ID_PATTERN.test(requestId)) {
    throw validationError('A valid request ID is required.');
  }

  if (typeof name !== 'string' || !name.trim() || name.trim().length > 100) {
    throw validationError('Enter a valid full name.');
  }

  if (typeof email !== 'string' || email.length > 254) {
    throw validationError('Enter a valid email address.');
  }
  if (email && !EMAIL_PATTERN.test(email)) {
    throw validationError('Enter a valid email address.');
  }

  if (typeof phone !== 'string') {
    throw validationError('Enter a valid mobile number.');
  }

  // Remove spaces, parentheses, hyphens and the optional Indian country code.
  const normalizedPhone = phone.trim()
    .replace(/[\s()-]/g, '')
    .replace(/^\+91/, '');

  if (!INDIAN_MOBILE_PATTERN.test(normalizedPhone)) {
    throw validationError('Enter a valid 10-digit Indian mobile number.');
  }

  const { minimum, maximum } = page.form;
  if (!Number.isSafeInteger(amount) || amount < minimum || amount > maximum) {
    throw validationError(`Donation amount must be between ₹${minimum} and ₹${maximum}.`);
  }

  const purpose = page.form.purposes.find(item => item.id === purposeId && item.active);
  if (!purpose) {
    throw validationError('Select an available donation purpose.');
  }
  if (consent !== true) {
    throw validationError('Donation policy consent is required.');
  }

  // Razorpay expects amounts in paise (100 paise = 1 rupee).
  return {
    requestId,
    donor: {
      name: name.trim(),
      email: email.trim().toLowerCase(),
      phone: normalizedPhone,
      anonymous: anonymous === true,
    },
    amountPaise: amount * 100,
    purposeId,
    purposeLabel: purpose.label,
  };
}
