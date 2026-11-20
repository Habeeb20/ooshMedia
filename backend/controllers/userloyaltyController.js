// controllers/admin/userLoyaltyController.js
import User from '../models/user.js';
import mongoose from 'mongoose';
import crypto from 'crypto';


// Placeholders: set these to match your real business rules
export const REFERRAL_SIGNUP_POINTS = 20;
const POINT_VALUE_NGN = Number(process.env.REFERRAL_POINT_VALUE_NGN) || 1;      // ₦ per point
const MIN_REDEEM_POINTS = Number(process.env.REFERRAL_MIN_REDEEM_POINTS) || 50; // minimum per redemption
const HISTORY_LIMIT = 100; // newest entries kept on the user document

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O/1/I to avoid typos

class ReferralError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const handleError = (res, error, label) => {
  if (error instanceof ReferralError) {
    return res.status(error.status).json({ success: false, message: error.message });
  }
  console.error(`${label} error:`, error);
  return res.status(500).json({ success: false, message: 'Server error' });
};

// ==================== HELPERS ====================

const generateReferralCode = (user) => {
  const prefix = (user.username || user.firstName || 'USER')
    .replace(/[^a-z]/gi, '')
    .toUpperCase()
    .slice(0, 4)
    .padEnd(4, 'X');
  const suffix = Array.from(crypto.randomBytes(4), (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
  return `${prefix}${suffix}`; // e.g. JOHN7K9Q
};

// Returns the user's own referral code, creating one if they don't have it yet
export const ensureReferralCode = async (user) => {
  if (user.referralCode) return user.referralCode;

  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const updated = await User.findOneAndUpdate(
        {
          _id: user._id,
          $or: [{ referralCode: { $exists: false } }, { referralCode: null }, { referralCode: '' }],
        },
        { $set: { referralCode: generateReferralCode(user) } },
        { new: true, projection: { referralCode: 1 } }
      );
      if (updated) return updated.referralCode;

      // Someone else set it between our read and write
      const fresh = await User.findById(user._id).select('referralCode').lean();
      return fresh.referralCode;
    } catch (err) {
      if (err.code !== 11000) throw err; // code collision: try another
    }
  }
  throw new Error('Could not generate a unique referral code');
};

// Call this from signup when someone registers with a valid code
export const awardReferralPoints = async (
  referrerId,
  { referredUserId, points = REFERRAL_SIGNUP_POINTS } = {}
) => {
  const updated = await User.findByIdAndUpdate(
    referrerId,
    {
      $inc: { referralPoints: points, referralCount: 1 },
      $push: {
        referralHistory: {
          $each: [{
            kind: 'earned',
            points,
            reason: 'Someone signed up with your referral code',
            referredUser: referredUserId,
            createdAt: new Date(),
          }],
          $slice: -HISTORY_LIMIT,
        },
      },
    },
    { new: true, projection: { referralPoints: 1 } }
  );

  return updated ? updated.referralPoints : null;
};

/**
 * Spends points in ONE atomic update (balance check, deduction, counters and history).
 * Use this directly from checkout/payment code too, passing the order id as `reference`.
 */
export const redeemReferralPoints = async (
  userId,
  points,
  { purpose = 'general', reference, reason } = {}
) => {
  if (!Number.isInteger(points) || points <= 0) {
    throw new ReferralError(400, 'Points must be a positive whole number');
  }
  if (points < MIN_REDEEM_POINTS) {
    throw new ReferralError(400, `Minimum redemption is ${MIN_REDEEM_POINTS} points`);
  }

  const nairaValue = points * POINT_VALUE_NGN;
  const redemptionId = new mongoose.Types.ObjectId();

  const filter = {
    _id: userId,
    referralPoints: { $gte: points },
    loyaltyUsageAllowed: { $ne: false },
    isBlacklisted: { $ne: true },
  };
  // Same reference twice = same redemption, so it must not match a second time
  if (reference) {
    filter.referralHistory = { $not: { $elemMatch: { kind: 'redeemed', reference } } };
  }

  const updated = await User.findOneAndUpdate(
    filter,
    {
      $inc: {
        referralPoints: -points,
        referralPointsUsed: points,
        referralValueUsed: nairaValue,
      },
      $push: {
        referralHistory: {
          $each: [{
            _id: redemptionId,
            kind: 'redeemed',
            points,
            purpose,
            reason,
            reference,
            nairaValue,
            createdAt: new Date(),
          }],
          $slice: -HISTORY_LIMIT,
        },
      },
    },
    { new: true, projection: { referralPoints: 1 } }
  );

  if (updated) {
    return {
      redemptionId,
      points,
      nairaValue,
      balance: updated.referralPoints,
      reference: reference || null,
      duplicate: false,
    };
  }

  // Nothing matched: work out why, so the error message is useful
  const u = await User.findById(userId)
    .select('+referralHistory referralPoints loyaltyUsageAllowed isBlacklisted')
    .lean();
  if (!u) throw new ReferralError(404, 'User not found');

  if (reference) {
    const previous = (u.referralHistory || []).find(
      (h) => h.kind === 'redeemed' && h.reference === reference
    );
    if (previous) {
      return {
        redemptionId: previous._id,
        points: previous.points,
        nairaValue: previous.nairaValue,
        balance: u.referralPoints || 0,
        reference,
        duplicate: true,
      };
    }
  }

  if (u.isBlacklisted || u.loyaltyUsageAllowed === false) {
    throw new ReferralError(403, 'Referral points cannot be used on this account');
  }
  throw new ReferralError(400, `Insufficient points. You have ${u.referralPoints || 0}.`);
};

