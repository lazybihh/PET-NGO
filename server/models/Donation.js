import mongoose from 'mongoose';

const attemptSchema = new mongoose.Schema({ provider: { type: String, enum: ['demo', 'razorpay'], required: true }, status: { type: String, enum: ['created', 'authorized', 'captured', 'failed', 'pending', 'cancelled'], required: true }, orderId: { type: String, default: '' }, paymentId: { type: String, default: '' }, message: { type: String, default: '' }, createdAt: { type: Date, default: Date.now } }, { _id: false });
const statusSchema = new mongoose.Schema({ status: String, note: String, at: { type: Date, default: Date.now } }, { _id: false });
const refundSchema = new mongoose.Schema({ providerRefundId: String, amountPaise: { type: Number, required: true }, reason: String, status: { type: String, enum: ['initiated', 'pending', 'processed', 'failed'], default: 'initiated' }, createdAt: { type: Date, default: Date.now } });
const schema = new mongoose.Schema({
  reference: { type: String, required: true, unique: true, immutable: true }, requestId: { type: String, required: true, unique: true, immutable: true }, accessTokenHash: { type: String, required: true, select: false },
  donor: { name: { type: String, required: true, maxlength: 100 }, email: { type: String, default: '', maxlength: 254 }, phone: { type: String, required: true, maxlength: 18 }, anonymous: { type: Boolean, default: false } },
  amountPaise: { type: Number, required: true, min: 100, max: 100000000, validate: Number.isSafeInteger }, currency: { type: String, default: 'INR', immutable: true }, purposeId: { type: String, required: true }, purposeLabel: { type: String, required: true },
  provider: { type: String, enum: ['demo', 'razorpay'], required: true, immutable: true }, mode: { type: String, enum: ['demo', 'test', 'live'], required: true, immutable: true },
  paymentMethod: String,
  orderAuthRejected: { type: Boolean, default: false },
  gatewayOrderId: { type: String, default: '' }, gatewayPaymentId: { type: String, default: '' }, status: { type: String, enum: ['pending', 'processing', 'successful', 'failed', 'cancelled', 'expired', 'partially_refunded', 'refunded'], default: 'pending' },
  attempts: { type: [attemptSchema], default: [] }, refunds: { type: [refundSchema], default: [] }, receipt: { number: { type: String, default: '' }, issuedAt: { type: Date, default: null } },
  consent: { accepted: { type: Boolean, required: true }, acceptedAt: { type: Date, required: true }, policyRevision: { type: String, required: true } }, history: { type: [statusSchema], default: [] }, paidAt: Date,
  reconcileAttempts: { type: Number, default: 0, min: 0 }, reconcileAfter: { type: Date, default: null }, lastReconciledAt: { type: Date, default: null }, reconcileError: { type: String, default: '', maxlength: 200 },
}, { timestamps: true });
schema.index({ status: 1, mode: 1, createdAt: -1 });
schema.index({ purposeId: 1, createdAt: -1 });
schema.index({ provider: 1, mode: 1, status: 1, reconcileAfter: 1, createdAt: 1 });
schema.index({ gatewayOrderId: 1 }, { unique: true, partialFilterExpression: { gatewayOrderId: { $type: 'string', $gt: '' } } });
schema.index({ gatewayPaymentId: 1 }, { unique: true, partialFilterExpression: { gatewayPaymentId: { $type: 'string', $gt: '' } } });
const Donation = mongoose.model('Donation', schema);
export default Donation;
