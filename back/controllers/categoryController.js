const CategoryService = require("../services/categoryService.js");

const CategoryController = {
  getCategory: async (req, res) => {
    res.status(200).json(await CategoryService.getCategories());
  },
  getAdminCategories: async (req, res) => {
    res.status(200).json(await CategoryService.getAdminCategories());
  },
  updateCategory: async (req, res) => {
    const data = await CategoryService.updateCategory(req.params.id, req.body);
    res.status(200).json({ message: "Categoría actualizada", data });
  },
  createCategory: async (req, res) => {
    const newCategory = await CategoryService.createCategory(req.body?.name);
    res.status(201).json({ message: "Categoría creada con éxito", data: newCategory });
  },
};

module.exports = CategoryController;
