// routes/posRoutes.js
import express from 'express';
import {verifyToken, sellerOnly} from '../../middleware/verifyToken.js';
import  {createPOSSale, getPOSReceipt, getPOSHistory } from '../../controllers/order/posController.js';



const posRouter = express.Router();
posRouter.use(verifyToken);
posRouter.use(verifyToken, sellerOnly);
posRouter.post('/sale', createPOSSale);
posRouter.get('/history', getPOSHistory);
posRouter.get('/receipt/:txId', getPOSReceipt);

export { posRouter };


import {getSellerAnalytics, getBuyerAnalytics, getSellerCustomers, getSellerAnalyticsOverview} from "../../controllers/order/analyticsController.js"


const analyticsRouter = express.Router();
// analyticsRouter.use(verifyToken);
// analyticsRouter.get('/seller', sellerOnly, getSellerAnalytics);
// analyticsRouter.get('/buyer', getBuyerAnalytics);
// analyticsRouter.get('/customers', sellerOnly, getSellerCustomers);
// analyticsRouter.get('/overview', getSellerAnalyticsOverview);

// docs/pos.swagger.js
//
// OpenAPI 3.0 annotations (swagger-jsdoc) for routes/posRoutes.js
// Assumed mount path: app.use('/api/pos', posRouter)
// Change the paths below if you mount it somewhere else.
//
// NOTE: written from the router and from the POS fields that appear in your
// analytics docs (isPOS, receiptNumber, pos_cash / pos_transfer / pos_machine,
// customerName, walk-in). The posController itself wasn't shared, so the
// request/response field names marked "assumed" should be checked against it.
//
// Make sure your swagger-jsdoc `apis` glob includes this file, e.g.
//   apis: ['./routes/**/*.js', './docs/**/*.js']

/**
 * @swagger
 * tags:
 *   - name: POS
 *     description: Point-of-sale endpoints for sellers (in-person sales, history and receipts)
 */

/**
 * @swagger
 * components:
 *   schemas:
 *     POSPaymentMethod:
 *       type: string
 *       enum: [pos_cash, pos_transfer, pos_machine]
 *       description: How the customer paid at the counter
 *       example: pos_cash
 *     POSSaleItemInput:
 *       type: object
 *       required: [productId, quantity]
 *       properties:
 *         productId:
 *           type: string
 *           example: 6650f1a2b3c4d5e6f7a8b9c0
 *         quantity:
 *           type: integer
 *           minimum: 1
 *           example: 2
 *         price:
 *           type: number
 *           description: Optional unit price override (assumed). Defaults to the product's current price.
 *           example: 3000
 *     POSSaleRequest:
 *       type: object
 *       required: [items, paymentMethod]
 *       properties:
 *         items:
 *           type: array
 *           minItems: 1
 *           items:
 *             $ref: '#/components/schemas/POSSaleItemInput'
 *         paymentMethod:
 *           $ref: '#/components/schemas/POSPaymentMethod'
 *         customerName:
 *           type: string
 *           description: Defaults to "Walk-in" when omitted (assumed)
 *           example: Ada Obi
 *         customerPhone:
 *           type: string
 *           example: "+2348012345678"
 *         customerEmail:
 *           type: string
 *           format: email
 *         note:
 *           type: string
 *           description: Optional note printed on the receipt (assumed)
 *     POSSaleItem:
 *       type: object
 *       properties:
 *         product:
 *           type: string
 *           description: Product ID
 *         name:
 *           type: string
 *           example: Jollof Rice Pack
 *         quantity:
 *           type: integer
 *           example: 2
 *         price:
 *           type: number
 *           example: 3000
 *         subtotal:
 *           type: number
 *           example: 6000
 *     POSTransaction:
 *       type: object
 *       properties:
 *         _id:
 *           type: string
 *           example: 6650f1a2b3c4d5e6f7a8b9c1
 *         isPOS:
 *           type: boolean
 *           example: true
 *         receiptNumber:
 *           type: string
 *           example: RCP-0001234
 *         amount:
 *           type: number
 *           example: 6000
 *         paymentMethod:
 *           $ref: '#/components/schemas/POSPaymentMethod'
 *         paymentStatus:
 *           type: string
 *           example: completed
 *         customerName:
 *           type: string
 *           example: Walk-in
 *         customerPhone:
 *           type: string
 *           nullable: true
 *         items:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/POSSaleItem'
 *         seller:
 *           type: string
 *           description: Seller (user) ID
 *         createdAt:
 *           type: string
 *           format: date-time
 *     POSReceipt:
 *       type: object
 *       description: Printable receipt data (assumed shape)
 *       properties:
 *         receiptNumber:
 *           type: string
 *           example: RCP-0001234
 *         date:
 *           type: string
 *           format: date-time
 *         shopName:
 *           type: string
 *           example: Ade Stores
 *         customerName:
 *           type: string
 *           example: Walk-in
 *         paymentMethod:
 *           $ref: '#/components/schemas/POSPaymentMethod'
 *         items:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/POSSaleItem'
 *         total:
 *           type: number
 *           example: 6000
 *   responses:
 *     POSUnauthorized:
 *       description: Missing or invalid bearer token
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               message:
 *                 type: string
 *                 example: Unauthorized
 *     POSForbidden:
 *       description: Authenticated user is not a seller (blocked by `sellerOnly`)
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               message:
 *                 type: string
 *                 example: Sellers only
 *     POSServerError:
 *       description: Server error
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               success:
 *                 type: boolean
 *                 example: false
 *               message:
 *                 type: string
 *                 example: Something went wrong
 */

