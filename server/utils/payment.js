const MODES = new Set(['auto', 'demo', 'razorpay', 'disabled']);

function configError(message) {
  return Object.assign(new Error(message), { status: 503, code: 'PAYMENT_CONFIGURATION_ERROR' });
}

export function getPaymentConfig(env = process.env) {
  const requestedMode = String(env.PAYMENT_MODE || 'auto').trim().toLowerCase();
  if (!MODES.has(requestedMode)) throw configError('PAYMENT_MODE must be auto, demo, razorpay or disabled.');
  if (requestedMode === 'disabled') return { enabled: false, provider: 'disabled', mode: 'disabled' };

  const id = String(env.RAZORPAY_KEY_ID || '').trim();
  const secret = String(env.RAZORPAY_KEY_SECRET || '').trim();
  const webhookSecret = String(env.RAZORPAY_WEBHOOK_SECRET || '').trim();
  const configured = [id, secret, webhookSecret].filter(Boolean).length;
  if (configured > 0 && configured !== 3) {
    throw configError('Razorpay configuration is incomplete. Configure the key ID, key secret and webhook secret together.');
  }

  const production = String(env.NODE_ENV || '').trim().toLowerCase() === 'production';
  if (requestedMode === 'demo') {
    if (production) {
      return { enabled: false, provider: 'disabled', mode: 'disabled' };
    }
    return { enabled: true, provider: 'demo', mode: 'demo' };
  }

  if (requestedMode === 'razorpay' && configured !== 3) {
    throw configError('Razorpay mode requires complete Razorpay credentials and a webhook secret.');
  }

  if (configured === 3) {
    const keyMode = /^rzp_test_[A-Za-z0-9]+$/.test(id) ? 'test' : /^rzp_live_[A-Za-z0-9]+$/.test(id) ? 'live' : null;
    if (!keyMode) throw configError('RAZORPAY_KEY_ID must be a valid Razorpay test or live key ID.');
    if (production && keyMode !== 'live') {
      throw configError('Production cannot use Razorpay test credentials. Use an isolated non-production deployment for test payments.');
    }
    if (!production && keyMode !== 'test') {
      throw configError('Non-production environments cannot use live Razorpay credentials.');
    }
    return { enabled: keyMode !== 'live', provider: 'razorpay', mode: keyMode, keyId: id, secret, webhookSecret };
  }

  if (requestedMode === 'razorpay') throw configError('Razorpay mode requires complete credentials.');
  if (production) return { enabled: false, provider: 'disabled', mode: 'disabled' };
  return { enabled: true, provider: 'demo', mode: 'demo' };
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
