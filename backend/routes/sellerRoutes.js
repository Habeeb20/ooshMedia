import express from 'express';
import { 
  updateSellerProfile,
  getSellerProfile,
  addSellerChain,
  editSellerChain,
  deleteSellerChain,
  getAllSellers,
  likeSeller,
  viewSeller,
  shareSeller,
  reviewSeller,
  getSellerById,
  getSellerProducts,
  getSellerReviews,
  getSellerDistributors,
  createPurchaseHistory,
  updatePurchaseHistory,
  deletePurchaseHistory,
  getPurchaseHistory,
  sellerBanks,
  verifyBanks

} from '../controllers/sellerController.js';
import { verifyToken } from '../middleware/verifyToken.js';
import { initiateInventoryAccessPayment, verifyInventoryAccessPayment } from '../controllers/inventoryaccessController.js';
import { verifyInspectionPayment } from '../controllers/Inspection.js';
const router = express.Router();




router.put('/profile', verifyToken, updateSellerProfile);
router.get('/profile', verifyToken, getSellerProfile);

// GET /api/seller/banks
router.get('/banks', verifyToken, sellerBanks)

// GET /api/seller/verify-account?accountNumber=...&bankCode=...
router.get('/verify-account', verifyToken, verifyBanks)
router.post('/chain', verifyToken, addSellerChain);

router.post('/inspection/verify', verifyToken, verifyInspectionPayment); // literal — near the top

 


router.put('/chain/:chainId', verifyToken, editSellerChain);
router.delete('/chain/:chainId', verifyToken, deleteSellerChain);

router.get('/all', getAllSellers);



// Seller Stats Routes
router.post('/:sellerId/like', verifyToken, likeSeller);
router.post('/:sellerId/view', viewSeller);
router.post('/:sellerId/share', verifyToken, shareSeller);
router.post('/:sellerId/review', verifyToken, reviewSeller);
router.get('/products/:id', getSellerProducts);
router.get('/:id/reviews', getSellerReviews);
router.get('/:sellerId/distributors', getSellerDistributors);

router.post(
  "/seller-chain/:chainId/purchase-history",
  verifyToken,
  createPurchaseHistory
);

router.put(
  "/seller-chain/:chainId/purchase-history/:historyId",
  verifyToken,
  updatePurchaseHistory
);

router.delete(
  "/seller-chain/:chainId/purchase-history/:historyId",
  verifyToken,
  deletePurchaseHistory
);

router.get(
  "/seller-chain/:chainId/purchase-history",
  verifyToken,
  getPurchaseHistory);


router.post('/inventory-access/initiate', verifyToken, initiateInventoryAccessPayment);
router.get('/inventory-access/verify', verifyToken, verifyInventoryAccessPayment)

router.get('/:id', getSellerById);


export default router;





// docs/seller.swagger.js
//
// OpenAPI 3.0 annotations (swagger-jsdoc) for:
//   - controllers/sellerController.js
//   - controllers/inventoryAccessController.js
//   - controllers/Inspection.js (sellerInspectionController)
//
// Mounted at: /api/seller
// Make sure your swagger-jsdoc `apis` glob includes this file, e.g.
//   apis: ['./routes/*.js', './docs/*.js']
//
// Assumes a `bearerAuth` security scheme is already defined in your swagger
// definition (components.securitySchemes.bearerAuth). If not, uncomment the
// block at the bottom of this file.

/**
 * @swagger
 * tags:
 *   - name: Seller Profile
 *     description: Seller onboarding and profile management
 *   - name: Seller Chain
 *     description: Distributors / suppliers linked to a seller
 *   - name: Seller Purchase History
 *     description: Purchase history recorded against a seller chain entry
 *   - name: Seller Public
 *     description: Public seller directory, stats, reviews and products
 *   - name: Seller Banking
 *     description: Bank list, account verification and payout details
 *   - name: Seller Payments
 *     description: Inventory access and inspection fee payments (Paystack)
 */

