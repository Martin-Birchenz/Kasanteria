const express = require("express");
const router = express.Router();
const CategoryController = require("../controllers/categoryController.js");
const { verifyToken, requireAdmin } = require("../middlewares/authMiddleware.js");

router.get("/", CategoryController.getCategory);
router.get("/admin", verifyToken, requireAdmin, CategoryController.getAdminCategories);
router.post("/", verifyToken, requireAdmin, CategoryController.createCategory);
router.put("/:id", verifyToken, requireAdmin, CategoryController.updateCategory);

module.exports = router;
