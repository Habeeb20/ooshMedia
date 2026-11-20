// import express from 'express';
// import {   getSellersFeeStatus,
//   toggleBlockSeller,
//   getSellerPaymentHistory,
//   initializeFeePayment,
//   verifyFeePayment, } from '../controllers/platformfeeController.js';
// import { verifyToken, isAdmin } from '../middleware/verifyToken.js';

// const router = express.Router();

// // ==================== SELLER ROUTES ====================

// // Initiate Paystack fee payment from seller dashboard
// router.post('/pay-fee/init', verifyToken, initializeFeePayment);

// // Verify payment and deduct debt from seller profile
// router.post('/pay-fee/verify', verifyToken, verifyFeePayment);


// // ==================== ADMIN ROUTES ====================

// // Get all sellers with fee status, duration, and overdue alerts
// router.get('/platform-fees', verifyToken, getSellersFeeStatus);

// // Block or Unblock a seller
// router.put('/:sellerId/toggle-block', verifyToken, isAdmin, toggleBlockSeller);

// // View payment history logs for a specific seller
// router.get('/:sellerId/payment-history', verifyToken, isAdmin, getSellerPaymentHistory);

// export default router;































import express from 'express';
import {   getSellersFeeStatus,
  toggleBlockSeller,
  getSellerPaymentHistory,
  initializeFeePayment,
  verifyFeePayment, } from '../controllers/platformfeeController.js';
import { verifyToken, isAdmin } from '../middleware/verifyToken.js';

const router = express.Router();

