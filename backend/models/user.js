

import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  firstName: { type: String, required: true },
  lastName: { type: String, required: true },
  username: { type: String, required: true, unique: true },
  email: { type: String, sparse: true },
  isRider: { type: Boolean, default: false },
  phoneNumber: { type: String, sparse: true },
  alternateContact: String,
  state: String,
  lga: String,
  dateOfBirth: Date,
  role: { type: String, enum: ['user', 'entity', 'admin', 'agent', "seller", "buyer"], default: 'user' },
  profilePicture: String,
  password: { type: String, required: true },
  isBlocked:{type: String},
  loyaltyUsageAllowed: { type: Boolean, default: true }, // admin can disable per-user
  signedUpByAgent: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },

  eAuthOtp: {
  code: { type: String, select: false },
  expiresAt: { type: Date },
  attempts: { type: Number, default: 0 },

  refreshTokens: {
  type: [{
    tokenHash: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    createdAt: { type: Date, default: Date.now },
  }],
  select: false,
  default: [],
},
},




    uniqueNumber: { type: String, unique: true, sparse: true },
    referralCode: { type: String, unique: true, sparse: true },
    referralPoints: { type: Number, default: 0 },
    referralCount: { type: Number, default: 0 },
    referredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },

    referralPointsUsed: { type: Number, default: 0 },  // lifetime points spent
referralValueUsed: { type: Number, default: 0 },   // lifetime Naira value of points spent

// Recent earn/spend history (capped by the controller). Hidden from normal queries
referralHistory: {
  type: [{
    kind: { type: String, enum: ['earned', 'redeemed'], required: true },
    points: { type: Number, required: true },
    reason: String,
    purpose: String,       // e.g. 'order_discount'
    nairaValue: Number,    // value of the points when redeemed
    reference: String,     // idempotency key, e.g. an order id
    referredUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, // for 'earned'
    createdAt: { type: Date, default: Date.now },
  }],
  select: false,
  default: [],
},


    // ==================== BLACKLIST ====================
  isBlacklisted: { type: Boolean, default: false, index: true },
  blacklist: {
    reason: String,
    blacklistedAt: Date,
    blacklistedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    unblacklistedAt: Date,
    unblacklistedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    history: [{
      action: { type: String, enum: ['blacklisted', 'unblacklisted'] },
      reason: String,
      by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      at: { type: Date, default: Date.now },
    }],
  },

   // ==================== wallet profile ====================
    // Inside userSchema