/**
 * @swagger
 * components:
 *   schemas:
 *     SuccessResponse:
 *       type: object
 *       properties:
 *         success:
 *           type: boolean
 *           example: true
 *         message:
 *           type: string
 *     ErrorResponse:
 *       type: object
 *       properties:
 *         success:
 *           type: boolean
 *           example: false
 *         message:
 *           type: string
 *           example: Server error
 *     BankDetails:
 *       type: object
 *       properties:
 *         bankName:
 *           type: string
 *           example: Guaranty Trust Bank
 *         bankCode:
 *           type: string
 *           example: "058"
 *         accountNumber:
 *           type: string
 *           example: "0123456789"
 *         accountName:
 *           type: string
 *           example: Ade Stores Ltd
 *         recipientCode:
 *           type: string
 *           description: Paystack transfer recipient code
 *           example: RCP_xxxxxxxxxx
 *         isVerified:
 *           type: boolean
 *           example: false
 *         verifiedAt:
 *           type: string
 *           format: date-time
 *     PurchaseHistory:
 *       type: object
 *       description: Free-form purchase record. Fields are whatever the purchaseHistory subdocument schema defines.
 *       properties:
 *         _id:
 *           type: string
 *           example: 66f1a2b3c4d5e6f708192a3b
 *         purchaseDate:
 *           type: string
 *           format: date-time
 *       additionalProperties: true
 *     SellerChainEntry:
 *       type: object
 *       properties:
 *         _id:
 *           type: string
 *           example: 66f1a2b3c4d5e6f708192a3b
 *         businessName:
 *           type: string
 *           example: Lagos Wholesale Hub
 *         email:
 *           type: string
 *           format: email
 *         phoneNumber:
 *           type: string
 *           example: "+2348012345678"
 *         address:
 *           type: string
 *         relationship:
 *           type: string
 *           example: distributor
 *         purchaseHistory:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/PurchaseHistory'
 *     SellerChainInput:
 *       type: object
 *       properties:
 *         businessName:
 *           type: string
 *         email:
 *           type: string
 *           format: email
 *         phoneNumber:
 *           type: string
 *         address:
 *           type: string
 *         relationship:
 *           type: string
 *     InventoryAccess:
 *       type: object
 *       properties:
 *         paid:
 *           type: boolean
 *         amount:
 *           type: number
 *           description: Amount in naira
 *           example: 3000
 *         reference:
 *           type: string
 *           example: INV-66f1a2b3c4d5e6f708192a3b-1764547200000
 *         paidAt:
 *           type: string
 *           format: date-time
 *     InspectionPayment:
 *       type: object
 *       properties:
 *         paid:
 *           type: boolean
 *         amount:
 *           type: number
 *           description: Amount in naira
 *           example: 5000
 *         reference:
 *           type: string
 *         paystackTransactionId:
 *           type: string
 *         paidAt:
 *           type: string
 *           format: date-time
 *     SellerProfile:
 *       type: object
 *       properties:
 *         shopName:
 *           type: string
 *         shopDescription:
 *           type: string
 *         sellerTypes:
 *           type: array
 *           items:
 *             type: string
 *         market:
 *           type: array
 *           items:
 *             type: string
 *         productCategories:
 *           type: array
 *           items:
 *             type: string
 *         bankDetails:
 *           $ref: '#/components/schemas/BankDetails'
 *         sellerChain:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/SellerChainEntry'
 *         inventoryAccess:
 *           $ref: '#/components/schemas/InventoryAccess'
 *         inspectionPayment:
 *           $ref: '#/components/schemas/InspectionPayment'
 *     Review:
 *       type: object
 *       properties:
 *         user:
 *           type: object
 *           nullable: true
 *           properties:
 *             firstName:
 *               type: string
 *             lastName:
 *               type: string
 *             username:
 *               type: string
 *             profilePicture:
 *               type: string
 *         rating:
 *           type: integer
 *           minimum: 1
 *           maximum: 5
 *         comment:
 *           type: string
 *         createdAt:
 *           type: string
 *           format: date-time
 *     SellerSummary:
 *       type: object
 *       properties:
 *         _id:
 *           type: string
 *         username:
 *           type: string
 *         firstName:
 *           type: string
 *         lastName:
 *           type: string
 *         profilePicture:
 *           type: string
 *         state:
 *           type: string
 *         lga:
 *           type: string
 *         businessProfile:
 *           type: object
 *           properties:
 *             businessName:
 *               type: string
 *             entityCategory:
 *               type: string
 *             yearsInBusiness:
 *               type: number
 *             verified:
 *               type: boolean
 *             likes:
 *               type: integer
 *             views:
 *               type: integer
 *             shares:
 *               type: integer
 *             shopDescription:
 *               type: string
 *             reviews:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/Review'
 *         sellerProfile:
 *           type: object
 *           properties:
 *             shopName:
 *               type: string
 *             sellerTypes:
 *               type: array
 *               items:
 *                 type: string
 *             productCategories:
 *               type: array
 *               items:
 *                 type: string
 *     SellerProduct:
 *       type: object
 *       properties:
 *         _id:
 *           type: string
 *         name:
 *           type: string
 *         price:
 *           type: number
 *         salePrice:
 *           type: number
 *         images:
 *           type: array
 *           items:
 *             type: string
 *         status:
 *           type: string
 *         stockQuantity:
 *           type: integer
 *     Bank:
 *       type: object
 *       properties:
 *         name:
 *           type: string
 *           example: Access Bank
 *         code:
 *           type: string
 *           example: "044"
 *   responses:
 *     Unauthorized:
 *       description: Missing or invalid bearer token
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/ErrorResponse'
 *     ServerError:
 *       description: Internal server error
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/ErrorResponse'
 */

