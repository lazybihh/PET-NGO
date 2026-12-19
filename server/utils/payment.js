const MODES = new Set(['auto', 'demo', 'razorpay', 'disabled']);
const TRUE_FLAGS = new Set(['1', 'true', 'yes', 'on']);

function configError(message) {
  return Object.assign(new Error(message), { status: 503, code: 'PAYMENT_CONFIGURATION_ERROR' });
}

export function gatewayFailureMessage(error, stage) {
  const gatewayStatus = Number(error?.statusCode || error?.status || error?.response?.status);
  if (gatewayStatus === 401 || gatewayStatus === 403) {
    return 'Razorpay rejected the configured credentials. No payment was confirmed. Please contact the team before retrying this donation.';
  }
  return stage === 'resume'
    ? 'Payment gateway is temporarily unavailable. Retry this same request later.'
    : 'Order creation is unconfirmed. Retry the same request to check it.';
}

const flag = value => TRUE_FLAGS.has(String(value || '').trim().toLowerCase());
const numberInRange = (value, fallback, min, max) => {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, Math.floor(parsed)));
};

const disabled = () => ({ enabled: false, provider: 'disabled', mode: 'disabled' });

export function getReconciliationSettings(env = process.env) {
  const intervalMs = numberInRange(env.RAZORPAY_RECONCILE_INTERVAL_MS, 60000, 10000, 3600000);
  const apiTimeoutMs = numberInRange(env.RAZORPAY_API_TIMEOUT_MS, 8000, 1000, 30000);
  return {
    enabled: String(env.RAZORPAY_RECONCILE_ENABLED || 'true').trim().toLowerCase() !== 'false',
    intervalMs,
    initialDelayMs: Math.min(intervalMs, 10000),
    batchSize: numberInRange(env.RAZORPAY_RECONCILE_BATCH_SIZE, 25, 1, 100),
    lookbackHours: numberInRange(env.RAZORPAY_RECONCILE_LOOKBACK_HOURS, 168, 1, 720),
    timeoutMs: apiTimeoutMs,
    maxBackoffMs: Math.min(30 * 60 * 1000, Math.max(intervalMs, intervalMs * 16)),
  };
}

export function getPaymentConfig(env = process.env) {
  const requestedMode = String(env.PAYMENT_MODE || 'auto').trim().toLowerCase();
  if (!MODES.has(requestedMode)) throw configError('PAYMENT_MODE must be auto, demo, razorpay or disabled.');
  if (requestedMode === 'disabled') return disabled();

  const production = String(env.NODE_ENV || '').trim().toLowerCase() === 'production';
  const id = String(env.RAZORPAY_KEY_ID || '').trim();
  const secret = String(env.RAZORPAY_KEY_SECRET || '').trim();
  if (!!id !== !!secret) {
    throw configError('Razorpay configuration is incomplete. Configure RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET together.');
  }

  const hasKeys = !!id && !!secret;
  const demo = () => (production ? disabled() : { enabled: true, provider: 'demo', mode: 'demo' });
  if (requestedMode === 'demo') return demo();
  if (requestedMode === 'razorpay' && !hasKeys) {
    throw configError('Razorpay mode requires RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.');
  }
  if (!hasKeys) return production ? disabled() : { enabled: true, provider: 'demo', mode: 'demo' };

  const keyMode = /^rzp_test_[A-Za-z0-9]+$/.test(id) ? 'test' : /^rzp_live_[A-Za-z0-9]+$/.test(id) ? 'live' : null;
  if (!keyMode) throw configError('RAZORPAY_KEY_ID must be a valid Razorpay test or live key ID.');
  if (!production && keyMode === 'live') {
    throw configError('Non-production environments cannot use live Razorpay credentials.');
  }

  if (keyMode === 'test' && production && !flag(env.RAZORPAY_ALLOW_TEST_IN_PRODUCTION)) {
    throw configError('Production cannot use Razorpay test credentials unless RAZORPAY_ALLOW_TEST_IN_PRODUCTION=true is explicitly set.');
  }
  if (keyMode === 'live' && !flag(env.RAZORPAY_LIVE_ENABLED)) {
    return disabled();
  }

  const webhookSecret = String(env.RAZORPAY_WEBHOOK_SECRET || '').trim();
  const webhookEnabled = flag(env.RAZORPAY_WEBHOOKS_ENABLED) && !!webhookSecret;
  const settings = getReconciliationSettings(env);
  return {
    enabled: true,
    provider: 'razorpay',
    mode: keyMode,
    keyId: id,
    secret,
    webhookEnabled,
    webhookSecret: webhookEnabled ? webhookSecret : '',
    apiTimeoutMs: settings.timeoutMs,
  };
}

export function validateDonationInput(body, page) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw Object.assign(new Error('Invalid donation details.'), { status: 400 });
  const { requestId, name, email = '', phone, amount, purposeId, anonymous, consent } = body;
  if (typeof requestId !== 'string' || !/^[a-f0-9-]{36}$/i.test(requestId || '')) throw Object.assign(new Error('A valid request ID is required.'), { status: 400 });
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 100) throw Object.assign(new Error('Enter a valid full name.'), { status: 400 });
  if (typeof email !== 'string' || email.length > 254 || (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) throw Object.assign(new Error('Enter a valid email address.'), { status: 400 });
  if (typeof phone !== 'string') throw Object.assign(new Error('Enter a valid mobile number.'), { status: 400 });
  const normalizedPhone = String(phone || '').trim().replace(/[\s()-]/g, '').replace(/^\+91/, '');
  if (!/^[6-9]\d{9}$/.test(normalizedPhone)) throw Object.assign(new Error('Enter a valid 10-digit Indian mobile number.'), { status: 400 });
  if (!Number.isSafeInteger(amount) || amount < page.form.minimum || amount > page.form.maximum) throw Object.assign(new Error(`Donation amount must be between ₹${page.form.minimum} and ₹${page.form.maximum}.`), { status: 400 });
  const purpose = page.form.purposes.find(item => item.id === purposeId && item.active);
  if (!purpose) throw Object.assign(new Error('Select an available donation purpose.'), { status: 400 });
  if (consent !== true) throw Object.assign(new Error('Donation policy consent is required.'), { status: 400 });
  return { requestId, donor: { name: name.trim(), email: email.trim().toLowerCase(), phone: normalizedPhone, anonymous: anonymous === true }, amountPaise: amount * 100, purposeId, purposeLabel: purpose.label };
}
