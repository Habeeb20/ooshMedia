import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/user.js'
import { generateAndSendOTP, peekOTP, verifyOTP } from '../utills/sendOtp.js';
import axios from "axios"
import { uploadVideoToS3 } from '../utills/s3BucketUpload.js';
import { generateFallbackEmail } from './walletController.js';
import { sendEmail } from '../utills/sendEmail.js';
import { generateToken } from '../utills/sendEmail.js';
import crypto from 'crypto'
const EDIRECT_AUTH = 'https://auth.edirect.ng/api/auth/register';
const generateOtp = () => Math.floor(1000 + Math.random() * 9000).toString(); // 4-digit


const ACCESS_TOKEN_TTL = '15m';
const REFRESH_TOKEN_DAYS = 30;
const MAX_SESSIONS = 5; // devices kept per user

const hashToken = (token) =>
  crypto.createHash('sha256').update(token).digest('hex');

// Creates an access + refresh token pair and stores the refresh token (hashed)
const issueTokens = async (user) => {
  const accessToken = jwt.sign(
    { userId: user._id, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: ACCESS_TOKEN_TTL }
  );

  const refreshToken = jwt.sign(
    { userId: user._id, jti: crypto.randomUUID() },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: `${REFRESH_TOKEN_DAYS}d` }
  );

  await User.updateOne(
    { _id: user._id },
    {
      $push: {
        refreshTokens: {
          $each: [{
            tokenHash: hashToken(refreshToken),
            expiresAt: new Date(Date.now() + REFRESH_TOKEN_DAYS * 24 * 60 * 60 * 1000),
          }],
          $slice: -MAX_SESSIONS, // drops the oldest sessions beyond the cap
        },
      },
    }
  );

  return { accessToken, refreshToken };
};

// Build the safe user object returned to the client
const toClientUser = (user) => ({
  _id: user._id,
  firstName: user.firstName,
  lastName: user.lastName,
  username: user.username,
  email: user.email,
  phoneNumber: user.phoneNumber,
  role: user.role,
  profilePicture: user.profilePicture,
  isRider: user.isRider,
  isSeller: user.isSeller,
  isEmployer: user.isEmployer,
  uniqueNumber: user.uniqueNumber,
  referralCode: user.referralCode,
  referralPoints: user.referralPoints,
  businessProfileCompleted: user.businessProfileCompleted,
});

/**
 * @swagger
 * /api/auth/send-otp:
 *   post:
 *     summary: Send an OTP to email or phone
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [type]
 *             properties:
 *               email:
 *                 type: string
 *                 description: Required if phone is not provided
 *               phone:
 *                 type: string
 *                 description: Required if email is not provided
 *               type:
 *                 type: string
 *                 enum: [email, phone]
 *     responses:
 *       200:
 *         description: OTP sent successfully
 *       400:
 *         description: Contact and type are required
 *       500:
 *         description: Failed to send OTP
 */


// ==================== SEND OTP ====================
export const sendOTP = async (req, res) => {
  try {
    const { email, phone, type } = req.body;

    let contact = email || phone;

    if (!contact || !type) {
      return res.status(400).json({ 
        success: false, 
        message: "Contact and type are required" 
      });
    }

    await generateAndSendOTP({ contact, type });

    res.json({ 
      success: true, 
      message: `OTP sent successfully to ${contact}` 
    });
  } catch (error) {
    console.error("Send OTP Error:", error);
    res.status(500).json({ 
      success: false, 
      message: error.message || "Failed to send OTP" 
    });
  }
};



/**
 * @swagger
 * /api/auth/verify-otp:
 *   post:
 *     summary: Verify a previously sent OTP
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [contact, otp]
 *             properties:
 *               contact:
 *                 type: string
 *               otp:
 *                 type: string
 *     responses:
 *       200:
 *         description: OTP verified successfully
 *       400:
 *         description: Invalid or expired OTP
 *       500:
 *         description: Server error
 */