/**
 * @swagger
 * tags:
 *   name: Platform Fees
 *   description: Seller platform fee payments and admin fee management
 *
 * components:
 *   securitySchemes:
 *     bearerAuth:
 *       type: http
 *       scheme: bearer
 *       bearerFormat: JWT
 *
 *   schemas:
 *     MessageResponse:
 *       type: object
 *       properties:
 *         message:
 *           type: string
 *           example: Something went wrong
 *
 *     SellerFeeStatus:
 *       type: object
 *       properties:
 *         _id:
 *           type: string
 *           example: 6650f1a2b3c4d5e6f7a8b9c0
 *         name:
 *           type: string
 *           example: Ada Obi
 *         email:
 *           type: string
 *           description: Seller email, or "N/A" if missing
 *           example: ada@example.com
 *         phone:
 *           type: string
 *           description: Seller phone number, or "N/A" if missing
 *           example: "+2348012345678"
 *         shopName:
 *           type: string
 *           description: Shop name, or "N/A" if missing
 *           example: Ada's Kitchen
 *         isBlocked:
 *           type: boolean
 *           example: false
 *         feeBalance:
 *           type: number
 *           description: Outstanding fees (total generated minus total paid, never below 0)
 *           example: 15000
 *         totalSalesRevenue:
 *           type: number
 *           description: Sum of item subtotals from paid orders
 *           example: 300000
 *         totalPaidFee:
 *           type: number
 *           description: Sum of successful fee payments
 *           example: 5000
 *         lastPaymentAt:
 *           type: string
 *           format: date-time
 *           description: Last fee payment date, or the account creation date if none
 *         monthsSinceLastPayment:
 *           type: integer
 *           example: 4
 *         isOverdue3Months:
 *           type: boolean
 *           description: True when the balance is above 0 and 3 or more months have passed since the last payment
 *           example: true
 *
 *     FeePayment:
 *       type: object
 *       properties:
 *         _id:
 *           type: string
 *           example: 6650f1a2b3c4d5e6f7a8b9c1
 *         seller:
 *           type: string
 *           example: 6650f1a2b3c4d5e6f7a8b9c0
 *         amount:
 *           type: number
 *           example: 5000
 *         reference:
 *           type: string
 *           example: FEE_6650f1a2b3c4d5e6f7a8b9c0_1763500000000
 *         status:
 *           type: string
 *           enum: [pending, success, failed]
 *           example: success
 *         paidAt:
 *           type: string
 *           format: date-time
 *         createdAt:
 *           type: string
 *           format: date-time
 *
 *     SellerOrderSale:
 *       type: object
 *       properties:
 *         _id:
 *           type: string
 *         orderNumber:
 *           type: string
 *           example: ORD-0001234
 *         totalAmount:
 *           type: number
 *           example: 12000
 *         totalSellerAmount:
 *           type: number
 *           example: 11400
 *         totalPlatformFee:
 *           type: number
 *           example: 600
 *         items:
 *           type: array
 *           items:
 *             type: object
 *         createdAt:
 *           type: string
 *           format: date-time
 *
 *     SellerPaymentHistoryResponse:
 *       type: object
 *       properties:
 *         feePayments:
 *           type: array
 *           description: Successful fee payments, newest first
 *           items:
 *             $ref: '#/components/schemas/FeePayment'
 *         orderSales:
 *           type: array
 *           description: Paid orders for the seller, newest first
 *           items:
 *             $ref: '#/components/schemas/SellerOrderSale'
 *
 *     InitializeFeePaymentRequest:
 *       type: object
 *       required: [amount]
 *       properties:
 *         amount:
 *           type: number
 *           description: Amount to pay, must be greater than 0
 *           example: 5000
 *
 *     InitializeFeePaymentResponse:
 *       type: object
 *       properties:
 *         reference:
 *           type: string
 *           example: FEE_6650f1a2b3c4d5e6f7a8b9c0_1763500000000
 *         amount:
 *           type: number
 *           example: 5000
 *         email:
 *           type: string
 *           description: Seller email, falling back to alternateContact
 *           example: ada@example.com
 *         paystackPublicKey:
 *           type: string
 *           example: pk_test_xxxxxxxxxxxxxxxxxxxx
 *
 *     VerifyFeePaymentRequest:
 *       type: object
 *       required: [reference]
 *       properties:
 *         reference:
 *           type: string
 *           example: FEE_6650f1a2b3c4d5e6f7a8b9c0_1763500000000
 *
 *     VerifyFeePaymentResponse:
 *       type: object
 *       properties:
 *         success:
 *           type: boolean
 *           example: true
 *         message:
 *           type: string
 *           example: Payment verified successfully! Platform fee balance updated.
 *         remainingBalance:
 *           type: number
 *           example: 10000
 *         paidAmount:
 *           type: number
 *           example: 5000
 *
 *     ToggleBlockRequest:
 *       type: object
 *       properties:
 *         blockReason:
 *           type: string
 *           description: Used only when blocking. Defaults to "Overdue Platform Fees / Admin Action".
 *           example: Overdue platform fees for 3 months
 *
 *     ToggleBlockResponse:
 *       type: object
 *       properties:
 *         message:
 *           type: string
 *           example: Seller successfully blocked
 *         isBlocked:
 *           type: boolean
 *           example: true
 */

// ==================== SELLER ROUTES ====================

/**
 * @swagger
 * /api/analytics/seller/pay-fee/init:
 *   post:
 *     summary: Initialize a Paystack platform fee payment
 *     description: >
 *       Creates a pending fee payment record for the authenticated seller and returns
 *       the reference and Paystack public key needed to open the Paystack checkout.
 *     tags: [Platform Fees]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/InitializeFeePaymentRequest'
 *     responses:
 *       200:
 *         description: Payment initialized successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/InitializeFeePaymentResponse'
 *       400:
 *         description: Invalid payment amount
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/MessageResponse'
 *       401:
 *         description: Missing or invalid token
 *       500:
 *         description: Server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/MessageResponse'
 */
// Initiate Paystack fee payment from seller dashboard
router.post('/pay-fee/init', verifyToken, initializeFeePayment);

