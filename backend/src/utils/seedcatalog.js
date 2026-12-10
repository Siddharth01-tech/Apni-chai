const mongoose = require("mongoose");
const Category = require("../models/category");
const Product = require("../models/product");

const DEFAULT_PRODUCTS = [
  {
    name: "Classic Masala Chai",
    slug: "classic-masala-chai",
    description: "A rich blend of tea and aromatic Indian spices.",
    chaiType: "masala",
    sizes: [
      { name: "small", price: 40, isAvailable: true },
      { name: "medium", price: 55, isAvailable: true },
      { name: "large", price: 70, isAvailable: true },
    ],
  },
  {
    name: "Adrak Chai",
    slug: "adrak-chai",
    description: "Fresh ginger flavour with a comforting warmth.",
    chaiType: "ginger",
    sizes: [
      { name: "small", price: 45, isAvailable: true },
      { name: "medium", price: 60, isAvailable: true },
      { name: "large", price: 75, isAvailable: true },
    ],
  },
  {
    name: "Elaichi Chai",
    slug: "elaichi-chai",
    description: "Fragrant cardamom in every comforting sip.",
    chaiType: "elaichi",
    sizes: [
      { name: "small", price: 45, isAvailable: true },
      { name: "medium", price: 60, isAvailable: true },
      { name: "large", price: 75, isAvailable: true },
    ],
  },
  {
    name: "Kesar Chai",
    slug: "kesar-chai",
    description: "Royal Kashmiri saffron infused with rich whole milk.",
    chaiType: "kesar",
    sizes: [
      { name: "small", price: 60, isAvailable: true },
      { name: "medium", price: 80, isAvailable: true },
      { name: "large", price: 100, isAvailable: true },
    ],
  },
  {
    name: "Kulhad Chai",
    slug: "kulhad-chai",
    description: "Slow-brewed and served in traditional earthen clay.",
    chaiType: "kulhad",
    sizes: [
      { name: "small", price: 50, isAvailable: true },
      { name: "medium", price: 65, isAvailable: true },
      { name: "large", price: 80, isAvailable: true },
    ],
  },
  {
    name: "Cutting Chai",
    slug: "cutting-chai",
    description: "Authentic Mumbai-style strong cutting pour.",
    chaiType: "cutting",
    sizes: [
      { name: "small", price: 30, isAvailable: true },
      { name: "medium", price: 45, isAvailable: true },
      { name: "large", price: 60, isAvailable: true },
    ],
  },
];

let seedPromise = null;

/**
 * Ensures the default Apni Chai catalog exists when the Product collection is empty.
 */
const ensureDefaultCatalog = async () => {
  const existingCount = await Product.countDocuments();
  if (existingCount > 0) return;

  if (!seedPromise) {
    seedPromise = (async () => {
      try {
        let category = await Category.findOne({ slug: "signature-chai" });
        if (!category) {
          category = await Category.create({
            name: "Signature Chai",
            slug: "signature-chai",
            description: "Slow-simmered authentic Indian chai blends.",
            isActive: true,
            displayOrder: 1,
          });
        }

        for (const item of DEFAULT_PRODUCTS) {
          const exists = await Product.findOne({ slug: item.slug });
          if (!exists) {
            await Product.create({
              ...item,
              category: category._id,
              stock: 100,
              isAvailable: true,
            });
          }
        }
      } finally {
        seedPromise = null;
      }
    })();
  }

  await seedPromise;
};

/**
 * Resolves a Product document from an ObjectId, slug, name, or chaiType.
 */
const resolveProduct = async ({ productId, slug, name, chaiType } = {}) => {
  if (productId && mongoose.Types.ObjectId.isValid(productId)) {
    const byId = await Product.findById(productId);
    if (byId) return byId;
  }

  await ensureDefaultCatalog();

  const candidateSlug = (
    slug ||
    (typeof productId === "string" && !mongoose.Types.ObjectId.isValid(productId) ? productId : "")
  )
    .toLowerCase()
    .trim();

  if (candidateSlug) {
    const bySlug = await Product.findOne({ slug: candidateSlug });
    if (bySlug) return bySlug;
  }

  if (name) {
    const byName = await Product.findOne({
      name: { $regex: `^${name.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" },
    });
    if (byName) return byName;
  }

  if (chaiType) {
    const byType = await Product.findOne({ chaiType: chaiType.toLowerCase().trim() });
    if (byType) return byType;
  }

  return null;
};

module.exports = {
  ensureDefaultCatalog,
  resolveProduct,
};
