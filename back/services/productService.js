const ProductRepository = require("../repositories/productRepository.js");
const slugify = require("../utils/slugify.js");
const { badRequest, notFound } = require("../utils/httpError.js");

const hasValidVariants = (variantsRaw) => {
  if (!variantsRaw) return false;
  try {
    const parsed = typeof variantsRaw === "string" ? JSON.parse(variantsRaw) : variantsRaw;
    return Array.isArray(parsed) && parsed.length > 0;
  } catch {
    return false;
  }
};

const validate = (productData) => {
  const name = typeof productData.name === "string" ? productData.name.trim() : "";
  if (!name) throw badRequest("El nombre es obligatorio");
  if (name.length > 255) throw badRequest("El nombre es demasiado largo");
  if ((productData.description || "").length > 255) {
    throw badRequest("La descripción es demasiado larga (máximo 255 caracteres)");
  }
  const hasVariants = hasValidVariants(productData.variants);
  if (!hasVariants && !(Number(productData.price) > 0)) {
    throw badRequest("Cargá un precio mayor a 0 o al menos una medida con precio");
  }
  return name;
};

const ProductService = {
  getAll: (options) => ProductRepository.getAll(options),

  create: async (productData, files) => {
    const name = validate(productData);
    const data = { ...productData, name, slug: slugify(name) };
    const productId = await ProductRepository.create(data, (files || []).map((f) => f.path));
    return { id: productId, ...data };
  },

  update: async (id, productData, files) => {
    const name = validate(productData);
    const data = { ...productData, name, slug: slugify(name) };
    const affected = await ProductRepository.update(id, data, (files || []).map((f) => f.path));
    if (!affected) throw notFound("Producto no encontrado");
    return { id, ...data };
  },
};

module.exports = ProductService;
