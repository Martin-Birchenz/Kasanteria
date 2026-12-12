const test = require("node:test");
const assert = require("node:assert/strict");
const {
  normalizeCartItems,
  priceCart,
  normalizeCustomer,
  normalizeDelivery,
} = require("../services/pricing.js");

const product = (over = {}) => ({
  idproducts: 1,
  name: "Hilo",
  price: "500.00",
  stock: 10,
  colors: null,
  is_active: 1,
  ...over,
});
const maps = (products, variants = []) => {
  const productsById = new Map(products.map((p) => [p.idproducts, p]));
  const variantsByProduct = new Map();
  for (const v of variants) {
    if (!variantsByProduct.has(v.product_id)) variantsByProduct.set(v.product_id, []);
    variantsByProduct.get(v.product_id).push(v);
  }
  return [productsById, variantsByProduct];
};

test("usa el precio de la base e ignora el precio del navegador", () => {
  const items = normalizeCartItems([{ idproducts: 1, quantity: 3, price: 1 }]);
  const { lines, subtotal } = priceCart(items, ...maps([product()]));
  assert.equal(lines[0].unitPrice, 500);
  assert.equal(subtotal, 1500);
});

test("rechaza cantidades inválidas", () => {
  for (const quantity of [0, -1, 1.5, "abc", 100000]) {
    assert.throws(() => normalizeCartItems([{ id: 1, quantity }]), { status: 400 });
  }
});

test("rechaza carrito vacío o ausente", () => {
  assert.throws(() => normalizeCartItems([]), { status: 400 });
  assert.throws(() => normalizeCartItems(undefined), { status: 400 });
});

test("rechaza productos inactivos o inexistentes con 409", () => {
  const items = normalizeCartItems([{ id: 1, quantity: 1 }, { id: 2, quantity: 1 }]);
  assert.throws(() => priceCart(items, ...maps([product({ is_active: 0 })])), (err) => {
    assert.equal(err.status, 409);
    assert.equal(err.details.length, 2);
    return true;
  });
});

test("controla stock sumando líneas repetidas del mismo producto", () => {
  const items = normalizeCartItems([
    { id: 1, quantity: 6 },
    { id: 1, quantity: 5 },
  ]);
  assert.throws(() => priceCart(items, ...maps([product()])), (err) => {
    assert.equal(err.status, 409);
    assert.equal(err.details[0].reason, "stock_insuficiente");
    assert.equal(err.details[0].available, 10);
    return true;
  });
});

test("usa precio y stock de la medida elegida", () => {
  const variants = [
    { product_id: 1, measure: "10 cm", price: "300.00", stock: 2 },
    { product_id: 1, measure: "20 cm", price: "450.00", stock: 5 },
  ];
  const items = normalizeCartItems([{ id: 1, quantity: 2, selectedMeasure: "20 CM" }]);
  const { lines } = priceCart(items, ...maps([product()], variants));
  assert.equal(lines[0].unitPrice, 450);
  assert.equal(lines[0].measure, "20 cm");

  const tooMany = normalizeCartItems([{ id: 1, quantity: 3, selectedMeasure: "10 cm" }]);
  assert.throws(() => priceCart(tooMany, ...maps([product()], variants)), { status: 409 });
});

test("exige medida cuando el producto tiene variantes", () => {
  const variants = [{ product_id: 1, measure: "10 cm", price: "300.00", stock: 2 }];
  const items = normalizeCartItems([{ id: 1, quantity: 1 }]);
  assert.throws(() => priceCart(items, ...maps([product()], variants)), { status: 400 });
});

test("valida el color contra los colores del producto", () => {
  const p = product({ colors: JSON.stringify([{ name: "Rojo", hex: "#f00" }]) });
  const ok = normalizeCartItems([{ id: 1, quantity: 1, selectedColor: "rojo" }]);
  assert.equal(priceCart(ok, ...maps([p])).lines[0].color, "Rojo");

  const bad = normalizeCartItems([{ id: 1, quantity: 1, selectedColor: "Verde" }]);
  assert.throws(() => priceCart(bad, ...maps([p])), { status: 400 });

  const missing = normalizeCartItems([{ id: 1, quantity: 1, selectedColor: "Único" }]);
  assert.throws(() => priceCart(missing, ...maps([p])), { status: 400 });
});

test("ignora el color en productos sin colores cargados", () => {
  const items = normalizeCartItems([{ id: 1, quantity: 1, selectedColor: "Azul" }]);
  assert.equal(priceCart(items, ...maps([product()])).lines[0].color, null);
});

test("redondea a centavos", () => {
  const items = normalizeCartItems([{ id: 1, quantity: 3 }]);
  const { subtotal } = priceCart(items, ...maps([product({ price: "0.10" })]));
  assert.equal(subtotal, 0.3);
});

test("acepta datos del cliente anidados o planos (formato anterior del carrito)", () => {
  const nested = normalizeCustomer({ customer: { name: "Ana", phone: "343 555-1234" } });
  const flat = normalizeCustomer({ customer_name: "Ana", customer_phone: "343 555-1234" });
  assert.deepEqual(nested, flat);
  assert.equal(flat.name, "Ana");
});

test("valida datos del cliente", () => {
  assert.throws(() => normalizeCustomer({ customer: { phone: "3435551234" } }), { status: 400 });
  assert.throws(() => normalizeCustomer({ customer: { name: "Ana" } }), { status: 400 });
  assert.throws(
    () => normalizeCustomer({ customer: { name: "Ana", phone: "3435551234" } }, { requireEmail: true }),
    { status: 400 },
  );
  assert.throws(
    () => normalizeCustomer({ customer: { name: "Ana", phone: "3435551234", email: "no-es-email" } }),
    { status: 400 },
  );
  assert.throws(
    () => normalizeCustomer({ customer: { name: "x".repeat(46), phone: "3435551234" } }),
    { status: 400 },
  );
});

test("valida el método de entrega y el código postal", () => {
  assert.deepEqual(normalizeDelivery({}), { method: "retiro", postalCode: null });
  assert.throws(() => normalizeDelivery({ delivery: { method: "dron" } }), { status: 400 });
  assert.throws(() => normalizeDelivery({ delivery: { method: "correo" } }), { status: 400 });
  assert.equal(normalizeDelivery({ delivery: { method: "correo", postalCode: "3100" } }).postalCode, "3100");
});
