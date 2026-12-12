const pool = require("../config/db.js");
const {
  normalizeCartItems,
  priceCart,
  normalizeCustomer,
  normalizeDelivery,
  round2,
} = require("./pricing.js");
const ShippingService = require("./shippingService.js");
const { badRequest } = require("../utils/httpError.js");

// Carga de la base los productos y variantes del carrito.
const loadCatalog = async (productIds, conn = pool) => {
  const ids = [...new Set(productIds)];
  const [products] = await conn.query(
    `SELECT idproducts, name, price, stock, colors, is_active
     FROM products WHERE idproducts IN (?)`,
    [ids],
  );
  const [variants] = await conn.query(
    `SELECT product_id, measure, price, stock
     FROM product_variants WHERE product_id IN (?) AND is_active = 1`,
    [ids],
  );
  const productsById = new Map(products.map((p) => [p.idproducts, p]));
  const variantsByProduct = new Map();
  for (const v of variants) {
    if (!variantsByProduct.has(v.product_id)) variantsByProduct.set(v.product_id, []);
    variantsByProduct.get(v.product_id).push(v);
  }
  return { productsById, variantsByProduct };
};

const DELIVERY_LABELS = {
  retiro: "Retiro en local",
  flete: "Cadetería / flete local",
  correo: "Envío por correo",
};

/**
 * Arma un pedido verificado en el servidor: precios, stock, envío y datos
 * del cliente. Nada de lo que manda el navegador sobre precios se usa.
 */
const buildCheckout = async (body, { requireEmail = false } = {}) => {
  const items = normalizeCartItems(body?.items);
  const customer = normalizeCustomer(body, { requireEmail });
  const delivery = normalizeDelivery(body);

  if (delivery.method !== "retiro" && !customer.address) {
    throw badRequest("Ingresá la dirección de entrega");
  }

  const { productsById, variantsByProduct } = await loadCatalog(
    items.map((i) => i.productId),
  );
  const { lines, subtotal } = priceCart(items, productsById, variantsByProduct);
  const { cost: shippingCost, rate } = await ShippingService.costFor(delivery);

  const addressParts = [customer.address];
  if (delivery.postalCode) addressParts.push(`(CP: ${delivery.postalCode})`);
  const fullAddress = addressParts.filter(Boolean).join(" ").slice(0, 255) || null;

  const deliveryNote = `[Entrega: ${DELIVERY_LABELS[delivery.method]}${
    rate ? ` - ${rate.name}` : ""
  }]`;
  const notes = [deliveryNote, customer.notes].filter(Boolean).join(" ").slice(0, 255);

  return {
    customer: { ...customer, address: fullAddress, notes },
    delivery,
    shipping: { cost: shippingCost, rate },
    lines,
    subtotal,
    total: round2(subtotal + shippingCost),
  };
};

module.exports = { buildCheckout, loadCatalog };
