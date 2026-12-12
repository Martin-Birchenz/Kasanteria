const express = require("express");
const router = express.Router();
const PaymentController = require("../controllers/paymentController.js");
const rateLimit = require("../middlewares/rateLimit.js");

const paymentLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: "Demasiados intentos de pago. Esperá unos minutos.",
});

router.post("/create-preference", paymentLimiter, PaymentController.createPaymentPreference);
// Mercado Pago notifica por POST; GET se mantiene por compatibilidad.
router.post("/webhook", PaymentController.handleWebhook);
router.get("/webhook", PaymentController.handleWebhook);

module.exports = router;
