const pool = require("../config/db.js");

// Las fechas se guardan en UTC; el negocio opera en hora argentina (UTC-3, sin
// horario de verano). El desplazamiento fijo no necesita tablas de zona horaria.
const AR = "CONVERT_TZ(o.created_at, '+00:00', '-03:00')";
const NOW_AR = "CONVERT_TZ(UTC_TIMESTAMP(), '+00:00', '-03:00')";

const AdminRepository = {
  summary: async () => {
    const [[month]] = await pool.query(
      `SELECT
         COALESCE(SUM(CASE WHEN o.status = 'completado' THEN o.total_amount END), 0) AS sold_amount,
         COUNT(CASE WHEN o.status = 'completado' THEN 1 END) AS sold_count,
         COALESCE(SUM(CASE WHEN o.status = 'pendiente' THEN o.total_amount END), 0) AS pending_amount,
         COUNT(CASE WHEN o.status = 'pendiente' THEN 1 END) AS pending_count
       FROM orders o
       WHERE DATE_FORMAT(${AR}, '%Y-%m') = DATE_FORMAT(${NOW_AR}, '%Y-%m')`,
    );

    const [[prev]] = await pool.query(
      `SELECT COALESCE(SUM(o.total_amount), 0) AS sold_amount
       FROM orders o
       WHERE o.status = 'completado'
         AND DATE_FORMAT(${AR}, '%Y-%m') = DATE_FORMAT(DATE_SUB(${NOW_AR}, INTERVAL 1 MONTH), '%Y-%m')`,
    );

    const [pendingOrders] = await pool.query(
      `SELECT o.idorders, o.order_number, o.customer_name, o.customer_phone, o.total_amount,
              o.payment_method, o.created_at
       FROM orders o WHERE o.status = 'pendiente'
       ORDER BY o.idorders ASC LIMIT 10`,
    );
    const [[{ all_pending }]] = await pool.query(
      "SELECT COUNT(*) AS all_pending FROM orders WHERE status = 'pendiente'",
    );

    const [lowStock] = await pool.query(
      `SELECT p.idproducts, p.name, p.stock, p.min_stock, p.unit_type, i.image_path
       FROM products p
       LEFT JOIN product_image i ON i.product_id = p.idproducts AND i.is_primary = 1
       WHERE p.is_active = 1 AND p.stock <= p.min_stock
       ORDER BY p.stock ASC, p.name ASC
       LIMIT 50`,
    );

    const [[catalog]] = await pool.query(
      `SELECT
         COUNT(CASE WHEN p.is_active = 1 THEN 1 END) AS active,
         COUNT(CASE WHEN p.is_active = 0 THEN 1 END) AS paused,
         COUNT(CASE WHEN p.is_active = 1 AND p.stock <= 0 THEN 1 END) AS out_of_stock,
         COUNT(CASE WHEN p.is_active = 1 AND p.stock > 0 AND p.stock <= p.min_stock THEN 1 END) AS low_stock,
         COUNT(CASE WHEN p.is_active = 1 AND NOT EXISTS (
           SELECT 1 FROM product_image pi WHERE pi.product_id = p.idproducts) THEN 1 END) AS without_image
       FROM products p`,
    );

    const [topProducts] = await pool.query(
      `SELECT p.idproducts, p.name, SUM(oi.quantity) AS units, SUM(oi.quantity * oi.price_at_purchase) AS amount
       FROM order_items oi
       JOIN orders o ON o.idorders = oi.oi_order_id
       JOIN products p ON p.idproducts = oi.oi_product_id
       WHERE o.status <> 'cancelado' AND o.created_at >= UTC_TIMESTAMP() - INTERVAL 30 DAY
       GROUP BY p.idproducts, p.name
       ORDER BY units DESC
       LIMIT 5`,
    );

    return {
      month: {
        soldAmount: Number(month.sold_amount),
        soldCount: Number(month.sold_count),
        pendingAmount: Number(month.pending_amount),
        pendingCount: Number(month.pending_count),
        previousSoldAmount: Number(prev.sold_amount),
      },
      pendingOrders,
      pendingTotal: Number(all_pending),
      lowStock,
      catalog: Object.fromEntries(Object.entries(catalog).map(([k, v]) => [k, Number(v)])),
      topProducts: topProducts.map((t) => ({ ...t, units: Number(t.units), amount: Number(t.amount) })),
    };
  },

  pendingCount: async () => {
    const [[{ n }]] = await pool.query("SELECT COUNT(*) AS n FROM orders WHERE status = 'pendiente'");
    return Number(n);
  },

  // Filtro común a la vista previa y a la aplicación del aumento.
  scopeWhere: (scope, id, includePaused) => {
    const parts = [];
    const params = [];
    if (scope === "category") {
      parts.push("s.category_id = ?");
      params.push(id);
    } else if (scope === "subcategory") {
      parts.push("p.subcategory_id = ?");
      params.push(id);
    }
    if (!includePaused) parts.push("p.is_active = 1");
    return { where: parts.length ? `WHERE ${parts.join(" AND ")}` : "", params };
  },

  previewPrices: async ({ scope, id, percent, roundTo, includePaused }) => {
    const { where, params } = AdminRepository.scopeWhere(scope, id, includePaused);
    const [rows] = await pool.query(
      `SELECT p.idproducts, p.name, p.price,
              CEIL(p.price * (100 + ?) / (100 * ?)) * ? AS new_price,
              (SELECT COUNT(*) FROM product_variants v WHERE v.product_id = p.idproducts AND v.is_active = 1) AS variants
       FROM products p
       LEFT JOIN subcategories s ON s.idsubcategories = p.subcategory_id
       ${where}
       ORDER BY p.name ASC`,
      [percent, roundTo, roundTo, ...params],
    );
    return rows;
  },

  // Aplica el aumento a productos y a sus medidas en una sola transacción.
  applyPrices: async ({ scope, id, percent, roundTo, includePaused }) => {
    const { where, params } = AdminRepository.scopeWhere(scope, id, includePaused);
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const [ids] = await conn.query(
        `SELECT p.idproducts FROM products p
         LEFT JOIN subcategories s ON s.idsubcategories = p.subcategory_id
         ${where} FOR UPDATE`,
        params,
      );
      const productIds = ids.map((r) => r.idproducts);
      if (productIds.length === 0) {
        await conn.commit();
        return { products: 0, variants: 0 };
      }
      const [p] = await conn.query(
        "UPDATE products SET price = CEIL(price * (100 + ?) / (100 * ?)) * ? WHERE idproducts IN (?)",
        [percent, roundTo, roundTo, productIds],
      );
      const [v] = await conn.query(
        "UPDATE product_variants SET price = CEIL(price * (100 + ?) / (100 * ?)) * ? WHERE product_id IN (?)",
        [percent, roundTo, roundTo, productIds],
      );
      // Precio "desde" = la medida más barata, igual que al guardar un producto.
      await conn.query(
        `UPDATE products p
         JOIN (SELECT product_id, MIN(price) AS min_price FROM product_variants
               WHERE is_active = 1 AND product_id IN (?) GROUP BY product_id) m
           ON m.product_id = p.idproducts
         SET p.price = m.min_price`,
        [productIds],
      );
      await conn.commit();
      return { products: p.affectedRows, variants: v.affectedRows };
    } catch (error) {
      await conn.rollback();
      throw error;
    } finally {
      conn.release();
    }
  },
};

module.exports = AdminRepository;