// ============================================================================
// SELLER PROFILE
// ============================================================================

/**
 * @swagger
 * /api/seller/profile:
 *   put:
 *     summary: Create or update the authenticated user's seller profile
 *     description: |
 *       Only users with role `entity` can become sellers. Sets `isSeller = true`.
 *       Omitted fields keep their existing values. `shopName` falls back to the
 *       business name when not supplied. `bankDetails.isVerified` is never changed
 *       by this endpoint.
 *     tags: [Seller Profile]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               shopName:
 *                 type: string
 *                 example: Ade Stores
 *               shopDescription:
 *                 type: string
 *               sellerTypes:
 *                 type: array
 *                 items:
 *                   type: string
 *                 example: [retailer, wholesaler]
 *               market:
 *                 type: array
 *                 items:
 *                   type: string
 *               productCategories:
 *                 type: array
 *                 items:
 *                   type: string
 *               bankDetails:
 *                 type: object
 *                 properties:
 *                   bankName:
 *                     type: string
 *                   accountNumber:
 *                     type: string
 *                   accountName:
 *                     type: string
 *     responses:
 *       200:
 *         description: Seller profile updated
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
 *                   example: Seller profile updated successfully
 *                 sellerProfile:
 *                   $ref: '#/components/schemas/SellerProfile'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       403:
 *         description: User is not an entity account
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         $ref: '#/components/responses/ServerError'
 *   get:
 *     summary: Get the authenticated user's seller profile
 *     tags: [Seller Profile]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Seller profile returned
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 user:
 *                   type: object
 *                   description: Full user document
 *                 isSeller:
 *                   type: boolean
 *                 sellerProfile:
 *                   allOf:
 *                     - $ref: '#/components/schemas/SellerProfile'
 *                   nullable: true
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       500:
 *         $ref: '#/components/responses/ServerError'
 */

// ============================================================================
// SELLER CHAIN
// ============================================================================

/**
 * @swagger
 * /api/seller/chain:
 *   post:
 *     summary: Add a distributor/supplier to the seller chain
 *     description: The user must already be a seller (`isSeller = true`).
 *     tags: [Seller Chain]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/SellerChainInput'
 *     responses:
 *       200:
 *         description: Chain entry added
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
 *                   example: Seller added to chain successfully
 *                 sellerChain:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/SellerChainEntry'
 *       400:
 *         description: User is not a seller yet
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       500:
 *         $ref: '#/components/responses/ServerError'
 */

/**
 * @swagger
 * /api/seller/chain/{chainId}:
 *   put:
 *     summary: Edit a seller chain entry
 *     tags: [Seller Chain]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: chainId
 *         required: true
 *         schema:
 *           type: string
 *         description: ID of the chain entry
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/SellerChainInput'
 *     responses:
 *       200:
 *         description: Chain entry updated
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
 *                   example: Seller chain updated successfully
 *                 sellerChain:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/SellerChainEntry'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       404:
 *         description: Seller chain or chain entry not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         $ref: '#/components/responses/ServerError'
 *   delete:
 *     summary: Remove a seller chain entry
 *     tags: [Seller Chain]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: chainId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Chain entry removed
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
 *                   example: Seller removed from chain successfully
 *                 sellerChain:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/SellerChainEntry'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       404:
 *         description: Seller chain not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         $ref: '#/components/responses/ServerError'
 */

// ============================================================================
// SELLER PURCHASE HISTORY
// ============================================================================