/**
 * @swagger
 * /api/pos/sale:
 *   post:
 *     summary: Record a point-of-sale (in-person) sale
 *     description: |
 *       Creates a completed POS transaction for the authenticated seller and returns it
 *       with a receipt number. All POS routes require a valid token **and** a seller account.
 *       POS sales are counted in the seller analytics under the `pos_cash`,
 *       `pos_transfer` and `pos_machine` payment breakdown.
 *     tags: [POS]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/POSSaleRequest'
 *     responses:
 *       201:
 *         description: Sale recorded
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
 *                   example: Sale recorded successfully
 *                 transaction:
 *                   $ref: '#/components/schemas/POSTransaction'
 *       400:
 *         description: Invalid payload (empty cart, bad payment method, insufficient stock, etc.)
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: false
 *                 message:
 *                   type: string
 *                   example: At least one item is required
 *       401:
 *         $ref: '#/components/responses/POSUnauthorized'
 *       403:
 *         $ref: '#/components/responses/POSForbidden'
 *       404:
 *         description: One of the products was not found or does not belong to this seller
 *       500:
 *         $ref: '#/components/responses/POSServerError'
 */

/**
 * @swagger
 * /api/pos/history:
 *   get:
 *     summary: Get the seller's POS sales history
 *     description: Returns the authenticated seller's POS transactions, newest first.
 *     tags: [POS]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           minimum: 1
 *           default: 1
 *         description: Page number (assumed, remove if the controller doesn't paginate)
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           default: 20
 *         description: Items per page (assumed)
 *       - in: query
 *         name: paymentMethod
 *         schema:
 *           $ref: '#/components/schemas/POSPaymentMethod'
 *         description: Filter by payment method (assumed)
 *       - in: query
 *         name: from
 *         schema:
 *           type: string
 *           format: date
 *         description: Start date, inclusive (assumed)
 *       - in: query
 *         name: to
 *         schema:
 *           type: string
 *           format: date
 *         description: End date, inclusive (assumed)
 *     responses:
 *       200:
 *         description: POS history retrieved
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 count:
 *                   type: integer
 *                   example: 12
 *                 transactions:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/POSTransaction'
 *       401:
 *         $ref: '#/components/responses/POSUnauthorized'
 *       403:
 *         $ref: '#/components/responses/POSForbidden'
 *       500:
 *         $ref: '#/components/responses/POSServerError'
 */

/**
 * @swagger
 * /api/pos/receipt/{txId}:
 *   get:
 *     summary: Get the receipt for a POS transaction
 *     description: Returns printable receipt data for one of the authenticated seller's POS transactions.
 *     tags: [POS]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: txId
 *         required: true
 *         schema:
 *           type: string
 *         description: Transaction ID (`_id` of the POS transaction)
 *         example: 6650f1a2b3c4d5e6f7a8b9c1
 *     responses:
 *       200:
 *         description: Receipt retrieved
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 receipt:
 *                   $ref: '#/components/schemas/POSReceipt'
 *       401:
 *         $ref: '#/components/responses/POSUnauthorized'
 *       403:
 *         $ref: '#/components/responses/POSForbidden'
 *       404:
 *         description: Transaction not found, or it belongs to another seller
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: false
 *                 message:
 *                   type: string
 *                   example: Receipt not found
 *       500:
 *         $ref: '#/components/responses/POSServerError'
 */

