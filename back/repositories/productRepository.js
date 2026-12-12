const pool = require("../config/db.js");

// Parsea JSON de forma segura (strings de FormData u objetos ya parseados por MySQL).
const parseJsonSafe = (val, fallback = []) => {
  if (!val) return fallback;
  if (typeof val === "object") return val;
  try {
    return JSON.parse(val);
  } catch {
    return fallback;
  }
};

const groupVariants = (variants) => {
  const map = new Map();
  for (const v of variants) {
    if (!map.has(v.product_id)) map.set(v.product_id, []);
    map.get(v.product_id).push(v);
  }
  return map;
};

const withExtras = (rows, variantsByProduct) =>
  rows.map((product) => ({
    ...product,
    colors: parseJsonSafe(product.colors, []),
    variants: variantsByProduct.get(product.idproducts) || [],
  }));

// Precio y stock "de referencia" en products cuando hay medidas:
// el precio más bajo y la suma de stocks.
const summarize = (productData) => {
  const parsedColors = parseJsonSafe(productData.colors, []);
  const parsedVariants = parseJsonSafe(productData.variants, []).filter(
    (v) => v && v.measure && String(v.measure).trim() !== "",
  );
  const hasVariants = parsedVariants.length > 0;
  return {
    subcategoryId: Number(productData.subcategory_id) || null,
    description: productData.description || "",
    unit: productData.unit_type || "unidad",
    minStock: Number.isInteger(Number(productData.min_stock)) && productData.min_stock !== ""
      ? Math.max(0, Number(productData.min_stock))
      : 5,
    featured: Number(productData.is_featured) === 1 ? 1 : 0,
    colorsJson: parsedColors.length > 0 ? JSON.stringify(parsedColors) : null,
    variants: parsedVariants.map((v) => ({
      measure: String(v.measure).trim().slice(0, 100),
      price: Math.max(0, Number(v.price) || 0),
      stock: Math.max(0, Math.floor(Number(v.stock) || 0)),
    })),
    price: hasVariants
      ? Math.min(...parsedVariants.map((v) => Math.max(0, Number(v.price) || 0)))
      : Math.max(0, Number(productData.price) || 0),
    stock: hasVariants
      ? parsedVariants.reduce((acc, v) => acc + Math.max(0, Math.floor(Number(v.stock) || 0)), 0)
      : Math.max(0, Math.floor(Number(productData.stock) || 0)),
  };
};

const insertVariants = async (conn, productId, variants) => {
  for (const v of variants) {
    await conn.query(
      "INSERT INTO product_variants (product_id, measure, price, stock, is_active) VALUES (?, ?, ?, ?, 1)",
      [productId, v.measure, v.price, v.stock],
    );
  }
};

const insertImages = async (conn, productId, imagePaths, hasPrimary) => {
  for (let i = 0; i < imagePaths.length; i++) {
    const isPrimary = !hasPrimary && i === 0 ? 1 : 0;
    await conn.query(
      "INSERT INTO product_image (product_id, image_path, is_primary) VALUES (?, ?, ?)",
      [productId, imagePaths[i], isPrimary],
    );
  }
};

const inTransaction = async (fn) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
};

const BASE_SELECT = `
  SELECT p.*, i.image_path, s.name AS subcategory_name, s.category_id, c.name AS category_name
  FROM products p
  LEFT JOIN product_image i ON p.idproducts = i.product_id AND i.is_primary = 1
  LEFT JOIN subcategories s ON p.subcategory_id = s.idsubcategories
  LEFT JOIN categories c ON s.category_id = c.idcategories`;

// Visible en la tienda: producto activo y su categoría/subcategoría no ocultas.
const PUBLIC_VISIBLE = `p.is_active = 1
  AND (s.idsubcategories IS NULL OR s.is_active = 1)
  AND (c.idcategories IS NULL OR c.is_active = 1)`;

