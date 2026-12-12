// Pruebas de punta a punta contra una base MySQL/MariaDB de PRUEBA.
// Se ejecutan solo con E2E=1 y modifican datos: nunca apuntar a producción.
//   E2E=1 DB_HOST=127.0.0.1 DB_PORT=3307 DB_USER=app DB_PASS=app DB_NAME=nudo \
//   DB_SSL=false JWT_SECRET=test node --test tests/
const test = require("node:test");
const assert = require("node:assert/strict");

const enabled = process.env.E2E === "1";
if (enabled && /aivencloud|render|prod/i.test(`${process.env.DB_HOST} ${process.env.DB_NAME}`)) {
  throw new Error("Las pruebas E2E no se ejecutan contra una base de producción");
}

test("API de punta a punta", { skip: !enabled && "definí E2E=1 para ejecutarlas" }, async (t) => {
  const bcrypt = require("bcryptjs");
  const app = require("../server.js");
  const pool = require("../config/db.js");

  const server = app.listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;
  const api = async (path, { method = "GET", body, token, headers = {} } = {}) => {
    const isForm = body instanceof FormData;
    const res = await fetch(base + path, {
      method,
      headers: {
        ...(body && !isForm ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
      body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
    });
    const text = await res.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
    return { status: res.status, data };
  };
  const stockOf = async (id) =>
    (await pool.query("SELECT stock FROM products WHERE idproducts = ?", [id]))[0][0].stock;

  const email = `e2e-${Date.now()}@test.local`;
  await pool.query("INSERT INTO users (name, email, password, role) VALUES ('E2E', ?, ?, 'admin')", [
    email,
    await bcrypt.hash("clave-de-prueba-123", 10),
  ]);
  let token;
  let createdProductId;

  t.after(async () => {
    await pool.query("DELETE FROM users WHERE email = ?", [email]);
    server.close();
    await pool.end();
  });

  await t.test("el registro de administradores ya no es público", async () => {
    const r = await api("/auth/register", {
      method: "POST",
      body: { name: "Intruso", email: "intruso@x.com", password: "1234567890" },
    });
    assert.equal(r.status, 401);
  });

  await t.test("login", async () => {
    assert.equal((await api("/auth/login", { method: "POST", body: { email, password: "mal" } })).status, 401);
    assert.equal((await api("/auth/login", { method: "POST", body: {} })).status, 400);
    const r = await api("/auth/login", { method: "POST", body: { email, password: "clave-de-prueba-123" } });
    assert.equal(r.status, 200);
    token = r.data.token;
    assert.ok(token);
    const v = await api("/auth/verify", { token });
    assert.equal(v.data.user.email, email);
  });

  await t.test("la cookie sola ya no autentica", async () => {
    const r = await api("/orders", { headers: { Cookie: `puntoytrama=${token}` } });
    assert.equal(r.status, 401);
  });

  await t.test("un admin puede crear otro admin", async () => {
    const other = `e2e-otro-${Date.now()}@test.local`;
    const r = await api("/auth/register", {
      method: "POST",
      token,
      body: { name: "Otro", email: other, password: "otra-clave-larga" },
    });
    assert.equal(r.status, 201);
    await pool.query("DELETE FROM users WHERE email = ?", [other]);
  });

  await t.test("la tienda no expone productos pausados; el panel sí", async () => {
    await pool.query("UPDATE products SET is_active = 0 WHERE idproducts = 17");
    const pub = await api("/products");
    assert.equal(pub.status, 200);
    assert.ok(!pub.data.some((p) => p.idproducts === 17));
    assert.equal((await api("/products/17")).status, 404);
    assert.equal((await api("/products/admin")).status, 401);
    const adm = await api("/products/admin", { token });
    assert.ok(adm.data.some((p) => p.idproducts === 17));
    assert.equal((await api("/products/17", { token })).status, 200);
    await pool.query("UPDATE products SET is_active = 1 WHERE idproducts = 17");
  });

  await t.test("cálculo de envío por query string", async () => {
    const er = await api("/shipping/calculate?cp=3100");
    assert.equal(er.status, 200);
    assert.equal(er.data.name, "Entre Ríos (Local / Cercano)");
    const fb = await api("/shipping/calculate?cp=9400");
    assert.equal(fb.status, 200);
    assert.equal(fb.data.fallback, true);
    assert.equal((await api("/shipping/calculate?cp=12")).status, 400);
  });

  let orderId;
  await t.test("pedido WhatsApp: precio del servidor, datos del cliente y stock", async () => {
    // Producto 18: $100, stock 20.
    const before = await stockOf(18);
    const r = await api("/orders", {
      method: "POST",
      body: {
        customer_name: "Ana Pérez",
        customer_phone: "343 555-1234",
        customer_address: "San Martín 100",
        total_price: 1,
        payment_method: "whatsapp",
        items: [{ idproducts: 18, quantity: 3, price: 1 }],
        delivery: { method: "correo", postalCode: "3100" },
      },
    });
    assert.equal(r.status, 201, JSON.stringify(r.data));
    assert.equal(r.data.subtotal, 300);
    assert.equal(r.data.shipping.cost, 3500);
    assert.equal(r.data.total, 3800);
    assert.match(r.data.orderNumber, /^ORD-\d{6}$/);
    orderId = r.data.orderId;

    const detail = await api(`/orders/${orderId}`, { token });
    assert.equal(detail.data.customer_name, "Ana Pérez");
    assert.equal(detail.data.customer_phone, "343 555-1234");
    assert.match(detail.data.customer_address, /San Martín 100 \(CP: 3100\)/);
    assert.equal(Number(detail.data.total_amount), 3800);
    assert.equal(Number(detail.data.items[0].price_at_purchase), 100);
    assert.equal(await stockOf(18), before - 3);
  });

  await t.test("sin stock suficiente no se crea el pedido", async () => {
    const before = await stockOf(16); // stock 1
    const [[{ n: ordersBefore }]] = await pool.query("SELECT COUNT(*) AS n FROM orders");
    const r = await api("/orders", {
      method: "POST",
      body: { customer: { name: "Ana", phone: "3435551234" }, items: [{ id: 16, quantity: 5 }] },
    });
    assert.equal(r.status, 409);
    assert.equal(r.data.details[0].reason, "stock_insuficiente");
    assert.equal(await stockOf(16), before);
    const [[{ n: ordersAfter }]] = await pool.query("SELECT COUNT(*) AS n FROM orders");
    assert.equal(ordersAfter, ordersBefore);
  });

  await t.test("cancelar devuelve stock y reactivar lo vuelve a descontar", async () => {
    const before = await stockOf(18);
    assert.equal((await api(`/orders/${orderId}/status`, { method: "PUT", token, body: { status: "cancelado" } })).status, 200);
    assert.equal(await stockOf(18), before + 3);
    // Repetir el mismo estado no vuelve a sumar.
    await api(`/orders/${orderId}/status`, { method: "PUT", token, body: { status: "cancelado" } });
    assert.equal(await stockOf(18), before + 3);
    await api(`/orders/${orderId}/status`, { method: "PUT", token, body: { status: "pendiente" } });
    assert.equal(await stockOf(18), before);
  });

  await t.test("validaciones de pedidos", async () => {
    const bad = await api(`/orders/${orderId}/status`, { method: "PUT", token, body: { status: "robado" } });
    assert.equal(bad.status, 400);
    assert.equal((await api("/orders/abc", { token })).status, 400);
    assert.equal((await api("/orders/999999", { token })).status, 404);
    assert.equal((await api("/orders")).status, 401);
    const noName = await api("/orders", { method: "POST", body: { items: [{ id: 18, quantity: 1 }] } });
    assert.equal(noName.status, 400);
  });

  await t.test("producto con medidas: alta, pedido por medida y baja", async () => {
    const form = new FormData();
    form.append("name", "Cierre nylon E2E");
    form.append("price", "");
    form.append("subcategory_id", "32");
    form.append("unit_type", "unidad");
    form.append(
      "variants",
      JSON.stringify([
        { measure: "10 cm", price: 300, stock: 4 },
        { measure: "20 cm", price: 500, stock: 2 },
      ]),
    );
    const created = await api("/products", { method: "POST", token, body: form });
    assert.equal(created.status, 201, JSON.stringify(created.data));
    createdProductId = created.data.id;

    const p = await api(`/products/${createdProductId}`);
    assert.equal(Number(p.data.price), 300);
    assert.equal(p.data.stock, 6);
    assert.equal(p.data.variants.length, 2);

    const noMeasure = await api("/orders", {
      method: "POST",
      body: { customer: { name: "Ana", phone: "3435551234" }, items: [{ id: createdProductId, quantity: 1 }] },
    });
    assert.equal(noMeasure.status, 400);

    const order = await api("/orders", {
      method: "POST",
      body: {
        customer: { name: "Ana", phone: "3435551234" },
        items: [{ id: createdProductId, quantity: 2, selectedMeasure: "20 cm", price: 1 }],
      },
    });
    assert.equal(order.status, 201, JSON.stringify(order.data));
    assert.equal(order.data.total, 1000);
    const [[variant]] = await pool.query(
      "SELECT stock FROM product_variants WHERE product_id = ? AND measure = '20 cm'",
      [createdProductId],
    );
    assert.equal(variant.stock, 0);
    assert.equal(await stockOf(createdProductId), 4);

    const del = await api(`/products/${createdProductId}`, { method: "DELETE", token });
    assert.equal(del.data.archived, true);
  });

  await t.test("slugs nuevos conservan tildes", async () => {
    const r = await api("/categories", { method: "POST", token, body: { name: `Categoría Ñandú ${Date.now()}` } });
    assert.equal(r.status, 201);
    assert.match(r.data.data.slug, /^categoria-nandu-\d+$/);
    const dup = await api("/categories", { method: "POST", token, body: { name: r.data.data.name } });
    assert.equal(dup.status, 409);
    await pool.query("DELETE FROM categories WHERE idcategories = ?", [r.data.data.idcategories]);
  });

  await t.test("webhook acepta POST y no falla sin datos", async () => {
    assert.equal((await api("/payments/webhook", { method: "POST", body: { type: "test" } })).status, 200);
  });

  await t.test("Mercado Pago sin credenciales responde 503 sin crear pedido", async () => {
    if (process.env.MP_ACCESS_TOKEN) return;
    const r = await api("/payments/create-preference", {
      method: "POST",
      body: { customer: { name: "Ana", phone: "3435551234", email: "a@b.com" }, items: [{ id: 18, quantity: 1 }] },
    });
    assert.equal(r.status, 503);
  });

  await t.test("errores sin detalles internos y 404 en JSON", async () => {
    const r = await api("/no-existe");
    assert.equal(r.status, 404);
    assert.equal(r.data.message, "Ruta no encontrada");
    const badJson = await fetch(`${base}/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{no es json",
    });
    assert.equal(badJson.status, 400);
  });

  await t.test("inicio del panel: resumen con pendientes y stock bajo", async () => {
    assert.equal((await api("/admin/summary")).status, 401);
    const r = await api("/admin/summary", { token });
    assert.equal(r.status, 200);
    assert.ok(r.data.pendingTotal >= 1);
    assert.ok(r.data.pendingOrders.every((o) => o.idorders));
    assert.ok(r.data.lowStock.some((p) => p.idproducts === 16)); // stock 1, mínimo 5
    assert.equal(typeof r.data.month.soldAmount, "number");
    const c = await api("/admin/pending-count", { token });
    assert.equal(c.data.pending, r.data.pendingTotal);
  });

  await t.test("aumento de precios: vista previa no cambia nada; aplicar sí, con redondeo exacto", async () => {
    // Subcategoría 32 (cierres nylon): precios 300..600.
    const before = (await pool.query("SELECT idproducts, price FROM products WHERE subcategory_id = 32 AND is_active = 1"))[0];
    const prev = await api("/admin/prices/preview", {
      method: "POST", token, body: { percent: 10, roundTo: 50, scope: "subcategory", id: 32 },
    });
    assert.equal(prev.status, 200);
    assert.equal(prev.data.count, before.length);
    const s300 = prev.data.sample.find((x) => x.price === 300);
    assert.equal(s300.newPrice, 350); // 330 redondeado hacia arriba a 50
    const still = (await pool.query("SELECT price FROM products WHERE idproducts = ?", [before[0].idproducts]))[0][0];
    assert.equal(Number(still.price), Number(before[0].price));

    const applied = await api("/admin/prices/apply", {
      method: "POST", token, body: { percent: 10, roundTo: 1, scope: "subcategory", id: 32 },
    });
    assert.equal(applied.status, 200);
    for (const row of before) {
      const [[now]] = await pool.query("SELECT price FROM products WHERE idproducts = ?", [row.idproducts]);
      // 10% exacto, sin errores de coma flotante (500 -> 550, no 551).
      assert.equal(Number(now.price), Math.ceil(Number(row.price) * 1.1 - 1e-9));
    }
    // Volver a los precios originales.
    for (const row of before) {
      await pool.query("UPDATE products SET price = ? WHERE idproducts = ?", [row.price, row.idproducts]);
    }
    assert.equal((await api("/admin/prices/apply", { method: "POST", token, body: { percent: 0 } })).status, 400);
  });

  await t.test("aumento de precios ajusta medidas y el precio 'desde'", async () => {
    const [snapProducts] = await pool.query("SELECT idproducts, price FROM products WHERE subcategory_id = 32");
    const [snapVariants] = await pool.query(
      "SELECT v.idvariant, v.price FROM product_variants v JOIN products p ON p.idproducts = v.product_id WHERE p.subcategory_id = 32");
    const [[v]] = await pool.query(
      "SELECT MIN(price) AS minp FROM product_variants WHERE product_id = ?", [createdProductId]);
    await pool.query("UPDATE products SET is_active = 1 WHERE idproducts = ?", [createdProductId]);
    const r = await api("/admin/prices/apply", {
      method: "POST", token, body: { percent: 20, roundTo: 10, scope: "subcategory", id: 32 },
    });
    assert.equal(r.status, 200);
    assert.ok(r.data.variants >= 2);
    const [[p]] = await pool.query("SELECT price FROM products WHERE idproducts = ?", [createdProductId]);
    assert.equal(Number(p.price), Math.ceil((Number(v.minp) * 1.2) / 10) * 10);
    await pool.query("UPDATE products SET is_active = 0 WHERE idproducts = ?", [createdProductId]);
    // Dejar los precios como estaban.
    for (const r of snapProducts) await pool.query("UPDATE products SET price = ? WHERE idproducts = ?", [r.price, r.idproducts]);
    for (const r of snapVariants) await pool.query("UPDATE product_variants SET price = ? WHERE idvariant = ?", [r.price, r.idvariant]);
  });

  await t.test("ajuste rápido de stock", async () => {
    const original = await stockOf(19);
    assert.equal((await api("/products/19/stock", { method: "PATCH", token, body: { stock: 42 } })).status, 200);
    assert.equal(await stockOf(19), 42);
    assert.equal((await api("/products/19/stock", { method: "PATCH", token, body: { stock: -1 } })).status, 400);
    assert.equal((await api(`/products/${createdProductId}/stock`, { method: "PATCH", token, body: { stock: 3 } })).status, 400);
    assert.equal((await api("/products/19/stock", { method: "PATCH", body: { stock: 1 } })).status, 401);
    await pool.query("UPDATE products SET stock = ? WHERE idproducts = ?", [original, 19]);
  });

  await t.test("ocultar una categoría oculta sus productos en la tienda", async () => {
    // Categoría 24 (Abrojos) contiene los productos 16-19.
    const list = await api("/categories/admin", { token });
    const abrojos = list.data.find((c) => c.idcategories === 24);
    assert.ok(abrojos.products >= 4);
    assert.equal((await api("/categories/24", { method: "PUT", token, body: { is_active: 0 } })).status, 200);
    const pub = await api("/products");
    assert.ok(!pub.data.some((p) => p.idproducts === 18));
    assert.equal((await api("/products/18")).status, 404);
    assert.ok(!(await api("/categories")).data.some((c) => c.idcategories === 24));
    assert.ok(!(await api("/subcategories")).data.some((s) => s.category_id === 24));
    await api("/categories/24", { method: "PUT", token, body: { is_active: 1 } });
    assert.ok((await api("/products")).data.some((p) => p.idproducts === 18));
  });

  await t.test("renombrar categoría y subcategoría", async () => {
    const r = await api("/categories/24", { method: "PUT", token, body: { name: "Abrojos y velcro" } });
    assert.equal(r.data.data.slug, "abrojos-y-velcro");
    await api("/categories/24", { method: "PUT", token, body: { name: "Abrojos" } });
    const sub = await api("/subcategories/3", { method: "PUT", token, body: { name: "Para coser a máquina" } });
    assert.equal(sub.status, 200);
    assert.equal(sub.data.data.slug, "para-coser-a-maquina");
    const dup = await api("/subcategories/3", { method: "PUT", token, body: { name: "Autoadhesivos" } });
    assert.equal(dup.status, 400);
    await api("/subcategories/3", { method: "PUT", token, body: { name: "Para coser" } });
    assert.equal((await api("/categories/9999", { method: "PUT", token, body: { is_active: 0 } })).status, 404);
    assert.equal((await api("/categories/24", { method: "PUT", body: { is_active: 0 } })).status, 401);
  });

  await t.test("límite de intentos de login", async () => {
    let last;
    for (let i = 0; i < 11; i++) {
      last = await api("/auth/login", { method: "POST", body: { email, password: "mal" } });
    }
    assert.equal(last.status, 429);
  });
});
