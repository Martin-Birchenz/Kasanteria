import { Link } from "react-router-dom";
import "../styles/footer.css";
import { shopConfig, formatWhatsApp } from "../config/shopConfig.js";

export const Footer = () => {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="main-footer">
      <div className="footer-container">
        <div className="footer-col brand-col">
          <h3 className="footer-logo">Nüdo</h3>
          <p className="footer-text">
            Hilados de primera calidad, insumos textiles y mercería creativa
            seleccionados con dedicación para artesanos y amantes de las
            manualidades.
          </p>
          {(shopConfig.instagram || shopConfig.facebook) && (
            <div className="footer-socials">
              {shopConfig.instagram && (
                <a
                  href={shopConfig.instagram}
                  target="_blank"
                  rel="noreferrer"
                  aria-label="Instagram"
                  className="social-link"
                >
                  <i className="fa-brands fa-instagram"></i> Instagram
                </a>
              )}
              {shopConfig.facebook && (
                <a
                  href={shopConfig.facebook}
                  target="_blank"
                  rel="noreferrer"
                  aria-label="Facebook"
                  className="social-link"
                >
                  <i className="fa-brands fa-facebook"></i> Facebook
                </a>
              )}
            </div>
          )}
        </div>

        <div className="footer-col">
          <h4>Navegación</h4>
          <ul className="footer-links">
            <li>
              <Link to="/">Inicio</Link>
            </li>
            <li>
              <Link to="/productos">Nuestro Catálogo</Link>
            </li>
            <li>
              <Link to="/carrito">Carrito de compras</Link>
            </li>
            <li>
              <Link to="/login">Acceso para Administradores</Link>
            </li>
          </ul>
        </div>

        <div className="footer-col">
          <h4>Contacto</h4>
          <ul className="footer-contact">
            {shopConfig.address && <li>📍 {shopConfig.address}</li>}
            <li>
              <i className="fa-brands fa-whatsapp"></i> WhatsApp:{" "}
              <a
                href={`https://wa.me/${shopConfig.whatsAppNumber}`}
                target="_blank"
                rel="noreferrer"
              >
                {formatWhatsApp()}
              </a>
            </li>
            {shopConfig.email && (
              <li>
                ✉️ <a href={`mailto:${shopConfig.email}`}>{shopConfig.email}</a>
              </li>
            )}
            {shopConfig.hours && <li>🕒 {shopConfig.hours}</li>}
          </ul>
        </div>

        <div className="footer-col">
          <h4>Medios de Pago</h4>
          <p className="footer-text-small">
            Aceptamos transferencias bancarias, efectivo y pagos seguros
            coordinados de forma directa.
          </p>
          <div className="payment-badges">
            <span className="badge">💵 Efectivo</span>
            <span className="badge">🏦 Transferencia</span>
            <span className="badge">💳 Mercado Pago</span>
          </div>
        </div>
      </div>

      <div className="footer-bottom">
        <div className="footer-bottom-container">
          <p>© {currentYear} Nüdo. Todos los derechos reservados.</p>
          <p className="dev-credit">Hecho con dedicación para artesanos.</p>
        </div>
      </div>
    </footer>
  );
};