isWallet: { type: Boolean, default: false },
walletAccount: {
  accountNumber: String,
  bankName: String,
  providerSlug: String,
  externalId: String,        // ID from external wallet API
  createdAt: Date,
},

    // ==================== BUSINESS PROFILE (For Entities) ====================
  businessProfile: {
    businessName: { type: String },
    businessAddress: { type: String },
     storeSlug: { type: String, unique: true, sparse: true, lowercase: true, trim: true },
    
    // Can accept single or multiple categories
    entityCategory: [{
      type: String,
   
    }],

    yearsInBusiness: { type: Number, min: 0 },
    staffCount: { type: Number, min: 0 },
    registeredBusiness: { type: Boolean, default: false },

    // Opening Hours (e.g. ["Mon-Fri: 8am-6pm", "Saturday: 9am-4pm"])
    openingHours: [{ type: String }],

    // Social & Engagement
    likes: { type: Number, default: 0 },
    likedBy: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
    comments: { type: Number, default: 0 },
    shares: { type: Number, default: 0 },
    views: { type: Number, default: 0 },

    reviews: [{
      user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      rating: { type: Number, min: 1, max: 5 },
      comment: String,
      createdAt: { type: Date, default: Date.now }
    }],

    // Gallery - Images from Cloudinary + Videos from S3
    gallery: [{
      url: String,
      publicId: String,        // Cloudinary public_id for images
      type: { 
        type: String, 
        enum: ['image', 'video'], 
        default: 'image' 
      },
      platform: {              // To know where it's storedc
        type: String, 
        enum: ['cloudinary', 's3'], 
        default: 'cloudinary' 
      }
    }],

    verified: { type: Boolean, default: false },
    businessDocuments: [String], // For CAC, Tax ID, etc.
    isSeller:   { type: Boolean, default: false },
isEmployer: { type: Boolean, default: false },

// Refs to the separate profile documents
sellerProfile:   { type: mongoose.Schema.Types.ObjectId, ref: 'SellerProfile' },
employerProfile: { type: mongoose.Schema.Types.ObjectId, ref: 'EmployerProfile' },

    // ==================== TRACKING FIELDS ====================
  businessProfileCompleted: { 
    type: Boolean, 
    default: false 
  },
  businessProfileUpdatedAt: { 
    type: Date 
  },
  businessProfileCompletionPercentage: { 
    type: Number, 
    default: 0 
  },
  },


    // ==================== RIDER PROFILE ====================

  riderProfile: {
    vehicleType: {
      type: String,
      enum: ['bike', 'car', 'van', 'truck', 'bicycle'],
      // required: function() { return this.isRider; }
    },
    vehicleBrand: String,
    vehicleModel: String,
    vehicleYear: Number,
    vehicleColor: String,
    licensePlate: { type: String, unique: true, sparse: true },

    // Documents
    ridersLicense: {
      url: String,
      publicId: String
    },
    vehicleImage: {
      url: String,
      publicId: String
    },
    insuranceDocument: {
      url: String,
      publicId: String
    },

    // Availability & Stats
    isAvailable: { type: Boolean, default: true },
  
    rating: { type: Number, default: 0 },
    totalDeliveries: { type: Number, default: 0 },
    completedDeliveries: { type: Number, default: 0 },

    // Bank Details for Payouts
 
      bankName: String,
      accountNumber: String,
      accountName: String,
      bankCode: String,
      recipientCode: String,
    


    verified: { type: Boolean, default: false },
    verificationRequestedAt: Date,
    verifiedAt: Date
  },


    // ==================== SELLER PROFILE ====================
  isSeller: { type: Boolean, default: false },
  sellerProfile: {
    sellerTypes: [{
      type: String,
      enum: ['manufacturer', 'wholesaler', 'retailer', 'distributor', "agent", "farmer"]
    }],
  market: { type: String },
  // Add inside sellerProfile: { ... } in models/User.js
inventoryAccess: {
  paid: { type: Boolean, default: false },
  amount: Number,
  reference: String,
  paidAt: Date,
},

// Add inside userSchema -> sellerProfile object
platformFee: {
  balance: { type: Number, default: 0 }, // Amount currently owed in NGN
  lastPaymentAt: { type: Date },
  dueDate: { type: Date },               // Date when current accumulated fee is due
  isOverdue: { type: Boolean, default: false },
  overdueMonths: { type: Number, default: 0 },
},

controlRoom: {
  codeHash: String,      // bcrypt hash of the creator's 4-digit access code
  activatedAt: Date,
  codeIssuedAt: Date,
    codeHistory: [{
     code: String,  // hash of the code that was issued
    issuedAt: { type: Date, default: Date.now },
    issuedVia: { type: String, enum: ['email', 'sms'] },
  }],
},






    // Seller Chain (especially for Manufacturers)
    sellerChain: [{
      businessName: String,
      email: String,
      phoneNumber: String,
      address: String,
      relationship: { 
        type: String, 
        enum: ['wholesaler', 'retailer', 'distributor',  "agent"] 
      },

      
        // Purchase history from this supplier/distributor
  purchaseHistory: [{
    productName: {
      type: String,
      required: true
    },

    category: String,

    quantity: {
      type: Number,
      required: true,
      min: 1
    },

    unit: {
      type: String, // pcs, cartons, bags, kg, litres, etc.
    },

    unitPrice: {
      type: Number,
      required: true,
      min: 0
    },

    totalAmount: {
      type: Number,
      required: true,
      min: 0
    },

    currency: {
      type: String,
      default: 'NGN'
    },

    purchaseDate: {
      type: Date,
      required: true
    },

    invoiceNumber: String,

    paymentMethod: {
      type: String,
      enum: [
        'cash',
        'bank_transfer',
        'card',
        'pos',
        'mobile_money',
        'credit'
      ]
    },

    paymentStatus: {
      type: String,
      enum: ['pending', 'partial', 'paid'],
      default: 'paid'
    },

    deliveryDate: Date,

    deliveryStatus: {
      type: String,
      enum: [
        'pending',
        'processing',
        'shipped',
        'delivered',
        'cancelled'
      ],
      default: 'delivered'
    },

    notes: String,

    receiptUrl: String, // Cloudinary/S3 receipt upload

    createdAt: {
      type: Date,
      default: Date.now
    }
  }]
    }],

     acceptedPaymentMethods: {
    type: String,
    enum: ['online_only', 'on_delivery_only', 'both'],
    default: 'both',
  },

bankDetails: {
      bankName: { 
        type: String, 
        required: false 
      },
      accountNumber: { 
        type: String, 
        required: false,
    
      },
      accountName: { 
        type: String, 
        required: false 
      },

        bankCode: String,  
           recipientCode: String, 
      // Optional: For future verification
      isVerified: { 
        type: Boolean, 
        default: false 
      },
      verifiedAt: { 
        type: Date 
      }
    },
  
    // Product Categories (Multiple selection)
    productCategories: [{ type: String }],   // Will match your product categories JSON

    // Additional seller info
    shopName: String,
    shopDescription: String,
    verifiedSeller: { type: Boolean, default: false },

    // ==================== SUPER VERIFY / ADDRESS VERIFICATION ====================
    // Higher trust tier, separate from the standard `verifiedSeller` badge above.
    // Toggled manually by an admin — see updateSuperVerify controller.
    isSuperVerify: { type: Boolean, default: false },

    // Set true once an admin confirms the seller's physical address after
    // a paid inspection. See inspectionPayment below + updateAddressVerification.
    addressVerified: { type: Boolean, default: false },
    addressVerifiedAt: Date,
    addressVerifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },

    // One-time ₦5,000 payment that unlocks the address-inspection request.
    // Mirrors the inventoryAccess pattern above. `paid` is checked server-side
    // to enforce one-time-only — see verifyInspectionPayment controller.
    inspectionPayment: {
      paid: { type: Boolean, default: false },
      amount: Number,           // stored in Naira, e.g. 5000
      reference: String,        // Paystack transaction reference
      paystackTransactionId: String,
      paidAt: Date,
    },
  },

  // ==================== EMPLOYER PROFILE ====================
  isEmployer: { type: Boolean, default: false },
  employerProfile: {
    companyName: String,
    hiringFor: [{ type: String }],           // Job categories
    totalEmployees: Number,
    aboutCompany: String,
  },

  // Tracking fields
  businessProfileCompleted: { type: Boolean, default: false },
  businessProfileUpdatedAt: Date,
  businessProfileCompletionPercentage: { type: Number, default: 0 },


  ///////////--------Verify---------////////////

