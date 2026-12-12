const SubcategoryRepository = require("../repositories/subcategoryRepository.js");
const slugify = require("../utils/slugify.js");
const { badRequest, notFound, parseId } = require("../utils/httpError.js");

const SubcategoryService = {
  getAllSubcategories: () => SubcategoryRepository.getAll(),
  getSubcategoriesByCategoryId: (categoryId) =>
    SubcategoryRepository.getByCategoryId(parseId(categoryId, "id de categoría")),
  getAdminSubcategories: () => SubcategoryRepository.getAllAdmin(),
  updateSubcategory: async (rawId, body = {}) => {
    const id = parseId(rawId, "id de subcategoría");
    const current = await SubcategoryRepository.getById(id);
    if (!current) throw notFound("Subcategoría no encontrada");
    const changes = {};
    const categoryId =
      body.category_id !== undefined ? parseId(body.category_id, "id de categoría") : current.category_id;
    if (body.category_id !== undefined) changes.category_id = categoryId;
    if (body.name !== undefined) {
      const clean = typeof body.name === "string" ? body.name.trim() : "";
      if (!clean) throw badRequest("El nombre de la subcategoría es obligatorio");
      if (clean.length > 45) throw badRequest("El nombre es demasiado largo (máximo 45 caracteres)");
      changes.name = clean;
      changes.slug = slugify(clean);
    }
    if (changes.name || changes.category_id) {
      const siblings = await SubcategoryRepository.getByCategoryId(categoryId);
      const name = (changes.name || current.name).toLowerCase();
      if (siblings.some((s) => s.idsubcategories !== id && s.name.toLowerCase() === name)) {
        throw badRequest("Ya existe una subcategoría con ese nombre en esa categoría");
      }
    }
    if (body.is_active !== undefined) changes.is_active = Number(body.is_active) === 1 ? 1 : 0;
    if (Object.keys(changes).length === 0) throw badRequest("No hay cambios para guardar");
    await SubcategoryRepository.update(id, changes);
    return { idsubcategories: id, ...changes };
  },
  createSubcategory: async (name, categoryId) => {
    const id = parseId(categoryId, "id de categoría");
    const clean = typeof name === "string" ? name.trim() : "";
    if (!clean) throw badRequest("El nombre de la subcategoría es obligatorio");
    if (clean.length > 45) throw badRequest("El nombre es demasiado largo (máximo 45 caracteres)");
    const existing = await SubcategoryRepository.getByCategoryId(id);
    if (existing.some((s) => s.name.toLowerCase() === clean.toLowerCase())) {
      throw badRequest("Ya existe una subcategoría con ese nombre en esta categoría");
    }
    return SubcategoryRepository.create(clean, slugify(clean), id);
  },
};

module.exports = SubcategoryService;
