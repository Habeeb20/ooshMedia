// import express from 'express';
// import { verifyToken } from '../middleware/verifyToken.js';
// import { updateRiderProfile, getRiderProfile, getRiderDashboard } from '../controllers/riderController.js';
// const router = express.Router();

// router.get('/profile', verifyToken, getRiderProfile);
// router.put('/profile', verifyToken, updateRiderProfile);
// router.get('/dashboard', verifyToken, getRiderDashboard);
// export default router;


import express from 'express';
import { verifyToken } from '../middleware/verifyToken.js';
import { updateRiderProfile, getRiderProfile, getRiderDashboard } from '../controllers/riderController.js';
const router = express.Router();

/**
 * @swagger
 * tags:
 *   name: Rider
 *   description: Rider profile management and rider dashboard
 *
 * components:
 *   securitySchemes:
 *     bearerAuth:
 *       type: http
 *       scheme: bearer
 *       bearerFormat: JWT
 *
 *   schemas:
 *     ErrorResponse:
 *       type: object
 *       properties:
 *         success:
 *           type: boolean
 *           example: false
 *         message:
 *           type: string
 *           example: Server error
 *
 *     RiderProfile:
 *       type: object
 *       description: Rider profile stored on the user. Fields are whatever the client sends, merged into the existing profile.
 *       additionalProperties: true
 *       properties:
 *         verificationRequestedAt:
 *           type: string
 *           format: date-time
 *           description: Set automatically on every profile update
 *       example:
 *         vehicleType: motorcycle
 *         plateNumber: LND-123-XY
 *         verificationRequestedAt: "2026-11-19T10:00:00.000Z"
 *
 *     UpdateRiderProfileRequest:
 *       type: object
 *       description: Any rider profile fields to merge into the existing riderProfile
 *       additionalProperties: true
 *       example:
 *         vehicleType: motorcycle
 *         plateNumber: LND-123-XY
 *
 *     UpdateRiderProfileResponse:
 *       type: object
 *       properties:
 *         success:
 *           type: boolean
 *           example: true
 *         message:
 *           type: string
 *           example: Rider profile updated successfully
 *         rider:
 *           $ref: '#/components/schemas/RiderProfile'
 *
 *     GetRiderProfileResponse:
 *       type: object
 *       properties:
 *         success:
 *           type: boolean
 *           example: true
 *         isRider:
 *           type: boolean
 *           example: true
 *         riderProfile:
 *           $ref: '#/components/schemas/RiderProfile'
 *
 *     RiderPartyUser:
 *       type: object
 *       properties:
 *         _id:
 *           type: string
 *         firstName:
 *           type: string
 *         lastName:
 *           type: string
 *         phoneNumber:
 *           type: string
 *
 *     RiderDelivery:
 *       type: object
 *       description: Order assigned to the rider, with buyer, seller and product details populated
 *       properties:
 *         _id:
 *           type: string
 *           example: 6650f1a2b3c4d5e6f7a8b9c0
 *         status:
 *           type: string
 *           example: delivered
 *         buyer:
 *           $ref: '#/components/schemas/RiderPartyUser'
 *         seller:
 *           type: object
 *           properties:
 *             _id:
 *               type: string
 *             firstName:
 *               type: string
 *             lastName:
 *               type: string
 *             businessProfile:
 *               type: object
 *               additionalProperties: true
 *         items:
 *           type: array
 *           items:
 *             type: object
 *             properties:
 *               product:
 *                 type: object
 *                 properties:
 *                   _id:
 *                     type: string
 *                   name:
 *                     type: string
 *                   images:
 *                     type: array
 *                     items:
 *                       type: string
 *               quantity:
 *                 type: integer
 *               subtotal:
 *                 type: number
 *         delivery:
 *           type: object
 *           properties:
 *             assignedRider:
 *               type: string
 *             agreedDeliveryFee:
 *               type: number
 *               example: 1500
 *         createdAt:
 *           type: string
 *           format: date-time
 *
 *     RiderMonthlyStat:
 *       type: object
 *       properties:
 *         _id:
 *           type: string
 *           description: Month in YYYY-MM format
 *           example: "2026-11"
 *         earnings:
 *           type: number
 *           description: Sum of agreed delivery fees for delivered orders
 *           example: 45000
 *         count:
 *           type: integer
 *           example: 30
 *
 *     RiderStats:
 *       type: object
 *       properties:
 *         totalDeliveries:
 *           type: integer
 *           example: 40
 *         completed:
 *           type: integer
 *           description: Orders with status delivered
 *           example: 30
 *         pending:
 *           type: integer
 *           description: Orders with status pending, confirmed or processing
 *           example: 5
 *         totalEarnings:
 *           type: number
 *           description: Sum of agreed delivery fees across all assigned orders, regardless of status
 *           example: 60000
 *
 *     RiderDashboardResponse:
 *       type: object
 *       properties:
 *         success:
 *           type: boolean
 *           example: true
 *         riderProfile:
 *           $ref: '#/components/schemas/RiderProfile'
 *         deliveries:
 *           type: array
 *           description: All orders assigned to the rider, newest first
 *           items:
 *             $ref: '#/components/schemas/RiderDelivery'
 *         monthlyStats:
 *           type: array
 *           description: Earnings and delivery count per month for delivered orders, oldest first
 *           items:
 *             $ref: '#/components/schemas/RiderMonthlyStat'
 *         stats:
 *           $ref: '#/components/schemas/RiderStats'
 */

/**
 * @swagger
 * /api/rider/profile:
 *   get:
 *     summary: Get the current user's rider profile
 *     description: Returns the authenticated user's rider flag and rider profile.
 *     tags: [Rider]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Rider profile retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/GetRiderProfileResponse'
 *       401:
 *         description: Missing or invalid token
 *       404:
 *         description: User not found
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
 */
router.get('/profile', verifyToken, getRiderProfile);

/**
 * @swagger
 * /api/rider/profile:
 *   put:
 *     summary: Create or update the current user's rider profile
 *     description: >
 *       Enables rider mode on the authenticated user and merges the request body into their
 *       existing rider profile. The verification request time is set to the current time
 *       on every call.
 *     tags: [Rider]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/UpdateRiderProfileRequest'
 *     responses:
 *       200:
 *         description: Rider profile updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/UpdateRiderProfileResponse'
 *       401:
 *         description: Missing or invalid token
 *       404:
 *         description: User not found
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
 */
router.put('/profile', verifyToken, updateRiderProfile);

/**
 * @swagger
 * /api/rider/dashboard:
 *   get:
 *     summary: Get the rider dashboard
 *     description: >
 *       Returns the authenticated rider's profile, all orders assigned to them (with buyer,
 *       seller and product details), monthly earnings for delivered orders, and summary stats.
 *     tags: [Rider]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Dashboard retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/RiderDashboardResponse'
 *       401:
 *         description: Missing or invalid token
 *       404:
 *         description: Rider not found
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
 */
router.get('/dashboard', verifyToken, getRiderDashboard);

export default router;