/**
 * @swagger
 * /api/analytics/seller/pay-fee/verify:
 *   post:
 *     summary: Verify a platform fee payment
 *     description: >
 *       Verifies the payment with Paystack, marks the fee payment as successful, recalculates
 *       the seller's outstanding balance and updates their profile. If the balance reaches 0,
 *       a blocked seller is automatically unblocked. If the reference was already processed,
 *       a 200 response with only a message is returned.
 *     tags: [Platform Fees]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/VerifyFeePaymentRequest'
 *     responses:
 *       200:
 *         description: Payment verified (or already processed)
 *         content:
 *           application/json:
 *             schema:
 *               oneOf:
 *                 - $ref: '#/components/schemas/VerifyFeePaymentResponse'
 *                 - $ref: '#/components/schemas/MessageResponse'
 *             examples:
 *               verified:
 *                 summary: Payment verified
 *                 value:
 *                   success: true
 *                   message: Payment verified successfully! Platform fee balance updated.
 *                   remainingBalance: 10000
 *                   paidAmount: 5000
 *               alreadyProcessed:
 *                 summary: Payment already processed
 *                 value:
 *                   message: Payment has already been processed
 *       400:
 *         description: Payment verification failed on Paystack
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/MessageResponse'
 *       401:
 *         description: Missing or invalid token
 *       404:
 *         description: Payment reference not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/MessageResponse'
 *       500:
 *         description: Server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/MessageResponse'
 */
// Verify payment and deduct debt from seller profile
router.post('/pay-fee/verify', verifyToken, verifyFeePayment);


// ==================== ADMIN ROUTES ====================

/**
 * @swagger
 * /api/analytics/seller/platform-fees:
 *   get:
 *     summary: Get all sellers with fee status
 *     description: >
 *       Returns every seller with their outstanding fee balance, total sales revenue,
 *       total fees paid, time since last payment, and a flag for sellers who have been
 *       overdue for 3 months or more.
 *     tags: [Platform Fees]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Sellers fee status retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/SellerFeeStatus'
 *       401:
 *         description: Missing or invalid token
 *       500:
 *         description: Server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/MessageResponse'
 */
// Get all sellers with fee status, duration, and overdue alerts
router.get('/platform-fees', verifyToken, getSellersFeeStatus);

/**
 * @swagger
 * /api/analytics/seller/{sellerId}/toggle-block:
 *   put:
 *     summary: Block or unblock a seller
 *     description: >
 *       Admin only. Flips the seller's blocked state. When blocking, the seller is also
 *       blacklisted with the given reason; when unblocking, the blacklist flag is cleared.
 *     tags: [Platform Fees]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: sellerId
 *         required: true
 *         schema:
 *           type: string
 *         description: ID of the seller
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/ToggleBlockRequest'
 *     responses:
 *       200:
 *         description: Seller block status toggled
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ToggleBlockResponse'
 *       401:
 *         description: Missing or invalid token
 *       403:
 *         description: Authenticated user is not an admin
 *       404:
 *         description: Seller not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/MessageResponse'
 *       500:
 *         description: Server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/MessageResponse'
 */
// Block or Unblock a seller
router.put('/:sellerId/toggle-block', verifyToken, isAdmin, toggleBlockSeller);

/**
 * @swagger
 * /api/analytics/seller/{sellerId}/payment-history:
 *   get:
 *     summary: Get a seller's payment history
 *     description: >
 *       Admin only. Returns the seller's successful platform fee payments and their paid
 *       order sales, both newest first.
 *     tags: [Platform Fees]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: sellerId
 *         required: true
 *         schema:
 *           type: string
 *         description: ID of the seller
 *     responses:
 *       200:
 *         description: Payment history retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SellerPaymentHistoryResponse'
 *       401:
 *         description: Missing or invalid token
 *       403:
 *         description: Authenticated user is not an admin
 *       500:
 *         description: Server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/MessageResponse'
 */
// View payment history logs for a specific seller
router.get('/:sellerId/payment-history', verifyToken, isAdmin, getSellerPaymentHistory);

export default router;