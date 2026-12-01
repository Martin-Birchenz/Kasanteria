const pool = require("../config/db.js");

const OrderRepository = {
  create: async ({
    customer_name,
    customer_phone,
    customer_address,
    customer_notes,
    total_price,
    items,
    payment_method = "whatsapp",
  }) => {
    const connection = await pool.getConnection();

    try {
      await connection.beginTransaction();

      const name = customer_name || "Cliente web";
      const phone = customer_phone || null;
      const address = customer_address || null;
      const notes = customer_notes || null;
      const total = Number(total_price) || 0;
      const orderNumber = `ORD-${Date.now().toString().slice(-6)}`;
      const paymentMethod = payment_method || "whatsapp";

      const [orderResult] = await connection.query(
        "INSERT INTO orders (order_number, customer_name, customer_phone, customer_address, customer_notes, total_amount, status, payment_method) VALUES (?, ?, ?, ?, ?, ?, 'pendiente', ?)",
        [orderNumber, name, phone, address, notes, total, paymentMethod],
      );
      const orderId = orderResult.insertId;

      for (const item of items) {
        const prodId = item.idproducts || item.id;
        const qty = Number(item.quantity) || 1;
        const price = Number(item.price) || 0;
        const selectedMeasure = item.selectedMeasure || null;
        const selectedColor =
          item.selectedColor && item.selectedColor !== "Único"
            ? item.selectedColor
            : null;

        await connection.query(
          "INSERT INTO order_items (oi_order_id, oi_product_id, quantity, price_at_purchase, selected_measure, selected_color) VALUES (?, ?, ?, ?, ?, ?)",
          [orderId, prodId, qty, price, selectedMeasure, selectedColor],
        );

        if (paymentMethod === "whatsapp") {
          // Si el ítem corresponde a una medida específica, descontamos en product_variants
          if (selectedMeasure) {
            await connection.query(
              "UPDATE product_variants SET stock = GREATEST(0, stock - ?) WHERE product_id = ? AND measure = ?",
              [qty, prodId, selectedMeasure],
            );
          }
          // Descontamos también del stock total del producto padre
          await connection.query(
            "UPDATE products SET stock = GREATEST(0, stock - ?) WHERE idproducts = ?",
            [qty, prodId],
          );
        }
      }
      await connection.commit();

      return orderId;
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  },

  getAll: async () => {
    const [rows] = await pool.query(
      "SELECT * FROM orders ORDER BY idorders DESC",
    );
    return rows;
  },

  getById: async (orderId) => {
    const [orders] = await pool.query(
      "SELECT * FROM orders WHERE idorders = ?",
      [orderId],
    );
    if (orders.length === 0) return null;

    const [items] = await pool.query(
      `SELECT 
         oi.idorder_items, 
         oi.quantity, 
         oi.price_at_purchase,
         oi.selected_measure,
         oi.selected_color,
         p.name, 
         p.description 
       FROM order_items oi 
       JOIN products p ON oi.oi_product_id = p.idproducts 
       WHERE oi.oi_order_id = ?`,
      [orderId],
    );
    return { ...orders[0], items };
  },

  confirmPayment: async (orderId, paymentId) => {
    const connection = await pool.getConnection();

    try {
      await connection.beginTransaction();
      const [rows] = await connection.query(
        "SELECT status FROM orders WHERE idorders = ?",
        [orderId],
      );
      if (rows.length === 0 || rows[0].status === "completado") {
        await connection.rollback();
        return;
      }
      await connection.query(
        "UPDATE orders SET status = 'completado', payment_id = ? WHERE idorders = ?",
        [String(paymentId), orderId],
      );
      const [items] = await connection.query(
        "SELECT oi_product_id, quantity, selected_measure FROM order_items WHERE oi_order_id = ?",
        [orderId],
      );
      for (const item of items) {
        if (item.selected_measure) {
          await connection.query(
            "UPDATE product_variants SET stock = GREATEST(0, stock - ?) WHERE product_id = ? AND measure = ?",
            [item.quantity, item.oi_product_id, item.selected_measure],
          );
        }
        await connection.query(
          "UPDATE products SET stock = GREATEST(0, stock - ?) WHERE idproducts = ?",
          [item.quantity, item.oi_product_id],
        );
      }

      await connection.commit();
      console.log(
        `✅ [OrderRepo] Orden #${orderId} completada y stock descontado.`,
      );
    } catch (error) {
      await connection.rollback();
      console.error("💥 [OrderRepo ERROR SQL DETALLADO]:", error);
      throw error;
    } finally {
      connection.release();
    }
  },

  updateStatus: async (orderId, status) => {
    const [result] = await pool.query(
      "UPDATE orders SET status = ? WHERE idorders = ?",
      [status, orderId],
    );
    return result.affectedRows > 0;
  },
};

module.exports = OrderRepository;
