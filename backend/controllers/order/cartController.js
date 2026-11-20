import Cart from '../../models/order/Cart.js';
import Product from "../../models/sellers/product.js"

// GET /cart
/**
 * @swagger
 * components:
 *   parameters:
 *     CartProductId:
 *       in: path
 *       name: productId
 *       required: true
 *       schema:
 *         type: string
 *       description: ID of the product the cart line belongs to
 *   schemas:
 *     CartVariety:
 *       type: object
 *       description: Snapshot of the selected variety at the time it was added to the cart
 *       properties:
 *         name:
 *           type: string
 *           example: Large
 *         price:
 *           type: number
 *           example: 3500
 *         type:
 *           type: string
 *           example: food
 *         image:
 *           type: string
 *     CartItem:
 *       type: object
 *       properties:
 *         _id:
 *           type: string
 *         product:
 *           description: Product id. On `GET /api/cart` it is populated with the fields below.
 *           oneOf:
 *             - type: string
 *             - type: object
 *               properties:
 *                 _id:
 *                   type: string
 *                 name:
 *                   type: string
 *                 images:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       url:
 *                         type: string
 *                       isPrimary:
 *                         type: boolean
 *                 price:
 *                   type: number
 *                 stockQuantity:
 *                   type: integer
 *                 status:
 *                   type: string
 *                 seller:
 *                   type: string
 *         seller:
 *           type: string
 *           description: Seller (user) id
 *         quantity:
 *           type: integer
 *           example: 2
 *         price:
 *           type: number
 *           description: Unit price snapshot (variety price, else sale price, else price)
 *         name:
 *           type: string
 *           description: Product name, with the variety name appended when one is selected
 *         image:
 *           type: string
 *         variety:
 *           $ref: '#/components/schemas/CartVariety'
 *     Cart:
 *       type: object
 *       properties:
 *         _id:
 *           type: string
 *         buyer:
 *           type: string
 *         items:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/CartItem'
 *         totalAmount:
 *           type: number
 *         fulfillmentType:
 *           type: string
 *           enum: [pickup, delivery]
 *         pickup:
 *           type: object
 *           additionalProperties: true
 *           description: Pickup details (fields defined by the Cart schema)
 *         delivery:
 *           type: object
 *           additionalProperties: true
 *           description: Delivery details (fields defined by the Cart schema)
 *         paymentMethod:
 *           type: string
 *           enum: [online, on_delivery]
 *         createdAt:
 *           type: string
 *           format: date-time
 *         updatedAt:
 *           type: string
 *           format: date-time
 *     CartError:
 *       type: object
 *       properties:
 *         message:
 *           type: string
 *           example: Product not found
 */




// GET /cart
/**
 * @swagger
 * /api/cart:
 *   get:
 *     summary: Get the logged-in user's server-side cart
 *     description: >
 *       Returns the cart with each line's `product` populated (name, images, price,
 *       stockQuantity, status, seller). If the user has no cart yet, an empty cart
 *       `{ items: [], totalAmount: 0 }` is returned instead of a 404. Line prices are
 *       snapshots taken when the item was added.
 *     tags: [Cart]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: The user's cart, or an empty cart if none exists yet
 *         content:
 *           application/json:
 *             schema:
 *               oneOf:
 *                 - $ref: '#/components/schemas/Cart'
 *                 - type: object
 *                   properties:
 *                     items:
 *                       type: array
 *                       items: {}
 *                       example: []
 *                     totalAmount:
 *                       type: number
 *                       example: 0
 *       401:
 *         description: Missing or invalid bearer token
 *       500:
 *         description: Server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CartError'
 */