export const verifyOtp = async (req, res) => {
  try {
    const { contact, otp } = req.body;

    const result = verifyOTP(contact, otp);

    if (!result.success) {
      return res.status(400).json({ message: result.message });
    }

    res.json({ success: true, message: "OTP verified successfully" });
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};


/**
 * @swagger
 * /api/auth/verify-otp:
 *   post:
 *     summary: Verify a reset OTP without consuming it
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [contact, otp]
 *             properties:
 *               contact:
 *                 type: string
 *               otp:
 *                 type: string
 *     responses:
 *       200:
 *         description: OTP is valid
 *       400:
 *         description: Invalid or expired OTP
 */
export const verifyResetOtp = async (req, res) => {
  try {
    const { contact, otp } = req.body;

    if (!contact || !otp) {
      return res.status(400).json({ message: "Contact and OTP are required" });
    }

    const result = peekOTP(contact, otp);
    if (!result.success) return res.status(400).json({ message: result.message });

    res.json({ success: true, message: "OTP verified" });
  } catch (error) {
    console.log(error)
    res.status(500).json({ message: "Failed to verify OTP" });
  }
};

/**
 * @swagger
 * /api/auth/signup:
 *   post:
 *     summary: Create a new user account
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [password]
 *             properties:
 *               firstName:
 *                 type: string
 *               lastName:
 *                 type: string
 *               username:
 *                 type: string
 *               email:
 *                 type: string
 *               phoneNumber:
 *                 type: string
 *               alternateContact:
 *                 type: string
 *               state:
 *                 type: string
 *               lga:
 *                 type: string
 *               dateOfBirth:
 *                 type: string
 *                 format: date
 *               role:
 *                 type: string
 *               profilePicture:
 *                 type: string
 *               password:
 *                 type: string
 *                 format: password
 *               referralCode:
 *                 type: string
 *     responses:
 *       201:
 *         description: Account created successfully, returns a JWT token
 *       400:
 *         description: User already exists, or email/phone missing
 *       500:
 *         description: Failed to create account
 */


export const signup = async (req, res) => {
  try {
    const {
      firstName, lastName, username, email, phoneNumber,
      alternateContact, state, lga, dateOfBirth,
      role, profilePicture, password,    referralCode 
    } = req.body;

 const orConditions = [];
if (email) orConditions.push({ email: email.toLowerCase() });
if (phoneNumber) orConditions.push({ phoneNumber });

if (orConditions.length === 0) {
  return res.status(400).json({
    status: false,
    message: "Email or phone number is required",
  });
}

const existingUser = await User.findOne({ $or: orConditions });
    if (existingUser) {
 
      return res.status(400).json({ message: "User already exists" });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

       // Handle Referral
    if (referralCode) {
      const referrer = await User.findOne({ 
        referralCode: referralCode.toUpperCase().trim() 
      });

      if (referrer) {
        referrer.referralPoints += 20;
        referrer.referralCount += 1;
        newUser.referredBy = referrer._id;
        await referrer.save();
      }
    }

    const newUser = await User.create({
      firstName,
      lastName,
      username,
      email,
      phoneNumber,
      alternateContact,
      state,
      lga,
      dateOfBirth,
      role,
      profilePicture,
      password: hashedPassword,
      referralCode: referralCode?.toUpperCase().trim()
    });

    const { accessToken, refreshToken } = await issueTokens(newUser); // use newUser in signup

    const token = jwt.sign(
      { userId: newUser._id, role: newUser.role },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );


     try {
    await axios.post(EDIRECT_AUTH, {
      platform: 'estores', first_name: firstName,last_name: lastName, email,
      userId: newUser._id.toString(), password, password_confirmation:password,  phone: phoneNumber,  role,
    });
  } catch (err) {
    console.error('Edirect failed:', err.response?.data || err.message);
  }

    res.status(201).json({
      success: true,
      message: "Account created successfully",
        token: accessToken,
  refreshToken,

      user: {
        id: newUser._id,
        username: newUser.username,
        firstName: newUser.firstName,
        role: newUser.role,
        profilePicture: newUser.profilePicture
      }
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to create account" });
  }
};




/**
 * @swagger
 * /api/auth/login:
 *   post:
 *     summary: Log in with email, phone, or username
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [contact, password]
 *             properties:
 *               contact:
 *                 type: string
 *                 description: Email, phone number, or username
 *               password:
 *                 type: string
 *                 format: password
 *     responses:
 *       200:
 *         description: Login successful, returns a JWT token
 *       401:
 *         description: Invalid credentials
 *       500:
 *         description: Login failed
 */


// ==================== NEW: LOGIN ====================
export const login = async (req, res) => {
  try {
    const { contact, password } = req.body; // contact can be email or phone or username

    const user = await User.findOne({
      $or: [{ email: contact }, { phoneNumber: contact }, { username: contact }]
    });

    if (!user) return res.status(401).json({ message: "Invalid credentials" });

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(401).json({ message: "Invalid credentials" });

      if (user.isBlacklisted) {
  return res.status(403).json({
    message: 'Your account has been blacklisted, contact us at support@estores.com',
  });
}

  if (user.isBlocked) {
  return res.status(403).json({
    message: 'Your account has been blocked, contact us at support@estores.com to make your outstanding platform fee',
  });
}

    // const token = jwt.sign({ userId: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '7d' });
const { accessToken, refreshToken } = await issueTokens(user); // use newUser in signup
    res.json({
      success: true,
     token: accessToken,
  refreshToken,

      user: {
        id: user._id,
        username: user.username,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        phoneNumber: user.phoneNumber,
        role: user.role,
        profilePicture: user.profilePicture
      }
    });
  } catch (error) {
    console.log(error)
    res.status(500).json({ message: "Login failed" });
  }
};

/**
 * @swagger
 * /api/auth/e-auth/request:
 *   post:
 *     summary: Request an e-Auth (email OTP) login code
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email]
 *             properties:
 *               email:
 *                 type: string
 *     responses:
 *       200:
 *         description: Verification code sent to email
 *       400:
 *         description: Email is required
 *       401:
 *         description: Invalid credentials
 *       500:
 *         description: Server error while sending code
 */

export const requestEAuthOtp = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ success: false, message: 'Email is required' });
    }

    const user = await User.findOne({ email: email.trim().toLowerCase() });
    if (!user) {
      // Don't reveal whether the email exists
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

         if (user.isBlacklisted) {
  return res.status(403).json({
    message: 'Your account has been blacklisted, contact us at info@joblink.com',
  });
}

  if (user.isBlocked) {
  return res.status(403).json({
    message: 'Your account has been blocked, contact us at info@joblink.com to make your outstanding platform fee',
  });
}

    const code = generateOtp();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 min

    user.eAuthOtp = { code, expiresAt, attempts: 0 };
    await user.save({ validateBeforeSave: false });

    await sendEmail({
      to: user.email,
      subject: 'Your Estores login code',
      html: `<p>Hi ${user.firstName},</p><p>Your login code is:</p><h2 style="letter-spacing:4px">${code}</h2><p>This code expires in 10 minutes. If you didn't request this, you can ignore this email.</p>`,
    });

    res.status(200).json({ success: true, message: 'Verification code sent to your email' });
  } catch (error) {
    console.error('Request OTP error:', error);
    res.status(500).json({ success: false, message: 'Server error while sending code' });
  }
};


