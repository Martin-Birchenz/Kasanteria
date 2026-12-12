const pool = require("../config/db.js");

const SubcategoryRepository = {
  getAll: async () => {
    const [rows] = await pool.query(
      `SELECT s.idsubcategories, s.category_id, s.name, s.slug, s.is_active, COALESCE(c.name, 'Sin Categoría') AS category_name 
       FROM subcategories s 
       LEFT JOIN categories c ON s.category_id = c.idcategories 
       WHERE s.is_active = 1 AND (c.idcategories IS NULL OR c.is_active = 1)
       ORDER BY c.name ASC, s.name ASC`,
    );
    return rows;
  },
  getByCategoryId: async (categoryId) => {
    const [rows] = await pool.query(
      `SELECT idsubcategories, category_id, name, slug 
       FROM subcategories 
       WHERE category_id = ? AND is_active = 1 
       ORDER BY name ASC`,
      [categoryId],
    );
    return rows;
  },
  getAllAdmin: async () => {
    const [rows] = await pool.query(
      `SELECT s.idsubcategories, s.category_id, s.name, s.slug, s.is_active,
              COALESCE(c.name, 'Sin categoría') AS category_name, c.is_active AS category_active,
              COUNT(p.idproducts) AS products
       FROM subcategories s
       LEFT JOIN categories c ON s.category_id = c.idcategories
       LEFT JOIN products p ON p.subcategory_id = s.idsubcategories
       GROUP BY s.idsubcategories, s.category_id, s.name, s.slug, s.is_active, c.name, c.is_active
       ORDER BY c.name ASC, s.name ASC`,
    );
    return rows.map((r) => ({ ...r, products: Number(r.products) }));
  },
  getById: async (id) => {
    const [rows] = await pool.query("SELECT * FROM subcategories WHERE idsubcategories = ?", [id]);
    return rows[0] || null;
  },
  update: async (id, { name, slug, is_active, category_id }) => {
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
    if (category_id !== undefined) {
      sets.push("category_id = ?");
      params.push(category_id);
    }
    const [result] = await pool.query(
      `UPDATE subcategories SET ${sets.join(", ")} WHERE idsubcategories = ?`,
      [...params, id],
    );
    return result.affectedRows > 0;
  },
  create: async (name, slug, categoryId) => {
    const [result] = await pool.query(
      "INSERT INTO subcategories (category_id, name, slug, is_active) VALUES (?, ?, ?, 1)",
      [categoryId, name, slug],
    );
    return { id: result.insertId, category_id: categoryId, name, slug };
  },
};

module.exports = SubcategoryRepository;
