const ShippingRepository = require("../repositories/shippingRepository.js");
const { badRequest } = require("../utils/httpError.js");

// Tarifa usada cuando el código postal no está en ninguna zona cargada.
// Configurable sin tocar código.
const fallbackRate = () => ({
  name: process.env.SHIPPING_FALLBACK_NAME || "Envío Nacional Estándar",
  cost: Number(process.env.SHIPPING_FALLBACK_COST) || 5500,
  estimated_days: process.env.SHIPPING_FALLBACK_DAYS || "4 a 7 días hábiles",
  fallback: true,
});

const ShippingService = {
  quote: async (postalCode) => {
    const cp = String(postalCode ?? "").trim();
    if (!/^\d{4}$/.test(cp)) {
      throw badRequest("Ingresá un código postal de 4 dígitos");
    }
    const rate = await ShippingRepository.calculateRate(cp);
    if (!rate) return fallbackRate();
    return {
      name: rate.name,
      cost: Number(rate.cost),
      estimated_days: rate.estimated_days,
      fallback: false,
    };
  },

  // Costo de envío según el método elegido. Retiro y flete local se coordinan
  // aparte (costo 0 en el pedido), igual que antes.
  costFor: async (delivery) => {
    if (delivery.method !== "correo") return { cost: 0, rate: null };
    const rate = await ShippingService.quote(delivery.postalCode);
    return { cost: rate.cost, rate };
  },
};

module.exports = ShippingService;
