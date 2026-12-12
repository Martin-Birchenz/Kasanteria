const { MercadoPagoConfig, Preference, Payment } = require("mercadopago");
const OrderRepository = require("../repositories/orderRepository.js");
const { buildCheckout } = require("../services/checkoutService.js");
const { isValidSignature } = require("../services/mercadoPagoWebhook.js");
const { HttpError } = require("../utils/httpError.js");

const client = new MercadoPagoConfig({
  accessToken: process.env.MP_ACCESS_TOKEN || "",
  options: { timeout: 8000 },
});

const frontendUrl = () =>
  (process.env.FRONTEND_URL || "http://localhost:5173").replace(/\/+$/, "");
const backendUrl = () => (process.env.BACKEND_URL || "").replace(/\/+$/, "");

const PaymentController = {
  createPaymentPreference: async (req, res) => {
    if (!process.env.MP_ACCESS_TOKEN) {
      throw new HttpError(503, "El pago con Mercado Pago no está disponible en este momento");
    }

    const checkout = await buildCheckout(req.body, { requireEmail: true });
    const { orderId, orderNumber } = await OrderRepository.create({
      customer: checkout.customer,
      lines: checkout.lines,
      total: checkout.total,
      paymentMethod: "mercadopago",
    });

    // Precios tomados de la base, nunca del navegador.
    const preferenceItems = checkout.lines.map((line) => ({
      id: String(line.productId),
      title: [line.name, line.measure, line.color].filter(Boolean).join(" · ").slice(0, 250),
      quantity: line.quantity,
      unit_price: line.unitPrice,
      currency_id: "ARS",
    }));
    if (checkout.shipping.cost > 0) {
      preferenceItems.push({
        id: "envio",
        title: `Envío: ${checkout.shipping.rate?.name || "correo"}`,
        quantity: 1,
        unit_price: checkout.shipping.cost,
        currency_id: "ARS",
      });
    }

    const front = frontendUrl();
    const body = {
      items: preferenceItems,
      payer: { email: checkout.customer.email, name: checkout.customer.name },
      external_reference: String(orderId),
      back_urls: {
        success: `${front}/pago/exitoso`,
        failure: `${front}/pago/fallido`,
        pending: `${front}/pago/pendiente`,
      },
      statement_descriptor: process.env.MP_STATEMENT_DESCRIPTOR || undefined,
    };
    // Mercado Pago solo acepta auto_return con URLs https.
    if (front.startsWith("https://")) body.auto_return = "approved";
    if (backendUrl()) body.notification_url = `${backendUrl()}/payments/webhook`;

    let response;
    try {
      response = await new Preference(client).create({ body });
    } catch (error) {
      // Sin link de pago el pedido no tiene sentido: se cancela para que no
      // quede pendiente en el panel.
      console.error(`[MP] no se pudo crear la preferencia del pedido ${orderId}`, error);
      await OrderRepository.updateStatus(orderId, "cancelado").catch(() => {});
      throw new HttpError(502, "No pudimos generar el link de pago. Probá de nuevo en unos minutos.");
    }
    res.status(200).json({
      init_point: response.init_point,
      orderId,
      orderNumber,
      total: checkout.total,
    });
  },

  // Mercado Pago notifica por POST (cuerpo JSON y parámetros en la URL).
  // También se acepta GET por compatibilidad con notificaciones IPN antiguas.
  handleWebhook: async (req, res) => {
    const query = req.query || {};
    const body = req.body || {};
    const topic = query.type || query.topic || body.type || body.topic;
    const dataId = query["data.id"] || query.id || body?.data?.id;

    const secret = process.env.MP_WEBHOOK_SECRET;
    if (secret) {
      const ok = isValidSignature({
        signatureHeader: req.headers["x-signature"],
        requestId: req.headers["x-request-id"],
        dataId: query["data.id"] || body?.data?.id,
        secret,
      });
      if (!ok) {
        console.warn("[webhook MP] firma inválida, notificación descartada");
        return res.status(401).send("Invalid signature");
      }
    }

    if (topic !== "payment" || !dataId) {
      return res.status(200).send("OK");
    }

    // Siempre se consulta el pago a Mercado Pago: no se confía en la notificación.
    const payment = await new Payment(client).get({ id: dataId });
    const orderId = Number(payment.external_reference);
    if (payment.status !== "approved" || !Number.isInteger(orderId)) {
      return res.status(200).send("OK");
    }

    const order = await OrderRepository.getTotal(orderId);
    if (!order || order.payment_method !== "mercadopago") {
      console.warn(`[webhook MP] pago ${dataId} referencia un pedido inexistente: ${orderId}`);
      return res.status(200).send("OK");
    }

    const paid = Number(payment.transaction_amount);
    const expected = Number(order.total_amount);
    if (payment.currency_id !== "ARS" || !(paid + 0.01 >= expected)) {
      console.error(
        `[webhook MP] monto no coincide en pedido ${orderId}: pagado ${paid} ${payment.currency_id}, esperado ${expected} ARS`,
      );
      return res.status(200).send("OK");
    }

    await OrderRepository.confirmPayment(orderId, dataId);
    return res.status(200).send("OK");
  },
};

module.exports = PaymentController;
