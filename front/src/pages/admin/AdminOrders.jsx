import { useState, useEffect, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { Loader } from "../../components/Loader.jsx";
import "../../styles/admin.css";
import { API_URL } from "../../services/api.js";
import { useAuth } from "../../context/AuthContext.jsx";

export const AdminOrders = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [modalLoading, setModalLoading] = useState(false);
  const [error, setError] = useState(null);
  const [message, setMessage] = useState(null);
  const [searchParams] = useSearchParams();
  const [statusFilter, setStatusFilter] = useState(searchParams.get("estado") || "todos");
  const [search, setSearch] = useState("");

  const counts = useMemo(() => {
    const c = { todos: orders.length, pendiente: 0, completado: 0, cancelado: 0 };
    for (const o of orders) if (c[o.status] !== undefined) c[o.status] += 1;
    return c;
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const term = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== "todos" && o.status !== statusFilter) return false;
      if (!term) return true;
      return [o.customer_name, o.customer_phone, o.order_number, o.customer_address]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(term));
    });
  }, [orders, statusFilter, search]);

  const { token } = useAuth();

  const loadOrders = async () => {
    try {
      setLoading(true);

      const headers = token ? { Authorization: `Bearer ${token}` } : {};

      const res = await fetch(`${API_URL}/orders`, {
        headers,
        credentials: "include",
      });
      if (res.ok) {
        const data = await res.json();
        setOrders(data);
      }
    } catch (error) {
      console.error(error);
      setError("Error al cargar los pedidos");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, []);

  useEffect(() => {
    if (message) {
      const timer = setTimeout(() => setMessage(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [message]);

  useEffect(() => {
    if (error) {
      const timer = setTimeout(() => setError(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [error]);

  const handleStatusChange = async (orderId, newStatus) => {
    try {
      const headers = {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      };

      const res = await fetch(`${API_URL}/orders/${orderId}/status`, {
        method: "PUT",
        headers,
        credentials: "include",
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.ok) {
        setOrders((prev) =>
          prev.map((o) =>
            (o.idorders || o.id) === orderId ? { ...o, status: newStatus } : o,
          ),
        );
        if (
          selectedOrder &&
          (selectedOrder.idorders || selectedOrder.id) === orderId
        ) {
          setSelectedOrder((prev) => ({ ...prev, status: newStatus }));
        }
        window.dispatchEvent(new Event("orders-changed"));
        setMessage("Estado del pedido actualizado");
      } else {
        setError("No se pudo actualizar el estado del pedido");
      }
    } catch (error) {
      console.error(error);
      setError("Error de conexión al actualizar el pedido");
    }
  };

  const openDetail = async (orderId) => {
    try {
      setModalLoading(true);
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      const res = await fetch(`${API_URL}/orders/${orderId}`, {
        headers,
        credentials: "include",
      });
      if (res.ok) {
        const data = await res.json();
        setSelectedOrder(data);
      } else {
        setError("No se pudo cargar el detalle del pedido");
      }
    } catch (error) {
      console.error(error);
      setError("Error al obtener el detalle del pedido");
    } finally {
      setModalLoading(false);
    }
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return "Reciente";
    const d = new Date(dateStr);
    return isNaN(d.getTime())
      ? "Reciente"
      : d.toLocaleDateString("es-AR", {
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        });
  };

  return (
    <div className="admin-orders-container">
      {message && (
        <div
          className="admin-alert success"
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <span>{message}</span>
          <button
            type="button"
            onClick={() => setMessage(null)}
            style={{
              background: "transparent",
              border: "none",
              fontWeight: "700",
              cursor: "pointer",
              color: "inherit",
            }}
          >
            ✕
          </button>
        </div>
      )}

      {error && (
        <div
          className="admin-alert danger"
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <span>{typeof error === "string" ? error : error.message}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            style={{
              background: "transparent",
              border: "none",
              fontWeight: "700",
              cursor: "pointer",
              color: "inherit",
            }}
          >
            ✕
          </button>
        </div>
      )}

      <div className="orders-header">
        <h2>Gestión de Pedidos</h2>
        <button className="btn-refresh-sm" onClick={loadOrders}>
          Actualizar
        </button>
      </div>

      <div className="orders-filters">
        <div className="orders-status-pills" role="tablist" aria-label="Filtrar por estado">
          {[
            ["todos", "Todos"],
            ["pendiente", "Por confirmar"],
            ["completado", "Completados"],
            ["cancelado", "Cancelados"],
          ].map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={statusFilter === value}
              className={`status-pill ${statusFilter === value ? "active" : ""}`}
              onClick={() => setStatusFilter(value)}
            >
              {label} <span>{counts[value]}</span>
            </button>
          ))}
        </div>
        <input
          type="search"
          className="orders-search"
          placeholder="Buscar por nombre, teléfono o número de pedido"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {loading ? (
        <Loader message="Cargando pedidos..." />
      ) : orders.length === 0 ? (
        <p className="empty-msg">
          Todavía no hay pedidos. Cuando un cliente compre por WhatsApp o Mercado Pago, va a aparecer acá.
        </p>
      ) : filteredOrders.length === 0 ? (
        <p className="empty-msg">No hay pedidos con ese filtro.</p>
      ) : (
        <div className="table-responsive">
          <table className="orders-table">
            <thead>
              <tr>
                <th>Nº de orden</th>
                <th>Fecha</th>
                <th>Cliente</th>
                <th>Contacto y entrega</th>
                <th>Total</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {filteredOrders.map((o) => {
                const id = o.idorders || o.id;
                return (
                  <tr key={id}>
                    <td>
                      <strong>#{id}</strong>
                    </td>
                    <td>{formatDate(o.created_at)}</td>
                    <td>{o.customer_name}</td>
                    <td>
                      <div>📞 {o.customer_phone || "Sin teléfono"}</div>
                      <div>📍 {o.customer_address || "Sin dirección"}</div>
                      <div>📝 {o.customer_notes || "Sin notas"}</div>
                    </td>
                    <td>
                      <strong>
                        ${Number(o.total_amount || 0).toLocaleString("es-AR")}
                      </strong>
                    </td>
                    <td>
                      <select
                        value={o.status}
                        onChange={(e) => handleStatusChange(id, e.target.value)}
                        className={`status-select status-${o.status}`}
                      >
                        <option value="pendiente">Pendiente ⏳</option>
                        <option value="completado">Completado ✅</option>
                        <option value="cancelado">Cancelado ❌</option>
                      </select>
                    </td>
                    <td>
                      <button
                        className="btn-view"
                        onClick={() => openDetail(id)}
                        disabled={modalLoading}
                      >
                        Ver detalle 🔍
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {selectedOrder && (
        <div className="modal-overlay" onClick={() => setSelectedOrder(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>
                Detalle del Pedido #{selectedOrder.idorders || selectedOrder.id}
              </h3>
              <button
                className="btn-close"
                onClick={() => setSelectedOrder(null)}
              >
                ✕
              </button>
            </div>

            <div className="order-summary-meta">
              <p>
                <strong>Fecha:</strong> {formatDate(selectedOrder.created_at)}
              </p>
              <p>
                <strong>Cliente:</strong> {selectedOrder.customer_name}
              </p>
              <p>
                <strong>Teléfono:</strong>{" "}
                {selectedOrder.customer_phone || "Sin teléfono"}
              </p>
              <p>
                <strong>Dirección:</strong>{" "}
                {selectedOrder.customer_address || "Sin dirección"}
              </p>
              <p>
                <strong>Notas del cliente:</strong>{" "}
                {selectedOrder.customer_notes || "Sin notas"}
              </p>
              <p>
                <strong>Medio de pago:</strong>{" "}
                {selectedOrder.payment_method === "mercadopago"
                  ? "Mercado Pago 💳"
                  : "WhatsApp / Efectivo 📲"}
              </p>
              <p>
                <strong>Estado:</strong> {selectedOrder.status?.toUpperCase()}
              </p>
              <p>
                <strong>Total:</strong> $
                {Number(selectedOrder.total_amount || 0).toLocaleString(
                  "es-AR",
                )}
              </p>
            </div>

            <h4>Productos del pedido:</h4>
            <div className="order-items-list">
              {selectedOrder.items?.map((item) => (
                <div
                  key={item.idorder_items || item.id}
                  className="order-item-row"
                >
                  <div>
                    <p className="item-name">
                      {item.name}
                      {(item.selected_measure || item.selected_color) && (
                        <span
                          style={{
                            display: "inline-flex",
                            gap: "0.4rem",
                            marginLeft: "0.5rem",
                            fontSize: "0.82rem",
                            fontWeight: "600",
                            color: "#a0604a",
                            flexWrap: "wrap",
                          }}
                        >
                          {item.selected_measure && (
                            <span
                              style={{
                                background: "#f3e5dc",
                                padding: "2px 8px",
                                borderRadius: "999px",
                              }}
                            >
                              Medida: {item.selected_measure}
                            </span>
                          )}
                          {item.selected_color && (
                            <span
                              style={{
                                background: "#f3e5dc",
                                padding: "2px 8px",
                                borderRadius: "999px",
                              }}
                            >
                              Color: {item.selected_color}
                            </span>
                          )}
                        </span>
                      )}
                    </p>
                    <span className="item-qty">
                      Cantidad: {item.quantity} x $
                      {Number(item.price_at_purchase).toLocaleString("es-AR")}
                    </span>
                  </div>
                  <strong>
                    $
                    {(
                      item.quantity * Number(item.price_at_purchase)
                    ).toLocaleString("es-AR")}
                  </strong>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
