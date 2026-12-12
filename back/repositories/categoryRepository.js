const pool = require("../config/db.js");

const CategoryRepository = {
  getAll: async () => {
    const [rows] = await pool.query(
      "SELECT idcategories, name, slug, is_active FROM categories WHERE is_active = 1 ORDER BY name ASC",
    );
    return rows;
  },
  // Panel: todas, con cantidad de subcategorías y productos.
  getAllAdmin: async () => {
    const [rows] = await pool.query(
      `SELECT c.idcategories, c.name, c.slug, c.is_active,
              COUNT(DISTINCT s.idsubcategories) AS subcategories,
              COUNT(DISTINCT p.idproducts) AS products
       FROM categories c
       LEFT JOIN subcategories s ON s.category_id = c.idcategories
       LEFT JOIN products p ON p.subcategory_id = s.idsubcategories
       GROUP BY c.idcategories, c.name, c.slug, c.is_active
       ORDER BY c.name ASC`,
    );
    return rows.map((r) => ({ ...r, subcategories: Number(r.subcategories), products: Number(r.products) }));
  },
  update: async (id, { name, slug, is_active }) => {
    const sets = [];
    const params = [];
    if (name !== undefined) {
      sets.push("name = ?", "slug = ?");
      params.push(name, slug);
    }
    if (is_active !== undefined) {
      sets.push("is_active = ?");
      params.push(is_active);
    }
    const [result] = await pool.query(
      `UPDATE categories SET ${sets.join(", ")} WHERE idcategories = ?`,
      [...params, id],
    );
    return result.affectedRows > 0;
  },
  create: async (name, slug) => {
    const [result] = await pool.query(
      "INSERT INTO categories (name, slug, is_active) VALUES (?, ?, 1)",
      [name, slug],
    );
    return { idcategories: result.insertId, name, slug, is_active: 1 };
  },
  delete: async (id) => {
    const [result] = await pool.query(
      "UPDATE categories SET is_active = 0 WHERE idcategories = ?",
      [id],
    );
    return result.affectedRows > 0;
  },
};

module.exports = CategoryRepository;
