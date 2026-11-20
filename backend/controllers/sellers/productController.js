
import Product from '../../models/sellers/product.js';
import mongoose from 'mongoose';
import User from '../../models/user.js';
import Review from '../../models/order/review.js';


// import Product from '../models/product.js'; // you likely already import this

const SORT_OPTIONS = {
  newest: { createdAt: -1 },
  oldest: { createdAt: 1 },
  price_asc: { price: 1 },
  price_desc: { price: -1 },
  popular: { views: -1 },
  best_selling: { sold: -1 },
  top_rated: { ratings: -1 },
};

const PRODUCT_STATUSES = ['active', 'inactive', 'draft', 'out_of_stock'];
const POPULATE_SELLER = 'firstName lastName username profilePicture sellerProfile.shopName';

// ---------- helpers ----------

const exactInsensitive = (value) => new RegExp(`^${escapeRegex(value.trim())}$`, 'i');
const parseBool = (v) => (v === 'true' ? true : v === 'false' ? false : undefined);

// Ignores arrays/objects (e.g. ?category[$ne]=x) so query-string injection can't reach Mongo
const asString = (v) => (typeof v === 'string' ? v.trim() : '');

const parsePrice = (value) => {
  if (value === undefined || value === '') return undefined;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : NaN;
};

// Create Product

/**
 * @swagger
 * components:
 *   schemas:
 *     ProductInput:
 *       type: object
 *       required:
 *         - name
 *         - description
 *         - price
 *         - category
 *       properties:
 *         name:
 *           type: string
 *         description:
 *           type: string
 *         price:
 *           type: number
 *         salePrice:
 *           type: number
 *         grade:
 *           type: string
 *         category:
 *           type: string
 *         subCategory:
 *           type: string
 *         stockQuantity:
 *           type: number
 *           default: 0
 *         lowStockThreshold:
 *           type: number
 *           default: 10
 *         part:
 *           type: boolean
 *           default: false
 *           description: True if the product is a (car) part
 *         rawMaterial:
 *           type: boolean
 *           default: false
 *         whatPart:
 *           type: string
 *         subCategoryPart:
 *           type: string
 *         condition:
 *           type: string
 *         yearOfMake:
 *           type: string
 *         gearTransmission:
 *           type: string
 *           description: Car parts only
 *         fuelType:
 *           type: string
 *           description: Car parts only
 *         maker:
 *           type: string
 *           description: Car parts only
 *         hasVariety:
 *           type: boolean
 *           default: false
 *         varieties:
 *           type: array
 *           items:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *               price:
 *                 type: number
 *               type:
 *                 type: string
 *                 enum: [food, drink, package]
 *               image:
 *                 type: string
 *               publicId:
 *                 type: string
 *         images:
 *           type: array
 *           items:
 *             type: object
 *             properties:
 *               url:
 *                 type: string
 *               publicId:
 *                 type: string
 *               isPrimary:
 *                 type: boolean
 *                 default: false
 *         videos:
 *           type: array
 *           items:
 *             type: object
 *             properties:
 *               url:
 *                 type: string
 *               key:
 *                 type: string
 *                 description: S3 object key
 *               duration:
 *                 type: number
 *                 description: Duration in seconds
 *         sku:
 *           type: string
 *           description: Optional. Auto-generated as PROD-<timestamp> if omitted. Must be unique.
 *         brand:
 *           type: string
 *         weight:
 *           type: number
 *         dimensions:
 *           type: object
 *           properties:
 *             length:
 *               type: number
 *             width:
 *               type: number
 *             height:
 *               type: number
 *         status:
 *           type: string
 *           enum: [active, inactive, draft, out_of_stock]
 *           default: active
 *         tags:
 *           type: array
 *           items:
 *             type: string
 *         specifications:
 *           type: object
 *           additionalProperties:
 *             type: string
 *           description: Flexible key-value specs, e.g. { "Color": "Red" }
 *
 *     Product:
 *       allOf:
 *         - $ref: '#/components/schemas/ProductInput'
 *         - type: object
 *           properties:
 *             _id:
 *               type: string
 *               example: 6a4a55273c254253d98436f7
 *             seller:
 *               type: string
 *               description: ObjectId of the seller (User)
 *             sku:
 *               type: string
 *             views:
 *               type: number
 *               default: 0
 *             likes:
 *               type: number
 *               default: 0
 *             shares:
 *               type: number
 *               default: 0
 *             ratings:
 *               type: number
 *               default: 0
 *             sold:
 *               type: number
 *               default: 0
 *             createdAt:
 *               type: string
 *               format: date-time
 *             updatedAt:
 *               type: string
 *               format: date-time
 *
 * paths:
 *   /api/products:
 *     post:
 *       summary: Create a new product (seller only)
 *       description: >
 *         Creates a product owned by the authenticated seller. The `seller` field is set
 *         from the auth token, so do not send it. If `sku` is omitted, one is generated
 *         as `PROD-<timestamp>`.
 *       tags: [Products]
 *       security:
 *         - bearerAuth: []
 *       requestBody:
 *         required: true
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ProductInput'
 *             example:
 *               name: "Jollof Rice Pack"
 *               description: "Party-size jollof rice with chicken"
 *               price: 3500
 *               salePrice: 3000
 *               category: "Food"
 *               subCategory: "Rice"
 *               stockQuantity: 50
 *               lowStockThreshold: 10
 *               hasVariety: true
 *               varieties:
 *                 - name: "Small"
 *                   price: 2000
 *                   type: "food"
 *                 - name: "Large"
 *                   price: 3500
 *                   type: "package"
 *               images:
 *                 - url: "https://res.cloudinary.com/demo/image/upload/rice.jpg"
 *                   publicId: "products/rice"
 *                   isPrimary: true
 *               status: "active"
 *               tags: ["rice", "party", "lunch"]
 *       responses:
 *         201:
 *           description: Product created successfully
 *           content:
 *             application/json:
 *               schema:
 *                 type: object
 *                 properties:
 *                   success:
 *                     type: boolean
 *                     example: true
 *                   message:
 *                     type: string
 *                     example: Product created successfully
 *                   product:
 *                     $ref: '#/components/schemas/Product'
 *         401:
 *           description: Missing or invalid bearer token
 *         500:
 *           description: Server error (validation failures, duplicate SKU, etc.)
 *           content:
 *             application/json:
 *               schema:
 *                 type: object
 *                 properties:
 *                   success:
 *                     type: boolean
 *                     example: false
 *                   message:
 *                     type: string
 *                     example: "Product validation failed: price: Path `price` is required."
 */

