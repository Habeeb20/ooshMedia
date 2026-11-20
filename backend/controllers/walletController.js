
import User from '../models/user.js';
import WalletTransaction from '../models/walletTransaction.js';
import axios from 'axios';

const WALLET_BASE = 'https://api-ewallet.eroot.ng/api';

// =====================================================================
// HELPERS
// =====================================================================

// ─── Generate fallback email for users with no email ─────────────
export const generateFallbackEmail = (userId, username) => {
  const rand = Math.random().toString(36).slice(2, 8);
  const slug = (username || userId?.toString()?.slice(-6) || rand)
    .toLowerCase().replace(/[^a-z0-9]/g, '');
  return `${slug}_${rand}@eroot.wallet.ng`;
};

// ─── Resolve the email used during wallet registration ───────────
// Priority: saved walletEmail → user.email → generated fallback
const resolveWalletEmail = (user) =>
  user?.walletAccount?.walletEmail ||
  user?.email ||
  generateFallbackEmail(user?._id, user?.username);

// ─── Build auth headers for external wallet API calls ────────────
// 1. Use saved token if present (fastest)
// 2. Login with walletEmail + password123 to get a fresh token
const walletHeaders = async (user) => {
  // Prefer saved token
  if (user?.walletAccount?.walletToken) {
    return {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${user.walletAccount.walletToken}`,
    };
  }

  // Login to get a token
  const email = resolveWalletEmail(user);
  try {
    const res = await axios.post(
      `${WALLET_BASE}/login`,
      { email, password: 'password123' },
      { headers: { 'Content-Type': 'application/json' } }
    );
    const token =
      res.data?.token ||
      res.data?.access_token ||
      res.data?.data?.token ||
      res.data?.data?.access_token;

    if (!token) throw new Error('Login returned no token');

    // Persist fresh token back to DB so next call is instant
    await User.findByIdAndUpdate(user._id, {
      'walletAccount.walletToken': token,
    });

    return {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
    };
  } catch (loginErr) {
    console.error('walletHeaders login failed:', loginErr.response?.data || loginErr.message);
    throw new Error('Could not authenticate with wallet API');
  }
};

// ─── Reference generator ─────────────────────────────────────────
const makeRef = (prefix = 'TXN') =>
  `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;

// =====================================================================
// POST /api/wallet/record
// Save any wallet transaction to local DB (fallback + audit trail)
// =====================================================================
export const recordTransaction = async (req, res) => {
  try {
    const userId = req.user._id;
    const {
      type, direction, amount, fee,
      recipient, narration, reference,
      externalReference, transferCode,
      status, failReason, apiSnapshot,
      balanceBefore, balanceAfter,
    } = req.body;

    const tx = await WalletTransaction.create({
      user:             userId,
      type,
      direction,
      amount,
      fee:              fee || 0,
      recipient:        recipient || {},
      narration,
      reference,
      externalReference,
      transferCode,
      status:           status || 'success',
      failReason,
      apiSnapshot,
      balanceBefore,
      balanceAfter,
    });

    return res.status(201).json({ success: true, data: tx });
  } catch (err) {
    console.error('recordTransaction error:', err.message);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// =====================================================================
// GET /api/wallet/history?page=1&limit=20&type=transfer
// Fetch paginated transaction history from local DB
// =====================================================================
export const getTransactionHistory = async (req, res) => {
  try {
    const userId = req.user._id;
    const limit  = parseInt(req.query.limit) || 20;
    const page   = parseInt(req.query.page)  || 1;
    const skip   = (page - 1) * limit;
    const type   = req.query.type;

    const filter = { user: userId };
    if (type) filter.type = type;

    const [txns, total] = await Promise.all([
      WalletTransaction.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      WalletTransaction.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      data:    txns,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (err) {
    console.error('getTransactionHistory error:', err.message);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// =====================================================================
// GET /api/wallet/balance
// Fetch live balance from external wallet API
// =====================================================================
export const getWalletBalance = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).lean();
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });

    const email = resolveWalletEmail(user);

    const response = await axios.get(
      `${WALLET_BASE}/balance`,
      { email },
      { headers: await walletHeaders(user) }
    );

    return res.status(200).json({
      success: true,
      data:    response.data?.data || response.data,
    });
  } catch (err) {
    console.error('getWalletBalance error:', err.response?.data || err.message);
    return res.status(500).json({
      success: false,
      message: err.response?.data?.message || 'Failed to fetch balance',
    });
  }
};

// =====================================================================
// GET /api/wallet/banks
// Public endpoint — no auth needed
// =====================================================================
export const fetchBanks = async (req, res) => {
  try {
    const response = await axios.get(
      `${WALLET_BASE}/fetch/bank/provider/public`,
      { headers: { 'Content-Type': 'application/json' } }
    );

    return res.status(200).json({
      success: true,
      data:    response.data?.data || response.data,
    });
  } catch (err) {
    console.error('fetchBanks error:', err.response?.data || err.message);
    return res.status(500).json({
      success: false,
      message: err.response?.data?.message || 'Failed to fetch banks',
    });
  }
};

// =====================================================================
// POST /api/wallet/verify-account
// Verify a bank account number before transfer
// =====================================================================
export const verifyAccount = async (req, res) => {
  try {
    const { account_number, bank_code } = req.body;
    if (!account_number || !bank_code) {
      return res.status(400).json({ success: false, message: 'account_number and bank_code are required' });
    }

    const user = await User.findById(req.user._id).lean();
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });

    const response = await axios.post(
      `${WALLET_BASE}/verify-account`,
      { account_number, bank_code },
      { headers: await walletHeaders(user) }
    );

    return res.status(200).json({
      success: true,
      data:    response.data?.data || response.data,
    });
  } catch (err) {
    console.error('verifyAccount error:', err.response?.data || err.message);
    return res.status(500).json({
      success: false,
      message: err.response?.data?.message || 'Account verification failed',
    });
  }
};

// =====================================================================
// POST /api/wallet/transfer
// Create recipient → transfer → save to local DB
// =====================================================================
export const transferFunds = async (req, res) => {
  try {
    const userId = req.user._id;
    const user   = await User.findById(userId).lean();
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });

    const { account_number, bank_code, account_name, amount, narration } = req.body;
    if (!account_number || !bank_code || !amount) {
      return res.status(400).json({ success: false, message: 'account_number, bank_code and amount are required' });
    }

    const email   = resolveWalletEmail(user);
    const headers = await walletHeaders(user);
    const ref     = makeRef('TXN');

    // 1. Create recipient
    const recRes = await axios.post(
      `${WALLET_BASE}/create-receipient`,
      { email, account_number, bank_code, name: account_name || '' },
      { headers }
    );
    const recipientCode =
      recRes.data?.data?.recipient_code ||
      recRes.data?.recipient_code;

    if (!recipientCode) {
      return res.status(400).json({ success: false, message: 'Could not create transfer recipient' });
    }

    // 2. Execute transfer (kobo)
    const transferRes = await axios.post(
      `${WALLET_BASE}/transfer`,
      { email, amount: Number(amount) * 100, recipient: recipientCode, reason: narration || 'Transfer', reference: ref },
      { headers }
    );
    const transferData = transferRes.data?.data || transferRes.data;

    // 3. Save to local DB
    const tx = await WalletTransaction.create({
      user:             userId,
      type:             'transfer',
      direction:        'debit',
      amount:           Number(amount),
      recipient: {
        accountNumber:  account_number,
        accountName:    account_name || transferData?.recipient?.details?.account_name || '',
        bankCode:       bank_code,
      },
      narration:         narration || 'Transfer',
      reference:         ref,
      externalReference: transferData?.reference || '',
      transferCode:      transferData?.transfer_code || '',
      status:            'success',
      apiSnapshot:       transferData,
    });

    return res.status(200).json({
      success: true,
      message: 'Transfer successful',
      data:    { transaction: tx, transfer: transferData },
    });

  } catch (err) {
    console.error('transferFunds error:', err.response?.data || err.message);
    // Save failed record
    await WalletTransaction.create({
      user:      req.user._id,
      type:      'transfer',
      direction: 'debit',
      amount:    Number(req.body.amount || 0),
      recipient: { accountNumber: req.body.account_number, accountName: req.body.account_name || '', bankCode: req.body.bank_code },
      narration: req.body.narration || 'Transfer',
      status:    'failed',
      failReason: err.response?.data?.message || err.message,
    }).catch(() => {});

    return res.status(500).json({
      success: false,
      message: err.response?.data?.message || 'Transfer failed',
    });
  }
};

// =====================================================================
// POST /api/wallet/withdraw
// Withdraw to user's own bank account saved on wallet
// =====================================================================
export const withdrawFunds = async (req, res) => {
  try {
    const userId = req.user._id;
    const user   = await User.findById(userId).lean();
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });

    if (!user.walletAccount?.accountNumber) {
      return res.status(400).json({ success: false, message: 'No bank account linked to your wallet' });
    }

    const { amount, narration } = req.body;
    if (!amount) return res.status(400).json({ success: false, message: 'Amount is required' });

    const email   = resolveWalletEmail(user);
    const headers = await walletHeaders(user);
    const ref     = makeRef('WDR');

    // 1. Create recipient (user's own account)
    const recRes = await axios.post(
      `${WALLET_BASE}/create-receipient`,
      {
        email,
        account_number: user.walletAccount.accountNumber,
        bank_code:      user.walletAccount.bankCode || '',
        name:           `${user.firstName} ${user.lastName}`,
      },
      { headers }
    );
    const recipientCode =
      recRes.data?.data?.recipient_code ||
      recRes.data?.recipient_code;

    if (!recipientCode) {
      return res.status(400).json({ success: false, message: 'Could not create withdrawal recipient' });
    }

    // 2. Execute transfer
    const transferRes = await axios.post(
      `${WALLET_BASE}/transfer`,
      { email, amount: Number(amount) * 100, recipient: recipientCode, reason: narration || 'Withdrawal', reference: ref },
      { headers }
    );
    const transferData = transferRes.data?.data || transferRes.data;

    // 3. Save to local DB
    const tx = await WalletTransaction.create({
      user:             userId,
      type:             'withdrawal',
      direction:        'debit',
      amount:           Number(amount),
      recipient: {
        accountNumber: user.walletAccount.accountNumber,
        accountName:   `${user.firstName} ${user.lastName}`,
        bankName:      user.walletAccount.bankName || 'Wema Bank',
      },
      narration:         narration || 'Withdrawal',
      reference:         ref,
      externalReference: transferData?.reference || '',
      transferCode:      transferData?.transfer_code || '',
      status:            'success',
      apiSnapshot:       transferData,
    });

    return res.status(200).json({ success: true, message: 'Withdrawal successful', data: { transaction: tx } });

  } catch (err) {
    console.error('withdrawFunds error:', err.response?.data || err.message);
    await WalletTransaction.create({
      user:      req.user._id,
      type:      'withdrawal',
      direction: 'debit',
      amount:    Number(req.body.amount || 0),
      status:    'failed',
      failReason: err.response?.data?.message || err.message,
    }).catch(() => {});

    return res.status(500).json({
      success: false,
      message: err.response?.data?.message || 'Withdrawal failed',
    });
  }
};