/**
 * @swagger
 * /api/seller/seller-chain/{chainId}/purchase-history:
 *   post:
 *     summary: Create a purchase history record for a chain entry
 *     tags: [Seller Purchase History]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: chainId
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/PurchaseHistory'
 *     responses:
 *       201:
 *         description: Purchase history created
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
 *                   example: Purchase history created successfully
 *                 data:
 *                   $ref: '#/components/schemas/PurchaseHistory'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       404:
 *         description: User or seller chain not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         $ref: '#/components/responses/ServerError'
 *   get:
 *     summary: List purchase history for a chain entry
 *     description: Sorted by `purchaseDate`, newest first.
 *     tags: [Seller Purchase History]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: chainId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Purchase history list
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
 *                 data:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/PurchaseHistory'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       404:
 *         description: Seller chain not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         $ref: '#/components/responses/ServerError'
 */

/**
 * @swagger
 * /api/seller/seller-chain/{chainId}/purchase-history/{historyId}:
 *   put:
 *     summary: Update a purchase history record
 *     description: Every key in the request body is copied onto the record.
 *     tags: [Seller Purchase History]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: chainId
 *         required: true
 *         schema:
 *           type: string
 *       - in: path
 *         name: historyId
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/PurchaseHistory'
 *     responses:
 *       200:
 *         description: Purchase history updated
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
 *                   example: Purchase history updated successfully
 *                 data:
 *                   $ref: '#/components/schemas/PurchaseHistory'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       404:
 *         description: User, seller chain or purchase history not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         $ref: '#/components/responses/ServerError'
 *   delete:
 *     summary: Delete a purchase history record
 *     tags: [Seller Purchase History]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: chainId
 *         required: true
 *         schema:
 *           type: string
 *       - in: path
 *         name: historyId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Purchase history deleted
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       404:
 *         description: User, seller chain or purchase history not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         $ref: '#/components/responses/ServerError'
 */

// ============================================================================
// SELLER PUBLIC (directory, stats, reviews, products)
// ============================================================================

/**
 * @swagger
 * /api/seller/all:
 *   get:
 *     summary: List all sellers
 *     description: Public endpoint. Returns a limited set of public seller fields with reviewer info populated.
 *     tags: [Seller Public]
 *     responses:
 *       200:
 *         description: List of sellers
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
 *                 sellers:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/SellerSummary'
 *       500:
 *         $ref: '#/components/responses/ServerError'
 */

/**
 * @swagger
 * /api/seller/{sellerId}/like:
 *   post:
 *     summary: Like a seller
 *     description: Each user can like a seller once.
 *     tags: [Seller Public]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: sellerId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Seller liked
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
 *                   example: Seller liked successfully
 *                 likes:
 *                   type: integer
 *       400:
 *         description: User has already liked this seller
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       404:
 *         description: Seller not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         $ref: '#/components/responses/ServerError'
 */

/**
 * @swagger
 * /api/seller/{sellerId}/view:
 *   post:
 *     summary: Increment a seller's view count
 *     description: Public endpoint, no authentication required.
 *     tags: [Seller Public]
 *     parameters:
 *       - in: path
 *         name: sellerId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: View recorded
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 views:
 *                   type: integer
 *       404:
 *         description: Seller not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         $ref: '#/components/responses/ServerError'
 */

/**
 * @swagger
 * /api/seller/{sellerId}/share:
 *   post:
 *     summary: Increment a seller's share count
 *     tags: [Seller Public]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: sellerId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Share recorded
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
 *                   example: Share recorded
 *                 shares:
 *                   type: integer
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       404:
 *         description: Seller not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         $ref: '#/components/responses/ServerError'
 */

/**
 * @swagger
 * /api/seller/{sellerId}/review:
 *   post:
 *     summary: Add a review and rating to a seller
 *     tags: [Seller Public]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: sellerId
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [rating]
 *             properties:
 *               rating:
 *                 type: integer
 *                 minimum: 1
 *                 maximum: 5
 *                 example: 5
 *               comment:
 *                 type: string
 *                 example: Fast delivery and genuine products.
 *     responses:
 *       200:
 *         description: Review added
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
 *                   example: Review added successfully
 *                 reviewCount:
 *                   type: integer
 *       400:
 *         description: Rating missing or outside 1-5
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       404:
 *         description: Seller not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         $ref: '#/components/responses/ServerError'
 */

/**
 * @swagger
 * /api/seller/products/{id}:
 *   get:
 *     summary: Get a seller's products
 *     description: Public endpoint. Newest products first.
 *     tags: [Seller Public]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Seller (user) ID
 *     responses:
 *       200:
 *         description: Products returned
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 products:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/SellerProduct'
 *       500:
 *         $ref: '#/components/responses/ServerError'
 */

