// // routes/staffRoutes.js
// import express from 'express';

// import { verifyToken } from '../../middleware/verifyToken.js';
// import { requireControlRoomAuth } from '../../middleware/controlRoomAuth.js';
// import { activateCreatorControlRoom,  reissueCreatorCode,
//   controlRoomLogin,
//   createStaff,
//   listStaff,
//   toggleStaffActive,
//   updateStaffPermissions,
//   removeStaff,
//   staffPOSLogin,
//   getStaffSalesSummary, } from '../../controllers/sellers/staffController.js';
// const router = express.Router();

// // Creator-side, normal seller auth
// router.post('/activate-creator', verifyToken, activateCreatorControlRoom);
// router.post('/reissue-creator-code', verifyToken, reissueCreatorCode);
// router.post('/control-room/login', verifyToken, controlRoomLogin);
// router.post('/pos-login', verifyToken, staffPOSLogin);

// // Control-room-scoped (short-lived token from control-room/login)
// router.post('/', requireControlRoomAuth, createStaff);
// router.get('/', requireControlRoomAuth, listStaff);
// router.put('/:id/active', requireControlRoomAuth, toggleStaffActive);
// router.put('/:id/permissions', requireControlRoomAuth, updateStaffPermissions);
// router.delete('/:id', requireControlRoomAuth, removeStaff);
// router.get('/sales-summary', requireControlRoomAuth, getStaffSalesSummary);


// baseurl: '/api/staff'
// export default router;





// routes/staffRoutes.js
import express from 'express';

import { verifyToken } from '../../middleware/verifyToken.js';
import { requireControlRoomAuth } from '../../middleware/controlRoomAuth.js';
import {
  activateCreatorControlRoom,
  reissueCreatorCode,
  controlRoomLogin,
  createStaff,
  listStaff,
  toggleStaffActive,
  updateStaffPermissions,
  removeStaff,
  staffPOSLogin,
  getStaffSalesSummary,
} from '../../controllers/sellers/staffController.js';

const router = express.Router();
// Mounted at: /api/staff

/**
 * @swagger
 * tags:
 *   - name: Staff - Control Room
 *     description: Seller-side Control Room activation, access codes and login
 *   - name: Staff - Management
 *     description: Staff CRUD, permissions and sales tracking (requires Control Room token)
 *   - name: Staff - POS
 *     description: Point-of-sale staff clock-in
 *
 * components:
 *   securitySchemes:
 *     bearerAuth:
 *       type: http
 *       scheme: bearer
 *       bearerFormat: JWT
 *       description: Normal seller access token (verifyToken)
 *     controlRoomAuth:
 *       type: http
 *       scheme: bearer
 *       bearerFormat: JWT
 *       description: Short-lived Control Room token returned by POST /api/staff/control-room/login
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
 *           example: Something went wrong.
 *
 *     StaffPermissions:
 *       type: object
 *       description: Map of sidebar key to boolean. Keys are defined by SIDEBAR_KEYS in the Staff model.
 *       additionalProperties:
 *         type: boolean
 *       example:
 *         stock: true
 *         POS: false
 *
 *     Staff:
 *       type: object
 *       properties:
 *         _id:
 *           type: string
 *           example: 665f1c2e9b1e8a0012a4d3b7
 *         creator:
 *           type: string
 *           description: User ID of the seller who owns this staff member
 *         fullName:
 *           type: string
 *           example: Ada Okafor
 *         email:
 *           type: string
 *           format: email
 *         phoneNumber:
 *           type: string
 *           example: "08012345678"
 *         age:
 *           type: integer
 *           example: 28
 *         role:
 *           type: string
 *           example: Cashier
 *         code:
 *           type: string
 *           description: 4-digit POS login code
 *           example: "4821"
 *         isActive:
 *           type: boolean
 *         permissions:
 *           $ref: '#/components/schemas/StaffPermissions'
 *         lastLoginAt:
 *           type: string
 *           format: date-time
 *         createdAt:
 *           type: string
 *           format: date-time
 *         updatedAt:
 *           type: string
 *           format: date-time
 *
 *     StaffSalesGroup:
 *       type: object
 *       properties:
 *         _id:
 *           type: string
 *           description: Staff ID, or the string "unattributed" for POS sales with no staff
 *         staffName:
 *           type: string
 *           example: Ada Okafor
 *         totalSales:
 *           type: number
 *           example: 154500
 *         totalTransactions:
 *           type: integer
 *           example: 12
 *         transactions:
 *           type: array
 *           description: Full transaction documents, newest first
 *           items:
 *             type: object
 *             additionalProperties: true
 */