// =====================================================================
// POST /api/wallet/external-history
// Fetch transfer history from external wallet API, fall back to local DB
// =====================================================================
export const getExternalHistory = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).lean();
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });

    const email = resolveWalletEmail(user);

    const response = await axios.post(
      `${WALLET_BASE}/transfer-history`,
      { email },
      { headers: await walletHeaders(user) }
    );

    return res.status(200).json({
      success: true,
      source:  'api',
      data:    response.data?.data || response.data,
    });
  } catch (err) {
    console.error('getExternalHistory error — falling back to local DB:', err.response?.data || err.message);

    // Fallback: return local DB records
    try {
      const txns = await WalletTransaction.find({ user: req.user._id })
        .sort({ createdAt: -1 })
        .limit(50)
        .lean();
      return res.status(200).json({ success: true, source: 'local', data: txns });
    } catch (dbErr) {
      return res.status(500).json({ success: false, message: 'Failed to fetch transaction history' });
    }
  }
};


















/**
 * @swagger
 * tags:
 *   - name: Wallet
 *     description: >
 *       Wallet operations. Mounted at `/api/wallet`. Every route requires a logged-in
 *       user (`verifyToken` is applied to the whole router).
 *
 * components:
 *   schemas:
 *     WalletError:
 *       type: object
 *       properties:
 *         success:
 *           type: boolean
 *           example: false
 *         message:
 *           type: string
 *           example: User not found
 *     WalletRecipient:
 *       type: object
 *       properties:
 *         accountNumber:
 *           type: string
 *           example: "0123456789"
 *         accountName:
 *           type: string
 *           example: Ada Obi
 *         bankCode:
 *           type: string
 *           example: "035"
 *         bankName:
 *           type: string
 *           example: Wema Bank
 *     WalletTransaction:
 *       type: object
 *       properties:
 *         _id:
 *           type: string
 *           example: 64f1c2a9e4b0a1b2c3d4e5f6
 *         user:
 *           type: string
 *           description: Owner's user ID
 *         type:
 *           type: string
 *           description: Transaction type (e.g. `transfer`, `withdrawal`)
 *           example: transfer
 *         direction:
 *           type: string
 *           enum: [debit, credit]
 *         amount:
 *           type: number
 *           description: Amount in naira
 *           example: 5000
 *         fee:
 *           type: number
 *           example: 0
 *         recipient:
 *           $ref: '#/components/schemas/WalletRecipient'
 *         narration:
 *           type: string
 *           example: Rent
 *         reference:
 *           type: string
 *           description: Locally generated reference
 *           example: TXN-1731974400000-A1B2C
 *         externalReference:
 *           type: string
 *           description: Reference returned by the external wallet API
 *         transferCode:
 *           type: string
 *         status:
 *           type: string
 *           example: success
 *         failReason:
 *           type: string
 *           nullable: true
 *         apiSnapshot:
 *           type: object
 *           additionalProperties: true
 *           description: Raw response from the external wallet API
 *         balanceBefore:
 *           type: number
 *         balanceAfter:
 *           type: number
 *         createdAt:
 *           type: string
 *           format: date-time
 *         updatedAt:
 *           type: string
 *           format: date-time
 *     RecordTransactionRequest:
 *       type: object
 *       properties:
 *         type:
 *           type: string
 *           example: transfer
 *         direction:
 *           type: string
 *           enum: [debit, credit]
 *         amount:
 *           type: number
 *           example: 5000
 *         fee:
 *           type: number
 *           default: 0
 *         recipient:
 *           $ref: '#/components/schemas/WalletRecipient'
 *         narration:
 *           type: string
 *         reference:
 *           type: string
 *         externalReference:
 *           type: string
 *         transferCode:
 *           type: string
 *         status:
 *           type: string
 *           default: success
 *         failReason:
 *           type: string
 *         apiSnapshot:
 *           type: object
 *           additionalProperties: true
 *         balanceBefore:
 *           type: number
 *         balanceAfter:
 *           type: number
 *     TransferRequest:
 *       type: object
 *       required: [account_number, bank_code, amount]
 *       properties:
 *         account_number:
 *           type: string
 *           example: "0123456789"
 *         bank_code:
 *           type: string
 *           example: "035"
 *         account_name:
 *           type: string
 *           description: Optional; usually the name returned by verify-account
 *           example: Ada Obi
 *         amount:
 *           type: number
 *           description: Amount in **naira** (converted to kobo before calling the external API)
 *           example: 5000
 *         narration:
 *           type: string
 *           default: Transfer
 *           example: Rent
 *     WithdrawRequest:
 *       type: object
 *       required: [amount]
 *       properties:
 *         amount:
 *           type: number
 *           description: Amount in **naira**
 *           example: 10000
 *         narration:
 *           type: string
 *           default: Withdrawal
 *
 * /api/wallet/record:
 *   post:
 *     summary: Record a wallet transaction locally
 *     description: >
 *       Saves a wallet transaction to the local database (audit trail / fallback history).
 *       This does **not** move any money.
 *     tags: [Wallet]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/RecordTransactionRequest'
 *     responses:
 *       201:
 *         description: Transaction saved
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   $ref: '#/components/schemas/WalletTransaction'
 *       401:
 *         description: Missing or invalid authentication token
 *       500:
 *         description: Server or validation error (e.g. a required model field is missing)
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/WalletError'
 *
 * /api/wallet/history:
 *   get:
 *     summary: Get local wallet transaction history
 *     description: Paginated history from the local database, newest first.
 *     tags: [Wallet]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *           minimum: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *       - in: query
 *         name: type
 *         schema:
 *           type: string
 *         description: Filter by transaction type
 *         example: transfer
 *     responses:
 *       200:
 *         description: Paginated transactions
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
 *                     $ref: '#/components/schemas/WalletTransaction'
 *                 pagination:
 *                   type: object
 *                   properties:
 *                     total:
 *                       type: integer
 *                       example: 42
 *                     page:
 *                       type: integer
 *                       example: 1
 *                     limit:
 *                       type: integer
 *                       example: 20
 *                     totalPages:
 *                       type: integer
 *                       example: 3
 *       401:
 *         description: Missing or invalid authentication token
 *       500:
 *         description: Server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/WalletError'
 *
 * /api/wallet/balance:
 *   get:
 *     summary: Get live wallet balance
 *     description: Fetches the current balance from the external wallet API.
 *     tags: [Wallet]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Balance from the external wallet API (shape is defined by that API)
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
 *                   additionalProperties: true
 *                   example:
 *                     balance: 25000
 *       401:
 *         description: Missing or invalid authentication token
 *       404:
 *         description: User not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/WalletError'
 *       500:
 *         description: Failed to fetch balance from the external wallet API
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/WalletError'
 *
 * /api/wallet/banks:
 *   get:
 *     summary: List supported banks
 *     description: >
 *       Returns the bank list from the external wallet API's public endpoint. The
 *       upstream call is public, but this route still requires a logged-in user
 *       because the router applies `verifyToken` globally.
 *     tags: [Wallet]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of banks (shape defined by the external API)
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
 *                     type: object
 *                     additionalProperties: true
 *                   example:
 *                     - name: Wema Bank
 *                       code: "035"
 *       401:
 *         description: Missing or invalid authentication token
 *       500:
 *         description: Failed to fetch banks
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/WalletError'
 *
 * /api/wallet/verify-account:
 *   post:
 *     summary: Verify a bank account number
 *     description: Resolves an account number and bank code to an account name before a transfer.
 *     tags: [Wallet]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [account_number, bank_code]
 *             properties:
 *               account_number:
 *                 type: string
 *                 example: "0123456789"
 *               bank_code:
 *                 type: string
 *                 example: "035"
 *     responses:
 *       200:
 *         description: Account details (shape defined by the external API)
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
 *                   additionalProperties: true
 *                   example:
 *                     account_name: Ada Obi
 *                     account_number: "0123456789"
 *       400:
 *         description: account_number or bank_code missing
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/WalletError'
 *       401:
 *         description: Missing or invalid authentication token
 *       404:
 *         description: User not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/WalletError'
 *       500:
 *         description: Account verification failed
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/WalletError'
 *
 * /api/wallet/transfer:
 *   post:
 *     summary: Transfer funds to a bank account
 *     description: |
 *       Sends money from the user's wallet to any bank account.
 *
 *       Steps performed:
 *       1. Creates a transfer recipient on the external wallet API.
 *       2. Executes the transfer (naira amount is multiplied by 100 to kobo).
 *       3. Saves a `success` record in the local database.
 *
 *       If anything fails, a `failed` record (with `failReason`) is saved locally
 *       and a 500 is returned.
 *     tags: [Wallet]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/TransferRequest'
 *     responses:
 *       200:
 *         description: Transfer successful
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
 *                   example: Transfer successful
 *                 data:
 *                   type: object
 *                   properties:
 *                     transaction:
 *                       $ref: '#/components/schemas/WalletTransaction'
 *                     transfer:
 *                       type: object
 *                       additionalProperties: true
 *                       description: Raw transfer response from the external wallet API
 *       400:
 *         description: Missing required fields, or the transfer recipient could not be created
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/WalletError'
 *       401:
 *         description: Missing or invalid authentication token
 *       404:
 *         description: User not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/WalletError'
 *       500:
 *         description: Transfer failed (a failed transaction record is saved)
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/WalletError'
 *
 * /api/wallet/withdraw:
 *   post:
 *     summary: Withdraw to the user's own linked bank account
 *     description: |
 *       Withdraws to the bank account saved on the user's wallet profile
 *       (`walletAccount.accountNumber`). Fails with 400 if no account is linked.
 *
 *       Works like `/transfer`: creates a recipient, executes the transfer (naira to kobo),
 *       and saves a `withdrawal` record. Failures are also recorded as `failed`.
 *     tags: [Wallet]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/WithdrawRequest'
 *     responses:
 *       200:
 *         description: Withdrawal successful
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
 *                   example: Withdrawal successful
 *                 data:
 *                   type: object
 *                   properties:
 *                     transaction:
 *                       $ref: '#/components/schemas/WalletTransaction'
 *       400:
 *         description: Amount missing, no bank account linked, or recipient could not be created
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/WalletError'
 *             examples:
 *               noBank:
 *                 value:
 *                   success: false
 *                   message: No bank account linked to your wallet
 *       401:
 *         description: Missing or invalid authentication token
 *       404:
 *         description: User not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/WalletError'
 *       500:
 *         description: Withdrawal failed (a failed transaction record is saved)
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/WalletError'
 *
 * /api/wallet/external-history:
 *   post:
 *     summary: Get transfer history from the external wallet API
 *     description: >
 *       Fetches transfer history from the external wallet API. If that call fails, it falls
 *       back to the 50 most recent local records. Check `source` to see which was returned.
 *       No request body is needed; the wallet email is resolved server-side.
 *     tags: [Wallet]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: History from the external API (`source: api`) or local DB (`source: local`)
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 source:
 *                   type: string
 *                   enum: [api, local]
 *                 data:
 *                   oneOf:
 *                     - type: array
 *                       description: Records from the external API (shape defined by that API)
 *                       items:
 *                         type: object
 *                         additionalProperties: true
 *                     - type: array
 *                       description: Local records when source is `local`
 *                       items:
 *                         $ref: '#/components/schemas/WalletTransaction'
 *       401:
 *         description: Missing or invalid authentication token
 *       404:
 *         description: User not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/WalletError'
 *       500:
 *         description: Both the external API and the local fallback failed
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/WalletError'
 */