/**
 * @swagger
 * tags:
 *   name: Analytics
 *   description: Seller and buyer analytics endpoints
 *
 * components:
 *   securitySchemes:
 *     bearerAuth:
 *       type: http
 *       scheme: bearer
 *       bearerFormat: JWT
 *
 *   schemas:
 *     ErrorMessage:
 *       type: object
 *       properties:
 *         message:
 *           type: string
 *           example: Something went wrong
 *
 *     ErrorResponse:
 *       type: object
 *       properties:
 *         success:
 *           type: boolean
 *           example: false
 *         message:
 *           type: string
 *           example: Something went wrong
 *
 *     SellerAnalyticsSummary:
 *       type: object
 *       properties:
 *         totalRevenue:
 *           type: number
 *           example: 250000
 *         totalPlatformFee:
 *           type: number
 *           example: 12500
 *         totalSellerEarnings:
 *           type: number
 *           example: 237500
 *         totalOrders:
 *           type: integer
 *           example: 42
 *         avgOrderValue:
 *           type: number
 *           example: 5952.38
 *
 *     SellerAnalyticsProduct:
 *       type: object
 *       properties:
 *         name:
 *           type: string
 *           example: Jollof Rice Pack
 *         qty:
 *           type: integer
 *           example: 30
 *         revenue:
 *           type: number
 *           example: 90000
 *
 *     SellerAnalyticsDaily:
 *       type: object
 *       properties:
 *         date:
 *           type: string
 *           format: date
 *           example: "2026-11-18"
 *         revenue:
 *           type: number
 *           example: 35000
 *         orders:
 *           type: integer
 *           example: 6
 *
 *     SellerAnalyticsResponse:
 *       type: object
 *       properties:
 *         summary:
 *           $ref: '#/components/schemas/SellerAnalyticsSummary'
 *         daily:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/SellerAnalyticsDaily'
 *         products:
 *           type: array
 *           description: Product breakdown sorted by revenue (descending)
 *           items:
 *             $ref: '#/components/schemas/SellerAnalyticsProduct'
 *         paymentSplit:
 *           type: object
 *           description: Number of transactions per payment method
 *           additionalProperties:
 *             type: integer
 *           example:
 *             online: 25
 *             on_delivery: 10
 *             pos_cash: 7
 *         period:
 *           type: string
 *           example: week
 *
 *     BuyerMonthlySpend:
 *       type: object
 *       properties:
 *         month:
 *           type: string
 *           description: Year and month (YYYY-MM)
 *           example: "2026-11"
 *         amount:
 *           type: number
 *           example: 48000
 *
 *     BuyerAnalyticsResponse:
 *       type: object
 *       properties:
 *         totalSpent:
 *           type: number
 *           example: 180000
 *         totalOrders:
 *           type: integer
 *           example: 14
 *         loyaltyPoints:
 *           type: integer
 *           example: 320
 *         monthly:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/BuyerMonthlySpend'
 *         categoryBreakdown:
 *           type: object
 *           description: Total spend per product category
 *           additionalProperties:
 *             type: number
 *           example:
 *             Food: 120000
 *             Drinks: 40000
 *             Unknown: 20000
 *
 *     AnalyticsTotals:
 *       type: object
 *       properties:
 *         grossRevenue:
 *           type: number
 *           example: 1250000
 *         platformFees:
 *           type: number
 *           example: 62500
 *         netRevenue:
 *           type: number
 *           example: 1187500
 *         totalTransactions:
 *           type: integer
 *           example: 210
 *
 *     MonthlyTrendItem:
 *       type: object
 *       properties:
 *         label:
 *           type: string
 *           description: Month/Year label
 *           example: "11/2026"
 *         revenue:
 *           type: number
 *           example: 320000
 *         net:
 *           type: number
 *           example: 304000
 *         count:
 *           type: integer
 *           example: 55
 *
 *     PaymentGroup:
 *       type: object
 *       description: Map keyed by payment method (e.g. online, on_delivery, pos_cash, pos_transfer, pos_machine)
 *       additionalProperties:
 *         type: object
 *         properties:
 *           total:
 *             type: number
 *             example: 450000
 *           count:
 *             type: integer
 *             example: 80
 *       example:
 *         online: { total: 700000, count: 120 }
 *         pos_cash: { total: 150000, count: 30 }
 *
 *     TopProduct:
 *       type: object
 *       properties:
 *         _id:
 *           type: string
 *           example: 6650f1a2b3c4d5e6f7a8b9c0
 *         name:
 *           type: string
 *           example: Jollof Rice Pack
 *         sold:
 *           type: integer
 *           example: 150
 *         price:
 *           type: number
 *           example: 3000
 *         images:
 *           type: array
 *           items:
 *             type: string
 *             example: https://res.cloudinary.com/demo/image/upload/sample.jpg
 *         ratings:
 *           type: object
 *           description: Product ratings as stored on the Product model
 *
 *     RecentTransaction:
 *       type: object
 *       properties:
 *         _id:
 *           type: string
 *           example: 6650f1a2b3c4d5e6f7a8b9c1
 *         amount:
 *           type: number
 *           example: 6000
 *         paymentMethod:
 *           type: string
 *           example: pos_cash
 *         paymentStatus:
 *           type: string
 *           example: completed
 *         isPOS:
 *           type: boolean
 *           example: true
 *         receiptNumber:
 *           type: string
 *           example: RCP-0001234
 *         customerName:
 *           type: string
 *           example: Walk-in
 *         type:
 *           type: string
 *         createdAt:
 *           type: string
 *           format: date-time
 *         buyer:
 *           type: object
 *           nullable: true
 *           properties:
 *             _id:
 *               type: string
 *             firstName:
 *               type: string
 *             lastName:
 *               type: string
 *             username:
 *               type: string
 *
 *     SellerAnalyticsOverviewResponse:
 *       type: object
 *       properties:
 *         success:
 *           type: boolean
 *           example: true
 *         data:
 *           type: object
 *           properties:
 *             totals:
 *               $ref: '#/components/schemas/AnalyticsTotals'
 *             monthlyTrend:
 *               type: array
 *               description: Up to 12 months, oldest first
 *               items:
 *                 $ref: '#/components/schemas/MonthlyTrendItem'
 *             paymentMethodBreakdown:
 *               $ref: '#/components/schemas/PaymentGroup'
 *             posBreakdown:
 *               $ref: '#/components/schemas/PaymentGroup'
 *             topProducts:
 *               type: array
 *               description: Top 5 products by units sold
 *               items:
 *                 $ref: '#/components/schemas/TopProduct'
 *             recentTransactions:
 *               type: array
 *               description: 10 most recent transactions
 *               items:
 *                 $ref: '#/components/schemas/RecentTransaction'
 *
 *     SellerCustomer:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *           description: Buyer ID, customer phone number, or "walk-in"
 *           example: 6650f1a2b3c4d5e6f7a8b9c2
 *         name:
 *           type: string
 *           example: Ada Obi
 *         email:
 *           type: string
 *           nullable: true
 *           example: ada@example.com
 *         phone:
 *           type: string
 *           nullable: true
 *           example: "+2348012345678"
 *         orders:
 *           type: integer
 *           example: 5
 *         totalSpent:
 *           type: number
 *           example: 42000
 *         lastOrderDate:
 *           type: string
 *           format: date-time
 *           nullable: true
 */

