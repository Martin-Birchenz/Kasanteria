import { useEffect, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { adminFetch } from "../services/adminApi.js";
import { useAuth } from "../context/AuthContext.jsx";
import "../styles/adminNavbar.css";
import "../styles/adminHome.css";
import nudoLogo from "../assets/nudo.png";

export const AdminNavbar = () => {
  const { user, logout, token } = useAuth();
  const navigate = useNavigate();
  const [pending, setPending] = useState(0);

  // Aviso de pedidos por confirmar: se revisa cada minuto y al cambiar un estado.
  useEffect(() => {
    let alive = true;
    const check = () =>
      adminFetch("/admin/pending-count", { token })
        .then((d) => alive && setPending(d.pending))
        .catch(() => {});
    check();
    const timer = setInterval(check, 60000);
    window.addEventListener("orders-changed", check);
    return () => {
      alive = false;
      clearInterval(timer);
      window.removeEventListener("orders-changed", check);
    };
  }, [token]);

  useEffect(() => {
    document.title = pending > 0 ? `(${pending}) Panel · Nüdo` : "Panel · Nüdo";
  }, [pending]);

  const linkClass = ({ isActive }) => (isActive ? "admin-link active" : "admin-link");

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  return (
    <header className="admin-nav-wrapper">
      <div className="admin-nav-container">
        <div className="admin-brand">
          <img
            src={nudoLogo}
            alt="Logo Nüdo"
            className="admin-brand-logo"
            style={{
              width: "34px",
              height: "34px",
              objectFit: "contain",
              borderRadius: "6px",
            }}
          />
          <div>
            <h1 className="admin-brand-title">Nüdo</h1>
            <span className="admin-user-tag">
              {user?.name || "Administrador"}
            </span>
          </div>
        </div>

        <nav className="admin-links">
          <NavLink to="/admin" end className={linkClass}>
            🏠 Inicio
          </NavLink>
          <NavLink to="/admin/orders" className={linkClass}>
            📋 Pedidos
            {pending > 0 && (
              <span className="nav-badge" aria-label={`${pending} por confirmar`}>
                {pending}
              </span>
            )}
          </NavLink>
          <NavLink to="/admin/productos" className={linkClass}>
            📦 Productos
          </NavLink>
          <NavLink to="/admin/precios" className={linkClass}>
            📈 Precios
          </NavLink>
          <NavLink to="/admin/categories" className={linkClass}>
            🏷️ Categorías
          </NavLink>
          <NavLink to="/admin/subcategories" className={linkClass}>
            🧵 Subcategorías
          </NavLink>
        </nav>

        <div className="admin-actions">
          <a
            href="/"
            target="_blank"
            rel="noreferrer"
            className="btn-store-preview"
          >
            Ver Tienda ↗
          </a>
          <button onClick={handleLogout} className="btn-logout">
            Salir
          </button>
        </div>
      </div>
    </header>
  );
};