/**
 * @swagger
 * /api/auth/e-auth/verify:
 *   post:
 *     summary: Verify e-Auth code and complete login
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, code]
 *             properties:
 *               email:
 *                 type: string
 *               code:
 *                 type: string
 *     responses:
 *       200:
 *         description: Login successful, returns a JWT token and user object
 *       400:
 *         description: Email and code are required
 *       401:
 *         description: Invalid, expired, or incorrect code
 *       429:
 *         description: Too many attempts — request a new code
 *       500:
 *         description: Server error during verification
 */


// ── e-Auth step 2: verify the code and log in ───────────────────────
export const verifyEAuthOtp = async (req, res) => {
  try {
    const { email, code } = req.body;

    if (!email || !code) {
      return res.status(400).json({ success: false, message: 'Email and code are required' });
    }

    const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+eAuthOtp.code');

    if (!user || !user.eAuthOtp?.code) {
      return res.status(401).json({ success: false, message: 'Invalid or expired code' });
    }

    if (user.eAuthOtp.expiresAt < new Date()) {
      user.eAuthOtp = undefined;
      await user.save({ validateBeforeSave: false });
      return res.status(401).json({ success: false, message: 'Code has expired. Please request a new one.' });
    }

    if (user.eAuthOtp.attempts >= 5) {
      user.eAuthOtp = undefined;
      await user.save({ validateBeforeSave: false });
      return res.status(429).json({ success: false, message: 'Too many attempts. Please request a new code.' });
    }

    if (user.eAuthOtp.code !== code.trim()) {
      user.eAuthOtp.attempts += 1;
      await user.save({ validateBeforeSave: false });
      return res.status(401).json({ success: false, message: 'Incorrect code' });
    }

    user.eAuthOtp = undefined;
    await user.save({ validateBeforeSave: false });

      //  const token = jwt.sign({ userId: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '7d' });
const { accessToken, refreshToken } = await issueTokens(user); // use newUser in signup
    res.status(200).json({
      success: true,
      message: 'Login successful',
    token: accessToken,
  refreshToken,

      user: toClientUser(user),
    });
  } catch (error) {
    console.error('Verify OTP error:', error);
    res.status(500).json({ success: false, message: 'Server error during verification' });
  }
};


/**
 * @swagger
 * /api/auth/forgot-password:
 *   post:
 *     summary: Request a password reset OTP
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [contact, type]
 *             properties:
 *               contact:
 *                 type: string
 *               type:
 *                 type: string
 *                 enum: [email, phone]
 *     responses:
 *       200:
 *         description: Reset OTP sent successfully
 *       404:
 *         description: User not found
 *       500:
 *         description: Server error
 */



