import axios from 'axios';
import Order from '../models/order/Order.js';
import Product from '../models/sellers/product.js';
import Loyalty from '../models/order/Loyalty.js';


// Same constant you use in the checkout controller
// const PAYSTACK_SECRET = process.env.PAYSTACK_SECRET_KEY;

export const CANCELLABLE_STATUSES = ['pending', 'confirmed'];

/**
 * Shared cancellation logic for: buyer cancel, seller reject (and admin cancel).
 * Callers are responsible for authorization and input validation.
 *
 * Returns either:
 *   { error: { status, message } }
 *   { order, refund: { status, message }, warnings }
 */
export const cancelOrderCore = async ({ order, actorId, actorRole, reason }) => {
  // ── Eligibility ──────────────────────────────────────────────
  if (order.status === 'cancelled') {
    return { error: { status: 409, message: 'Order is already cancelled' } };
  }
  if (!CANCELLABLE_STATUSES.includes(order.status)) {
    return {
      error: {
        status: 409,
        message: `Order can no longer be cancelled because it is ${order.status}`,
      },
    };
  }
  if (order.items.some(i => ['processing', 'completed'].includes(i.transferStatus))) {
    return {
      error: {
        status: 409,
        message: 'Seller payout has already started for this order. Please contact support.',
      },
    };
  }

  // ── Claim the cancellation atomically ────────────────────────
  // Only one concurrent request can win, so stock/loyalty are never restored twice.
  const claimed = await Order.findOneAndUpdate(
    { _id: order._id, status: { $in: CANCELLABLE_STATUSES } },
    {
      $set: {
        status: 'cancelled',
        cancelledAt: new Date(),
        cancelledBy: actorId,
        cancelledByRole: actorRole,
        cancellationReason: reason || undefined,
        refundStatus: 'none',
      },
    },
    { new: true }
  );

  if (!claimed) {
    return {
      error: {
        status: 409,
        message: 'Order status changed while processing. Please refresh and try again.',
      },
    };
  }

  // From here the order IS cancelled; clean-up failures become warnings.
  const warnings = [];

  // 1. Restore stock
  try {
    await Product.bulkWrite(
      claimed.items.map(item => ({
        updateOne: {
          filter: { _id: item.product },
          update: { $inc: { stockQuantity: item.quantity } },
        },
      }))
    );
  } catch (err) {
    console.error(`[cancelOrderCore] stock restore failed for ${claimed._id}:`, err);
    warnings.push('Stock could not be restored automatically');
  }

  // 2. Return redeemed loyalty points
  if (claimed.loyaltyPointsUsed > 0) {
    try {
      await Loyalty.findOneAndUpdate(
        { user: claimed.buyer },
        {
          $inc: { usedPoints: -claimed.loyaltyPointsUsed },
          $push: {
            history: {
              type: 'refunded', // must match your Loyalty history enum
              points: claimed.loyaltyPointsUsed,
              description: `Refunded for cancelled order ${claimed.orderNumber}`,
            },
          },
        }
      );
    } catch (err) {
      console.error(`[cancelOrderCore] loyalty refund failed for ${claimed._id}:`, err);
      warnings.push('Loyalty points could not be returned automatically');
    }
  }

  // 3. Refund online payments that were actually paid
  let refundStatus = 'none';
  let refundMessage = null;

  if (claimed.paymentMethod === 'online' && claimed.paymentStatus === 'paid') {
    try {
      await axios.post(
        'https://api.paystack.co/refund',
        {
          transaction: claimed.paystackReference,
          customer_note: `Refund for cancelled order ${claimed.orderNumber}`,
          merchant_note: `Cancelled by ${actorRole}${reason ? `: ${reason}` : ''}`,
        },
        { headers: { Authorization: `Bearer ${PAYSTACK_SECRET}` } }
      );
      refundStatus = 'pending'; // Paystack processes refunds asynchronously
      refundMessage = 'Refund initiated. It may take several business days to reach the buyer.';
    } catch (err) {
      refundStatus = 'failed';
      refundMessage = err?.response?.data?.message || err.message;
      console.error(`[cancelOrderCore] Paystack refund failed for ${claimed._id}:`, refundMessage);
      warnings.push('Refund request failed and needs manual follow-up');
    }

    await Order.updateOne(
      { _id: claimed._id },
      { $set: { refundStatus, refundError: refundStatus === 'failed' ? refundMessage : undefined } }
    );
  }

  // TODO (project-specific): reverse wallet voucher, mark Transaction/settlement
  // history as cancelled, cancel DeliveryRequest, notify the other party.

  const updated = await Order.findById(claimed._id);
  return { order: updated, refund: { status: refundStatus, message: refundMessage }, warnings };
};