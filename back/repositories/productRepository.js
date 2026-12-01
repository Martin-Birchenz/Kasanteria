const pool = require("../config/db.js");

// Helper para parsear JSON de forma segura (soporta strings de FormData y objetos ya parseados por MySQL)
const parseJsonSafe = (val, fallback = []) => {
  if (!val) return fallback;
  if (typeof val === "object") return val;
  try {
    return JSON.parse(val);
  } catch {
    return fallback;
  }
};

const ProductRepository = {
  getAll: async () => {
    const [rows] = await pool.query(
      `SELECT p.*, i.image_path, s.name AS subcategory_name, s.category_id, c.name AS category_name
       FROM products p 
       LEFT JOIN product_image i ON p.idproducts = i.product_id AND i.is_primary = 1
       LEFT JOIN subcategories s ON p.subcategory_id = s.idsubcategories
       LEFT JOIN categories c ON s.category_id = c.idcategories
       ORDER BY p.idproducts DESC`,
    );

    // Traemos todas las variantes activas de una sola vez para no hacer N consultas
    const [allVariants] = await pool.query(
      "SELECT * FROM product_variants WHERE is_active = 1 ORDER BY price ASC",
    );

    return rows.map((product) => {
      const variants = allVariants.filter(
        (v) => v.product_id === product.idproducts,
      );
      return {
        ...product,
        colors: parseJsonSafe(product.colors, []),
        variants,
      };
    });
  },

  getById: async (id) => {
    const [rows] = await pool.query(
      `SELECT 
         p.*, 
         s.name AS subcategory_name, 
         s.category_id, 
         c.name AS category_name
       FROM products p
       LEFT JOIN subcategories s ON p.subcategory_id = s.idsubcategories
       LEFT JOIN categories c ON s.category_id = c.idcategories
       WHERE p.idproducts = ?`,
      [id],
    );
    if (rows.length === 0) return null;

    const [images] = await pool.query(
      "SELECT idproduct_image, image_path, is_primary FROM product_image WHERE product_id = ?",
      [id],
    );

    const [variants] = await pool.query(
      "SELECT * FROM product_variants WHERE product_id = ? AND is_active = 1 ORDER BY price ASC",
      [id],
    );

    return {
      ...rows[0],
      colors: parseJsonSafe(rows[0].colors, []),
      images,
      variants,
    };
  },

  getFeatured: async () => {
    const [rows] = await pool.query(
      `SELECT p.*, i.image_path 
       FROM products p 
       LEFT JOIN product_image i ON p.idproducts = i.product_id AND i.is_primary = 1 
       WHERE p.is_active = 1 AND p.is_featured = 1 
       LIMIT 8`,
    );

    const [allVariants] = await pool.query(
      "SELECT * FROM product_variants WHERE is_active = 1 ORDER BY price ASC",
    );

    return rows.map((product) => ({
      ...product,
      colors: parseJsonSafe(product.colors, []),
      variants: allVariants.filter((v) => v.product_id === product.idproducts),
    }));
  },

  create: async (productData) => {
    const {
      subcategory_id,
      name,
      slug,
      description,
      price,
      stock,
      unit_type,
      min_stock,
      is_featured,
      colors,
      variants,
    } = productData;

    const parsedColors = parseJsonSafe(colors, []);
    const parsedVariants = parseJsonSafe(variants, []);

    const subCatId = Number(subcategory_id) || null;
    // Si tiene variantes, tomamos el precio más bajo y la suma de stocks como referencia base en la tabla products
    const numPrice =
      parsedVariants.length > 0
        ? Math.min(...parsedVariants.map((v) => Number(v.price) || 0))
        : Number(price) || 0;
    const numStock =
      parsedVariants.length > 0
        ? parsedVariants.reduce((acc, v) => acc + (Number(v.stock) || 0), 0)
        : Number(stock) || 0;

    const featured = Number(is_featured) || 0;
    const desc = description || "";
    const unit = unit_type || "Unidad";
    const min = min_stock || 5;
    const colorsJson =
      parsedColors.length > 0 ? JSON.stringify(parsedColors) : null;

    const [result] = await pool.query(
      `INSERT INTO products 
       (subcategory_id, name, slug, description, colors, price, stock, unit_type, min_stock, is_featured, is_active) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [
        subCatId,
        name,
        slug,
        desc,
        colorsJson,
        numPrice,
        numStock,
        unit,
        min,
        featured,
      ],
    );

    const productId = result.insertId;

    // Insertamos cada medida en product_variants si existen
    if (parsedVariants.length > 0) {
      for (const v of parsedVariants) {
        if (v.measure && String(v.measure).trim() !== "") {
          await pool.query(
            `INSERT INTO product_variants (product_id, measure, price, stock, is_active) 
             VALUES (?, ?, ?, ?, 1)`,
            [
              productId,
              String(v.measure).trim(),
              Number(v.price) || 0,
              Number(v.stock) || 0,
            ],
          );
        }
      }
    }

    return productId;
  },

  update: async (id, productData) => {
    const {
      subcategory_id,
      name,
      slug,
      description,
      price,
      stock,
      unit_type,
      min_stock,
      is_featured,
      colors,
      variants,
    } = productData;

    const parsedColors = parseJsonSafe(colors, []);
    const parsedVariants = parseJsonSafe(variants, []);

    const subCatId = Number(subcategory_id) || null;
    const numPrice =
      parsedVariants.length > 0
        ? Math.min(...parsedVariants.map((v) => Number(v.price) || 0))
        : Number(price) || 0;
    const numStock =
      parsedVariants.length > 0
        ? parsedVariants.reduce((acc, v) => acc + (Number(v.stock) || 0), 0)
        : Number(stock) || 0;

    const featured = Number(is_featured) || 0;
    const desc = description || "";
    const unit = unit_type || "Unidad";
    const min = min_stock || 5;
    const colorsJson =
      parsedColors.length > 0 ? JSON.stringify(parsedColors) : null;

    const [result] = await pool.query(
      `UPDATE products 
       SET subcategory_id = ?, name = ?, slug = ?, description = ?, colors = ?, price = ?, stock = ?, unit_type = ?, min_stock = ?, is_featured = ?
       WHERE idproducts = ?`,
      [
        subCatId,
        name,
        slug,
        desc,
        colorsJson,
        numPrice,
        numStock,
        unit,
        min,
        featured,
        id,
      ],
    );

    // Sincronizamos las variantes (reemplazamos las anteriores por la lista actualizada del formulario)
    await pool.query("DELETE FROM product_variants WHERE product_id = ?", [id]);

    if (parsedVariants.length > 0) {
      for (const v of parsedVariants) {
        if (v.measure && String(v.measure).trim() !== "") {
          await pool.query(
            `INSERT INTO product_variants (product_id, measure, price, stock, is_active) 
             VALUES (?, ?, ?, ?, 1)`,
            [
              id,
              String(v.measure).trim(),
              Number(v.price) || 0,
              Number(v.stock) || 0,
            ],
          );
        }
      }
    }

    return result.affectedRows;
  },

  addImage: async (productId, imagePath, isPrimary) => {
    await pool.query(
      "INSERT INTO product_image (product_id, image_path, is_primary) VALUES (?, ?, ?)",
      [productId, imagePath, isPrimary],
    );
  },

  toggleStatus: async (id, isActive) => {
    const [result] = await pool.query(
      "UPDATE products SET is_active = ? WHERE idproducts = ?",
      [isActive, id],
    );
    return result.affectedRows;
  },

  toggleFeatured: async (id, isFeatured) => {
    const [result] = await pool.query(
      "UPDATE products SET is_featured = ? WHERE idproducts = ?",
      [isFeatured, id],
    );
    return result.affectedRows;
  },

  deleteProduct: async (id) => {
    try {
      await pool.query("DELETE FROM product_image WHERE product_id = ?", [id]);
      await pool.query("DELETE FROM product_variants WHERE product_id = ?", [
        id,
      ]);
      const [result] = await pool.query(
        "DELETE FROM products WHERE idproducts = ?",
        [id],
      );
      return { status: "deleted", affectedRows: result.affectedRows };
    } catch (dbError) {
      if (dbError.errno === 1451 || dbError.code === "ER_ROW_IS_REFERENCED_2") {
        await pool.query(
          "UPDATE products SET is_active = 0 WHERE idproducts = ?",
          [id],
        );
        return { status: "archived" };
      }
      throw dbError;
    }
  },
};

module.exports = ProductRepository;