/**
 * @swagger
 * /api/seller/{id}/reviews:
 *   get:
 *     summary: Get a seller's reviews
 *     description: Public endpoint. Each review's `user` is populated with basic reviewer info.
 *     tags: [Seller Public]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Reviews returned
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 reviews:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Review'
 *                 totalReviews:
 *                   type: integer
 *       404:
 *         description: Seller not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         $ref: '#/components/responses/ServerError'
 */

/**
 * @swagger
 * /api/seller/{sellerId}/distributors:
 *   get:
 *     summary: Get a seller's distributors
 *     description: Public endpoint. Returns the seller's chain entries (name, relationship, contact).
 *     tags: [Seller Public]
 *     parameters:
 *       - in: path
 *         name: sellerId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Distributors returned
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
 *                 distributors:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: string
 *                       businessName:
 *                         type: string
 *                       relationship:
 *                         type: string
 *                       email:
 *                         type: string
 *                       phoneNumber:
 *                         type: string
 *       404:
 *         description: Seller not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         $ref: '#/components/responses/ServerError'
 */

/**
 * @swagger
 * /api/seller/{id}:
 *   get:
 *     summary: Get a seller by ID
 *     description: Public endpoint. Reviewer info is populated on `businessProfile.reviews`.
 *     tags: [Seller Public]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Seller returned
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 seller:
 *                   type: object
 *                   description: Full user document (may be null if not found)
 *       500:
 *         $ref: '#/components/responses/ServerError'
 */

// ============================================================================
// SELLER BANKING
// ============================================================================

/**
 * @swagger
 * /api/seller/banks:
 *   get:
 *     summary: Get the list of Nigerian banks
 *     description: Fetched from Paystack and cached in memory for 24 hours. Sorted alphabetically by name.
 *     tags: [Seller Banking]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Bank list returned
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 banks:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Bank'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       502:
 *         description: Paystack returned an unsuccessful response
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         $ref: '#/components/responses/ServerError'
 */

/**
 * @swagger
 * /api/seller/verify-account:
 *   get:
 *     summary: Resolve a bank account name
 *     description: Uses Paystack's bank resolve API to return the account holder's name.
 *     tags: [Seller Banking]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: accountNumber
 *         required: true
 *         schema:
 *           type: string
 *           minLength: 10
 *           maxLength: 10
 *           example: "0123456789"
 *       - in: query
 *         name: bankCode
 *         required: true
 *         schema:
 *           type: string
 *           example: "058"
 *     responses:
 *       200:
 *         description: Account resolved
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 accountName:
 *                   type: string
 *                   example: ADE STORES LTD
 *                 accountNumber:
 *                   type: string
 *                   example: "0123456789"
 *       400:
 *         description: Missing bank code or account number is not 10 digits
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       422:
 *         description: Paystack could not resolve the account
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         $ref: '#/components/responses/ServerError'
 */

// ----------------------------------------------------------------------------
// The three handlers below exist in sellerController.js but are NOT mounted in
// the router you shared. The paths here are suggestions, so change them to
// match wherever you mount them.
// ----------------------------------------------------------------------------

/**
 * @swagger
 * /api/seller/bank-details:
 *   put:
 *     summary: Save payout bank details (creates a Paystack transfer recipient)
 *     description: |
 *       **Not currently mounted in the router.** Creates a Paystack `nuban` transfer
 *       recipient and stores the bank details plus `recipientCode` on
 *       `sellerProfile.bankDetails`.
 *     tags: [Seller Banking]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [bankName, bankCode, accountNumber, accountName]
 *             properties:
 *               bankName:
 *                 type: string
 *               bankCode:
 *                 type: string
 *               accountNumber:
 *                 type: string
 *               accountName:
 *                 type: string
 *     responses:
 *       200:
 *         description: Bank details saved
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Bank details saved
 *                 recipientCode:
 *                   type: string
 *                   example: RCP_xxxxxxxxxx
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       500:
 *         description: Paystack or server error
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 */

/**
 * @swagger
 * /api/seller/paystack-banks:
 *   get:
 *     summary: Get raw Paystack bank list
 *     description: |
 *       **Not currently mounted in the router.** Returns Paystack's unfiltered bank
 *       array. Prefer `GET /api/seller/banks`, which filters to Nigeria/NGN and caches.
 *     tags: [Seller Banking]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Raw Paystack bank objects
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 type: object
 *                 additionalProperties: true
 *       500:
 *         description: Server error
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 */

