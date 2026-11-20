



import crypto from "crypto";
import Voucher from "../models/voucher.js";
import Order from "../models/order/Order.js";
import Product from "../models/sellers/product.js";
import generateUniqueVoucherCode from "../utills/generateVoucherCode.js";
import { initializePaystackTransaction, verifyPaystackTransaction } from "../utills/paystack.js";
import { isProductCategoryMatch } from "../utills/voucherCategorymap.js";
import voucherCategories from "../utills/voucherCategories.js";


const MIN_VOUCHER_AMOUNT_NAIRA = 500; // see README — assumption on what "minimum 500" refers to
const MAX_VOUCHER_USERS = 10;

// ==================== CREATE VOUCHER (initiate Paystack payment) ====================
export async function createVoucher(req, res) {
  try {
    const { category, amount, numberOfUsers, expiresAt } = req.body;

    if (!voucherCategories.includes(category)) {
      return res.status(400).json({ message: "Invalid voucher category." });
    }

    const amountNaira = Number(amount);
    if (!Number.isFinite(amountNaira) || amountNaira < MIN_VOUCHER_AMOUNT_NAIRA) {
      return res.status(400).json({ message: `Minimum voucher amount is ₦${MIN_VOUCHER_AMOUNT_NAIRA.toLocaleString()}.` });
    }

    const users = Number(numberOfUsers);
    if (!Number.isInteger(users) || users < 1 || users > MAX_VOUCHER_USERS) {
      return res.status(400).json({ message: `Number of users must be between 1 and ${MAX_VOUCHER_USERS}.` });
    }

    const expiry = new Date(expiresAt);
    if (isNaN(expiry.getTime()) || expiry <= new Date()) {
      return res.status(400).json({ message: "Expiry date must be a valid date in the future." });
    }

    if (!req.user?.email) {
      return res.status(400).json({ message: "Your account needs an email on file to create a voucher." });
    }

    const totalAmountKobo = Math.round(amountNaira * 100);
    const perUserShareKobo = Math.floor(totalAmountKobo / users);

    const reference = `VCHPAY-${Date.now()}-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;

    const voucher = await Voucher.create({
      category,
      createdBy: req.user._id,
      totalAmountKobo,
      numberOfUsers: users,
      perUserShareKobo,
      expiresAt: expiry,
      paystackReference: reference,
      status: "pending_payment",
      paymentStatus: "pending",
    });

    const callbackUrl = `${process.env.FRONTEND_URL}/voucher/payment-callback?voucherId=${voucher._id}`;

    const paystackData = await initializePaystackTransaction({
      email: req.user.email,
      amountKobo: totalAmountKobo,
      reference,
      callback_url: callbackUrl,
      metadata: { voucherId: voucher._id.toString(), purpose: "voucher_funding" },
    });

    voucher.paystackAccessCode = paystackData.access_code;
    await voucher.save();

    return res.status(201).json({
      voucher,
      authorizationUrl: paystackData.authorization_url,
      reference,
    });
  } catch (err) {
    console.error("createVoucher error:", err);
    return res.status(500).json({ message: err.message || "Could not create voucher." });
  }
}

// ==================== VERIFY PAYMENT (frontend callback page calls this) ====================
export async function verifyVoucherPayment(req, res) {
  try {
    const { reference } = req.params;
    const voucher = await Voucher.findOne({ paystackReference: reference });
    if (!voucher) return res.status(404).json({ message: "Voucher not found." });

    // Idempotent — if the webhook already confirmed it, just return it.
    if (voucher.paymentStatus === "paid") {
      return res.json({ voucher });
    }

    const data = await verifyPaystackTransaction(reference);

    if (data.status !== "success") {
      voucher.paymentStatus = "failed";
      await voucher.save();
      return res.status(400).json({ message: "Payment was not successful.", voucher });
    }

    if (data.amount !== voucher.totalAmountKobo) {
      console.error(`Voucher ${voucher._id} amount mismatch: expected ${voucher.totalAmountKobo}, got ${data.amount}`);
      return res.status(400).json({ message: "Amount mismatch — please contact support." });
    }

    voucher.code = await generateUniqueVoucherCode();
    voucher.paymentStatus = "paid";
    voucher.status = "active";
    voucher.paidAt = new Date();
    await voucher.save();

    return res.json({ voucher });
  } catch (err) {
    console.error("verifyVoucherPayment error:", err);
    return res.status(500).json({ message: err.message || "Could not verify payment." });
  }
}

// ==================== PAYSTACK WEBHOOK (recommended, in addition to the callback above) ====================
// Mount this route with express.raw({ type: 'application/json' }) so req.body
// is a raw Buffer — the signature check needs the exact bytes Paystack sent.
// IMPORTANT: if you apply express.json() globally in app.js BEFORE this route,
// the raw body will already be consumed and this check will fail. Either
// register this route before your global json() middleware, or exclude this
// path from it. See README.
export async function paystackWebhook(req, res) {
  try {
    const signature = req.headers["x-paystack-signature"];
    const hash = crypto
      .createHmac("sha512", process.env.PAYSTACK_SECRET_KEY)
      .update(req.body)
      .digest("hex");

    if (hash !== signature) return res.sendStatus(401);

    const event = JSON.parse(req.body.toString("utf8"));

    if (event.event === "charge.success") {
      const reference = event.data.reference;
      const voucher = await Voucher.findOne({ paystackReference: reference });
      if (voucher && voucher.paymentStatus !== "paid" && event.data.amount === voucher.totalAmountKobo) {
        voucher.code = await generateUniqueVoucherCode();
        voucher.paymentStatus = "paid";
        voucher.status = "active";
        voucher.paidAt = new Date();
        await voucher.save();
      }
    }

    return res.sendStatus(200);
  } catch (err) {
    console.error("paystackWebhook error:", err);
    // Ack anyway so Paystack doesn't hammer you with retries; the error is logged for investigation.
    return res.sendStatus(200);
  }
}

// ==================== CREATOR: list my vouchers + usage history ====================
export async function getMyVouchers(req, res) {
  try {
    const vouchers = await Voucher.find({ createdBy: req.user._id })
      .sort({ createdAt: -1 })
      .populate("redemptions.user", "firstName lastName username email")
      .populate("redemptions.matchedItems.seller", "firstName lastName businessProfile.businessName");
    return res.json({ vouchers });
  } catch (err) {
    console.error("getMyVouchers error:", err);
    return res.status(500).json({ message: "Could not load your vouchers." });
  }
}

export async function getMyVoucherById(req, res) {
  try {
    const voucher = await Voucher.findOne({ _id: req.params.id, createdBy: req.user._id })
      .populate("redemptions.user", "firstName lastName username email")
      .populate("redemptions.matchedItems.product", "name images")
      .populate("redemptions.matchedItems.seller", "firstName lastName businessProfile.businessName");
    if (!voucher) return res.status(404).json({ message: "Voucher not found." });
    return res.json({ voucher });
  } catch (err) {
    console.error("getMyVoucherById error:", err);
    return res.status(500).json({ message: "Could not load voucher." });
  }
}

// ==================== SHARED ELIGIBILITY CHECK ====================
// Used by both the read-only "validate" preview and the real checkout, so the
// two can never disagree about whether a voucher is usable.
async function checkVoucherEligibility(voucher, userId, cartItems) {
  if (!voucher) return { ok: false, message: "Invalid voucher code." };
  if (voucher.paymentStatus !== "paid" || voucher.status === "cancelled") {
    return { ok: false, message: "This voucher is not active." };
  }
  if (voucher.expiresAt < new Date()) {
    return { ok: false, message: "This voucher has expired." };
  }
  if (voucher.redemptions.some((r) => String(r.user) === String(userId))) {
    return { ok: false, message: "You have already used this voucher." };
  }
  if (voucher.redemptions.length >= voucher.numberOfUsers) {
    return { ok: false, message: "This voucher has already been fully redeemed." };
  }

  const productIds = cartItems.map((i) => i.product).filter(Boolean);
  const products = await Product.find({ _id: { $in: productIds } }).select("category subCategory seller name price");
  const productMap = new Map(products.map((p) => [String(p._id), p]));
console.log(cartItems)
  const matchedItems = [];
  for (const item of cartItems) {
    const product = productMap.get(String(item.product?._id));
    console.log(product)
    console.log(product?.category)
    console.log(product?.subCategory)
    if (!product) continue;
  
    if (isProductCategoryMatch(voucher.category, product.category, product.subCategory)) {
      const subtotalKobo = Math.round(Number(item.price) * Number(item.quantity) * 100);
      matchedItems.push({
        product: product._id,
        seller: product.seller,
        name: item.name || product.name,
        quantity: item.quantity,
        subtotalKobo,
      });
    }
  }

  if (matchedItems.length === 0) {
    return {
      ok: false,
      message: `This voucher can only be used for "${voucher.category}" related items, and none of the items in your cart qualify.`,
    };
  }

  const matchedSubtotalKobo = matchedItems.reduce((sum, i) => sum + i.subtotalKobo, 0);
  const discountKobo = Math.min(voucher.perUserShareKobo, matchedSubtotalKobo);

  return { ok: true, discountKobo, matchedItems, matchedSubtotalKobo, productMap };
}

// ==================== CHECKOUT STEP 1: validate (no side effects) ====================
export async function validateVoucherForCheckout(req, res) {
  try {
    const { code, cartItems } = req.body;
    if (!code || !Array.isArray(cartItems) || cartItems.length === 0) {
      return res.status(400).json({ message: "Voucher code and cart items are required." });
    }

    const voucher = await Voucher.findOne({ code: String(code).trim().toUpperCase() });
    const eligibility = await checkVoucherEligibility(voucher, req.user._id, cartItems);
    if (!eligibility.ok) return res.status(400).json({ message: eligibility.message });

    return res.json({
      valid: true,
      category: voucher.category,
      allocatedShareKobo: voucher.perUserShareKobo,
      discountKobo: eligibility.discountKobo,
      matchedItems: eligibility.matchedItems,
    });
  } catch (err) {
    console.error("validateVoucherForCheckout error:", err);
    return res.status(500).json({ message: err.message || "Could not validate voucher." });
  }
}

// ==================== CHECKOUT STEP 2: apply voucher + create order ====================
//
// IMPORTANT INTEGRATION NOTE: your real /api/orders/checkout controller almost
// certainly already handles things this simplified version re-implements —
// multi-seller order splitting, delivery/pickup code generation, Paystack
// split payments, loyalty points, etc. Rather than risk silently diverging
// from that logic, this function does the voucher-specific parts (atomic
// redemption, discount calculation) and then builds a single Order using the
// same fields your Order schema already exposes. Please review the
// order-creation section below against your actual checkout controller and
// reuse your existing helpers where they overlap (marked with TODO).
export async function checkoutWithVoucher(req, res) {
  try {
    const { code, cart, deliveryFeeKobo = 0 } = req.body;
    if (!code || !cart || !Array.isArray(cart.items) || cart.items.length === 0) {
      return res.status(400).json({ message: "Voucher code and cart details are required." });
    }

    const voucher = await Voucher.findOne({ code: String(code).trim().toUpperCase() });
    const eligibility = await checkVoucherEligibility(voucher, req.user._id, cart.items);
    if (!eligibility.ok) return res.status(400).json({ message: eligibility.message });

    const { discountKobo, matchedItems, matchedSubtotalKobo, productMap } = eligibility;

    // ---- Totals ----
    const subtotalKobo = cart.items.reduce((sum, i) => sum + Math.round(Number(i.price) * Number(i.quantity) * 100), 0);
    const deliveryKobo = cart.fulfillmentType === "delivery" ? Math.round(deliveryFeeKobo) : 0;
    const grossTotalKobo = subtotalKobo + deliveryKobo;
    const remainingTotalKobo = Math.max(grossTotalKobo - discountKobo, 0);

    // ---- Atomically reserve this user's redemption slot BEFORE creating the
    // order. This is a compare-and-swap on the document: the update only
    // succeeds if the user hasn't redeemed yet AND a slot is still free,
    // which closes the race condition two simultaneous requests would
    // otherwise create. ----
    const reservedVoucher = await Voucher.findOneAndUpdate(
      {
        _id: voucher._id,
        status: "active",
        paymentStatus: "paid",
        "redemptions.user": { $ne: req.user._id },
        $expr: { $lt: [{ $size: "$redemptions" }, "$numberOfUsers"] },
      },
      {
        $push: {
          redemptions: {
            user: req.user._id,
            allocatedShareKobo: voucher.perUserShareKobo,
            amountUsedKobo: discountKobo,
            matchedItems: matchedItems.map((m) => ({
              ...m,
              amountCoveredKobo: Math.round((m.subtotalKobo / matchedSubtotalKobo) * discountKobo),
            })),
            usedAt: new Date(),
          },
        },
      },
      { new: true }
    );

    if (!reservedVoucher) {
      return res
        .status(409)
        .json({ message: "This voucher just became unavailable (already used or fully redeemed). Please try a different voucher." });
    }
    if (reservedVoucher.redemptions.length >= reservedVoucher.numberOfUsers) {
      reservedVoucher.status = "fully_redeemed";
      await reservedVoucher.save();
    }

    // ---- Build order items, resolving each item's seller from the product
    // lookup (your CheckoutPage only sends {product,name,price,quantity} to
    // this endpoint, not seller, so we need the DB copy). ----
    const orderItems = cart.items.map((item) => {
      const product = productMap.get(String(item.product?._id));
      const itemSubtotal = Math.round(Number(item.price) * Number(item.quantity) * 100) / 100;
      const platformFee = +(itemSubtotal * 0.01).toFixed(2); // TODO: reuse your real platform-fee logic if it differs
      return {
        product: item.product,
        seller: product?.seller,
        name: item.name,
        price: item.price,
        quantity: item.quantity,
        subtotal: itemSubtotal,
        platformFee,
        sellerAmount: +(itemSubtotal - platformFee).toFixed(2),
      };
    });

    // NOTE: Order.seller is a single top-level field in your schema even
    // though items can belong to different sellers. This mirrors whatever
    // your existing checkout controller does for multi-seller carts — if it
    // splits into one Order per seller, do the same grouping here instead of
    // picking the first seller as done below.
    const primarySeller = orderItems[0]?.seller;
    console.log(primarySeller)

    const order = await Order.create({
      buyer: req.user._id,
      seller: primarySeller,
      items: orderItems,
      fulfillmentType: cart.fulfillmentType,
      pickup: cart.pickup,
      delivery: cart.delivery,
      transportFee: deliveryKobo / 100,
      paymentMethod: remainingTotalKobo > 0 ? cart.paymentMethod || "online" : "online",
      paymentStatus: remainingTotalKobo > 0 ? "pending" : "paid",
      status: "pending",
      totalAmount: remainingTotalKobo / 100,
      voucherUsed: {
        code: reservedVoucher.code,
        category: reservedVoucher.category,
        redemptionReference: `${reservedVoucher.code}-${req.user._id}`,
        discountAmountKobo: discountKobo,
        matchedItems: matchedItems.map((m) => ({
          product: m.product,
          seller: m.seller,
          name: m.name,
          quantity: m.quantity,
          subtotalKobo: m.subtotalKobo,
        })),
      },
    });

    // Link the order back onto the redemption record we just pushed.
    await Voucher.updateOne(
      { _id: reservedVoucher._id, "redemptions.user": req.user._id },
      { $set: { "redemptions.$.order": order._id } }
    );

    let paymentUrl = null;
    if (remainingTotalKobo > 0 && (cart.paymentMethod || "online") === "online") {
      const reference = `ORDPAY-${order._id}`;
      const paystackData = await initializePaystackTransaction({
        email: req.user.email || req.user?.alternateContact,
        amountKobo: remainingTotalKobo,
        reference,
        callback_url: `${process.env.FRONTEND_URL}/order/${order._id}`,
        metadata: { orderId: order._id.toString() },
      });
      order.paystackReference = reference;
      await order.save();
      paymentUrl = paystackData.authorization_url;
    }

    return res.status(201).json({ order, paymentUrl, discountAppliedKobo: discountKobo });
  } catch (err) {
    console.error("checkoutWithVoucher error:", err);
    return res.status(500).json({ message: err.message || "Voucher checkout failed." });
  }
}



















/**
 * @swagger
 * tags:
 *   - name: Vouchers
 *     description: >
 *       Voucher funding, redemption and checkout. Mounted at `/api/vouchers`. All routes
 *       require a logged-in user except `/webhook`, which is authenticated by Paystack's
 *       signature header.
 *
 * components:
 *   schemas:
 *     VoucherMatchedItem:
 *       type: object
 *       properties:
 *         product:
 *           type: string
 *           description: Product ID
 *           example: 64f1c2a9e4b0a1b2c3d4e5f6
 *         seller:
 *           type: string
 *           description: Seller (User) ID
 *         name:
 *           type: string
 *           example: Jollof Rice Pack
 *         quantity:
 *           type: integer
 *           example: 2
 *         subtotalKobo:
 *           type: integer
 *           example: 800000
 *         amountCoveredKobo:
 *           type: integer
 *           description: Portion of the discount allocated to this item (set on redemption records)
 *           example: 250000
 *     VoucherRedemption:
 *       type: object
 *       properties:
 *         user:
 *           description: User ID, or a populated user object on the creator endpoints
 *           oneOf:
 *             - type: string
 *             - type: object
 *               properties:
 *                 firstName:
 *                   type: string
 *                 lastName:
 *                   type: string
 *                 username:
 *                   type: string
 *                 email:
 *                   type: string
 *         allocatedShareKobo:
 *           type: integer
 *           example: 500000
 *         amountUsedKobo:
 *           type: integer
 *           example: 500000
 *         matchedItems:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/VoucherMatchedItem'
 *         order:
 *           type: string
 *           description: Order ID created with this redemption
 *         usedAt:
 *           type: string
 *           format: date-time
 *     Voucher:
 *       type: object
 *       properties:
 *         _id:
 *           type: string
 *           example: 64f1c2a9e4b0a1b2c3d4e5aa
 *         code:
 *           type: string
 *           description: Redeemable code. Only set after payment succeeds.
 *           example: EROOT-7K2M9Q
 *         category:
 *           type: string
 *           description: One of the configured voucher categories
 *           example: food
 *         createdBy:
 *           type: string
 *           description: Creator's user ID
 *         totalAmountKobo:
 *           type: integer
 *           example: 1000000
 *         numberOfUsers:
 *           type: integer
 *           minimum: 1
 *           maximum: 10
 *           example: 2
 *         perUserShareKobo:
 *           type: integer
 *           description: floor(totalAmountKobo / numberOfUsers)
 *           example: 500000
 *         expiresAt:
 *           type: string
 *           format: date-time
 *         status:
 *           type: string
 *           enum: [pending_payment, active, fully_redeemed, cancelled]
 *         paymentStatus:
 *           type: string
 *           enum: [pending, paid, failed]
 *         paystackReference:
 *           type: string
 *           example: VCHPAY-1731974400000-A1B2C3D4
 *         paystackAccessCode:
 *           type: string
 *         paidAt:
 *           type: string
 *           format: date-time
 *         redemptions:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/VoucherRedemption'
 *         createdAt:
 *           type: string
 *           format: date-time
 *     CreateVoucherRequest:
 *       type: object
 *       required: [category, amount, numberOfUsers, expiresAt]
 *       properties:
 *         category:
 *           type: string
 *           description: Must be one of the configured voucher categories
 *           example: food
 *         amount:
 *           type: number
 *           minimum: 500
 *           description: Total voucher value in **naira**
 *           example: 10000
 *         numberOfUsers:
 *           type: integer
 *           minimum: 1
 *           maximum: 10
 *           description: How many people can redeem a share of this voucher
 *           example: 2
 *         expiresAt:
 *           type: string
 *           format: date-time
 *           description: Must be in the future
 *           example: 2026-12-31T23:59:59.000Z
 *     VoucherCartItem:
 *       type: object
 *       required: [product, price, quantity]
 *       properties:
 *         product:
 *           type: object
 *           description: >
 *             Product object (e.g. a populated cart item). It **must contain `_id`**; a bare
 *             ID string will not match any product.
 *           properties:
 *             _id:
 *               type: string
 *               example: 64f1c2a9e4b0a1b2c3d4e5f6
 *         name:
 *           type: string
 *           example: Jollof Rice Pack
 *         price:
 *           type: number
 *           description: Unit price in naira
 *           example: 4000
 *         quantity:
 *           type: integer
 *           example: 2
 *     ValidateVoucherRequest:
 *       type: object
 *       required: [code, cartItems]
 *       properties:
 *         code:
 *           type: string
 *           description: Case-insensitive; trimmed and upper-cased server-side
 *           example: EROOT-7K2M9Q
 *         cartItems:
 *           type: array
 *           minItems: 1
 *           items:
 *             $ref: '#/components/schemas/VoucherCartItem'
 *     ValidateVoucherResponse:
 *       type: object
 *       properties:
 *         valid:
 *           type: boolean
 *           example: true
 *         category:
 *           type: string
 *           example: food
 *         allocatedShareKobo:
 *           type: integer
 *           description: This user's full share of the voucher
 *           example: 500000
 *         discountKobo:
 *           type: integer
 *           description: min(share, subtotal of qualifying items)
 *           example: 500000
 *         matchedItems:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/VoucherMatchedItem'
 *     VoucherCheckoutRequest:
 *       type: object
 *       required: [code, cart]
 *       properties:
 *         code:
 *           type: string
 *           example: EROOT-7K2M9Q
 *         deliveryFeeKobo:
 *           type: integer
 *           default: 0
 *           description: Delivery fee in **kobo**. Ignored unless fulfillmentType is `delivery`.
 *           example: 150000
 *         cart:
 *           type: object
 *           required: [items]
 *           properties:
 *             items:
 *               type: array
 *               minItems: 1
 *               items:
 *                 $ref: '#/components/schemas/VoucherCartItem'
 *             fulfillmentType:
 *               type: string
 *               enum: [pickup, delivery]
 *             paymentMethod:
 *               type: string
 *               enum: [online, on_delivery]
 *               description: >
 *                 Used only when part of the total remains after the voucher. Defaults to
 *                 `online`; a fully covered order is always recorded as `online` / `paid`.
 *             pickup:
 *               type: object
 *               additionalProperties: true
 *               description: Pickup details copied onto the order
 *             delivery:
 *               type: object
 *               additionalProperties: true
 *               description: Delivery details (e.g. address) copied onto the order
 *     VoucherCheckoutResponse:
 *       type: object
 *       properties:
 *         order:
 *           allOf:
 *             - $ref: '#/components/schemas/CheckoutOrder'
 *             - type: object
 *               properties:
 *                 voucherUsed:
 *                   type: object
 *                   properties:
 *                     code:
 *                       type: string
 *                     category:
 *                       type: string
 *                     redemptionReference:
 *                       type: string
 *                     discountAmountKobo:
 *                       type: integer
 *                     matchedItems:
 *                       type: array
 *                       items:
 *                         $ref: '#/components/schemas/VoucherMatchedItem'
 *         paymentUrl:
 *           type: string
 *           nullable: true
 *           description: Paystack URL for the remaining balance. Null when nothing is left to pay online.
 *           example: https://checkout.paystack.com/abc123xyz
 *         discountAppliedKobo:
 *           type: integer
 *           example: 500000
 *
 * /api/vouchers:
 *   post:
 *     summary: Create a voucher (starts Paystack payment)
 *     description: |
 *       Creates a voucher in `pending_payment` state and initializes a Paystack
 *       transaction for the full voucher amount. The voucher gets its redeemable `code`
 *       and becomes `active` only after payment is confirmed (via `/verify/{reference}`
 *       or the webhook).
 *
 *       The creator's account must have an email on file.
 *     tags: [Vouchers]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CreateVoucherRequest'
 *     responses:
 *       201:
 *         description: Voucher created; redirect the user to `authorizationUrl` to pay
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 voucher:
 *                   $ref: '#/components/schemas/Voucher'
 *                 authorizationUrl:
 *                   type: string
 *                   example: https://checkout.paystack.com/abc123xyz
 *                 reference:
 *                   type: string
 *                   example: VCHPAY-1731974400000-A1B2C3D4
 *       400:
 *         description: |
 *           Validation error: invalid category, amount below ₦500, numberOfUsers outside 1-10,
 *           invalid or past expiry date, or no email on the account.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       401:
 *         description: Missing or invalid authentication token
 *       500:
 *         description: Server or Paystack error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *
 * /api/vouchers/verify/{reference}:
 *   get:
 *     summary: Verify voucher payment
 *     description: |
 *       Called by the frontend payment-callback page. Verifies the Paystack transaction,
 *       checks the amount matches, generates the voucher `code`, and activates the voucher.
 *       Idempotent: if the webhook already confirmed payment, the voucher is returned as is.
 *     tags: [Vouchers]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: reference
 *         required: true
 *         schema:
 *           type: string
 *         description: The `paystackReference` returned by voucher creation
 *         example: VCHPAY-1731974400000-A1B2C3D4
 *     responses:
 *       200:
 *         description: Payment confirmed; voucher is active
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 voucher:
 *                   $ref: '#/components/schemas/Voucher'
 *       400:
 *         description: Payment was not successful, or the paid amount does not match
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *             examples:
 *               notSuccessful:
 *                 value:
 *                   message: Payment was not successful.
 *               mismatch:
 *                 value:
 *                   message: Amount mismatch — please contact support.
 *       401:
 *         description: Missing or invalid authentication token
 *       404:
 *         description: No voucher with that reference
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         description: Server or Paystack error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *
 * /api/vouchers/webhook:
 *   post:
 *     summary: Paystack webhook (voucher funding)
 *     description: |
 *       Called by Paystack, **not by the frontend**. No bearer token; the request is
 *       authenticated by an HMAC-SHA512 signature in `x-paystack-signature`, computed over
 *       the raw request body with the Paystack secret key.
 *
 *       On a `charge.success` event whose amount matches the voucher, the voucher is
 *       activated and its code generated. All other events are acknowledged and ignored.
 *       Internal errors are logged but still acknowledged with 200 so Paystack does not retry.
 *
 *       This route needs the raw body (`express.raw`) and must be registered before any
 *       global `express.json()` middleware.
 *     tags: [Vouchers]
 *     security: []
 *     parameters:
 *       - in: header
 *         name: x-paystack-signature
 *         required: true
 *         schema:
 *           type: string
 *         description: HMAC-SHA512 of the raw body using the Paystack secret key
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               event:
 *                 type: string
 *                 example: charge.success
 *               data:
 *                 type: object
 *                 additionalProperties: true
 *                 properties:
 *                   reference:
 *                     type: string
 *                     example: VCHPAY-1731974400000-A1B2C3D4
 *                   amount:
 *                     type: integer
 *                     description: Amount in kobo
 *                     example: 1000000
 *     responses:
 *       200:
 *         description: Event acknowledged (also returned if processing failed internally)
 *       401:
 *         description: Invalid signature
 *
 * /api/vouchers/mine:
 *   get:
 *     summary: List vouchers I created
 *     description: Returns the caller's vouchers, newest first, with redeemers and matched sellers populated.
 *     tags: [Vouchers]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: The caller's vouchers
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 vouchers:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Voucher'
 *       401:
 *         description: Missing or invalid authentication token
 *       500:
 *         description: Server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *
 * /api/vouchers/mine/{id}:
 *   get:
 *     summary: Get one of my vouchers with usage history
 *     description: Only returns the voucher if the caller created it. Redemptions include the user, product and seller details.
 *     tags: [Vouchers]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Voucher ID
 *         example: 64f1c2a9e4b0a1b2c3d4e5aa
 *     responses:
 *       200:
 *         description: The voucher
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 voucher:
 *                   $ref: '#/components/schemas/Voucher'
 *       401:
 *         description: Missing or invalid authentication token
 *       404:
 *         description: Voucher not found, or not created by the caller
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         description: Server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *
 * /api/vouchers/validate:
 *   post:
 *     summary: Preview a voucher against a cart (no side effects)
 *     description: |
 *       Checks whether the caller can use a voucher on the given cart and returns the
 *       discount they would get. Nothing is reserved or changed.
 *
 *       A voucher is usable when it is paid and not cancelled, not expired, not already
 *       used by this user, not fully redeemed, and at least one cart item matches its
 *       category. The discount is the lesser of the user's share and the subtotal of the
 *       matching items.
 *     tags: [Vouchers]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/ValidateVoucherRequest'
 *     responses:
 *       200:
 *         description: Voucher is usable on this cart
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ValidateVoucherResponse'
 *       400:
 *         description: Missing input, or the voucher cannot be used
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *             examples:
 *               invalidCode:
 *                 value:
 *                   message: Invalid voucher code.
 *               expired:
 *                 value:
 *                   message: This voucher has expired.
 *               alreadyUsed:
 *                 value:
 *                   message: You have already used this voucher.
 *               fullyRedeemed:
 *                 value:
 *                   message: This voucher has already been fully redeemed.
 *               noMatch:
 *                 value:
 *                   message: This voucher can only be used for "food" related items, and none of the items in your cart qualify.
 *       401:
 *         description: Missing or invalid authentication token
 *       500:
 *         description: Server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *
 * /api/vouchers/checkout:
 *   post:
 *     summary: Check out a cart using a voucher
 *     description: |
 *       Applies a voucher and creates the order.
 *
 *       1. Re-runs the same eligibility check as `/validate`.
 *       2. Atomically reserves the caller's redemption slot, so two simultaneous requests
 *          can't both use the last slot or let one user redeem twice. If this was the last
 *          slot, the voucher becomes `fully_redeemed`.
 *       3. Creates the order with the voucher discount (`voucherUsed`) and a 1% platform fee per item.
 *       4. If a balance remains and payment is online, initializes Paystack for the
 *          **remaining** amount and returns `paymentUrl`. If the voucher covers everything,
 *          the order is saved as `paymentStatus: paid` and `paymentUrl` is null.
 *
 *       Delivery fee is supplied in kobo via `deliveryFeeKobo`.
 *     tags: [Vouchers]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/VoucherCheckoutRequest'
 *     responses:
 *       201:
 *         description: Order created
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/VoucherCheckoutResponse'
 *       400:
 *         description: Missing input, or the voucher cannot be used (same messages as `/validate`)
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       401:
 *         description: Missing or invalid authentication token
 *       409:
 *         description: The voucher was used up or redeemed by the caller between validation and checkout
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *             example:
 *               message: This voucher just became unavailable (already used or fully redeemed). Please try a different voucher.
 *       500:
 *         description: Server or Paystack error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */