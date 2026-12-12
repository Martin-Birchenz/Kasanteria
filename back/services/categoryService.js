const CategoryRepository = require("../repositories/categoryRepository.js");
const slugify = require("../utils/slugify.js");
const { badRequest, notFound, parseId } = require("../utils/httpError.js");

const cleanName = (name) => {
  const clean = typeof name === "string" ? name.trim() : "";
  if (!clean) throw badRequest("El nombre de la categoría es obligatorio");
  if (clean.length > 45) throw badRequest("El nombre es demasiado largo (máximo 45 caracteres)");
  return clean;
};

const CategoryService = {
  getCategories: () => CategoryRepository.getAll(),
  getAdminCategories: () => CategoryRepository.getAllAdmin(),
  createCategory: async (name) => {
    const clean = cleanName(name);
    return CategoryRepository.create(clean, slugify(clean));
  },
  // Renombrar y/o mostrar u ocultar. Ocultar una categoría oculta sus
  // productos en la tienda sin borrar nada.
  updateCategory: async (rawId, body = {}) => {
    const id = parseId(rawId, "id de categoría");
    const changes = {};
    if (body.name !== undefined) {
      changes.name = cleanName(body.name);
      changes.slug = slugify(changes.name);
    }
    if (body.is_active !== undefined) changes.is_active = Number(body.is_active) === 1 ? 1 : 0;
    if (Object.keys(changes).length === 0) throw badRequest("No hay cambios para guardar");
    const ok = await CategoryRepository.update(id, changes);
    if (!ok) throw notFound("Categoría no encontrada");
    return { idcategories: id, ...changes };
  },
};

module.exports = CategoryService;
