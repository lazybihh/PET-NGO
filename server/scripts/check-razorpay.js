// Run from the server folder:  node scripts/check-razorpay.js
// Loads .env exactly as the server does and makes one read-only call to Razorpay.
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getPaymentConfig } from '../utils/payment.js';
import { gateway } from '../utils/donationGateway.js';

dotenv.config({ path: path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '.env') });

try {
  const config = getPaymentConfig();
  console.log('Payment mode :', config.provider, '/', config.mode, '| enabled:', config.enabled);
  if (config.provider !== 'razorpay') process.exit(1);
  console.log('Key ID       :', config.keyId.slice(0, 12) + '…', `(${config.keyId.length} chars)`);
  console.log('Key secret   :', `${config.secret.length} chars`);
  const result = await gateway(config).orders.all({ count: 1 });
  console.log('RESULT       : OK. Razorpay accepted this key pair.', `(${result.items?.length ?? 0} order(s) returned)`);
} catch (error) {
  console.log('RESULT       : FAILED');
  console.log('HTTP status  :', error?.statusCode ?? error?.status ?? '(none: network/timeout?)');
  console.log('Razorpay says:', error?.error?.description || error?.message || error);
  process.exitCode = 1;
}
