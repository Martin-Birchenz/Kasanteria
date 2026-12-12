import { Link, NavLink } from "react-router-dom";
import "../styles/navbar.css";
import { useCart } from "../context/CartContext.jsx";
import { useState, useEffect } from "react";
import { shopConfig } from "../config/shopConfig.js";

const Navbar = () => {
  const { totalItems } = useCart();
  const [isOpen, setIsOpen] = useState(false);

  // Bloquea el scroll del fondo cuando el menú móvil está abierto
  useEffect(() => {
    document.body.style.overflow = isOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  return (
    <>
      <div className="announcement-bar">
        <span>Envíos a todo el país · Retiro sin cargo en local</span>
      </div>

      <header className="main-header">
        <div className="header-inner">
          <button
            type="button"
            className={`hamburger-btn ${isOpen ? "open" : ""}`}
            onClick={() => setIsOpen(!isOpen)}
            aria-label="Menú de navegación"
            aria-expanded={isOpen}
          >
            <span className="hamburger-line"></span>
            <span className="hamburger-line"></span>
            <span className="hamburger-line"></span>
          </button>

          <Link to="/" className="brand-logo" onClick={() => setIsOpen(false)}>
            <span className="brand-title">Nüdo</span>
            <span className="brand-sub">Mercería &amp; Telas</span>
          </Link>

          <nav className={`header-nav ${isOpen ? "open" : ""}`}>
            <div className="mobile-nav-header">
              <span className="brand-title">Nüdo</span>
              <button
                type="button"
                className="mobile-close-btn"
                onClick={() => setIsOpen(false)}
                aria-label="Cerrar menú"
              >
                ✕
              </button>
            </div>

            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                isActive ? "nav-item active" : "nav-item"
              }
              onClick={() => setIsOpen(false)}
            >
              Inicio
            </NavLink>

            <NavLink
              to="/productos"
              className={({ isActive }) =>
                isActive ? "nav-item active" : "nav-item"
              }
              onClick={() => setIsOpen(false)}
            >
              Catálogo
            </NavLink>

            <a
              href={`https://wa.me/${shopConfig.whatsAppNumber}`}
              target="_blank"
              rel="noreferrer"
              className="nav-item nav-external"
              onClick={() => setIsOpen(false)}
            >
              Asesoramiento WhatsApp ↗
            </a>
          </nav>

          <div className="header-actions">
            <Link
              to="/carrito"
              className="nav-cart-btn"
              onClick={() => setIsOpen(false)}
            >
              <svg
                className="cart-svg"
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="9" cy="21" r="1" />
                <circle cx="20" cy="21" r="1" />
                <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
              </svg>
              <span className="cart-label">Mi carrito</span>
              <span className="cart-badge">{totalItems}</span>
            </Link>
          </div>
        </div>

        {isOpen && (
          <div className="mobile-backdrop" onClick={() => setIsOpen(false)} />
        )}
      </header>
    </>
  );
};

export default Navbar;