/**
 * @swagger
 * /api/staff/activate-creator:
 *   post:
 *     summary: Activate the Control Room
 *     description: >
 *       Generates a 4-digit access code, stores its hash, and sends the code to the seller by email.
 *       If email fails or is missing, falls back to SMS (Kudi) using the alternate contact or phone.
 *       Requires inventory access to be paid for.
 *     tags: [Staff - Control Room]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Access code sent via email or SMS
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
 *                   example: Access code sent to your email.
 *       400:
 *         description: No email or alternate contact on the account
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       401:
 *         description: Missing or invalid token
 *       403:
 *         description: Inventory access has not been paid for
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       404:
 *         description: User not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         description: Code could not be sent via email or SMS, or server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.post('/activate-creator', verifyToken, activateCreatorControlRoom);

/**
 * @swagger
 * /api/staff/reissue-creator-code:
 *   post:
 *     summary: Reissue the Control Room access code
 *     description: >
 *       Generates a new 4-digit code, replaces the stored hash, and sends it by email
 *       (SMS fallback). Use when the seller has lost their code.
 *     tags: [Staff - Control Room]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: New code sent via email or SMS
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
 *                   example: New code sent to your email.
 *       401:
 *         description: Missing or invalid token
 *       404:
 *         description: User not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         description: Code could not be sent, or server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.post('/reissue-creator-code', verifyToken, reissueCreatorCode);

/**
 * @swagger
 * /api/staff/control-room/login:
 *   post:
 *     summary: Log in to the Control Room
 *     description: Verifies the seller's 4-digit code and returns a short-lived Control Room token.
 *     tags: [Staff - Control Room]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [code]
 *             properties:
 *               code:
 *                 type: string
 *                 example: "4821"
 *     responses:
 *       200:
 *         description: Login successful
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 controlRoomToken:
 *                   type: string
 *       400:
 *         description: Code missing, or Control Room not yet activated
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       401:
 *         description: Incorrect code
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
router.post('/control-room/login', verifyToken, controlRoomLogin);

/**
 * @swagger
 * /api/staff/pos-login:
 *   post:
 *     summary: Staff POS clock-in
 *     description: >
 *       Called from the seller's POS device (seller session). Matches an active staff member
 *       by their 4-digit code and records the login time.
 *     tags: [Staff - POS]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [code]
 *             properties:
 *               code:
 *                 type: string
 *                 example: "4821"
 *     responses:
 *       200:
 *         description: Clocked in
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 staff:
 *                   type: object
 *                   properties:
 *                     id:
 *                       type: string
 *                     fullName:
 *                       type: string
 *                     role:
 *                       type: string
 *                     permissions:
 *                       $ref: '#/components/schemas/StaffPermissions'
 *       400:
 *         description: Code missing
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       401:
 *         description: Invalid or inactive staff code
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
router.post('/pos-login', verifyToken, staffPOSLogin);

/**
 * @swagger
 * /api/staff:
 *   post:
 *     summary: Add a staff member
 *     description: >
 *       Creates a staff member with a generated 4-digit POS code and sends it by email
 *       (SMS fallback if a phone number is provided). The staff record is created even if
 *       code delivery fails.
 *     tags: [Staff - Management]
 *     security:
 *       - controlRoomAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [fullName, email]
 *             properties:
 *               fullName:
 *                 type: string
 *                 example: Ada Okafor
 *               email:
 *                 type: string
 *                 format: email
 *                 example: ada@example.com
 *               phoneNumber:
 *                 type: string
 *                 example: "08012345678"
 *               age:
 *                 type: integer
 *                 example: 28
 *               role:
 *                 type: string
 *                 example: Cashier
 *     responses:
 *       201:
 *         description: Staff created (message indicates whether the code was delivered)
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 staff:
 *                   $ref: '#/components/schemas/Staff'
 *                 message:
 *                   type: string
 *                   example: Staff added and code sent via email.
 *       400:
 *         description: Full name or email missing
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       401:
 *         description: Missing or invalid Control Room token
 *       500:
 *         description: Server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *   get:
 *     summary: List staff
 *     description: Returns all staff belonging to the seller, newest first.
 *     tags: [Staff - Management]
 *     security:
 *       - controlRoomAuth: []
 *     responses:
 *       200:
 *         description: List of staff
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 staff:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Staff'
 *       401:
 *         description: Missing or invalid Control Room token
 *       500:
 *         description: Server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.post('/', requireControlRoomAuth, createStaff);
router.get('/', requireControlRoomAuth, listStaff);

/**
 * @swagger
 * /api/staff/sales-summary:
 *   get:
 *     summary: Staff POS sales summary
 *     description: >
 *       Groups the seller's POS transactions by staff member for the chosen range,
 *       sorted by total sales (highest first). Sales with no staff are grouped as "unattributed".
 *     tags: [Staff - Management]
 *     security:
 *       - controlRoomAuth: []
 *     parameters:
 *       - in: query
 *         name: range
 *         schema:
 *           type: string
 *           enum: [all, 24h, 48h, thisWeek, lastWeek, thisMonth, last3Months, last6Months]
 *           default: 24h
 *         description: Time window. Weeks start on Monday. Unknown values fall back to 24h.
 *     responses:
 *       200:
 *         description: Sales grouped by staff
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 range:
 *                   type: string
 *                   example: thisWeek
 *                 data:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/StaffSalesGroup'
 *       401:
 *         description: Missing or invalid Control Room token
 *       500:
 *         description: Server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get('/sales-summary', requireControlRoomAuth, getStaffSalesSummary);

/**
 * @swagger
 * /api/staff/{id}/active:
 *   put:
 *     summary: Toggle a staff member's active status
 *     description: Flips isActive. Inactive staff cannot clock in at the POS.
 *     tags: [Staff - Management]
 *     security:
 *       - controlRoomAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Staff ID
 *     responses:
 *       200:
 *         description: Status toggled
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 staff:
 *                   $ref: '#/components/schemas/Staff'
 *       401:
 *         description: Missing or invalid Control Room token
 *       404:
 *         description: Staff not found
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
router.put('/:id/active', requireControlRoomAuth, toggleStaffActive);

/**
 * @swagger
 * /api/staff/{id}/permissions:
 *   put:
 *     summary: Update a staff member's sidebar permissions
 *     description: >
 *       Replaces the permissions object. Only keys in SIDEBAR_KEYS are kept;
 *       any key not supplied is set to false.
 *     tags: [Staff - Management]
 *     security:
 *       - controlRoomAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Staff ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [permissions]
 *             properties:
 *               permissions:
 *                 $ref: '#/components/schemas/StaffPermissions'
 *     responses:
 *       200:
 *         description: Permissions updated
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 staff:
 *                   $ref: '#/components/schemas/Staff'
 *       401:
 *         description: Missing or invalid Control Room token
 *       404:
 *         description: Staff not found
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
router.put('/:id/permissions', requireControlRoomAuth, updateStaffPermissions);

/**
 * @swagger
 * /api/staff/{id}:
 *   delete:
 *     summary: Remove a staff member
 *     tags: [Staff - Management]
 *     security:
 *       - controlRoomAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Staff ID
 *     responses:
 *       200:
 *         description: Staff removed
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
 *                   example: Staff removed.
 *       401:
 *         description: Missing or invalid Control Room token
 *       404:
 *         description: Staff not found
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
router.delete('/:id', requireControlRoomAuth, removeStaff);

export default router;