// ==================== NEW: FORGOT PASSWORD ====================
export const forgotPassword = async (req, res) => {
  try {
    const { contact, type } = req.body; // email or phone

    const user = await User.findOne(
      type === 'email' ? { email: contact } : { phoneNumber: contact }
    );

    if (!user) return res.status(404).json({ message: "User not found" });

    await generateAndSendOTP({ contact, type });
    
    res.json({ success: true, message: "Reset OTP sent successfully" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

/**
 * @swagger
 * /api/auth/reset-password:
 *   post:
 *     summary: Reset password using a verified OTP
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [contact, otp, newPassword]
 *             properties:
 *               contact:
 *                 type: string
 *               otp:
 *                 type: string
 *               newPassword:
 *                 type: string
 *                 format: password
 *     responses:
 *       200:
 *         description: Password reset successful
 *       400:
 *         description: Invalid or expired OTP
 *       404:
 *         description: User not found
 *       500:
 *         description: Failed to reset password
 */


export const resetPassword = async (req, res) => {
  try {
    const { contact, otp, newPassword } = req.body;

    const result = verifyOTP(contact, otp);
    if (!result.success) return res.status(400).json({ message: result.message });

    const user = await User.findOne({ 
      $or: [{ email: contact }, { phoneNumber: contact }] 
    });

    if (!user) return res.status(404).json({ message: "User not found" });

    user.password = await bcrypt.hash(newPassword, 12);
    await user.save();

    res.json({ success: true, message: "Password reset successful" });
  } catch (error) {
    res.status(500).json({ message: "Failed to reset password" });
  }
};


/**
 * @swagger
 * /api/auth/dashboard:
 *   get:
 *     summary: Get the logged-in user's dashboard data
 *     tags: [Auth]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Dashboard data including profile completion and business profile
 *       404:
 *         description: User not found
 *       500:
 *         description: Failed to load dashboard
 */
export const getDashboard = async (req, res) => {
  try {
    const userId = req.user._id;   // Make sure you're using req.user._id (not userId)

 // For debugging

    const user = await User.findById(userId).select(
      'firstName lastName username email phoneNumber alternateContact profilePicture isSeller role state lga isRider dateOfBirth createdAt businessProfile sellerProfile'
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found"
      });
    }

    // Calculate account age
    const accountAge = Math.floor(
      (Date.now() - new Date(user.createdAt).getTime()) / (1000 * 3600 * 24)
    );

    const dashboardData = {
      success: true,
      user: {
        id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        alternateContact:user.alternateContact,
        username: user.username,
        email: user.email,
        phoneNumber: user.phoneNumber,
        profilePicture: user.profilePicture,
        role: user.role,
        isRider:user.isRider,
        state: user.state,
        lga: user.lga,
        isSeller: user.isSeller,
        dateOfBirth: user.dateOfBirth,
        accountAge: `${accountAge} days`,
        memberSince: new Date(user.createdAt).toLocaleDateString('en-NG', {
          year: 'numeric',
          month: 'long'
        }),
        // Include full business profile
        businessProfile: user.businessProfile || null,
        sellerProfile: user.sellerProfile || null
      },
      stats: {
        profileComplete: calculateProfileCompletion(user),
        accountAge: accountAge,
        status: "Active",
        businessProfileCompleted: user.businessProfileCompleted || false,
        businessProfileCompletionPercentage: user.businessProfileCompletionPercentage || 0,
      },
      message: `Welcome back, ${user.firstName}!`
    };

    res.json(dashboardData);
  } catch (error) {
    console.error("Dashboard Error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to load dashboard"
    });
  }
};

// Helper Function
const calculateProfileCompletion = (user) => {
  let completed = 0;
  let total = 8;

  if (user.firstName) completed++;
  if (user.lastName) completed++;
  if (user.username) completed++;
  if (user.email || user.phoneNumber) completed++;
  if (user.profilePicture) completed++;
  if (user.state) completed++;
  if (user.lga) completed++;
  if (user.dateOfBirth) completed++;

  return Math.round((completed / total) * 100);
};


/**
 * @swagger
 * /api/auth/profile:
 *   put:
 *     summary: Update the logged-in user's business profile (supports video gallery uploads)
 *     tags: [Auth]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               firstName:
 *                 type: string
 *               lastName:
 *                 type: string
 *               state:
 *                 type: string
 *               lga:
 *                 type: string
 *               profilePicture:
 *                 type: string
 *               isRider:
 *                 type: boolean
 *               businessName:
 *                 type: string
 *               businessAddress:
 *                 type: string
 *               entityCategory:
 *                 type: array
 *                 items:
 *                   type: string
 *               yearsInBusiness:
 *                 type: integer
 *               staffCount:
 *                 type: integer
 *               registeredBusiness:
 *                 type: boolean
 *               openingHours:
 *                 type: array
 *                 items:
 *                   type: string
 *               gallery:
 *                 type: files
 *     responses:
 *       200:
 *         description: Profile updated successfully, returns completion percentage
 *       404:
 *         description: User not found
 *       500:
 *         description: Failed to update profile
 */



export const updateBusinessProfile = async (req, res) => {
  try {
    const userId = req.user._id;

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    // if (user.role !== 'entity') {
    //   return res.status(403).json({ 
    //     success: false, 
    //     message: "Only business entities can update business profile" 
    //   });
    // }

    const {
      // Basic User Info
      firstName,
      lastName,
      state,
      lga,
      profilePicture,
      isRider,
      phoneNumber,
      

      // Business Profile Fields
      businessName,
      businessAddress,
      entityCategory,
      yearsInBusiness,
      staffCount,
      registeredBusiness,
        businessDocuments, 
      openingHours,
      
    } = req.body;

    // ==================== UPDATE BASIC USER INFO ====================
    if (firstName) user.firstName = firstName;
    if (lastName) user.lastName = lastName;
    if (state) user.state = state;
    if (lga) user.lga = lga;
    if (phoneNumber) user.phoneNumber = phoneNumber;
    if (isRider) user.isRider = isRider;
    if (profilePicture) user.profilePicture = profilePicture;

    // ==================== HANDLE GALLERY (Existing Logic) ====================
    let gallery = user.businessProfile?.gallery || [];

    if (req.body.gallery && Array.isArray(req.body.gallery)) {
      gallery = [...gallery, ...req.body.gallery];
    }

    let parsedBusinessDocuments = user.businessProfile?.businessDocuments || [];
if (businessDocuments !== undefined) {
  try {
    parsedBusinessDocuments = JSON.parse(businessDocuments);
  } catch (e) {
    return res.status(400).json({ success: false, message: "Invalid businessDocuments format" });
  }
}
    if (req.files && req.files.length > 0) {
      const videoUploads = await Promise.all(
        req.files.map(file => uploadVideoToS3(file, 'business-gallery'))
      );

      const videoEntries = videoUploads.map(upload => ({
        url: upload.url,
        publicId: upload.key,
        type: 'video',
        platform: 's3'
      }));

      gallery = [...gallery, ...videoEntries];
    }

    // ==================== UPDATE BUSINESS PROFILE ====================
    user.businessProfile = {
      ...user.businessProfile,
      businessName: businessName || user.businessProfile?.businessName,
      businessAddress: businessAddress || user.businessProfile?.businessAddress,
      entityCategory: entityCategory || user.businessProfile?.entityCategory || [],
      yearsInBusiness: yearsInBusiness !== undefined ? Number(yearsInBusiness) : user.businessProfile?.yearsInBusiness,
      staffCount: staffCount !== undefined ? Number(staffCount) : user.businessProfile?.staffCount,
      registeredBusiness: registeredBusiness !== undefined ? registeredBusiness : user.businessProfile?.registeredBusiness,
      openingHours: openingHours || user.businessProfile?.openingHours || [],
        businessDocuments: parsedBusinessDocuments,  
      gallery: gallery,
    };

    // Calculate Completion Percentage
    const completionPercentage = calculateBusinessProfileCompletion(user.businessProfile);

    user.businessProfileCompleted = completionPercentage === 100;
    user.businessProfileUpdatedAt = new Date();
    user.businessProfileCompletionPercentage = completionPercentage;

    await user.save();

    res.json({
      success: true,
      message: "Profile updated successfully",
      user: {
        firstName: user.firstName,
        lastName: user.lastName,
        state: user.state,
        lga: user.lga,
        profilePicture: user.profilePicture,
        isRider: user.isRider,
        phoneNumber:user.phoneNumber
      },
      businessProfile: user.businessProfile,
      completionPercentage,
      isCompleted: user.businessProfileCompleted
    });

  } catch (error) {
    console.error("Business Profile Update Error:", error.message);
    res.status(500).json({
      success: false,
      message: "Failed to update profile",
      error: error.message
    });
  }
};

// Helper Function (unchanged)
const calculateBusinessProfileCompletion = (profile) => {
  if (!profile) return 0;

  let score = 0;
  const totalFields = 7;

  if (profile.businessName?.trim()) score++;
  if (profile.businessAddress?.trim()) score++;
  if (profile.entityCategory?.length > 0) score++;
  if (profile.yearsInBusiness !== undefined && profile.yearsInBusiness > 0) score++;
  if (profile.staffCount !== undefined && profile.staffCount > 0) score++;
  if (profile.registeredBusiness !== undefined) score++;
  if (profile.openingHours?.length > 0) score++;

  return Math.round((score / totalFields) * 100);
};

const WALLET_BASE = 'https://api-ewallet.eroot.ng/api';


/**
 * @swagger
 * /api/auth/create:
 *   post:
 *     summary: Create a dedicated wallet account for the logged-in user
 *     tags: [Wallet]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       201:
 *         description: Wallet created successfully
 *       400:
 *         description: Wallet already created, or missing valid phone number
 *       404:
 *         description: User not found
 *       500:
 *         description: Failed to create wallet
 */

// export const createWallet = async (req, res) => {
//   try {
//     const userId = req.user._id;
//     const user = await User.findById(userId);

//     if (!user) return res.status(404).json({ success: false, message: 'User not found' });

//     if (user.isWallet) {
//       return res.status(400).json({ success: false, message: 'Wallet already created' });
//     }

//     // ── Resolve email — generate fallback if missing ──────────────
//     const email = user.email
//       || (user.alternateContact?.includes('@') ? user.alternateContact : null)
//       || generateFallbackEmail(user._id, user.username);

//     // ── Normalise phone to 080XXXXXXXXX ──────────────────────────
//     const rawPhone = user.phoneNumber || user.alternateContact || '';
//     let phone = rawPhone.replace(/\s+/g, '').replace(/^\+/, '');
//     if (phone.startsWith('234')) phone = '0' + phone.slice(3);

//     if (!phone || phone.length < 10) {
//       return res.status(400).json({ success: false, message: 'A valid phone number is required' });
//     }

//     const payload = {
//       first_name:     user.firstName,
//       last_name:      user.lastName,
//       email:          email || user.alternateContact,          // ← real or generated fallback
//       password:       'password123',
//       phone:          phone  || user.alternateContact,          // ← normalised 080XXXXXXXXX
//       preferred_bank: 'wema-bank',
//       provider_slug:  'wema-bank',
//       metadata: [
//         { key: 'user_id',  value: user._id.toString() },
//         { key: 'username', value: user.username },
//       ],
//     };

//     console.log('Wallet create payload →', payload);

//     const walletRes = await axios.post(
//       `${WALLET_BASE}/register`,
//       payload,
//       { headers: { 'Content-Type': 'application/json' } }
//     );

//     const responseData = walletRes.data;
//     console.log('Wallet API response →', responseData);

//     // ── Extract token returned by the API after registration ──────
//     const walletToken =
//       responseData?.token ||
//       responseData?.access_token ||
//       responseData?.data?.token ||
//       responseData?.data?.access_token ||
//       null;

//     // ── Extract dedicated account details ─────────────────────────
//     const dedicated = responseData?.dedicated_account || {};

//     // ── Persist to user document ──────────────────────────────────
//     user.isWallet          = true;
//     user.walletAccount     = {
//       accountNumber: dedicated.account_number || 'N/A',
//       accountName:   dedicated.account_name   || `${user.firstName} ${user.lastName}`,
//       bankName:      dedicated.bank_name       || 'Wema Bank',
//       currency:      dedicated.currency        || 'NGN',
//       providerSlug:  'wema-bank',
//       customerCode:  responseData?.customer?.customer_code || null,
//       externalId:    responseData?.user?.id?.toString()   || null,
//       walletEmail:   email,       // ← save whichever email was used (real or fallback)
//       walletToken:   walletToken, // ← save token for future API calls
//       createdAt:     new Date(),
//     };

//     await user.save();

//     return res.status(201).json({
//       success: true,
//       message: 'Wallet created successfully',
//       wallet:  user.walletAccount,
//     });

//   } catch (error) {
//     const apiError = error.response?.data;
//     console.error('createWallet error →', apiError || error.message);

//     return res.status(500).json({
//       success: false,
//       message: apiError?.message || 'Failed to create wallet',
//       details: apiError || null,
//     });
//   }
// };


export const createWallet = async (req, res) => {
  try {
    const userId = req.user._id;
    const user = await User.findById(userId);

    if (!user) return res.status(404).json({ success: false, message: 'User not found' });

    if (user.isWallet) {
      return res.status(400).json({ success: false, message: 'Wallet already created' });
    }

    // ── Resolve email — generate fallback if missing ──────────────
    let email = user.email
      || (user.alternateContact?.includes('@') ? user.alternateContact : null)
      || generateFallbackEmail(user._id, user.username); // ← your existing function, untouched

    // ── Normalise phone to 080XXXXXXXXX ──────────────────────────
    const rawPhone = user.phoneNumber || user.alternateContact || '';
    let phone = rawPhone.replace(/\s+/g, '').replace(/^\+/, '');
    if (phone.startsWith('234')) phone = '0' + phone.slice(3);

    if (!phone || phone.length < 10) {
      return res.status(400).json({ success: false, message: 'A valid phone number is required' });
    }

    // ── Helper: does the wallet API's error mean "email already taken"? ──
    const isEmailTakenError = (apiError) => {
      const emailErrors = apiError?.errors?.email;
      if (Array.isArray(emailErrors)) {
        const combined = emailErrors.join(' ').toLowerCase();
        if (combined.includes('taken') || combined.includes('already') || combined.includes('exist')) {
          return true;
        }
      }
      const msg = (apiError?.message || apiError?.error || '').toLowerCase();
      return (
        msg.includes('email') &&
        (msg.includes('taken') || msg.includes('already') || msg.includes('exist') || msg.includes('in use'))
      );
    };

    // ── Attempt wallet creation, mutating the email and retrying
    //    if the API reports it's already taken ──────────────────────
    const MAX_EMAIL_RETRIES = 3;
    let walletRes = null;

    for (let attempt = 0; attempt <= MAX_EMAIL_RETRIES; attempt++) {
      const payload = {
        first_name:     user.firstName,
        last_name:      user.lastName,
        email:          email || user.alternateContact,
        password:       'password123',
        phone:          phone || user.alternateContact,
        preferred_bank: 'wema-bank',
        provider_slug:  'wema-bank',
        metadata: [
          { key: 'user_id',  value: user._id.toString() },
          { key: 'username', value: user.username },
        ],
      };

      console.log(`Wallet create payload (attempt ${attempt + 1}) →`, payload);

      try {
        walletRes = await axios.post(
          `${WALLET_BASE}/register`,
          payload,
          { headers: { 'Content-Type': 'application/json' } }
        );
        break; // success
      } catch (err) {
        const apiError = err.response?.data;

        if (isEmailTakenError(apiError) && attempt < MAX_EMAIL_RETRIES) {
          // Mutate the email inline — no changes to generateFallbackEmail needed.
          // Insert a short random/timestamp tag right before the @ so it stays
          // recognisably tied to the original but is guaranteed unique.
          const [localPart, domain] = email.split('@');
          const uniqueTag = Date.now().toString(36).slice(-5);
          email = `${localPart}+${uniqueTag}@${domain || 'yourapp-wallet.com'}`;

          console.warn(`Email already taken — retrying with "${email}"...`);
          continue;
        }

        throw err; // not an email-taken error, or retries exhausted
      }
    }

    if (!walletRes) {
      throw new Error('Failed to create wallet after retries');
    }

    const responseData = walletRes.data;
    console.log('Wallet API response →', responseData);

    const walletToken =
      responseData?.token ||
      responseData?.access_token ||
      responseData?.data?.token ||
      responseData?.data?.access_token ||
      null;

    const dedicated = responseData?.dedicated_account || {};

    user.isWallet          = true;
    user.walletAccount     = {
      accountNumber: dedicated.account_number || 'N/A',
      accountName:   dedicated.account_name   || `${user.firstName} ${user.lastName}`,
      bankName:      dedicated.bank_name       || 'Wema Bank',
      currency:      dedicated.currency        || 'NGN',
      providerSlug:  'wema-bank',
      customerCode:  responseData?.customer?.customer_code || null,
      externalId:    responseData?.user?.id?.toString()   || null,
      walletEmail:   email,
      walletToken:   walletToken,
      createdAt:     new Date(),
    };

    await user.save();

    return res.status(201).json({
      success: true,
      message: 'Wallet created successfully',
      wallet:  user.walletAccount,
    });

  } catch (error) {
    const apiError = error.response?.data;
    console.error('createWallet error →', apiError || error.message);

    return res.status(500).json({
      success: false,
      message: apiError?.message || 'Failed to create wallet',
      details: apiError || null,
    });
  }
};

/**
 * @swagger
 * /api/auth/status:
 *   get:
 *     summary: Get the logged-in user's wallet status and details
 *     tags: [Wallet]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Wallet status and account details
 *       500:
 *         description: Server error
 */

export const getWalletStatus = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('isWallet walletAccount firstName lastName email phoneNumber alternateContact');
    res.json({ success: true, isWallet: user.isWallet, wallet: user.walletAccount, user });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server error" });
  }
};