// ==================== GET CODE + POINTS ====================

/**
 * @swagger
 * components:
 *   schemas:
 *     ReferralHistoryEntry:
 *       type: object
 *       properties:
 *         _id:
 *           type: string
 *         kind:
 *           type: string
 *           enum: [earned, redeemed]
 *         points:
 *           type: integer
 *           description: Always positive; `kind` tells you whether it was added or spent
 *         reason:
 *           type: string
 *         purpose:
 *           type: string
 *         nairaValue:
 *           type: number
 *           description: Value of the points at redemption time
 *         reference:
 *           type: string
 *         referredUser:
 *           type: object
 *           description: Present on `earned` entries
 *           properties:
 *             _id:
 *               type: string
 *             firstName:
 *               type: string
 *             lastName:
 *               type: string
 *             username:
 *               type: string
 *             profilePicture:
 *               type: string
 *         createdAt:
 *           type: string
 *           format: date-time
 *
 * /api/users/referral:
 *   get:
 *     summary: Get the logged-in user's referral code, points balance and usage summary
 *     description: >
 *       Creates the user's referral code on first call if they don't have one yet.
 *       `canRedeem` is false when the balance is below the minimum, or when an admin
 *       has disabled loyalty usage for the account.
 *     tags: [Referral]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Referral details
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: object
 *                   properties:
 *                     referralCode:
 *                       type: string
 *                       example: JOHN7K9Q
 *                     shareLink:
 *                       type: string
 *                     points:
 *                       type: integer
 *                       description: Current balance
 *                     pointsValue:
 *                       type: number
 *                       description: Current balance in Naira
 *                     pointValue:
 *                       type: number
 *                       description: Naira value of one point
 *                     minRedeemPoints:
 *                       type: integer
 *                     canRedeem:
 *                       type: boolean
 *                     referralCount:
 *                       type: integer
 *                       description: People who signed up with this user's code
 *                     totalPointsUsed:
 *                       type: integer
 *                     totalValueUsed:
 *                       type: number
 *       401:
 *         description: Missing or invalid bearer token
 *       404:
 *         description: User not found
 *       500:
 *         description: Server error
 */
export const getReferralInfo = async (req, res) => {
  try {
    const user = await User.findById(req.user._id)
      .select(
        'firstName username referralCode referralPoints referralCount referralPointsUsed referralValueUsed loyaltyUsageAllowed isBlacklisted'
      )
      .lean();

    if (!user) return res.status(404).json({ success: false, message: 'User not found' });

    const referralCode = await ensureReferralCode(user);
    const points = user.referralPoints || 0;

    res.status(200).json({
      success: true,
      data: {
        referralCode,
        shareLink: `${process.env.CLIENT_URL}/signup?ref=${referralCode}`,
        points,
        pointsValue: points * POINT_VALUE_NGN,
        pointValue: POINT_VALUE_NGN,
        minRedeemPoints: MIN_REDEEM_POINTS,
        canRedeem:
          user.loyaltyUsageAllowed !== false && !user.isBlacklisted && points >= MIN_REDEEM_POINTS,
        referralCount: user.referralCount || 0,
        totalPointsUsed: user.referralPointsUsed || 0,
        totalValueUsed: user.referralValueUsed || 0,
      },
    });
  } catch (error) {
    handleError(res, error, 'getReferralInfo');
  }
};

// ==================== USE (REDEEM) POINTS ====================

