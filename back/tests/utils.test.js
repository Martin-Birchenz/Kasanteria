const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("crypto");
const slugify = require("../utils/slugify.js");
const { parseId } = require("../utils/httpError.js");
const { isValidSignature } = require("../services/mercadoPagoWebhook.js");
const OrderRepository = require("../repositories/orderRepository.js");

test("slugify conserva letras con tilde y ñ", () => {
  assert.equal(slugify("Categoría de prueba"), "categoria-de-prueba");
  assert.equal(slugify("Centímetros"), "centimetros");
  assert.equal(slugify("  Cáñamo & Yute  "), "canamo-yute");
});

test("parseId acepta solo enteros positivos", () => {
  assert.equal(parseId("12"), 12);
  for (const bad of ["0", "-1", "1.5", "abc", "1 OR 1=1"]) {
    assert.throws(() => parseId(bad), { status: 400 });
  }
});

test("firma del webhook de Mercado Pago", () => {
  const secret = "secreto-de-prueba";
  const ts = "1742505638683";
  const manifest = `id:abc123;request-id:req-1;ts:${ts};`;
  const v1 = crypto.createHmac("sha256", secret).update(manifest).digest("hex");
  const header = `ts=${ts},v1=${v1}`;

  assert.equal(isValidSignature({ signatureHeader: header, requestId: "req-1", dataId: "ABC123", secret }), true);
  assert.equal(isValidSignature({ signatureHeader: header, requestId: "req-2", dataId: "ABC123", secret }), false);
  assert.equal(isValidSignature({ signatureHeader: header, requestId: "req-1", dataId: "otro", secret }), false);
  assert.equal(isValidSignature({ signatureHeader: "ts=1,v1=zz", requestId: "req-1", dataId: "x", secret }), false);
  assert.equal(isValidSignature({ signatureHeader: undefined, requestId: "req-1", dataId: "x", secret }), false);
});

test("reglas de stock por estado y método de pago", () => {
  const { stockApplied } = OrderRepository;
  assert.equal(stockApplied("whatsapp", "pendiente"), true);
  assert.equal(stockApplied("whatsapp", "completado"), true);
  assert.equal(stockApplied("whatsapp", "cancelado"), false);
  assert.equal(stockApplied("mercadopago", "pendiente"), false);
  assert.equal(stockApplied("mercadopago", "completado"), true);
  assert.equal(stockApplied("mercadopago", "cancelado"), false);
});

test("aumento masivo: valida porcentaje, redondeo y alcance", () => {
  const { parsePriceChange } = require("../controllers/adminController.js");
  const ok = parsePriceChange({ percent: 12.345, roundTo: 50, scope: "category", id: "3" });
  assert.deepEqual(
    { percent: ok.percent, roundTo: ok.roundTo, scope: ok.scope, id: ok.id },
    { percent: 12.35, roundTo: 50, scope: "category", id: 3 },
  );
  assert.equal(parsePriceChange({ percent: 10 }).scope, "all");
  for (const bad of [{ percent: 0 }, { percent: 500 }, { percent: -80 }, { percent: "x" },
    { percent: 10, roundTo: 7 }, { percent: 10, scope: "todo" }, { percent: 10, scope: "category" }]) {
    assert.throws(() => parsePriceChange(bad), { status: 400 });
  }
});