identityVerification: {
  nin: {
    number: { type: String, select: false },
    last4: String,
    verified: { type: Boolean, default: false },
    matchedName: String,
    verifiedAt: Date,
    sessionId: String,
    status:    String,       
    source:     String,   
    provider:     String,
    matched_name:   String,
    first_name:    String,
    last_name:    String,
    middle_name:   String,
    date_of_birth:  String,
    gender:         String,
    phone_number:   String,
    state_of_origin:String,
    photo:          String,
    confidence:     String,
    cost:           String,
  },
  bvn: {
    number: { type: String, select: false },
    last4: String,
    verified: { type: Boolean, default: false },
    matchedName: String,
    verifiedAt: Date,
    sessionId: String,
       status:    String,       
    source:     String,   
    provider:     String,
    matched_name:   String,
    first_name:    String,
    last_name:    String,
    middle_name:   String,
    date_of_birth:  String,
    gender:         String,
    phone_number:   String,
    state_of_origin:String,
    photo:          String,
    confidence:     String,
    cost:           String,
  },
  votersCard: {
    vin: { type: String, select: false },
    last4: String,
    imageUrl: String,
    verified: { type: Boolean, default: false },
    matchedName: String,
    verifiedAt: Date,
    sessionId: String,
       status:    String,       
    source:     String,   
    provider:     String,
    matched_name:   String,
    first_name:    String,
    last_name:    String,
    middle_name:   String,
    date_of_birth:  String,
    gender:         String,
    phone_number:   String,
    state_of_origin:String,
    photo:          String,
    confidence:     String,
    cost:           String,
  },
  driverLicense: {
    number: { type: String, select: false },
    last4: String,
    verified: { type: Boolean, default: false },
    matchedName: String,
    expiryDate: Date,
    verifiedAt: Date,
    sessionId: String,
       status:    String,       
    source:     String,   
    provider:     String,
    matched_name:   String,
    first_name:    String,
    last_name:    String,
    middle_name:   String,
    date_of_birth:  String,
    gender:         String,
    phone_number:   String,
    state_of_origin:String,
    photo:          String,
    confidence:     String,
    cost:           String,
  },
  passport: {
    number: { type: String, select: false },
    last4: String,
    verified: { type: Boolean, default: false },
    matchedName: String,
    expiryDate: Date,
    verifiedAt: Date,
    sessionId: String,
  },
  cac: {
    rcNumber: { type: String, select: false },
    last4: String,
    verified: { type: Boolean, default: false },
    matchedBusinessName: String,
    registrationDate: Date,
    verifiedAt: Date,
    sessionId: String,
       status:    String,       
    source:     String,   
    provider:     String,
    matched_name:   String,
    first_name:    String,
    last_name:    String,
    middle_name:   String,
    date_of_birth:  String,
    gender:         String,
    phone_number:   String,
    state_of_origin:String,
    photo:          String,
    confidence:     String,
    cost:           String,
  },
  approved: { type: Boolean, default: false, index: true },
  lastAttemptAt: Date,
},


// models/User.js — add near identityVerification
videoSubscription: {
  creditsRemaining: { type: Number, default: 0 },
  totalPurchasedBatches: { type: Number, default: 0 },
  payments: [{
    reference: { type: String, unique: true, sparse: true },
    amount: Number,              // in Naira, e.g. 5000
    videosGranted: { type: Number, default: 10 },
    status: { type: String, enum: ['pending', 'success', 'failed'], default: 'pending' },
    paidAt: Date,
    createdAt: { type: Date, default: Date.now },
  }],
},

}, { timestamps: true });

// Index for better performance
userSchema.index({ "businessProfile.businessName": "text" });
userSchema.index({ "riderProfile.currentLocation": "2dsphere" });
// userSchema.index({ "riderProfile.licensePlate": 1 });
export default mongoose.model('User', userSchema);





























