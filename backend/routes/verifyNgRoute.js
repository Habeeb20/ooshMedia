




// // routes/identityVerificationRoutes.js
// import express from 'express';
// import { initiateVerification,  confirmVerification,
//   getVerificationStatus, } from '../controllers/verifyNgController.js';

// import { verifyToken } from '../middleware/verifyToken.js';
// const router = express.Router();

// router.post('/initiate', verifyToken, initiateVerification);
// router.get('/status', verifyToken, getVerificationStatus);

// // No `protect` here on purpose — the browser arrives fresh from VerifyNG's
// // redirect with no auth cookie/header. Identity is proven by the signed
// // `reference`, verified inside confirmVerification itself.
// router.get('/confirm', verifyToken, confirmVerification);

// export default router;

// // In your main app file:
// // import identityVerificationRoutes from './routes/identityVerificationRoutes.js';
// // app.use('/api/identity-verification', identityVerificationRoutes);



// routes/identityVerificationRoutes.js
import express from 'express';
import { initiateVerification,  confirmVerification,
  getVerificationStatus, } from '../controllers/verifyNgController.js';

import { verifyToken } from '../middleware/verifyToken.js';
const router = express.Router();

/**
 * @swagger
 * tags:
 *   name: Identity Verification
 *   description: Start and confirm identity verification (NIN, BVN, voter's card, driver's license, passport, CAC) through VerifyNG
 *
 * components:
 *   securitySchemes:
 *     bearerAuth:
 *       type: http
 *       scheme: bearer
 *       bearerFormat: JWT
 *
 *   schemas:
 *     VerificationType:
 *       type: string
 *       enum: [nin, bvn, votersCard, driverLicense, passport, cac]
 *       example: nin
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
 *     InitiateVerificationRequest:
 *       type: object
 *       required: [type]
 *       properties:
 *         type:
 *           $ref: '#/components/schemas/VerificationType'
 *
 *     InitiateVerificationResponse:
 *       type: object
 *       properties:
 *         success:
 *           type: boolean
 *           example: true
 *         redirectUrl:
 *           type: string
 *           description: Hosted VerifyNG URL the user should be sent to
 *           example: https://verify.example.com/session?reference=abc123
 *
 *     VerificationRecord:
 *       type: object
 *       description: Per-document verification details stored under identityVerification.<type>
 *       properties:
 *         verified:
 *           type: boolean
 *           example: true
 *         matchedName:
 *           type: string
 *           example: Ada Obi
 *         verifiedAt:
 *           type: string
 *           format: date-time
 *         sessionId:
 *           type: string
 *         status:
 *           type: string
 *         source:
 *           type: string
 *         provider:
 *           type: string
 *         first_name:
 *           type: string
 *         last_name:
 *           type: string
 *         middle_name:
 *           type: string
 *         date_of_birth:
 *           type: string
 *         gender:
 *           type: string
 *         phone_number:
 *           type: string
 *         state_of_origin:
 *           type: string
 *         photo:
 *           type: string
 *         confidence:
 *           type: number
 *         cost:
 *           type: number
 *         last4:
 *           type: string
 *           description: Last 4 characters of the document number
 *           example: "6789"
 *
 *     IdentityVerification:
 *       type: object
 *       properties:
 *         lastAttemptAt:
 *           type: string
 *           format: date-time
 *         approved:
 *           type: boolean
 *         nin:
 *           $ref: '#/components/schemas/VerificationRecord'
 *         bvn:
 *           $ref: '#/components/schemas/VerificationRecord'
 *         votersCard:
 *           $ref: '#/components/schemas/VerificationRecord'
 *         driverLicense:
 *           $ref: '#/components/schemas/VerificationRecord'
 *         passport:
 *           $ref: '#/components/schemas/VerificationRecord'
 *         cac:
 *           $ref: '#/components/schemas/VerificationRecord'
 *
 *     VerificationStatusResponse:
 *       type: object
 *       properties:
 *         success:
 *           type: boolean
 *           example: true
 *         identityVerification:
 *           $ref: '#/components/schemas/IdentityVerification'
 *
 *     ConfirmVerificationSuccess:
 *       type: object
 *       properties:
 *         success:
 *           type: boolean
 *           example: true
 *         verified:
 *           type: boolean
 *           example: true
 *         type:
 *           $ref: '#/components/schemas/VerificationType'
 *         matchedName:
 *           type: string
 *           example: Ada Obi
 *         last4:
 *           type: string
 *           example: "6789"
 *         verifiedAt:
 *           type: string
 *           format: date-time
 *         approved:
 *           type: boolean
 *           description: Overall approval flag on the user's identityVerification
 *
 *     ConfirmVerificationNotVerified:
 *       type: object
 *       properties:
 *         success:
 *           type: boolean
 *           example: true
 *         verified:
 *           type: boolean
 *           example: false
 *         type:
 *           $ref: '#/components/schemas/VerificationType'
 *         message:
 *           type: string
 *           example: Verification was not successful.
 */

