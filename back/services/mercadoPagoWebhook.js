const crypto = require("crypto");

// Valida el encabezado x-signature de Mercado Pago:
//   x-signature: ts=<timestamp>,v1=<hmac sha256 hex>
//   manifiesto:  id:<data.id>;request-id:<x-request-id>;ts:<ts>;
// Documentación: https://www.mercadopago.com.ar/developers/es/docs/checkout-pro/payment-notifications
const parseSignature = (header) => {
  const parts = {};
  for (const piece of String(header || "").split(",")) {
    const [k, v] = piece.split("=").map((s) => s && s.trim());
    if (k && v) parts[k] = v;
  }
  return parts;
};

const isValidSignature = ({ signatureHeader, requestId, dataId, secret }) => {
  if (!secret || !signatureHeader) return false;
  const { ts, v1 } = parseSignature(signatureHeader);
  if (!ts || !v1) return false;

  // Mercado Pago indica pasar a minúsculas el data.id alfanumérico.
  const id = dataId != null ? String(dataId).toLowerCase() : "";
  let manifest = "";
  if (id) manifest += `id:${id};`;
  if (requestId) manifest += `request-id:${requestId};`;
  manifest += `ts:${ts};`;

  const expected = crypto.createHmac("sha256", secret).update(manifest).digest("hex");
  const a = Buffer.from(expected, "hex");
  const b = Buffer.from(v1, "hex");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};

module.exports = { isValidSignature, parseSignature };