/**
 * @swagger
 * /api/users/referral/redeem:
 *   post:
 *     summary: Use referral points
 *     description: >
 *       Deducts points from the logged-in user's balance and records the redemption.
 *       The deduction is atomic, so the balance can never go negative. Send a unique
 *       `reference` (for example an order id) to make retries safe: repeating the same
 *       reference returns the original redemption with `duplicate: true` and does not
 *       charge again.
 *     tags: [Referral]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [points]
 *             properties:
 *               points:
 *                 type: integer
 *                 minimum: 1
 *               purpose:
 *                 type: string
 *                 example: order_discount
 *               reference:
 *                 type: string
 *                 description: Idempotency key, unique per redemption
 *                 example: ORD-10293
 *     responses:
 *       201:
 *         description: Points redeemed
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                 data:
 *                   type: object
 *                   properties:
 *                     redemptionId:
 *                       type: string
 *                     pointsUsed:
 *                       type: integer
 *                     nairaValue:
 *                       type: number
 *                     balance:
 *                       type: integer
 *                       description: Remaining points
 *                     reference:
 *                       type: string
 *                       nullable: true
 *                     duplicate:
 *                       type: boolean
 *       200:
 *         description: Same reference was already redeemed; original result returned
 *       400:
 *         description: Invalid amount, below the minimum, or insufficient points
 *       401:
 *         description: Missing or invalid bearer token
 *       403:
 *         description: Referral points cannot be used on this account
 *       404:
 *         description: User not found
 *       500:
 *         description: Server error
 */
export const useReferralPoints = async (req, res) => {
  try {
    const { purpose, reference } = req.body;
    const points = Number(req.body.points);

    const result = await redeemReferralPoints(req.user._id, points, { purpose, reference });

    res.status(result.duplicate ? 200 : 201).json({
      success: true,
      message: result.duplicate ? 'Already redeemed' : 'Points redeemed successfully',
      data: {
        redemptionId: result.redemptionId,
        pointsUsed: result.points,
        nairaValue: result.nairaValue,
        balance: result.balance,
        reference: result.reference,
        duplicate: result.duplicate,
      },
    });
  } catch (error) {
    handleError(res, error, 'useReferralPoints');
  }
};

// ==================== HISTORY ====================

/**
 * @swagger
 * /api/users/referral/history:
 *   get:
 *     summary: Get the logged-in user's recent referral points history (earned and used)
 *     description: Newest first. Only the most recent 100 entries are kept; lifetime totals are on `GET /api/referral`.
 *     tags: [Referral]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: kind
 *         schema:
 *           type: string
 *           enum: [earned, redeemed]
 *         description: Filter by entry kind. Use `redeemed` to see only points that were used.
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *           maximum: 50
 *     responses:
 *       200:
 *         description: Paginated history
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/ReferralHistoryEntry'
 *                 pagination:
 *                   type: object
 *                   properties:
 *                     page:
 *                       type: integer
 *                     limit:
 *                       type: integer
 *                     total:
 *                       type: integer
 *                     pages:
 *                       type: integer
 *       400:
 *         description: Invalid kind filter
 *       401:
 *         description: Missing or invalid bearer token
 *       404:
 *         description: User not found
 *       500:
 *         description: Server error
 */
export const getReferralHistory = async (req, res) => {
  try {
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 50);
    const { kind } = req.query;

    if (kind && !['earned', 'redeemed'].includes(kind)) {
      return res.status(400).json({ success: false, message: 'Invalid kind filter' });
    }

    const user = await User.findById(req.user._id)
      .select('referralHistory')
      .populate({ path: 'referralHistory.referredUser', select: 'firstName lastName username profilePicture' })
      .lean();

    if (!user) return res.status(404).json({ success: false, message: 'User not found' });

    // Stored oldest-first, so reverse for newest-first
    let entries = [...(user.referralHistory || [])].reverse();
    if (kind) entries = entries.filter((e) => e.kind === kind);

    const total = entries.length;
    const data = entries.slice((page - 1) * limit, page * limit);

    res.status(200).json({
      success: true,
      data,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (error) {
    handleError(res, error, 'getReferralHistory');
  }
};

export const toggleUserLoyaltyUsage = async (req, res) => {
  const { userId } = req.params;
  const { enabled } = req.body;
  const user = await User.findByIdAndUpdate(
    userId, { loyaltyUsageAllowed: !!enabled }, { new: true }
  );
  if (!user) return res.status(404).json({ message: 'User not found' });
  res.json({ userId: user._id, loyaltyUsageAllowed: user.loyaltyUsageAllowed });
};