export const getCart = async (req, res) => {
  try {
    const cart = await Cart.findOne({ buyer: req.user._id }).populate('items.product', 'name images price stockQuantity status seller acceptedPaymentMethods');
    if (!cart) return res.json({ items: [], totalAmount: 0 });
    res.json(cart);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};




// POST /cart/add
/**
 * @swagger
 * /api/cart/add:
 *   post:
 *     summary: Add a product (or one of its varieties) to the cart
 *     description: >
 *       Creates the cart if the user doesn't have one. Price, name and image are
 *       resolved server-side from the product (or the selected variety). Adding the
 *       same product and variety again increases the quantity of the existing line;
 *       a different variety of the same product becomes its own line. The total
 *       quantity can never exceed the product's stock.
 *     tags: [Cart]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [productId]
 *             properties:
 *               productId:
 *                 type: string
 *               quantity:
 *                 type: integer
 *                 minimum: 1
 *                 default: 1
 *               varietyName:
 *                 type: string
 *                 description: Required when the product has varieties (`hasVariety: true`)
 *           example:
 *             productId: 6a4a55273c254253d98436f7
 *             quantity: 2
 *             varietyName: Large
 *     responses:
 *       200:
 *         description: Item added; returns the updated cart
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Added to cart
 *                 cart:
 *                   $ref: '#/components/schemas/Cart'
 *       400:
 *         description: >
 *           Product is not available, no option selected for a product with varieties,
 *           selected option no longer available, or not enough stock
 *           (`Only N units available`)
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CartError'
 *       401:
 *         description: Missing or invalid bearer token
 *       404:
 *         description: Product not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CartError'
 *       500:
 *         description: Server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CartError'
 */

export const addToCart = async (req, res) => {
  try {
    const { productId, quantity = 1, varietyName } = req.body;
    const product = await Product.findById(productId).populate('seller', 'bankDetails acceptedPaymentMethods');

    if (!product) return res.status(404).json({ message: 'Product not found' });
    if (product.status !== 'active') return res.status(400).json({ message: 'Product is not available' });

    let selectedVariety = null;
    let unitPrice = product.salePrice || product.price;
    let itemImage = product.images.find(i => i.isPrimary)?.url || product.images[0]?.url;
    let itemName = product.name;

    if (product.hasVariety) {
      if (!varietyName) {
        return res.status(400).json({ message: 'Please select an option for this product' });
      }
      selectedVariety = product.varieties.find(v => v.name === varietyName);
      if (!selectedVariety) {
        return res.status(400).json({ message: 'Selected option is no longer available' });
      }
      unitPrice = selectedVariety.price;
      itemImage = selectedVariety.image || itemImage;
      itemName = `${product.name} - ${selectedVariety.name}`;
    }

    if (product.stockQuantity < quantity) {
      return res.status(400).json({ message: `Only ${product.stockQuantity} units available` });
    }

    let cart = await Cart.findOne({ buyer: req.user._id });
    if (!cart) cart = new Cart({ buyer: req.user._id, items: [] });

    // Match on product AND variety — different varieties of the same product
    // are separate cart lines, same variety merges quantity.
    const existingIdx = cart.items.findIndex(i =>
      i.product.toString() === productId &&
      (i.variety?.name || null) === (selectedVariety?.name || null)
    );

    if (existingIdx > -1) {
      const newQty = cart.items[existingIdx].quantity + quantity;
      if (newQty > product.stockQuantity) {
        return res.status(400).json({ message: `Only ${product.stockQuantity} units available` });
      }
      cart.items[existingIdx].quantity = newQty;
    } else {
      cart.items.push({
        product: product._id,
        seller: product.seller._id,
        quantity,
        price: unitPrice,
        name: itemName,
        image: itemImage,
        variety: selectedVariety ? {
          name: selectedVariety.name,
          price: selectedVariety.price,
          type: selectedVariety.type,
          image: selectedVariety.image,
        } : undefined,
      });
    }

    await cart.save();
    res.json({ message: 'Added to cart', cart });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// PUT /cart/item/:productId
/**
 * @swagger
 * /api/cart/item/{productId}:
 *   put:
 *     summary: Change the quantity of a product in the cart
 *     description: >
 *       Sets the line's quantity to the given value (it does not add to it). A quantity
 *       of 0 or less removes the line. The quantity cannot exceed the product's stock.
 *       Matches the first cart line for this product, so if the same product is in the
 *       cart with several varieties, only the first line is affected.
 *     tags: [Cart]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/CartProductId'
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [quantity]
 *             properties:
 *               quantity:
 *                 type: integer
 *                 description: New quantity. 0 or less removes the item.
 *           example:
 *             quantity: 3
 *     responses:
 *       200:
 *         description: Cart updated
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Cart updated
 *                 cart:
 *                   $ref: '#/components/schemas/Cart'
 *       400:
 *         description: Requested quantity exceeds available stock
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CartError'
 *       401:
 *         description: Missing or invalid bearer token
 *       404:
 *         description: Product not found, cart not found, or item not in cart
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CartError'
 *       500:
 *         description: Server error (including an invalid or missing quantity)
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CartError'
 */

export const updateCartItem = async (req, res) => {
  try {
    const { productId } = req.params;
    const { quantity } = req.body;
    const product = await Product.findById(productId);
    if (!product) return res.status(404).json({ message: 'Product not found' });
    if (quantity > product.stockQuantity) {
      return res.status(400).json({ message: `Only ${product.stockQuantity} units available` });
    }

    const cart = await Cart.findOne({ buyer: req.user._id });
    if (!cart) return res.status(404).json({ message: 'Cart not found' });

    const item = cart.items.find(i => i.product.toString() === productId);
    if (!item) return res.status(404).json({ message: 'Item not in cart' });

    if (quantity <= 0) {
      cart.items = cart.items.filter(i => i.product.toString() !== productId);
    } else {
      item.quantity = quantity;
    }
    await cart.save();
    res.json({ message: 'Cart updated', cart });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// DELETE /cart/item/:productId
/**
 * @swagger
 * /api/cart/item/{productId}:
 *   delete:
 *     summary: Remove a product from the cart
 *     description: >
 *       Removes every line for this product, including all of its varieties. Succeeds
 *       even if the product wasn't in the cart, as long as the user has a cart.
 *     tags: [Cart]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/CartProductId'
 *     responses:
 *       200:
 *         description: Item removed; returns the updated cart
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Item removed
 *                 cart:
 *                   $ref: '#/components/schemas/Cart'
 *       401:
 *         description: Missing or invalid bearer token
 *       404:
 *         description: Cart not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CartError'
 *       500:
 *         description: Server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CartError'
 */
export const removeFromCart = async (req, res) => {
  try {
    const cart = await Cart.findOne({ buyer: req.user._id });
    if (!cart) return res.status(404).json({ message: 'Cart not found' });
    cart.items = cart.items.filter(i => i.product.toString() !== req.params.productId);
    await cart.save();
    res.json({ message: 'Item removed', cart });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// PUT /cart/fulfillment
/**
 * @swagger
 * /api/cart/fulfillment:
 *   put:
 *     summary: Set pickup or delivery details and the payment method for the cart
 *     description: >
 *       All fields are optional and only the ones sent are changed. `pickup` and
 *       `delivery` are merged into the values already saved on the cart rather than
 *       replacing them.
 *     tags: [Cart]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               fulfillmentType:
 *                 type: string
 *                 enum: [pickup, delivery]
 *               pickup:
 *                 type: object
 *                 additionalProperties: true
 *                 description: Pickup details, merged into the existing pickup object
 *               delivery:
 *                 type: object
 *                 additionalProperties: true
 *                 description: Delivery details, merged into the existing delivery object
 *               paymentMethod:
 *                 type: string
 *                 enum: [online, on_delivery]
 *           example:
 *             fulfillmentType: delivery
 *             paymentMethod: online
 *     responses:
 *       200:
 *         description: Fulfillment updated; returns the updated cart
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Fulfillment updated
 *                 cart:
 *                   $ref: '#/components/schemas/Cart'
 *       401:
 *         description: Missing or invalid bearer token
 *       404:
 *         description: Cart not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CartError'
 *       500:
 *         description: Server error (including invalid enum values, which fail schema validation)
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CartError'
 */
export const updateFulfillment = async (req, res) => {
  try {
    const { fulfillmentType, pickup, delivery, paymentMethod } = req.body;
    const cart = await Cart.findOne({ buyer: req.user._id });
    if (!cart) return res.status(404).json({ message: 'Cart not found' });

    if (fulfillmentType) cart.fulfillmentType = fulfillmentType;
    if (pickup) cart.pickup = { ...cart.pickup, ...pickup };
    if (delivery) cart.delivery = { ...cart.delivery, ...delivery };
    if (paymentMethod) cart.paymentMethod = paymentMethod;

    await cart.save();
    res.json({ message: 'Fulfillment updated', cart });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// DELETE /cart
/**
 * @swagger
 * /api/cart:
 *   delete:
 *     summary: Clear the cart
 *     description: Deletes the user's entire cart, including fulfillment and payment choices. Succeeds even if there was no cart.
 *     tags: [Cart]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Cart cleared
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Cart cleared
 *       401:
 *         description: Missing or invalid bearer token
 *       500:
 *         description: Server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CartError'
 */
// DELETE /cart
export const clearCart = async (req, res) => {
  try {
    await Cart.findOneAndDelete({ buyer: req.user._id });
    res.json({ message: 'Cart cleared' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};


/**
 * @swagger
 * /api/cart/sync:
 *   post:
 *     summary: Merge a guest (localStorage) cart into the logged-in user's server-side cart
 *     description: >
 *       Call this right after login. Prices, names and images are always taken from the
 *       database, never from the client. Duplicate product and variety pairs in the
 *       payload are combined. Lines already in the server cart have the incoming
 *       quantity added and their price refreshed; nothing in the existing cart is
 *       removed. Products that are missing or inactive, and varieties that no longer
 *       exist, are skipped and listed in `skipped`.
 *     tags: [Cart]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [items]
 *             properties:
 *               items:
 *                 type: array
 *                 items:
 *                   type: object
 *                   required: [productId, qty]
 *                   properties:
 *                     productId:
 *                       type: string
 *                     varietyName:
 *                       type: string
 *                       nullable: true
 *                     qty:
 *                       type: number
 *                       description: Lines with a quantity of 0 or less are ignored
 *           example:
 *             items:
 *               - productId: 6a4a55273c254253d98436f7
 *                 varietyName: Large
 *                 qty: 2
 *               - productId: 6a4a55273c254253d98436f8
 *                 varietyName: null
 *                 qty: 1
 *     responses:
 *       200:
 *         description: Cart synced; returns the merged cart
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
 *                   example: Cart synced
 *                 cart:
 *                   $ref: '#/components/schemas/Cart'
 *                 skipped:
 *                   type: array
 *                   description: Only present when some lines could not be added
 *                   items:
 *                     type: object
 *                     properties:
 *                       productId:
 *                         type: string
 *                       varietyName:
 *                         type: string
 *                       reason:
 *                         type: string
 *                         example: Product not found or inactive
 *       400:
 *         description: Invalid payload (`items` must be an array)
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
 *                   example: items must be an array
 *       401:
 *         description: Missing or invalid bearer token
 *       500:
 *         description: Server error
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
 *                   example: Server error
 */
export const syncCart = async (req, res) => {
  try {
    const buyerId = req.user.id || req.user._id;
    const { items } = req.body;

    if (!Array.isArray(items)) {
      return res.status(400).json({ success: false, message: 'items must be an array' });
    }

    // dedupe/normalize incoming lines first — client could theoretically send
    // duplicate productId+varietyName pairs across separate cart entries
    const incoming = new Map();
    for (const raw of items) {
      const productId = raw?.productId;
      const varietyName = raw?.varietyName || null;
      const qty = Number(raw?.qty) || 0;

      if (!productId || qty <= 0) continue;

      const key = `${productId}::${varietyName || ''}`;
      incoming.set(key, {
        productId,
        varietyName,
        qty: (incoming.get(key)?.qty || 0) + qty,
      });
    }

    // resolve real product data server-side — never trust client-sent price/name/image
    const productIds = [...new Set([...incoming.values()].map((i) => i.productId))];
    const products = await Product.find({ _id: { $in: productIds } });
    const productMap = new Map(products.map((p) => [String(p._id), p]));

    const resolvedItems = [];
    const skipped = [];

    for (const { productId, varietyName, qty } of incoming.values()) {
      const product = productMap.get(String(productId));

      if (!product || product.status !== 'active') {
        skipped.push({ productId, reason: 'Product not found or inactive' });
        continue;
      }

      let price = product.salePrice || product.price;
      let name = product.name;
      let image = product.images?.find((img) => img.isPrimary)?.url || product.images?.[0]?.url;
      let variety; // subdocument shape: { name, price, type, image }

      if (varietyName) {
        const varietyDoc = product.varieties?.find((v) => v.name === varietyName);
        if (!varietyDoc) {
          skipped.push({ productId, varietyName, reason: 'Variety no longer available' });
          continue;
        }
        price = varietyDoc.price;
        name = `${product.name} - ${varietyDoc.name}`;
        image = varietyDoc.image || image;
        variety = {
          name: varietyDoc.name,
          price: varietyDoc.price,
          type: varietyDoc.type, // must be 'food' or 'drink' per schema enum
          image: varietyDoc.image,
        };
      }

      resolvedItems.push({
        product: product._id,
        variety,
        name,
        price,
        image,
        seller: product.seller,
        quantity: qty,
      });
    }

    // merge into existing server cart rather than overwrite — a second sync
    // (e.g. logging in on another device) shouldn't wipe out items already saved
    let cart = await Cart.findOne({ buyer: buyerId });

    if (!cart) {
      cart = new Cart({ buyer: buyerId, items: resolvedItems });
    } else {
      for (const newItem of resolvedItems) {
        const existing = cart.items.find(
          (i) =>
            String(i.product) === String(newItem.product) &&
            (i.variety?.name || null) === (newItem.variety?.name || null)
        );

        if (existing) {
          existing.quantity += newItem.quantity;
          existing.price = newItem.price; // keep price current
          if (newItem.variety) existing.variety = newItem.variety; // keep variety snapshot current
        } else {
          cart.items.push(newItem);
        }
      }
    }

    await cart.save();

    res.json({
      success: true,
      message: 'Cart synced',
      cart,
      skipped: skipped.length ? skipped : undefined,
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};





/**
 * @swagger
 * /api/cart/sync:
 *   post:
 *     summary: Merge a guest (localStorage) cart into the logged-in user's server-side cart
 *     tags: [Cart]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               items:
 *                 type: array
 *                 items:
 *                   type: object
 *                   properties:
 *                     productId: { type: string }
 *                     varietyName: { type: string, nullable: true }
 *                     qty: { type: number }
 *     responses:
 *       200:
 *         description: Cart synced, returns the merged cart
 *       400:
 *         description: Invalid payload
 *       500:
 *         description: Server error
 */
