const OrderRepository = require("../repositories/orderRepository.js");
const { buildCheckout } = require("../services/checkoutService.js");
const { badRequest, notFound, parseId } = require("../utils/httpError.js");

const OrderController = {
  // Pedido por WhatsApp: se registra con precios y stock verificados en el
  // servidor y se devuelven los importes para armar el mensaje.
  createOrder: async (req, res) => {
    const checkout = await buildCheckout(req.body);
    const { orderId, orderNumber } = await OrderRepository.create({
      customer: checkout.customer,
      lines: checkout.lines,
      total: checkout.total,
      paymentMethod: "whatsapp",
    });
    res.status(201).json({
      orderId,
      orderNumber,
      lines: checkout.lines,
      subtotal: checkout.subtotal,
      shipping: checkout.shipping,
      total: checkout.total,
    });
  },

  getOrders: async (req, res) => {
    res.status(200).json(await OrderRepository.getAll());
  },

  getOrderDetail: async (req, res) => {
    const order = await OrderRepository.getById(parseId(req.params.id, "pedido"));
    if (!order) throw notFound("Pedido no encontrado");
    res.status(200).json(order);
  },

  updateOrderStatus: async (req, res) => {
    const id = parseId(req.params.id, "pedido");
    const { status } = req.body || {};
    if (!OrderRepository.ORDER_STATUSES.includes(status)) {
      throw badRequest(
        `Estado inválido. Valores permitidos: ${OrderRepository.ORDER_STATUSES.join(", ")}`,
      );
    }
    const result = await OrderRepository.updateStatus(id, status);
    if (!result.found) throw notFound("Pedido no encontrado");
    res.status(200).json({ message: "Pedido actualizado", status });
  },
};

module.exports = OrderController;