export const storeFront = async (req, res) => {
  try {
    console.log("slug param:", req.params.slug); // confirm this isn't undefined
    const seller = await User.findOne({
      $or: [
        { 'businessProfile.storeSlug': req.params.slug?.toLowerCase() },
        { username: req.params.slug?.toLowerCase() },
      ],
      isSeller: true,
    })

    if (!seller) return res.status(404).json({ message: 'Store not found' });
    res.json({ seller });
  } catch (err) {
    console.error("STOREFRONT ERROR:", err); // full stack in your server logs
    res.status(500).json({ message: err.message }); // TEMPORARY - shows real error in Network tab
  }
};














/**
 * @swagger
 * /api/auth/refresh:
 *   post:
 *     summary: Exchange a refresh token for a new access token and refresh token
 *     description: >
 *       Refresh tokens are single-use. Each successful call returns a new pair and
 *       invalidates the old refresh token. Reusing an old refresh token revokes all
 *       sessions for that user.
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [refreshToken]
 *             properties:
 *               refreshToken:
 *                 type: string
 *     responses:
 *       200:
 *         description: New token pair issued
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 token:
 *                   type: string
 *                   description: New short-lived access token
 *                 refreshToken:
 *                   type: string
 *                   description: New refresh token (replaces the old one)
 *       400:
 *         description: Refresh token is required
 *       401:
 *         description: Invalid, expired, or already-used refresh token
 *       403:
 *         description: Account is blocked or blacklisted
 *       500:
 *         description: Failed to refresh token
 */