/**
 * @swagger
 * /api/seller/payment-preferences:
 *   put:
 *     summary: Update accepted payment methods
 *     description: "**Not currently mounted in the router.**"
 *     tags: [Seller Banking]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               acceptedPaymentMethods:
 *                 type: array
 *                 items:
 *                   type: string
 *                 example: [card, bank_transfer, cash_on_delivery]
 *     responses:
 *       200:
 *         description: Preferences updated
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Preferences updated
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       500:
 *         description: Server error
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 */

// ============================================================================
// SELLER PAYMENTS (Paystack)
// ============================================================================

/**
 * @swagger
 * /api/seller/inventory-access/initiate:
 *   post:
 *     summary: Start the one-time inventory access payment (₦3,000)
 *     description: |
 *       Initializes a Paystack transaction and stores the pending reference on
 *       `sellerProfile.inventoryAccess`. Redirect the user to `authorizationUrl`.
 *       Paystack will return them to
 *       `{FRONTEND_URL}/dashboard/inventory-access/callback`, where the frontend
 *       should call the verify endpoint with the `reference`.
 *       If access is already unlocked, returns `alreadyPaid: true` and no new transaction is created.
 *     tags: [Seller Payments]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Payment initialized, or access already unlocked
 *         content:
 *           application/json:
 *             schema:
 *               oneOf:
 *                 - type: object
 *                   title: Payment initialized
 *                   properties:
 *                     success:
 *                       type: boolean
 *                       example: true
 *                     authorizationUrl:
 *                       type: string
 *                       example: https://checkout.paystack.com/abc123xyz
 *                     reference:
 *                       type: string
 *                       example: INV-66f1a2b3c4d5e6f708192a3b-1764547200000
 *                 - type: object
 *                   title: Already paid
 *                   properties:
 *                     success:
 *                       type: boolean
 *                       example: true
 *                     alreadyPaid:
 *                       type: boolean
 *                       example: true
 *                     message:
 *                       type: string
 *                       example: Inventory access is already unlocked on this account.
 *       400:
 *         description: Account has no email on file
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       404:
 *         description: User not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         description: Could not start payment
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */

/**
 * @swagger
 * /api/seller/inventory-access/verify:
 *   get:
 *     summary: Verify an inventory access payment
 *     description: |
 *       Verifies the transaction directly with Paystack. On success, marks
 *       `sellerProfile.inventoryAccess.paid = true`. Returns `paid: false` (HTTP 200)
 *       when Paystack reports the transaction was not successful.
 *     tags: [Seller Payments]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: reference
 *         required: true
 *         schema:
 *           type: string
 *         description: Paystack transaction reference returned by the initiate endpoint
 *         example: INV-66f1a2b3c4d5e6f708192a3b-1764547200000
 *     responses:
 *       200:
 *         description: Verification result
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 paid:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: Inventory access unlocked.
 *       400:
 *         description: Missing reference, unresolved account, or reference does not match the account
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       404:
 *         description: User not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         description: Could not verify payment
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */

/**
 * @swagger
 * /api/seller/inspection/verify:
 *   post:
 *     summary: Verify the one-time inspection fee payment (₦5,000)
 *     description: |
 *       Re-verifies the transaction with Paystack (the frontend popup result is never
 *       trusted). Checks that the transaction succeeded, the amount is exactly
 *       ₦5,000 (500000 kobo), and the reference has not been used by another account.
 *       Idempotent: if the user has already paid, returns `alreadyPaid: true` without re-verifying.
 *     tags: [Seller Payments]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [reference]
 *             properties:
 *               reference:
 *                 type: string
 *                 example: T123456789012345
 *     responses:
 *       200:
 *         description: Payment verified (or already paid)
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 alreadyPaid:
 *                   type: boolean
 *                   description: Present and true only when the user had already paid
 *                 inspectionPayment:
 *                   $ref: '#/components/schemas/InspectionPayment'
 *       400:
 *         description: Payment reference is required
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       404:
 *         description: User not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       409:
 *         description: Reference already used by another account
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       422:
 *         description: Payment could not be verified, or amount does not match the inspection fee
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         $ref: '#/components/responses/ServerError'
 */

// ----------------------------------------------------------------------------
// Only needed if bearerAuth isn't already defined in your swagger definition:
//
// /**
//  * @swagger
//  * components:
//  *   securitySchemes:
//  *     bearerAuth:
//  *       type: http
//  *       scheme: bearer
//  *       bearerFormat: JWT
//  */
// ----------------------------------------------------------------------------