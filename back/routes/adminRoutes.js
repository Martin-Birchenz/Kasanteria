const express = require("express");
const router = express.Router();
const { AdminController } = require("../controllers/adminController.js");
const { verifyToken, requireAdmin } = require("../middlewares/authMiddleware.js");

router.use(verifyToken, requireAdmin);

router.get("/summary", AdminController.summary);
router.get("/pending-count", AdminController.pendingCount);
router.post("/prices/preview", AdminController.previewPrices);
router.post("/prices/apply", AdminController.applyPrices);

module.exports = router;