export const createProduct = async (req, res) => {
  try {
    const sellerId = req.user._id;

    const product = await Product.create({
      ...req.body,
      seller: sellerId,
      sku: req.body.sku || `PROD-${Date.now()}`
    });

    res.status(201).json({
      success: true,
      message: "Product created successfully",
      product
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
/**
 * @swagger
 * /api/products:
 *   get:
 *     summary: Get all products belonging to the logged-in seller
 *     tags: [Products]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema: { type: integer, default: 1 }
 *       - in: query
 *         name: limit
 *         schema: { type: integer, default: 20 }
 *       - in: query
 *         name: status
 *         schema: { type: string, enum: [active, inactive, draft, out_of_stock] }
 *     responses:
 *       200:
 *         description: Paginated list of the seller's products
 *       500:
 *         description: Server error
 */

// Get All Seller Products
export const getSellerProducts = async (req, res) => {
  try {
    const sellerId = req.user._id;
    const { page = 1, limit = 20, status } = req.query;

    const query = { seller: sellerId };
    if (status) query.status = status;

    const products = await Product.find(query)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    const total = await Product.countDocuments(query);

    res.json({
      success: true,
      products,
      pagination: {
        total,
        pages: Math.ceil(total / limit),
        currentPage: Number(page)
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Update Product
/**
 * @swagger
 * /api/products/{id}:
 *   put:
 *     summary: Update a product (must belong to the logged-in seller)
 *     tags: [Products]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/ProductInput'
 *     responses:
 *       200:
 *         description: Product updated successfully
 *       404:
 *         description: Product not found
 *       500:
 *         description: Server error
 */


export const updateProduct = async (req, res) => {
  try {
    const { id } = req.params;
    const sellerId = req.user._id;

    const product = await Product.findOneAndUpdate(
      { _id: id, seller: sellerId },
      req.body,
      { new: true }
    );

    if (!product) return res.status(404).json({ success: false, message: "Product not found" });

    res.json({
      success: true,
      message: "Product updated successfully",
      product
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Delete Product
/**
 * @swagger
 * /api/products/{id}:
 *   delete:
 *     summary: Delete a product (must belong to the logged-in seller)
 *     tags: [Products]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Product deleted successfully
 *       404:
 *         description: Product not found
 *       500:
 *         description: Server error
 */

export const deleteProduct = async (req, res) => {
  try {
    const { id } = req.params;
    const sellerId = req.user._id;

    const product = await Product.findOneAndDelete({ _id: id, seller: sellerId });

    if (!product) return res.status(404).json({ success: false, message: "Product not found" });

    res.json({ success: true, message: "Product deleted successfully" });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Update Stock
/**
 * @swagger
 * /api/products/{id}/stock:
 *   patch:
 *     summary: Add or subtract stock quantity for a product
 *     tags: [Products]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [quantity, action]
 *             properties:
 *               quantity:
 *                 type: number
 *               action:
 *                 type: string
 *                 enum: [add, subtract]
 *     responses:
 *       200:
 *         description: Stock updated successfully
 *       404:
 *         description: Product not found
 *       500:
 *         description: Server error
 */

export const updateStock = async (req, res) => {
  try {
    const { id } = req.params;
    const { quantity, action } = req.body; // action: 'add' or 'subtract'

    const product = await Product.findOne({ _id: id, seller: req.user._id });

    if (!product) return res.status(404).json({ success: false, message: "Product not found" });

    if (action === 'add') {
      product.stockQuantity += Number(quantity);
    } else if (action === 'subtract') {
      product.stockQuantity = Math.max(0, product.stockQuantity - Number(quantity));
    }

    if (product.stockQuantity <= product.lowStockThreshold) {
      product.status = 'low_stock';
    } else if (product.stockQuantity === 0) {
      product.status = 'out_of_stock';
    } else {
      product.status = 'active';
    }

    await product.save();

    res.json({
      success: true,
      message: "Stock updated successfully",
      stockQuantity: product.stockQuantity,
      status: product.status
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};


/**
 * @swagger
 * /api/products/stats:
 *   get:
 *     summary: Get inventory statistics for the logged-in seller
 *     tags: [Products]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Inventory stats — totals, stock value, low/out-of-stock counts, monthly sales
 *       500:
 *         description: Failed to fetch inventory statistics
 */


export const getProductStats = async (req, res) => {
  try {
    const sellerId = req.user._id;

    // Get all products for this seller
    const products = await Product.find({ seller: sellerId });

    const totalProducts = products.length;

    // New fields
    let totalUnits = 0;                    // Total quantity of all items in stock
    let totalStockValue = 0;               // Total inventory value (price × quantity)
    let totalProductPriceSum = 0;          // Sum of all product prices (without quantity)

    products.forEach(p => {
      const quantity = p.stockQuantity || 0;
      const price = p.price || 0;

      totalUnits += quantity;
      totalStockValue += price * quantity;
      totalProductPriceSum += price;
    });

    const lowStock = products.filter(p => 
      p.stockQuantity <= (p.lowStockThreshold || 5) && p.stockQuantity > 0
    ).length;

    const outOfStock = products.filter(p => p.stockQuantity === 0).length;
    const activeProducts = products.filter(p => p.status === 'active').length;

    // Monthly sales (replace with real data later)
    const monthlySales = [
      { name: 'Jan', sales: 4200000 },
      { name: 'Feb', sales: 3800000 },
      { name: 'Mar', sales: 5100000 },
      { name: 'Apr', sales: 4600000 },
      { name: 'May', sales: 5900000 },
    ];

    res.json({
      success: true,
      stats: {
        totalProducts,
        totalUnits,                    // ← New: Total number of units in stock
        totalStockValue,               // ← Total inventory value (price × qty)
        totalProductPriceSum,          // ← New: Sum of all product prices
        lowStock,
        outOfStock,
        activeProducts,
        monthlySales,
        
        // Optional: average price
        averageProductPrice: totalProducts > 0 
          ? Math.round(totalProductPriceSum / totalProducts) 
          : 0
      }
    });

  } catch (error) {
    console.error("Stats Error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch inventory statistics"
    });
  }
};



/**
 * @swagger
 * /api/products/all:
 *   get:
 *     summary: Get all products across all sellers
 *     tags: [Products]
 *     responses:
 *       200:
 *         description: List of all products with populated seller info
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean }
 *                 products:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Product'
 *       500:
 *         description: Failed to fetch products
 */

export const getAllProducts = async (req, res) => {
  try {
    const products = await Product.find()
      .populate({
        path: "seller",
        select: `
          firstName
          lastName
          username
          email
          phoneNumber
          alternateContact
          state
          lga
          profilePicture
          role
          isSeller
          sellerProfile
          businessProfile
          createdAt
        `,
      });

    res.json({
      success: true,
      products,
    });
  } catch (error) {
    console.log(error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch products",
    });
  }
};


/**
 * @swagger
 * /api/products/parts:
 *   get:
 *     summary: Get all products flagged as car/machine parts
 *     tags: [Products]
 *     responses:
 *       200:
 *         description: List of part products with populated seller info
 *       500:
 *         description: Failed to fetch products
 */
export const getAllPartProducts = async (req, res) => {
  try {
    const products = await Product.find({ part: true })
      .populate({
        path: "seller",
        select: `
          firstName
          lastName
          username
          email
          phoneNumber
          alternateContact
          state
          lga
          profilePicture
          role
          isSeller
          sellerProfile
          businessProfile
          createdAt
        `,
      });

    res.json({
      success: true,
      products,
    });
  } catch (error) {
    console.log(error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch products",
    });
  }
};


/**
 * @swagger
 * /api/products/{productId}/like:
 *   post:
 *     summary: Increment a product's like count
 *     tags: [Products]
 *     parameters:
 *       - in: path
 *         name: productId
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Product liked, returns new like count
 *       404:
 *         description: Product not found
 *       500:
 *         description: Server error
 */
// Like a Product
export const likeProduct = async (req, res) => {
  try {
    const { productId } = req.params;
    const userId = req.user.id;

    const product = await Product.findByIdAndUpdate(
      productId,
      { $inc: { likes: 1 } },
      { new: true }
    );

    if (!product) {
      return res.status(404).json({ success: false, message: "Product not found" });
    }

    res.json({
      success: true,
      message: "Product liked",
      likes: product.likes
    });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// View a Product (Increment Views)

/**
 * @swagger
 * /api/products/{productId}/view:
 *   post:
 *     summary: Increment a product's view count
 *     tags: [Products]
 *     parameters:
 *       - in: path
 *         name: productId
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: View recorded, returns new view count
 *       404:
 *         description: Product not found
 *       500:
 *         description: Server error
 */


export const viewProduct = async (req, res) => {
  try {
    const { productId } = req.params;

    const product = await Product.findByIdAndUpdate(
      productId,
      { $inc: { views: 1 } },
      { new: true }
    );

    if (!product) {
      return res.status(404).json({ success: false, message: "Product not found" });
    }

    // You can also track who viewed it if needed (optional)
    res.json({
      success: true,
      views: product.views
    });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// Share a Product

/**
 * @swagger
 * /api/products/{productId}/share:
 *   post:
 *     summary: Increment a product's share count
 *     tags: [Products]
 *     parameters:
 *       - in: path
 *         name: productId
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Share recorded, returns new share count
 *       404:
 *         description: Product not found
 *       500:
 *         description: Server error
 */

export const shareProduct = async (req, res) => {
  try {
    const { productId } = req.params;

    const product = await Product.findByIdAndUpdate(
      productId,
      { $inc: { shares: 1 } },
      { new: true }
    );

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found"
      });
    }

    res.json({
      success: true,
      message: "Product shared",
      shares: product.shares
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Server error"
    });
  }
};

// Optional: Record Rating for Product
/**
 * @swagger
 * /api/products/{productId}/rate:
 *   post:
 *     summary: Add a rating to a product
 *     tags: [Products]
 *     parameters:
 *       - in: path
 *         name: productId
 *         required: true
 *         schema: { type: string }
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
 *     responses:
 *       200:
 *         description: Rating recorded
 *       400:
 *         description: Invalid rating
 *       500:
 *         description: Server error
 */

export const rateProduct = async (req, res) => {
  try {
    const { productId } = req.params;
    const { rating } = req.body; // 1-5

    if (!rating || rating < 1 || rating > 5) {
      return res.status(400).json({ success: false, message: "Invalid rating" });
    }

    const product = await Product.findByIdAndUpdate(
      productId,
      { $inc: { ratings: rating } }, // You might want average logic later
      { new: true }
    );

    res.json({
      success: true,
      message: "Rating recorded",
      totalRatings: product.ratings
    });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server error" });
  }
};









/**
 * @swagger
 * /api/products/category:
 *   get:
 *     summary: Get products filtered by category and subcategory, with pagination and price filters
 *     tags: [Products]
 *     parameters:
 *       - in: query
 *         name: category
 *         required: true
 *         schema: { type: string }
 *       - in: query
 *         name: subCategory
 *         schema: { type: string }
 *       - in: query
 *         name: page
 *         schema: { type: integer, default: 1 }
 *       - in: query
 *         name: limit
 *         schema: { type: integer, default: 20 }
 *       - in: query
 *         name: sort
 *         schema: { type: string, enum: [newest, price_asc, price_desc, popular], default: newest }
 *       - in: query
 *         name: minPrice
 *         schema: { type: number }
 *       - in: query
 *         name: maxPrice
 *         schema: { type: number }
 *       - in: query
 *         name: status
 *         schema: { type: string, default: active }
 *     responses:
 *       200:
 *         description: Filtered, paginated product list with flattened seller storefront info
 *       400:
 *         description: category query parameter is required
 *       500:
 *         description: Failed to fetch products
 */


export const getProductsByCategory = async (req, res) => {
  try {
    const {
      category,
      subCategory,
      page = 1,
      limit = 20,
      sort = 'newest',
      minPrice,
      maxPrice,
      status = 'active',
    } = req.query;

    if (!category || !category.trim()) {
      return res.status(400).json({
        success: false,
        message: 'category is required as a query parameter',
      });
    }

    const pageNum = Math.max(parseInt(page, 10) || 1, 1);
    const limitNum = Math.min(Math.max(parseInt(limit, 10) || 20, 1), 100);
    const skip = (pageNum - 1) * limitNum;

    // Build the filter
    const filter = {
      category: { $regex: `^${escapeRegex(category.trim())}$`, $options: 'i' },
    };

    if (subCategory && subCategory.trim()) {
      filter.subCategory = { $regex: `^${escapeRegex(subCategory.trim())}$`, $options: 'i' };
    }

    if (status !== 'all') {
      filter.status = status;
    }

    if (minPrice || maxPrice) {
      filter.price = {};
      if (minPrice) filter.price.$gte = Number(minPrice);
      if (maxPrice) filter.price.$lte = Number(maxPrice);
    }

    // Build the sort
    const sortMap = {
      newest: { createdAt: -1 },
      price_asc: { price: 1 },
      price_desc: { price: -1 },
      popular: { sold: -1, likes: -1 },
    };
    const sortQuery = sortMap[sort] || sortMap.newest;

    const [products, total] = await Promise.all([
      Product.find(filter)
        .sort(sortQuery)
        .skip(skip)
        .limit(limitNum)
        .populate({
          path: 'seller',
          select:
            'firstName lastName username profilePicture state lga role ' +
            'businessProfile.businessName businessProfile.verified businessProfile.gallery ' +
            'sellerProfile.shopName sellerProfile.shopDescription sellerProfile.verifiedSeller ' +
            'sellerProfile.market sellerProfile.acceptedPaymentMethods',
        })
        .lean(),
      Product.countDocuments(filter),
    ]);

    if (!products.length) {
      return res.status(200).json({
        success: true,
        message: `No products found in category "${category}"`,
        data: [],
        pagination: {
          page: pageNum,
          limit: limitNum,
          total: 0,
          totalPages: 0,
        },
      });
    }

    // Shape the response: flatten the seller's "public storefront" identity
    // so the frontend doesn't have to know about businessProfile/sellerProfile nesting.
    const data = products.map((product) => ({
      ...product,
      seller: shapeSeller(product.seller),
    }));

    return res.status(200).json({
      success: true,
      data,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (error) {
    console.error('getProductsByCategory error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch products',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};


/**c
 * @swagger
 * /api/products/building-materials:
 *   get:
 *     summary: Get all products in the building-materials category
 *     tags: [Products]
 *     responses:
 *       200:
 *         description: List of building materials products, sorted by name
 *       500:
 *         description: Error fetching products
 */

export const getBuildMaterialsProducts = async (req, res) => {
 try {
      const category = 'building-materials';
      const products = await Product.find({ category })
        .select('-__v -createdAt -updatedAt')
        .sort({ name: 1 });

      res.json(products);
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'Error fetching products' });
    }
  }


/**
 * Picks a display name + storefront-relevant fields from a populated seller,
 * regardless of whether they're an individual ('user') or a business ('entity').
 */
function shapeSeller(seller) {
  if (!seller) return null;

  const isBusiness = seller.role === 'entity';
  const businessName = seller.businessProfile?.businessName;
  const shopName = seller.sellerProfile?.shopName;

  return {
    _id: seller._id,
    displayName: shopName || businessName || `${seller.firstName} ${seller.lastName}`.trim(),
    username: seller.username,
    avatar: seller.profilePicture || seller.businessProfile?.gallery?.[0]?.url || null,
    location: [seller.lga, seller.state].filter(Boolean).join(', '),
    isBusiness,
    verified: Boolean(seller.businessProfile?.verified || seller.sellerProfile?.verifiedSeller),
    shopDescription: seller.sellerProfile?.shopDescription || null,
    market: seller.sellerProfile?.market || null,
    acceptedPaymentMethods: seller.sellerProfile?.acceptedPaymentMethods || 'both',
  };
}

function escapeRegex(string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}




/**
 * @swagger
 * /api/products/{id}:
 *   get:
 *     summary: Get a single product by its ID
 *     tags: [Products]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: MongoDB ObjectId of the product
 *         example: 6a4a55273c254253d98436f7
 *     responses:
 *       200:
 *         description: Product found
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 product:
 *                   $ref: '#/components/schemas/Product'
 *       400:
 *         description: Invalid product ID format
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
 *                   example: Invalid product ID format
 *       404:
 *         description: Product not found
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
 *                   example: Product not found
 *       500:
 *         description: Server error while retrieving product
 */


export const getProductById = async (req, res) => {
    try {
        const { id } = req.params;

        // Fetch product and optionally populate referenced category fields
        const product = await Product.findById(id);

        if (!product) {
            return res.status(404).json({
                success: false,
                message: 'Product not found'
            });
        }

        return res.status(200).json({
            success: true,
            product
        });
    } catch (error) {
        console.error('Error fetching product:', error.message);

        // Handle invalid MongoDB ObjectId format
        if (error.kind === 'ObjectId') {
            return res.status(400).json({
                success: false,
                message: 'Invalid product ID format'
            });
        }

        return res.status(500).json({
            success: false,
            message: 'Server error while retrieving product'
        });
    }
};



















export const getProductReviews = async (req, res) => {
  try {
    const { productId } = req.params;
    const reviews = await Review.find({ product: productId })
      .sort({ createdAt: -1 })
      .select('userName rating comment createdAt');

    res.json({ reviews });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};









/**
 * @swagger
 * /api/products/search:
 *   get:
 *     summary: Search and filter products
 *     description: >
 *       Public product search. Only `active` products are returned. Text search (`q`)
 *       matches whole words in name and description, best matches first; multiple words
 *       match any of them. If that finds nothing, it falls back to partial matching
 *       (name, description, brand, category, sub-category, tags) and sets
 *       `meta.partialMatch` to true. A seller can pass their own `seller` id with a
 *       `status` of inactive, draft or out_of_stock to see their non-active products,
 *       but only when the request is authenticated as that seller.
 *     tags: [Products]
 *     security:
 *       - {}
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: q
 *         schema:
 *           type: string
 *           maxLength: 100
 *         description: Search text
 *         example: jollof rice
 *       - in: query
 *         name: category
 *         schema:
 *           type: string
 *         description: Exact category (case-insensitive)
 *       - in: query
 *         name: subCategory
 *         schema:
 *           type: string
 *       - in: query
 *         name: brand
 *         schema:
 *           type: string
 *       - in: query
 *         name: minPrice
 *         schema:
 *           type: number
 *           minimum: 0
 *       - in: query
 *         name: maxPrice
 *         schema:
 *           type: number
 *           minimum: 0
 *       - in: query
 *         name: inStock
 *         schema:
 *           type: boolean
 *         description: When true, only products with stockQuantity above 0
 *       - in: query
 *         name: seller
 *         schema:
 *           type: string
 *         description: Only products from this seller (user id)
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [active, inactive, draft, out_of_stock]
 *           default: active
 *         description: Non-active values are only allowed for the authenticated seller's own products
 *       - in: query
 *         name: tags
 *         schema:
 *           type: string
 *         description: Comma-separated tags; matches products with any of them
 *         example: rice,party
 *       - in: query
 *         name: hasVariety
 *         schema:
 *           type: boolean
 *       - in: query
 *         name: part
 *         schema:
 *           type: boolean
 *         description: Car parts only
 *       - in: query
 *         name: rawMaterial
 *         schema:
 *           type: boolean
 *       - in: query
 *         name: condition
 *         schema:
 *           type: string
 *       - in: query
 *         name: grade
 *         schema:
 *           type: string
 *       - in: query
 *         name: maker
 *         schema:
 *           type: string
 *         description: Car parts only
 *       - in: query
 *         name: fuelType
 *         schema:
 *           type: string
 *         description: Car parts only
 *       - in: query
 *         name: gearTransmission
 *         schema:
 *           type: string
 *         description: Car parts only
 *       - in: query
 *         name: yearOfMake
 *         schema:
 *           type: string
 *       - in: query
 *         name: sort
 *         schema:
 *           type: string
 *           enum: [relevance, newest, oldest, price_asc, price_desc, popular, best_selling, top_rated]
 *         description: Defaults to `relevance` when `q` is given, otherwise `newest`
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
 *           minimum: 1
 *           maximum: 50
 *     responses:
 *       200:
 *         description: Matching products (an empty list if nothing matches)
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
 *                     allOf:
 *                       - $ref: '#/components/schemas/Product'
 *                       - type: object
 *                         properties:
 *                           seller:
 *                             type: object
 *                             description: Populated seller summary
 *                             properties:
 *                               _id:
 *                                 type: string
 *                               firstName:
 *                                 type: string
 *                               lastName:
 *                                 type: string
 *                               username:
 *                                 type: string
 *                               profilePicture:
 *                                 type: string
 *                               sellerProfile:
 *                                 type: object
 *                                 properties:
 *                                   shopName:
 *                                     type: string
 *                 pagination:
 *                   type: object
 *                   properties:
 *                     page:
 *                       type: integer
 *                     limit:
 *                       type: integer
 *                     total:
 *                       type: integer
 *                     pages:
 *                       type: integer
 *                     hasMore:
 *                       type: boolean
 *                 meta:
 *                   type: object
 *                   properties:
 *                     query:
 *                       type: string
 *                       nullable: true
 *                     partialMatch:
 *                       type: boolean
 *                       description: True when results came from partial matching instead of whole-word text search
 *       400:
 *         description: Invalid query parameter (bad price range, seller id, status, sort, or `q` too long)
 *       403:
 *         description: Non-active products can only be viewed by their own seller
 *       500:
 *         description: Server error while searching products
 */
export const searchProducts = async (req, res) => {
  try {
    const fail = (status, message) => res.status(status).json({ success: false, message });

    const q = asString(req.query.q);
    if (q.length > 100) return fail(400, 'Search text cannot exceed 100 characters');

    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 50);

    const sortKey = asString(req.query.sort) || (q ? 'relevance' : 'newest');
    if (sortKey !== 'relevance' && !SORT_OPTIONS[sortKey]) {
      return fail(400, `Invalid sort. Use one of: relevance, ${Object.keys(SORT_OPTIONS).join(', ')}`);
    }

    // ---------- filters ----------
    const filter = {};

    const seller = asString(req.query.seller);
    if (seller) {
      if (!mongoose.isValidObjectId(seller)) return fail(400, 'Invalid seller id');
      filter.seller = seller;
    }

    // Public search only shows active products; owners can look at their own other statuses
    let status = 'active';
    const requestedStatus = asString(req.query.status);
    if (requestedStatus) {
      if (!PRODUCT_STATUSES.includes(requestedStatus)) return fail(400, 'Invalid status');
      const isOwner = req.user && seller && String(req.user._id) === seller;
      if (requestedStatus !== 'active' && !isOwner) {
        return fail(403, 'You can only view non-active products from your own store');
      }
      status = requestedStatus;
    }
    filter.status = status;

    for (const field of ['category', 'subCategory', 'brand', 'condition', 'grade', 'maker', 'fuelType', 'gearTransmission']) {
      const value = asString(req.query[field]);
      if (value) filter[field] = exactInsensitive(value);
    }

    const yearOfMake = asString(req.query.yearOfMake);
    if (yearOfMake) filter.yearOfMake = yearOfMake;

    for (const field of ['part', 'rawMaterial', 'hasVariety']) {
      const value = parseBool(req.query[field]);
      if (value !== undefined) filter[field] = value;
    }
    if (parseBool(req.query.inStock) === true) filter.stockQuantity = { $gt: 0 };

    const tags = asString(req.query.tags)
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    if (tags.length) filter.tags = { $in: tags.map(exactInsensitive) };

    const minPrice = parsePrice(req.query.minPrice);
    const maxPrice = parsePrice(req.query.maxPrice);
    if (Number.isNaN(minPrice) || Number.isNaN(maxPrice)) {
      return fail(400, 'minPrice and maxPrice must be non-negative numbers');
    }
    if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
      return fail(400, 'minPrice cannot be greater than maxPrice');
    }
    if (minPrice !== undefined || maxPrice !== undefined) {
      filter.price = {};
      if (minPrice !== undefined) filter.price.$gte = minPrice;
      if (maxPrice !== undefined) filter.price.$lte = maxPrice;
    }

    // ---------- query runner ----------
    const fetchPage = async (queryFilter, sort, withScore = false) => {
      let query = Product.find(queryFilter);
      if (withScore) query = query.select({ score: { $meta: 'textScore' } });

      const [products, total] = await Promise.all([
        query
          .sort(sort)
          .skip((page - 1) * limit)
          .limit(limit)
          .populate('seller', POPULATE_SELLER)
          .lean(),
        Product.countDocuments(queryFilter),
      ]);
      return { products, total };
    };

    const fallbackSort = { ...(SORT_OPTIONS[sortKey] || SORT_OPTIONS.newest), _id: 1 };

    let result;
    let partialMatch = false;

    if (q) {
      // 1) Whole-word text search (uses the text index)
      try {
        const useScore = sortKey === 'relevance';
        result = await fetchPage(
          { ...filter, $text: { $search: q } },
          useScore ? { score: { $meta: 'textScore' }, _id: 1 } : fallbackSort,
          useScore
        );
      } catch (err) {
        if (err.code !== 27) throw err; // 27 = no text index, so use partial matching below
        result = { products: [], total: 0 };
      }

      // 2) Nothing found: partial matching so "jol" still finds "jollof"
      if (result.total === 0) {
        const rx = new RegExp(escapeRegex(q), 'i');
        result = await fetchPage(
          {
            ...filter,
            $or: [
              { name: rx },
              { description: rx },
              { brand: rx },
              { category: rx },
              { subCategory: rx },
              { tags: rx },
            ],
          },
          fallbackSort
        );
        partialMatch = true;
      }
    } else {
      result = await fetchPage(filter, fallbackSort);
    }

    const pages = Math.ceil(result.total / limit);

    return res.status(200).json({
      success: true,
      products: result.products,
      pagination: { page, limit, total: result.total, pages, hasMore: page < pages },
      meta: { query: q || null, partialMatch },
    });
  } catch (error) {
    console.error('Error searching products:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Server error while searching products',
    });
  }
};