export const refreshAccessToken = async (req, res) => {
  try {
    const { refreshToken: incoming } = req.body;

    if (!incoming) {
      return res.status(400).json({ success: false, message: 'Refresh token is required' });
    }

    let payload;
    try {
      payload = jwt.verify(incoming, process.env.JWT_REFRESH_SECRET);
    } catch (err) {
      return res.status(401).json({ success: false, message: 'Invalid or expired refresh token' });
    }

    const tokenHash = hashToken(incoming);

    // Atomically remove this token. If it isn't stored, it was already used (or revoked).
    const user = await User.findOneAndUpdate(
      { _id: payload.userId, 'refreshTokens.tokenHash': tokenHash },
      { $pull: { refreshTokens: { tokenHash } } }
    );

    if (!user) {
      // Valid signature but not in the DB: possible token theft, so revoke every session
      await User.updateOne({ _id: payload.userId }, { $set: { refreshTokens: [] } });
      return res.status(401).json({
        success: false,
        message: 'Refresh token already used. Please log in again.',
      });
    }

    if (user.isBlacklisted) {
      return res.status(403).json({
        success: false,
        message: 'Your account has been blacklisted, contact us at support@estores.com',
      });
    }

    if (user.isBlocked) {
      return res.status(403).json({
        success: false,
        message: 'Your account has been blocked, contact us at support@estores.com',
      });
    }

    const { accessToken, refreshToken: newRefreshToken } = await issueTokens(user);

    res.status(200).json({
      success: true,
      token: accessToken,
      refreshToken: newRefreshToken,
    });
  } catch (error) {
    console.error('Refresh token error:', error);
    res.status(500).json({ success: false, message: 'Failed to refresh token' });
  }
};


