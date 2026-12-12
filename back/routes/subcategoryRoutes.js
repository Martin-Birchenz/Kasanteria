const express = require("express");
const router = express.Router();
const SubcategoryController = require("../controllers/subcategoryController.js");
const { verifyToken, requireAdmin } = require("../middlewares/authMiddleware.js");

router.get("/", SubcategoryController.getSubcategories);
router.get("/admin", verifyToken, requireAdmin, SubcategoryController.getAdminSubcategories);
router.post("/", verifyToken, requireAdmin, SubcategoryController.createSubcategory);
router.put("/:id", verifyToken, requireAdmin, SubcategoryController.updateSubcategory);

module.exports = router;