const ProductRepository = {
  // Tienda: solo productos activos. Panel: todos.
  getAll: async ({ includeInactive = false } = {}) => {
    const [rows] = await pool.query(
      `${BASE_SELECT} ${includeInactive ? "" : `WHERE ${PUBLIC_VISIBLE}`} ORDER BY p.idproducts DESC`,
    );
    if (rows.length === 0) return [];
    const [variants] = await pool.query(
      "SELECT * FROM product_variants WHERE is_active = 1 AND product_id IN (?) ORDER BY price ASC",
      [rows.map((r) => r.idproducts)],
    );
    return withExtras(rows, groupVariants(variants));
  },

  getById: async (id, { includeInactive = false } = {}) => {
    const [rows] = await pool.query(
      `SELECT p.*, s.name AS subcategory_name, s.category_id, c.name AS category_name
       FROM products p
       LEFT JOIN subcategories s ON p.subcategory_id = s.idsubcategories
       LEFT JOIN categories c ON s.category_id = c.idcategories
       WHERE p.idproducts = ? ${includeInactive ? "" : `AND ${PUBLIC_VISIBLE}`}`,
      [id],
    );
    if (rows.length === 0) return null;

    const [images] = await pool.query(
      "SELECT idproduct_image, image_path, is_primary FROM product_image WHERE product_id = ? ORDER BY is_primary DESC, idproduct_image ASC",
      [id],
    );
    const [variants] = await pool.query(
      "SELECT * FROM product_variants WHERE product_id = ? AND is_active = 1 ORDER BY price ASC",
      [id],
    );
    return { ...rows[0], colors: parseJsonSafe(rows[0].colors, []), images, variants };
  },

  getFeatured: async () => {
    const [rows] = await pool.query(
      `${BASE_SELECT} WHERE ${PUBLIC_VISIBLE} AND p.is_featured = 1 ORDER BY p.idproducts DESC LIMIT 8`,
    );
    if (rows.length === 0) return [];
    const [variants] = await pool.query(
      "SELECT * FROM product_variants WHERE is_active = 1 AND product_id IN (?) ORDER BY price ASC",
      [rows.map((r) => r.idproducts)],
    );
    return withExtras(rows, groupVariants(variants));
  },

  // Alta completa (producto, medidas e imágenes) en una sola transacción.
  create: async (productData, imagePaths = []) => {
    const d = summarize(productData);
    return inTransaction(async (conn) => {
      const [result] = await conn.query(
        `INSERT INTO products
         (subcategory_id, name, slug, description, colors, price, stock, unit_type, min_stock, is_featured, is_active)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
        [d.subcategoryId, productData.name, productData.slug, d.description, d.colorsJson,
          d.price, d.stock, d.unit, d.minStock, d.featured],
      );
      const productId = result.insertId;
      await insertVariants(conn, productId, d.variants);
      await insertImages(conn, productId, imagePaths, false);
      return productId;
    });
  },

  // Edición en transacción: si algo falla, el producto queda como estaba
  // (antes podía quedar sin medidas).
  update: async (id, productData, imagePaths = []) => {
    const d = summarize(productData);
    return inTransaction(async (conn) => {
      const [result] = await conn.query(
        `UPDATE products
         SET subcategory_id = ?, name = ?, slug = ?, description = ?, colors = ?, price = ?, stock = ?,
             unit_type = ?, min_stock = ?, is_featured = ?
         WHERE idproducts = ?`,
        [d.subcategoryId, productData.name, productData.slug, d.description, d.colorsJson,
          d.price, d.stock, d.unit, d.minStock, d.featured, id],
      );
      if (result.affectedRows === 0) return 0;

      await conn.query("DELETE FROM product_variants WHERE product_id = ?", [id]);
      await insertVariants(conn, id, d.variants);

      if (imagePaths.length > 0) {
        const [[{ primaries }]] = await conn.query(
          "SELECT COUNT(*) AS primaries FROM product_image WHERE product_id = ? AND is_primary = 1",
          [id],
        );
        await insertImages(conn, id, imagePaths, primaries > 0);
      }
      return result.affectedRows;
    });
  },

  toggleStatus: async (id, isActive) => {
    const [result] = await pool.query("UPDATE products SET is_active = ? WHERE idproducts = ?", [
      isActive,
      id,
    ]);
    return result.affectedRows;
  },

  // Ajuste rápido de stock (solo productos sin medidas).
  setStock: async (id, stock) => {
    const [[row]] = await pool.query(
      `SELECT p.idproducts,
              (SELECT COUNT(*) FROM product_variants v WHERE v.product_id = p.idproducts AND v.is_active = 1) AS variants
       FROM products p WHERE p.idproducts = ?`,
      [id],
    );
    if (!row) return { status: "not_found" };
    if (Number(row.variants) > 0) return { status: "has_variants" };
    await pool.query("UPDATE products SET stock = ? WHERE idproducts = ?", [stock, id]);
    return { status: "ok" };
  },

  toggleFeatured: async (id, isFeatured) => {
    const [result] = await pool.query("UPDATE products SET is_featured = ? WHERE idproducts = ?", [
      isFeatured,
      id,
    ]);
    return result.affectedRows;
  },

  // Borra si no tiene pedidos; si los tiene, lo pausa para preservar el historial.
  deleteProduct: async (id) => {
    const [[{ orders }]] = await pool.query(
      "SELECT COUNT(*) AS orders FROM order_items WHERE oi_product_id = ?",
      [id],
    );
    if (orders > 0) {
      const [r] = await pool.query("UPDATE products SET is_active = 0 WHERE idproducts = ?", [id]);
      return { status: r.affectedRows ? "archived" : "not_found" };
    }
    return inTransaction(async (conn) => {
      await conn.query("DELETE FROM product_image WHERE product_id = ?", [id]);
      await conn.query("DELETE FROM product_variants WHERE product_id = ?", [id]);
      const [r] = await conn.query("DELETE FROM products WHERE idproducts = ?", [id]);
      return { status: r.affectedRows ? "deleted" : "not_found" };
    });
  },
};

module.exports = ProductRepository;