``
analyticsRouter.use(verifyToken);

/**
 * @swagger
 * /api/analytics/seller:
 *   get:
 *     summary: Get seller analytics for a period
 *     description: >
 *       Returns revenue totals, platform fees, seller earnings, a daily breakdown for charts,
 *       a product-level breakdown, and a payment-method split for the authenticated seller.
 *       Only completed transactions are counted.
 *     tags: [Analytics]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: period
 *         schema:
 *           type: string
 *           enum: [12h, 24h, 48h, week, lastWeek, month, lastMonth, 3months, 6months, year]
 *           default: week
 *         description: Time window to analyse. Unknown values fall back to the last 7 days.
 *     responses:
 *       200:
 *         description: Seller analytics retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SellerAnalyticsResponse'
 *       401:
 *         description: Missing or invalid token
 *       403:
 *         description: Authenticated user is not a seller
 *       500:
 *         description: Server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorMessage'
 */
analyticsRouter.get('/seller', sellerOnly, getSellerAnalytics);

/**
 * @swagger
 * /api/analytics/buyer:
 *   get:
 *     summary: Get buyer analytics
 *     description: >
 *       Returns the authenticated buyer's total spend, order count, loyalty points,
 *       monthly spend trend, and spend per product category. Only paid orders are counted.
 *     tags: [Analytics]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Buyer analytics retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/BuyerAnalyticsResponse'
 *       401:
 *         description: Missing or invalid token
 *       500:
 *         description: Server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorMessage'
 */
analyticsRouter.get('/buyer', getBuyerAnalytics);

/**
 * @swagger
 * /api/analytics/customers:
 *   get:
 *     summary: Get the seller's customers
 *     description: >
 *       Returns customers aggregated from the seller's completed transactions
 *       (registered buyers and walk-ins), sorted by total spent in descending order.
 *     tags: [Analytics]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Customers retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/SellerCustomer'
 *       401:
 *         description: Missing or invalid token
 *       403:
 *         description: Authenticated user is not a seller
 *       500:
 *         description: Server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorMessage'
 */
analyticsRouter.get('/customers', sellerOnly, getSellerCustomers);

/**
 * @swagger
 * /api/analytics/overview:
 *   get:
 *     summary: Get the seller analytics dashboard overview
 *     description: >
 *       Returns everything the seller dashboard needs in one call: all-time revenue totals,
 *       monthly trend (up to 12 months), payment-method breakdown, POS breakdown
 *       (pos_cash, pos_transfer, pos_machine), top 5 products, and 10 most recent transactions.
 *     tags: [Analytics]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Overview retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SellerAnalyticsOverviewResponse'
 *       401:
 *         description: Missing or invalid token
 *       500:
 *         description: Server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
analyticsRouter.get('/overview', getSellerAnalyticsOverview);


export { analyticsRouter };