/**
 * @swagger
 * /api/identity-verification/initiate:
 *   post:
 *     summary: Start an identity verification
 *     description: >
 *       Builds a reference for the authenticated user and the chosen verification type,
 *       records the attempt time on the user, and returns the hosted VerifyNG URL
 *       the user should be redirected to.
 *     tags: [Identity Verification]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/InitiateVerificationRequest'
 *     responses:
 *       200:
 *         description: Verification started
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/InitiateVerificationResponse'
 *       400:
 *         description: Invalid verification type
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       401:
 *         description: Missing or invalid token
 *       500:
 *         description: Could not start verification
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.post('/initiate', verifyToken, initiateVerification);

/**
 * @swagger
 * /api/identity-verification/status:
 *   get:
 *     summary: Get the current user's verification status
 *     description: Returns the identityVerification data stored on the authenticated user (empty object if none).
 *     tags: [Identity Verification]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Verification status retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/VerificationStatusResponse'
 *       401:
 *         description: Missing or invalid token
 *       500:
 *         description: Could not load verification status
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get('/status', verifyToken, getVerificationStatus);

// No `protect` here on purpose — the browser arrives fresh from VerifyNG's
// redirect with no auth cookie/header. Identity is proven by the signed
// `reference`, verified inside confirmVerification itself.
/**
 * @swagger
 * /api/identity-verification/confirm:
 *   get:
 *     summary: Confirm a verification after the VerifyNG redirect
 *     description: >
 *       Called with the parameters VerifyNG appends when redirecting back. If the outcome is
 *       success, verified or approved, the session details are fetched and saved on the user
 *       under the matching document type, and the last 4 characters of the document number are
 *       stored. Any other outcome only updates the last attempt time and returns verified false.
 *     tags: [Identity Verification]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: reference
 *         required: true
 *         schema:
 *           type: string
 *         description: Reference generated at initiation (encodes the user ID and verification type)
 *       - in: query
 *         name: sig
 *         required: true
 *         schema:
 *           type: string
 *         description: Callback signature from VerifyNG
 *       - in: query
 *         name: outcome
 *         schema:
 *           type: string
 *           enum: [success, verified, approved, failed]
 *         description: Result of the verification. Only success, verified and approved count as verified.
 *       - in: query
 *         name: session_id
 *         schema:
 *           type: string
 *         description: VerifyNG session ID used to fetch the verification details
 *       - in: query
 *         name: verified_at
 *         schema:
 *           type: string
 *           format: date-time
 *         description: Verification time. Defaults to the current time if omitted.
 *     responses:
 *       200:
 *         description: Verification processed (verified or not verified)
 *         content:
 *           application/json:
 *             schema:
 *               oneOf:
 *                 - $ref: '#/components/schemas/ConfirmVerificationSuccess'
 *                 - $ref: '#/components/schemas/ConfirmVerificationNotVerified'
 *       400:
 *         description: Missing reference or signature, unrecognized reference, or invalid verification type
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       401:
 *         description: Missing or invalid token
 *       404:
 *         description: User not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         description: Could not confirm verification
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get('/confirm', verifyToken, confirmVerification);

export default router;

// In your main app file:
// import identityVerificationRoutes from './routes/identityVerificationRoutes.js';
// app.use('/api/identity-verification', identityVerificationRoutes);








