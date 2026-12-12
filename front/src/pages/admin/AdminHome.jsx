import { useEffect, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";
import { adminFetch, formatMoney } from "../../services/adminApi.js";
import { resolveImageUrl } from "../../utils/images.js";
import { Loader } from "../../components/Loader.jsx";
import { whatsAppLink } from "../../config/shopConfig.js";
import "../../styles/adminHome.css";

const greeting = () => {
  const h = new Date().getHours();
  if (h < 13) return "Buen día";
  if (h < 20) return "Buenas tardes";
  return "Buenas noches";
};

const timeAgo = (date) => {
  const minutes = Math.round((Date.now() - new Date(date).getTime()) / 60000);
  if (minutes < 60) return `hace ${Math.max(1, minutes)} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `hace ${hours} h`;
  const days = Math.round(hours / 24);
  return days === 1 ? "ayer" : `hace ${days} días`;
};

const monthName = new Date().toLocaleDateString("es-AR", { month: "long" });

export const AdminHome = () => {
  const { token, user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [stockEdits, setStockEdits] = useState({});
  const [savingId, setSavingId] = useState(null);

  const load = useCallback(async () => {
    try {
      setError("");
      setData(await adminFetch("/admin/summary", { token }));
    } catch (err) {
      setError(err.message);
    }
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  const saveStock = async (product) => {
    const value = Number(stockEdits[product.idproducts]);
    if (!Number.isInteger(value) || value < 0) return;
    setSavingId(product.idproducts);
    try {
      await adminFetch(`/products/${product.idproducts}/stock`, {
        token,
        method: "PATCH",
        body: { stock: value },
      });
      setStockEdits((prev) => {
        const next = { ...prev };
        delete next[product.idproducts];
        return next;
      });
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingId(null);
    }
  };

  if (!data && !error) return <Loader message="Preparando tu resumen..." />;

  const firstName = (user?.name || "").split(" ")[0];

  return (
    <div className="home-wrap">
      <header className="home-header">
        <div>
          <h2>
            {greeting()}
            {firstName ? `, ${firstName}` : ""}
          </h2>
          <p>Esto es lo que pasa hoy en la tienda.</p>
        </div>
        <button type="button" className="home-refresh" onClick={load}>
          ↻ Actualizar
        </button>
      </header>

      {error && (
        <div className="home-alert" role="alert">
          {error}
        </div>
      )}

      {data && (
        <>
          <section className="home-stats" aria-label="Resumen del mes">
            <Link to="/admin/orders?estado=pendiente" className="stat-card attention">
              <span className="stat-label">Pedidos por confirmar</span>
              <strong className="stat-value">{data.pendingTotal}</strong>
              <span className="stat-hint">
                {data.pendingTotal === 0 ? "Todo al día" : "Tocá para verlos"}
              </span>
            </Link>
            <div className="stat-card">
              <span className="stat-label">Vendido en {monthName}</span>
              <strong className="stat-value">{formatMoney(data.month.soldAmount)}</strong>
              <span className="stat-hint">
                {data.month.soldCount} {data.month.soldCount === 1 ? "pedido" : "pedidos"} completados
                {data.month.previousSoldAmount > 0 &&
                  ` · mes anterior ${formatMoney(data.month.previousSoldAmount)}`}
              </span>
            </div>
            <Link to="/admin/productos?filtro=stock-bajo" className="stat-card">
              <span className="stat-label">Para reponer</span>
              <strong className="stat-value">
                {data.catalog.out_of_stock + data.catalog.low_stock}
              </strong>
              <span className="stat-hint">
                {data.catalog.out_of_stock} sin stock · {data.catalog.low_stock} con poco
              </span>
            </Link>
            <Link to="/admin/productos" className="stat-card">
              <span className="stat-label">Productos en la tienda</span>
              <strong className="stat-value">{data.catalog.active}</strong>
              <span className="stat-hint">
                {data.catalog.paused} pausados
                {data.catalog.without_image > 0 && ` · ${data.catalog.without_image} sin foto`}
              </span>
            </Link>
          </section>

          <div className="home-grid">
            <section className="home-card">
              <div className="home-card-head">
                <h3>Pedidos por confirmar</h3>
                <Link to="/admin/orders?estado=pendiente">Ver todos</Link>
              </div>
              {data.pendingOrders.length === 0 ? (
                <p className="home-empty">
                  No hay pedidos esperando. Cuando entre uno nuevo lo vas a ver acá.
                </p>
              ) : (
                <ul className="pending-list">
                  {data.pendingOrders.map((o) => (
                    <li key={o.idorders}>
                      <div>
                        <strong>{o.customer_name}</strong>
                        <span>
                          {o.order_number} · {timeAgo(o.created_at)} ·{" "}
                          {o.payment_method === "mercadopago" ? "Mercado Pago" : "WhatsApp"}
                        </span>
                      </div>
                      <div className="pending-right">
                        <strong>{formatMoney(o.total_amount)}</strong>
                        {o.customer_phone && (
                          <a
                            href={whatsAppLink(o.customer_phone)}
                            target="_blank"
                            rel="noreferrer"
                            className="wa-link"
                          >
                            Escribirle
                          </a>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="home-card">
              <div className="home-card-head">
                <h3>Para reponer</h3>
                <Link to="/admin/productos?filtro=stock-bajo">Ver en productos</Link>
              </div>
              {data.lowStock.length === 0 ? (
                <p className="home-empty">Todo el stock está por encima del mínimo. 👌</p>
              ) : (
                <ul className="stock-list">
                  {data.lowStock.slice(0, 12).map((p) => {
                    const editing = stockEdits[p.idproducts] !== undefined;
                    return (
                      <li key={p.idproducts}>
                        <img src={resolveImageUrl(p.image_path)} alt="" loading="lazy" />
                        <div className="stock-name">
                          <strong>{p.name}</strong>
                          <span className={p.stock <= 0 ? "tag-out" : "tag-low"}>
                            {p.stock <= 0 ? "Sin stock" : `Quedan ${p.stock}`} · mínimo {p.min_stock}
                          </span>
                        </div>
                        <form
                          className="stock-quick"
                          onSubmit={(e) => {
                            e.preventDefault();
                            saveStock(p);
                          }}
                        >
                          <label className="sr-only" htmlFor={`stock-${p.idproducts}`}>
                            Nuevo stock de {p.name}
                          </label>
                          <input
                            id={`stock-${p.idproducts}`}
                            type="number"
                            inputMode="numeric"
                            min="0"
                            placeholder={String(p.stock)}
                            value={stockEdits[p.idproducts] ?? ""}
                            onChange={(e) =>
                              setStockEdits((prev) => ({ ...prev, [p.idproducts]: e.target.value }))
                            }
                          />
                          <button type="submit" disabled={!editing || savingId === p.idproducts}>
                            {savingId === p.idproducts ? "..." : "Guardar"}
                          </button>
                        </form>
                      </li>
                    );
                  })}
                </ul>
              )}
              {data.lowStock.length > 12 && (
                <p className="home-more">y {data.lowStock.length - 12} productos más.</p>
              )}
            </section>
          </div>

          <section className="home-card home-shortcuts">
            <h3>Accesos rápidos</h3>
            <div className="shortcut-row">
              <Link to="/admin/productos" className="shortcut">
                ➕ Cargar producto
              </Link>
              <Link to="/admin/precios" className="shortcut">
                📈 Actualizar precios
              </Link>
              <Link to="/admin/orders" className="shortcut">
                📋 Ver pedidos
              </Link>
              <a href="/" target="_blank" rel="noreferrer" className="shortcut">
                🛍️ Ver la tienda
              </a>
            </div>
          </section>

          {data.topProducts.length > 0 && (
            <section className="home-card">
              <h3>Lo más vendido (últimos 30 días)</h3>
              <ol className="top-list">
                {data.topProducts.map((t) => (
                  <li key={t.idproducts}>
                    <span>{t.name}</span>
                    <span>
                      {t.units} u. · {formatMoney(t.amount)}
                    </span>
                  </li>
                ))}
              </ol>
            </section>
          )}
        </>
      )}
    </div>
  );
};
