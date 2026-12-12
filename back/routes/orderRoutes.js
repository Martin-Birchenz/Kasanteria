const express = require("express");
const router = express.Router();
const orderController = require("../controllers/orderController.js");
const { verifyToken, requireAdmin } = require("../middlewares/authMiddleware.js");
const rateLimit = require("../middlewares/rateLimit.js");

// Endpoint público: limita pedidos falsos que reservarían stock.
const orderLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: "Recibimos muchos pedidos desde tu conexión. Esperá unos minutos o escribinos por WhatsApp.",
});

router.post("/", orderLimiter, orderController.createOrder);
router.get("/", verifyToken, requireAdmin, orderController.getOrders);
router.get("/:id", verifyToken, requireAdmin, orderController.getOrderDetail);
router.put("/:id/status", verifyToken, requireAdmin, orderController.updateOrderStatus);

module.exports = router;
