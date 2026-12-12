const pool = require("../config/db.js");
const { conflict } = require("../utils/httpError.js");

const ORDER_STATUSES = ["pendiente", "completado", "cancelado"];

// ¿El stock de este pedido está descontado?
// - WhatsApp: se reserva al crear el pedido, mientras no esté cancelado.
// - Mercado Pago: se descuenta cuando el pago se confirma (completado).
const stockApplied = (paymentMethod, status) => {
  if (status === "cancelado") return false;
  if (paymentMethod === "mercadopago") return status === "completado";
  return true;
};

// Descuenta stock. Con strict=true falla si no alcanza (evita sobreventa);
// con strict=false nunca baja de 0 (pago ya cobrado: no se puede rechazar).
const takeStock = async (conn, { productId, measure, quantity }, strict) => {
  if (measure) {
    const [r] = await conn.query(
      strict
        ? "UPDATE product_variants SET stock = stock - ? WHERE product_id = ? AND measure = ? AND stock >= ?"
        : "UPDATE product_variants SET stock = GREATEST(0, stock - ?) WHERE product_id = ? AND measure = ?",
      strict ? [quantity, productId, measure, quantity] : [quantity, productId, measure],
    );
    if (strict && r.affectedRows === 0) {
      throw conflict("No hay stock suficiente para completar el pedido", [
        { productId, measure, reason: "stock_insuficiente" },
      ]);
    }
  }
  // El stock del producto padre es la suma de sus medidas (o el stock simple).
  const [r] = await conn.query(
    strict && !measure
      ? "UPDATE products SET stock = stock - ? WHERE idproducts = ? AND stock >= ?"
      : "UPDATE products SET stock = GREATEST(0, stock - ?) WHERE idproducts = ?",
    strict && !measure ? [quantity, productId, quantity] : [quantity, productId],
  );
  if (strict && !measure && r.affectedRows === 0) {
    throw conflict("No hay stock suficiente para completar el pedido", [
      { productId, reason: "stock_insuficiente" },
    ]);
  }
};

const returnStock = async (conn, { productId, measure, quantity }) => {
  if (measure) {
    await conn.query(
      "UPDATE product_variants SET stock = stock + ? WHERE product_id = ? AND measure = ?",
      [quantity, productId, measure],
    );
  }
  await conn.query("UPDATE products SET stock = stock + ? WHERE idproducts = ?", [
    quantity,
    productId,
  ]);
};

const getItemsForStock = async (conn, orderId) => {
  const [rows] = await conn.query(
    "SELECT oi_product_id AS productId, quantity, selected_measure AS measure FROM order_items WHERE oi_order_id = ?",
    [orderId],
  );
  return rows;
};

const OrderRepository = {
  ORDER_STATUSES,
  stockApplied,

  /**
   * Crea el pedido con líneas ya verificadas por checkoutService.
   * @returns {{ orderId: number, orderNumber: string }}
   */
  create: async ({ customer, lines, total, paymentMethod }) => {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      const [orderResult] = await connection.query(
        `INSERT INTO orders (order_number, customer_name, customer_phone, customer_address,
           customer_notes, total_amount, status, payment_method)
         VALUES (NULL, ?, ?, ?, ?, ?, 'pendiente', ?)`,
        [
          customer.name,
          customer.phone || null,
          customer.address || null,
          customer.notes || null,
          total,
          paymentMethod,
        ],
      );
      const orderId = orderResult.insertId;
      // Número único y legible derivado del id (sin colisiones).
      const orderNumber = `ORD-${String(orderId).padStart(6, "0")}`;
      await connection.query("UPDATE orders SET order_number = ? WHERE idorders = ?", [
        orderNumber,
        orderId,
      ]);

      for (const line of lines) {
        await connection.query(
          `INSERT INTO order_items (oi_order_id, oi_product_id, quantity, price_at_purchase,
             selected_measure, selected_color)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [orderId, line.productId, line.quantity, line.unitPrice, line.measure, line.color],
        );
        if (stockApplied(paymentMethod, "pendiente")) {
          await takeStock(connection, line, true);
        }
      }

      await connection.commit();
      return { orderId, orderNumber };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  },

  getAll: async () => {
    const [rows] = await pool.query("SELECT * FROM orders ORDER BY idorders DESC");
    return rows;
  },

  getById: async (orderId) => {
    const [orders] = await pool.query("SELECT * FROM orders WHERE idorders = ?", [orderId]);
    if (orders.length === 0) return null;

    const [items] = await pool.query(
      `SELECT oi.idorder_items, oi.quantity, oi.price_at_purchase, oi.selected_measure,
              oi.selected_color, p.name, p.description
       FROM order_items oi
       JOIN products p ON oi.oi_product_id = p.idproducts
       WHERE oi.oi_order_id = ?`,
      [orderId],
    );
    return { ...orders[0], items };
  },

  // Cambia el estado y ajusta el stock si corresponde (cancelar devuelve
  // stock; reactivar lo vuelve a descontar).
  updateStatus: async (orderId, newStatus, { paymentId } = {}) => {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const [rows] = await connection.query(
        "SELECT status, payment_method FROM orders WHERE idorders = ? FOR UPDATE",
        [orderId],
      );
      if (rows.length === 0) {
        await connection.rollback();
        return { found: false };
      }
      const { status: oldStatus, payment_method: method } = rows[0];
      if (oldStatus === newStatus) {
        await connection.rollback();
        return { found: true, changed: false };
      }

      const before = stockApplied(method, oldStatus);
      const after = stockApplied(method, newStatus);
      if (before !== after) {
        const items = await getItemsForStock(connection, orderId);
        for (const item of items) {
          if (after) await takeStock(connection, item, false);
          else await returnStock(connection, item);
        }
      }

      if (paymentId) {
        await connection.query(
          "UPDATE orders SET status = ?, payment_id = ? WHERE idorders = ?",
          [newStatus, String(paymentId), orderId],
        );
      } else {
        await connection.query("UPDATE orders SET status = ? WHERE idorders = ?", [
          newStatus,
          orderId,
        ]);
      }

      await connection.commit();
      return { found: true, changed: true, previousStatus: oldStatus };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  },

  // Pago aprobado por Mercado Pago. Idempotente: si ya estaba completado no
  // vuelve a descontar stock.
  confirmPayment: async (orderId, paymentId) => {
    return OrderRepository.updateStatus(orderId, "completado", { paymentId });
  },

  getTotal: async (orderId) => {
    const [rows] = await pool.query(
      "SELECT total_amount, status, payment_method FROM orders WHERE idorders = ?",
      [orderId],
    );
    return rows[0] || null;
  },
};

module.exports = OrderRepository;
