import { useCart } from "../context/CartContext.jsx";
import { Link } from "react-router-dom";
import { useState } from "react";
import { API_URL } from "../services/api.js";
import { resolveImageUrl } from "../utils/images.js";
import { shopConfig } from "../config/shopConfig.js";
import "../styles/cart.css";

const formatMoney = (n) => Number(n || 0).toLocaleString("es-AR");

// Traduce la respuesta 409 del servidor (stock / productos no disponibles)
// a un mensaje con los nombres del carrito.
const describeUnavailable = (details, cart) => {
  if (!Array.isArray(details) || details.length === 0) return "";
  const nameOf = (id) =>
    cart.find((i) => Number(i.idproducts || i.id) === Number(id))?.name ||
    `Producto #${id}`;
  return details
    .map((d) => {
      const name = nameOf(d.productId);
      const measure = d.measure ? ` (${d.measure})` : "";
      if (d.reason === "stock_insuficiente") {
        return `${name}${measure}: quedan ${d.available ?? 0}`;
      }
      return `${name}${measure}: ya no está disponible`;
    })
    .join(" · ");
};

const postJson = async (path, body) => {
  const res = await fetch(`${API_URL}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  let data = {};
  try {
    data = await res.json();
  } catch {
    // respuesta sin cuerpo JSON
  }
  return { ok: res.ok, status: res.status, data };
};

const Cart = () => {
  const { cart, updateQuantity, removeFromCart, clearCart, totalPrice } =
    useCart();

  const [customerName, setCustomerName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [deliveryMethod, setDeliveryMethod] = useState("retiro");
  const [postalCode, setPostalCode] = useState("");
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [shippingCost, setShippingCost] = useState(0);
  const [shippingInfo, setShippingInfo] = useState(null);
  const [shippingError, setShippingError] = useState("");
  const [calculatingShipping, setCalculatingShipping] = useState(false);
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(null); // "whatsapp" | "mercadopago"
  const [confirmedOrder, setConfirmedOrder] = useState(null);

  if (confirmedOrder) {
    return (
      <main className="cart-empty-container">
        <h2>¡Pedido {confirmedOrder.orderNumber} registrado!</h2>
        <p>
          Te abrimos WhatsApp con el detalle para coordinar el pago y la
          entrega. Si no se abrió,{" "}
          <a href={confirmedOrder.whatsappUrl} target="_blank" rel="noreferrer">
            tocá acá para enviarlo
          </a>
          .
        </p>
        <p>Total: ${formatMoney(confirmedOrder.total)}</p>
        <Link to="/productos" className="btn-return-shop">
          Seguir comprando
        </Link>
      </main>
    );
  }

  if (cart.length === 0) {
    return (
      <main className="cart-empty-container">
        <h2>Tu carrito está vacío</h2>
        <p>Agrega algunos productos al carrito</p>
        <Link to="/productos" className="btn-return-shop">
          Explorar Catálogo
        </Link>
      </main>
    );
  }

  const needsAddress = deliveryMethod === "flete" || deliveryMethod === "correo";

  // Validación previa en el navegador; el servidor vuelve a validar todo.
  const validate = ({ requireEmail }) => {
    if (!customerName.trim()) return "Completá tu nombre.";
    if (!phone.trim()) return "Completá un teléfono de contacto.";
    if (requireEmail && !email.trim()) return "Completá tu email para pagar con Mercado Pago.";
    if (needsAddress && !address.trim()) return "Ingresá la dirección de entrega.";
    if (deliveryMethod === "correo" && !/^\d{4}$/.test(postalCode)) {
      return "Ingresá un código postal de 4 dígitos.";
    }
    return "";
  };

  const buildPayload = () => ({
    customer: {
      name: customerName.trim(),
      email: email.trim(),
      phone: phone.trim(),
      address: address.trim(),
      notes: notes.trim(),
    },
    delivery: {
      method: deliveryMethod,
      postalCode: deliveryMethod === "correo" ? postalCode : null,
    },
    items: cart.map((item) => ({
      idproducts: item.idproducts || item.id,
      quantity: item.quantity,
      selectedMeasure: item.selectedMeasure || null,
      selectedColor: item.selectedColor || null,
    })),
  });

  const errorFromResponse = (status, data) => {
    if (status === 409) {
      const detail = describeUnavailable(data.details, cart);
      return `Algunos productos cambiaron de stock. ${detail}. Ajustá el carrito y volvé a intentar.`;
    }
    if (status === 429) return data.message || "Demasiados intentos. Esperá unos minutos.";
    return data.message || "No pudimos registrar el pedido. Probá de nuevo.";
  };

  const buildWhatsAppMessage = (order) => {
    const deliveryTexts = {
      retiro: "Retiro en taller / local (Gratis)",
      flete: "Cadetería / Flete local (a coordinar)",
      correo: `Envío por correo (CP: ${postalCode})`,
    };
    let msg = `*NUEVO PEDIDO ${order.orderNumber}*\n`;
    msg += `--------------------------------------\n`;
    msg += `*Cliente:* ${customerName.trim()}\n`;
    if (email.trim()) msg += `*Email:* ${email.trim()}\n`;
    msg += `*Teléfono:* ${phone.trim()}\n`;
    msg += `*Entrega:* ${deliveryTexts[deliveryMethod]}\n`;
    if (address.trim()) msg += `*Dirección:* ${address.trim()}\n`;
    if (notes.trim()) msg += `*Notas:* ${notes.trim()}\n`;
    msg += `--------------------------------------\n*DETALLE:*\n`;
    order.lines.forEach((line, index) => {
      const cartItem = cart.find(
        (i) => Number(i.idproducts || i.id) === Number(line.productId),
      );
      const unit = cartItem?.unit_type || "un";
      const extras = [
        line.measure ? `Medida: ${line.measure}` : null,
        line.color ? `Color: ${line.color}` : null,
      ]
        .filter(Boolean)
        .map((t) => ` [${t}]`)
        .join("");
      msg += `${index + 1}. *${line.name}*${extras}\n`;
      msg += `   ↳ ${line.quantity} ${unit} x $${formatMoney(line.unitPrice)} = $${formatMoney(line.lineTotal)}\n`;
    });
    msg += `--------------------------------------\n`;
    if (order.shipping?.cost > 0) {
      msg += `*Envío:* $${formatMoney(order.shipping.cost)}\n`;
    }
    msg += `*TOTAL:* $${formatMoney(order.total)}\n\n`;
    msg += `_¡Hola! Quiero confirmar este pedido para coordinar el pago y la entrega._`;
    return msg;
  };

  const handleSendWhatsApp = async (e) => {
    e.preventDefault();
    setFormError("");
    const problem = validate({ requireEmail: false });
    if (problem) {
      setFormError(problem);
      return;
    }

    // La ventana se abre en el clic (antes de esperar al servidor) para que
    // el navegador no la bloquee como ventana emergente.
    const waWindow = window.open("", "_blank");
    setSubmitting("whatsapp");
    try {
      const { ok, status, data } = await postJson("/orders", buildPayload());
      if (!ok) {
        waWindow?.close();
        setFormError(errorFromResponse(status, data));
        return;
      }
      const whatsappUrl = `https://wa.me/${shopConfig.whatsAppNumber}?text=${encodeURIComponent(
        buildWhatsAppMessage(data),
      )}`;
      if (waWindow) waWindow.location.href = whatsappUrl;
      else window.location.href = whatsappUrl;
      setConfirmedOrder({ ...data, whatsappUrl });
      clearCart();
    } catch (err) {
      console.error(err);
      waWindow?.close();
      setFormError("No pudimos conectarnos con la tienda. Revisá tu conexión y probá de nuevo.");
    } finally {
      setSubmitting(null);
    }
  };

  const handleCalculateShipping = async () => {
    setShippingError("");
    if (!/^\d{4}$/.test(postalCode)) {
      setShippingError("Ingresá un código postal de 4 dígitos.");
      return;
    }
    try {
      setCalculatingShipping(true);
      const res = await fetch(
        `${API_URL}/shipping/calculate?cp=${encodeURIComponent(postalCode)}`,
      );
      const data = await res.json();
      if (res.ok) {
        setShippingCost(Number(data.cost));
        setShippingInfo(data);
      } else {
        setShippingError(data.message || "No pudimos calcular el envío.");
      }
    } catch (error) {
      console.error(error);
      setShippingError("No pudimos calcular el envío. Probá de nuevo.");
    } finally {
      setCalculatingShipping(false);
    }
  };

  const handleDeliveryChange = (method) => {
    setDeliveryMethod(method);
    setShippingError("");
    if (method !== "correo") {
      setShippingCost(0);
      setShippingInfo(null);
    }
  };

  const handlePayWithMercadoPago = async () => {
    setFormError("");
    const problem = validate({ requireEmail: true });
    if (problem) {
      setFormError(problem);
      return;
    }
    setSubmitting("mercadopago");
    try {
      const { ok, status, data } = await postJson(
        "/payments/create-preference",
        buildPayload(),
      );
      if (ok && data.init_point) {
        window.location.href = data.init_point;
        return;
      }
      setFormError(errorFromResponse(status, data));
    } catch (err) {
      console.error("Error conectando con Mercado Pago:", err);
      setFormError("No pudimos conectar con Mercado Pago. Probá de nuevo.");
    } finally {
      setSubmitting(null);
    }
  };

  return (
    <main className="cart-page-container">
      <h1 className="cart-title">Tu Carrito de Compras</h1>

      <div className="cart-grid">
        <section className="cart-items-section">
          <div className="cart-header-row">
            <h2>Productos ({cart.length})</h2>
            <button
              type="button"
              className="btn-clear-cart"
              onClick={clearCart}
            >
              Vaciar carrito
            </button>
          </div>

          <div className="cart-items-list">
            {cart.map((item) => {
              const img = resolveImageUrl(item.image_path);

              return (
                <article key={item.itemKey} className="cart-item-card">
                  <img src={img} alt={item.name} className="cart-item-img" />

                  <div className="cart-item-info">
                    <h3>{item.name}</h3>
                    {item.selectedMeasure && (
                      <span className="cart-item-color">
                        Medida: {item.selectedMeasure}
                      </span>
                    )}
                    {item.selectedColor && item.selectedColor !== "Único" && (
                      <span className="cart-item-color">
                        Color: {item.selectedColor}
                      </span>
                    )}
                    <span className="cart-item-unit-price">
                      ${Number(item.price).toLocaleString("es-AR")} /
                      {item.unit_type || "un"}
                    </span>
                  </div>

                  <div className="cart-item-counter">
                    <button
                      type="button"
                      onClick={() =>
                        updateQuantity(item.itemKey, item.quantity - 1)
                      }
                    >
                      -
                    </button>
                    <span>{item.quantity}</span>
                    <button
                      type="button"
                      onClick={() =>
                        updateQuantity(item.itemKey, item.quantity + 1)
                      }
                      disabled={item.quantity >= item.stock}
                    >
                      +
                    </button>
                  </div>

                  <div className="cart-item-subtotal">
                    $
                    {(Number(item.price) * item.quantity).toLocaleString(
                      "es-AR",
                    )}
                  </div>

                  <button
                    type="button"
                    className="btn-remove-item"
                    onClick={() => removeFromCart(item.itemKey)}
                    title="Eliminar producto"
                  >
                    ✕
                  </button>
                </article>
              );
            })}
          </div>
        </section>

        <section className="cart-checkout-section">
          <h2>Finalizar Pedido</h2>

          <form onSubmit={handleSendWhatsApp} className="checkout-form">
            <div className="checkout-field">
              <label htmlFor="cName">Tu Nombre Completo *</label>
              <input
                id="cName"
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Ej: Laura Gómez"
                required
              />
            </div>

            <div className="checkout-field">
              <label htmlFor="cEmail">
                Correo Electrónico (obligatorio para Mercado Pago)
              </label>
              <input
                id="cEmail"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Ej: laura@ejemplo.com"
              />
            </div>

            <div className="checkout-field">
              <label htmlFor="cPhone">Teléfono / WhatsApp *</label>
              <input
                id="cPhone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Ej: 3435123456"
                required
              />
            </div>

            <div className="checkout-field">
              <label>Forma de Entrega *</label>
              <div className="delivery-options">
                <label
                  className={`radio-pill ${deliveryMethod === "retiro" ? "selected" : ""}`}
                >
                  <input
                    type="radio"
                    name="delivery"
                    value="retiro"
                    checked={deliveryMethod === "retiro"}
                    onChange={() => handleDeliveryChange("retiro")}
                  />
                  Retiro en Taller (Gratis)
                </label>

                <label
                  className={`radio-pill ${deliveryMethod === "flete" ? "selected" : ""}`}
                >
                  <input
                    type="radio"
                    name="delivery"
                    value="flete"
                    checked={deliveryMethod === "flete"}
                    onChange={() => handleDeliveryChange("flete")}
                  />
                  Cadetería / Flete Local
                </label>

                <label
                  className={`radio-pill ${deliveryMethod === "correo" ? "selected" : ""}`}
                >
                  <input
                    type="radio"
                    name="delivery"
                    value="correo"
                    checked={deliveryMethod === "correo"}
                    onChange={() => handleDeliveryChange("correo")}
                  />
                  Correo Argentino
                </label>
              </div>
            </div>

            {deliveryMethod === "correo" && (
              <div className="checkout-field">
                <label htmlFor="cPostal">Código Postal</label>
                <div className="cp-input-group">
                  <input
                    id="cPostal"
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    value={postalCode}
                    onChange={(e) => {
                      setPostalCode(e.target.value.replace(/\D/g, ""));
                      setShippingInfo(null);
                      setShippingCost(0);
                    }}
                    placeholder="Ej: 3150"
                  />
                  <button
                    type="button"
                    className="btn-calc-cp"
                    onClick={handleCalculateShipping}
                    disabled={calculatingShipping}
                  >
                    {calculatingShipping ? "Calculando..." : "Calcular Costo"}
                  </button>
                </div>
                {shippingError && (
                  <p className="checkout-error" role="alert">
                    {shippingError}
                  </p>
                )}
                {shippingInfo && (
                  <div className="shipping-badge-info">
                    <span>🚚 {shippingInfo.name}</span>
                    <strong>
                      ${Number(shippingInfo.cost).toLocaleString("es-AR")}
                    </strong>
                    <small>({shippingInfo.estimated_days})</small>
                  </div>
                )}
              </div>
            )}

            {(deliveryMethod === "flete" || deliveryMethod === "correo") && (
              <div className="checkout-field">
                <label htmlFor="cAddress">Dirección de entrega *</label>
                <input
                  id="cAddress"
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Calle, número, piso/depto y localidad"
                  required
                />
              </div>
            )}

            <div className="checkout-field">
              <label htmlFor="cNotes">Aclaraciones adicionales</label>
              <textarea
                id="cNotes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Preferencias de horario, dudas de grosor, etc."
                rows="2"
              />
            </div>

            <div className="checkout-summary-box">
              <div className="summary-row">
                <span>Subtotal productos:</span>
                <span>${formatMoney(totalPrice)}</span>
              </div>
              {deliveryMethod === "correo" && (
                <div className="summary-row">
                  <span>Costo de envío:</span>
                  <span>
                    {shippingInfo
                      ? `$${formatMoney(shippingCost)}`
                      : "Calculalo con tu código postal"}
                  </span>
                </div>
              )}
              <div className="summary-row total">
                <span>Total Estimado:</span>
                <span>
                  ${formatMoney(totalPrice + shippingCost)}
                </span>
              </div>
              <small className="summary-hint">
                - El envío se abona o coordina directamente por WhatsApp según
                destino.
              </small>
            </div>

            {formError && (
              <p className="checkout-error" role="alert">
                {formError}
              </p>
            )}

            <button
              type="submit"
              className="btn-submit-order"
              disabled={submitting !== null}
            >
              {submitting === "whatsapp"
                ? "Registrando pedido..."
                : "Enviar Pedido por WhatsApp 📲"}
            </button>
            <div className="checkout-buttons-group">
              <button
                type="button"
                className="btn-mp-checkout"
                onClick={handlePayWithMercadoPago}
                disabled={submitting !== null}
              >
                {submitting === "mercadopago"
                  ? "Generando link de pago..."
                  : "Pagar con Mercado Pago 💳"}
              </button>
            </div>
          </form>
        </section>
      </div>
    </main>
  );
};

export default Cart;
