// Lógica pura de precios y validación del carrito (sin base de datos),
// para poder testearla de forma aislada.
const { badRequest, conflict } = require("../utils/httpError.js");

const MAX_LINES = 100;
const MAX_QTY_PER_LINE = 1000;

const round2 = (n) => Math.round(n * 100) / 100;

const normalizeText = (s) =>
  String(s || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim()
    .toLowerCase();

// Normaliza lo que manda el navegador. Solo se conservan identificadores,
// cantidades y opciones elegidas: precio, nombre y stock se ignoran.
const normalizeCartItems = (items) => {
  if (!Array.isArray(items) || items.length === 0) {
    throw badRequest("No hay productos en el carrito");
  }
  if (items.length > MAX_LINES) {
    throw badRequest("El carrito tiene demasiados productos");
  }

  return items.map((item, index) => {
    const productId = Number(item?.idproducts ?? item?.id);
    const quantity = Number(item?.quantity);
    if (!Number.isInteger(productId) || productId <= 0) {
      throw badRequest(`El producto en la posición ${index + 1} no es válido`);
    }
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QTY_PER_LINE) {
      throw badRequest(`La cantidad del producto en la posición ${index + 1} no es válida`);
    }
    const measure =
      item?.selectedMeasure != null && String(item.selectedMeasure).trim() !== ""
        ? String(item.selectedMeasure).trim()
        : null;
    const color =
      item?.selectedColor != null &&
      String(item.selectedColor).trim() !== "" &&
      String(item.selectedColor) !== "Único"
        ? String(item.selectedColor).trim()
        : null;
    return { productId, quantity, measure, color };
  });
};

const parseColors = (raw) => {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

/**
 * Calcula el pedido con precios de la base de datos.
 * @param {Array} items          ítems normalizados (normalizeCartItems)
 * @param {Map}   productsById   idproducts -> fila de products
 * @param {Map}   variantsByProduct idproducts -> filas activas de product_variants
 * @returns {{ lines: Array, subtotal: number }}
 */
const priceCart = (items, productsById, variantsByProduct) => {
  const lines = [];
  const unavailable = [];
  const requested = new Map(); // clave de stock -> cantidad pedida

  for (const item of items) {
    const product = productsById.get(item.productId);
    if (!product || Number(product.is_active) !== 1) {
      unavailable.push({ productId: item.productId, reason: "no_disponible" });
      continue;
    }

    const variants = variantsByProduct.get(item.productId) || [];
    let unitPrice;
    let stock;
    let measure = null;

    if (variants.length > 0) {
      if (!item.measure) {
        throw badRequest(`Elegí una medida para "${product.name}"`);
      }
      const variant = variants.find(
        (v) => normalizeText(v.measure) === normalizeText(item.measure),
      );
      if (!variant) {
        unavailable.push({ productId: item.productId, reason: "medida_inexistente", measure: item.measure });
        continue;
      }
      unitPrice = Number(variant.price);
      stock = Number(variant.stock) || 0;
      measure = variant.measure;
    } else {
      // Un producto sin variantes ignora la medida que pudiera venir del carrito.
      unitPrice = Number(product.price);
      stock = Number(product.stock) || 0;
    }

    if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
      unavailable.push({ productId: item.productId, reason: "sin_precio" });
      continue;
    }

    // Color: solo se guarda si es uno de los colores cargados en el producto.
    let color = null;
    const colors = parseColors(product.colors);
    if (item.color && colors.length > 0) {
      const match = colors.find((c) => normalizeText(c?.name) === normalizeText(item.color));
      if (!match) {
        throw badRequest(`El color "${item.color}" no está disponible para "${product.name}"`);
      }
      color = match.name;
    } else if (colors.length > 0 && !item.color) {
      throw badRequest(`Elegí un color para "${product.name}"`);
    }

    const stockKey = `${item.productId}|${measure || ""}`;
    const totalRequested = (requested.get(stockKey) || 0) + item.quantity;
    requested.set(stockKey, totalRequested);
    if (totalRequested > stock) {
      unavailable.push({
        productId: item.productId,
        reason: "stock_insuficiente",
        available: stock,
        measure,
      });
      continue;
    }

    lines.push({
      productId: item.productId,
      name: product.name,
      quantity: item.quantity,
      unitPrice: round2(unitPrice),
      lineTotal: round2(unitPrice * item.quantity),
      measure,
      color,
    });
  }

  if (unavailable.length > 0) {
    throw conflict(
      "Algunos productos del carrito ya no están disponibles en la cantidad pedida",
      unavailable,
    );
  }

  const subtotal = round2(lines.reduce((acc, l) => acc + l.lineTotal, 0));
  return { lines, subtotal };
};

// Datos del cliente: obligatorios según el método de pago y con los
// largos máximos de las columnas de la tabla orders.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const normalizeCustomer = (body, { requireEmail = false } = {}) => {
  // Acepta { customer: {...} } y también el formato plano que mandaba el carrito.
  const c = body?.customer || {};
  const pick = (...vals) => {
    const v = vals.find((x) => x != null && String(x).trim() !== "");
    return v == null ? "" : String(v).trim();
  };
  const customer = {
    name: pick(c.name, body?.customer_name),
    phone: pick(c.phone, body?.customer_phone),
    email: pick(c.email, body?.customer_email),
    address: pick(c.address, body?.customer_address),
    notes: pick(c.notes, body?.customer_notes),
  };

  if (!customer.name) throw badRequest("Ingresá tu nombre");
  if (customer.name.length > 45) throw badRequest("El nombre es demasiado largo (máximo 45 caracteres)");
  if (!customer.phone) throw badRequest("Ingresá un teléfono de contacto");
  if (!/^[+\d\s()-]{6,25}$/.test(customer.phone)) throw badRequest("El teléfono no es válido");
  if (requireEmail && !customer.email) throw badRequest("Ingresá tu email");
  if (customer.email && !EMAIL_RE.test(customer.email)) throw badRequest("El email no es válido");
  if (customer.address.length > 255) throw badRequest("La dirección es demasiado larga");
  if (customer.notes.length > 255) throw badRequest("Las notas son demasiado largas (máximo 255 caracteres)");

  return customer;
};

const DELIVERY_METHODS = ["retiro", "flete", "correo"];

const normalizeDelivery = (body) => {
  const d = body?.delivery || {};
  const method = d.method || "retiro";
  if (!DELIVERY_METHODS.includes(method)) {
    throw badRequest("El método de entrega no es válido");
  }
  const postalCode = d.postalCode != null ? String(d.postalCode).trim() : "";
  if (method === "correo" && !/^\d{4}$/.test(postalCode)) {
    throw badRequest("Ingresá un código postal de 4 dígitos para el envío por correo");
  }
  return { method, postalCode: postalCode || null };
};

module.exports = {
  normalizeCartItems,
  priceCart,
  normalizeCustomer,
  normalizeDelivery,
  round2,
  DELIVERY_METHODS,
};
