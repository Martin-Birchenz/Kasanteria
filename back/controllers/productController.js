const ProductService = require("../services/productService.js");
const ProductRepository = require("../repositories/productRepository.js");
const { isAdmin } = require("../middlewares/authMiddleware.js");
const { notFound, parseId, badRequest } = require("../utils/httpError.js");

const toFlag = (value) => (Number(value) === 1 || value === true ? 1 : 0);

const ProductController = {
  // Tienda: solo activos.
  getProduct: async (req, res) => {
    res.status(200).json(await ProductService.getAll());
  },

  // Panel: incluye productos pausados.
  getAdminProducts: async (req, res) => {
    res.status(200).json(await ProductService.getAll({ includeInactive: true }));
  },

  getProductById: async (req, res) => {
    const product = await ProductRepository.getById(parseId(req.params.id, "producto"), {
      includeInactive: isAdmin(req),
    });
    if (!product) throw notFound("Producto no encontrado");
    res.status(200).json(product);
  },

  getFeatured: async (req, res) => {
    res.status(200).json(await ProductRepository.getFeatured());
  },

  createProduct: async (req, res) => {
    res.status(201).json(await ProductService.create(req.body || {}, req.files));
  },

  updateProduct: async (req, res) => {
    const id = parseId(req.params.id, "producto");
    res.status(200).json(await ProductService.update(id, req.body || {}, req.files));
  },

  toggleStatus: async (req, res) => {
    const id = parseId(req.params.id, "producto");
    const affected = await ProductRepository.toggleStatus(id, toFlag(req.body?.is_active));
    if (!affected) throw notFound("Producto no encontrado");
    res.status(200).json({ message: "Producto actualizado con éxito" });
  },

  toggleFeatured: async (req, res) => {
    const id = parseId(req.params.id, "producto");
    const affected = await ProductRepository.toggleFeatured(id, toFlag(req.body?.is_featured));
    if (!affected) throw notFound("Producto no encontrado");
    res.status(200).json({ message: "Producto actualizado con éxito" });
  },

  setStock: async (req, res) => {
    const id = parseId(req.params.id, "producto");
    const stock = Number(req.body?.stock);
    if (!Number.isInteger(stock) || stock < 0 || stock > 1000000) {
      throw badRequest("El stock debe ser un número entero de 0 en adelante");
    }
    const result = await ProductRepository.setStock(id, stock);
    if (result.status === "not_found") throw notFound("Producto no encontrado");
    if (result.status === "has_variants") {
      throw badRequest("Este producto tiene medidas: ajustá el stock de cada medida desde Editar");
    }
    res.status(200).json({ message: "Stock actualizado", stock });
  },

  deleteProduct: async (req, res) => {
    const result = await ProductRepository.deleteProduct(parseId(req.params.id, "producto"));
    if (result.status === "not_found") throw notFound("Producto no encontrado");
    if (result.status === "archived") {
      return res.status(200).json({
        archived: true,
        message:
          "El producto tiene pedidos asociados. Se pausó y ocultó de la tienda para preservar el historial.",
      });
    }
    res.status(200).json({ archived: false, message: "Producto eliminado definitivamente." });
  },
};

module.exports = ProductController;
