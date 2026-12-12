const SubcategoryService = require("../services/subcategoryService.js");

const SubcategoryController = {
  getSubcategories: async (req, res) => {
    const categoryId = req.query.categoryId || req.query.category_id;
    const data = categoryId
      ? await SubcategoryService.getSubcategoriesByCategoryId(categoryId)
      : await SubcategoryService.getAllSubcategories();
    res.status(200).json(data);
  },
  getAdminSubcategories: async (req, res) => {
    res.status(200).json(await SubcategoryService.getAdminSubcategories());
  },
  updateSubcategory: async (req, res) => {
    const data = await SubcategoryService.updateSubcategory(req.params.id, req.body);
    res.status(200).json({ message: "Subcategoría actualizada", data });
  },
  createSubcategory: async (req, res) => {
    const categoryId = req.body?.categoryId || req.body?.category_id;
    const newSubcategory = await SubcategoryService.createSubcategory(req.body?.name, categoryId);
    res.status(201).json({ message: "Subcategoría creada con éxito", data: newSubcategory });
  },
};

module.exports = SubcategoryController;
