const AdminRepository = require("../repositories/adminRepository.js");
const { badRequest, parseId } = require("../utils/httpError.js");

const ROUNDING = [1, 10, 50, 100];

// Valida los parámetros del aumento masivo de precios.
const parsePriceChange = (body = {}) => {
  const percent = Number(body.percent);
  if (!Number.isFinite(percent) || percent === 0 || percent < -50 || percent > 300) {
    throw badRequest("El porcentaje debe estar entre -50% y 300% y no puede ser 0");
  }
  const roundTo = Number(body.roundTo ?? 1);
  if (!ROUNDING.includes(roundTo)) {
    throw badRequest(`El redondeo debe ser uno de: ${ROUNDING.join(", ")}`);
  }
  const scope = body.scope || "all";
  if (!["all", "category", "subcategory"].includes(scope)) {
    throw badRequest("Alcance inválido");
  }
  const id = scope === "all" ? null : parseId(body.id, scope === "category" ? "id de categoría" : "id de subcategoría");
  return {
    scope,
    id,
    roundTo,
    // Dos decimales como máximo: la cuenta se hace en DECIMAL exacto en MySQL.
    percent: Math.round(percent * 100) / 100,
    includePaused: body.includePaused === true,
  };
};

const AdminController = {
  summary: async (req, res) => {
    res.status(200).json(await AdminRepository.summary());
  },

  pendingCount: async (req, res) => {
    res.status(200).json({ pending: await AdminRepository.pendingCount() });
  },

  previewPrices: async (req, res) => {
    const params = parsePriceChange(req.body);
    const rows = await AdminRepository.previewPrices(params);
    res.status(200).json({
      count: rows.length,
      withVariants: rows.filter((r) => Number(r.variants) > 0).length,
      sample: rows.slice(0, 30).map((r) => ({
        id: r.idproducts,
        name: r.name,
        price: Number(r.price),
        newPrice: Number(r.new_price),
      })),
    });
  },

  applyPrices: async (req, res) => {
    const params = parsePriceChange(req.body);
    const result = await AdminRepository.applyPrices(params);
    res.status(200).json({
      message: `Precios actualizados en ${result.products} productos`,
      ...result,
    });
  },
};

module.exports = { AdminController, parsePriceChange };