/**
 * @swagger
 * /api/auth/logout:
 *   post:
 *     summary: Log out by revoking the refresh token
 *     description: >
 *       Does not require a bearer token, so it still works when the access token has
 *       expired. Always returns 200 so clients can clear local state regardless.
 *       Set `allDevices` to true to revoke every session for the user.
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [refreshToken]
 *             properties:
 *               refreshToken:
 *                 type: string
 *               allDevices:
 *                 type: boolean
 *                 default: false
 *                 description: Log out of all devices
 *     responses:
 *       200:
 *         description: Logged out successfully
 *       400:
 *         description: Refresh token is required
 *       500:
 *         description: Logout failed
 */
export const logout = async (req, res) => {
  try {
    const { refreshToken: incoming, allDevices } = req.body;

    if (!incoming) {
      return res.status(400).json({ success: false, message: 'Refresh token is required' });
    }

    let payload = null;
    try {
      // ignoreExpiration so an expired token can still be removed from the DB
      payload = jwt.verify(incoming, process.env.JWT_REFRESH_SECRET, { ignoreExpiration: true });
    } catch (err) {
      // Bad signature: nothing to revoke, still treat as logged out
    }

    if (payload) {
      const tokenHash = hashToken(incoming);

      if (allDevices) {
        // Only honoured if the token is genuinely one of the user's stored tokens
        await User.updateOne(
          { _id: payload.userId, 'refreshTokens.tokenHash': tokenHash },
          { $set: { refreshTokens: [] } }
        );
      } else {
        await User.updateOne(
          { _id: payload.userId },
          { $pull: { refreshTokens: { tokenHash } } }
        );
      }
    }

    res.status(200).json({ success: true, message: 'Logged out successfully' });
  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({ success: false, message: 'Logout failed' });
  }
};





















