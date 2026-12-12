const express = require("express");
const router = express.Router();
const productController = require("../controllers/productController.js");
const { upload } = require("../config/cloudinary.js");
const { verifyToken, requireAdmin, optionalAuth } = require("../middlewares/authMiddleware.js");

const admin = [verifyToken, requireAdmin];

router.get("/", productController.getProduct);
router.get("/featured", productController.getFeatured);
router.get("/admin", ...admin, productController.getAdminProducts);
router.get("/:id", optionalAuth, productController.getProductById);
router.post("/", ...admin, upload.array("images", 5), productController.createProduct);
router.put("/:id", ...admin, upload.array("images", 5), productController.updateProduct);
router.patch("/:id/status", ...admin, productController.toggleStatus);
router.patch("/:id/stock", ...admin, productController.setStock);
router.patch("/:id/featured", ...admin, productController.toggleFeatured);
router.delete("/:id", ...admin, productController.deleteProduct);

module.exports = router;
