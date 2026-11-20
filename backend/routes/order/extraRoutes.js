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
