import { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { useCart } from "../context/CartContext.jsx";
import {
  getCategories,
  getSubcategories,
  getProducts,
  getFeatured,
  API_URL,
} from "../services/api";
import { Loader } from "../components/Loader.jsx";
import "../styles/shopFlow.css";

const resolveImageUrl = (path) => {
  if (!path) return "https://placehold.co/400x400/ede4d8/9e5a44?text=Hilaria";
  return path.startsWith("http") ? path : `${API_URL}${path}`;
};

export const Home = () => {
  const { addToCart } = useCart();
  const [loading, setLoading] = useState(true);

  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [subcategories, setSubcategories] = useState([]);
  const [featured, setFeatured] = useState([]);

  const [selectedCatId, setSelectedCatId] = useState("all");
  const [selectedSubId, setSelectedSubId] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");

  const resultsSectionRef = useRef(null);

  useEffect(() => {
    const fetchInitialData = async () => {
      try {
        setLoading(true);
        const [cats, subs, prods, featuredData] = await Promise.all([
          getCategories(),
          getSubcategories(),
          getProducts(),
          getFeatured(),
        ]);
        setCategories(cats);
        setSubcategories(subs);
        setProducts(prods.filter((p) => p.is_active === 1));
        setFeatured(featuredData.filter((p) => p.is_active === 1));
      } catch (error) {
        console.error("Error al obtener los datos iniciales", error);
      } finally {
        setLoading(false);
      }
    };
    fetchInitialData();
  }, []);

  const handleSelectCategory = (catId) => {
    setSelectedCatId(catId);
    setSelectedSubId("all");

    setTimeout(() => {
      resultsSectionRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 80);
  };

  const handleSelectSubcategory = (subId) => {
    setSelectedSubId(subId);

    setTimeout(() => {
      resultsSectionRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 80);
  };

  const activeSubcategories =
    selectedCatId === "all"
      ? []
      : subcategories.filter(
          (s) => String(s.category_id) === String(selectedCatId),
        );

  const filteredProducts = products.filter((prod) => {
    const matchesSearch =
      !searchQuery.trim() ||
      prod.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (prod.subcategory_name &&
        prod.subcategory_name
          .toLowerCase()
          .includes(searchQuery.toLowerCase()));

    if (!matchesSearch) return false;

    if (selectedCatId === "all") return true;
    if (selectedSubId === "all") {
      const allowedSubs = activeSubcategories.map((s) =>
        String(s.idsubcategories || s.id),
      );
      return allowedSubs.includes(String(prod.subcategory_id));
    }
    return String(prod.subcategory_id) === String(selectedSubId);
  });

  if (loading) {
    return (
      <div className="home-loader-wrap">
        <Loader message="Abriendo el taller de Hilaria..." />
      </div>
    );
  }

  const renderProductCard = (p, keyPrefix = "") => {
    const id = p.idproducts || p.id;
    const img = resolveImageUrl(p.image_path);
    const hasVariants = Array.isArray(p.variants) && p.variants.length > 0;
    const hasColors = Array.isArray(p.colors) && p.colors.length > 0;
    const requiresSelection = hasVariants || hasColors;
    const isLowStock = p.stock > 0 && p.stock <= (p.min_stock || 5);

    return (
      <article key={`${keyPrefix}${id}`} className="artisan-product-card">
        <div className="card-media">
          <Link to={`/productos/${id}`}>
            <img src={img} alt={p.name} loading="lazy" />
          </Link>
          {p.stock <= 0 && <span className="card-badge out">Agotado</span>}
          {isLowStock && <span className="card-badge low">Últimas piezas</span>}
        </div>

        <div className="card-body">
          <div className="card-meta-line">
            <span>{p.subcategory_name || "Mercería"}</span>
            {hasVariants && (
              <span className="variants-tag">{p.variants.length} medidas</span>
            )}
          </div>

          <Link to={`/productos/${id}`} className="card-title">
            {p.name}
          </Link>

          {hasColors && (
            <div className="card-color-dots" title="Colores disponibles">
              {p.colors.slice(0, 6).map((c, idx) => (
                <span
                  key={idx}
                  className="color-dot"
                  style={{ backgroundColor: c.hex }}
                  title={c.name}
                />
              ))}
              {p.colors.length > 6 && (
                <span className="color-dot-more">+{p.colors.length - 6}</span>
              )}
            </div>
          )}

          <div className="card-pricing-block">
            <div className="price-stack">
              {hasVariants && <span className="price-from">Desde</span>}
              <div>
                <span className="price-main">
                  ${Number(p.price).toLocaleString("es-AR")}
                </span>
                <span className="price-unit-tag">/{p.unit_type || "un"}</span>
              </div>
            </div>

            {requiresSelection ? (
              <Link to={`/productos/${id}`} className="btn-editorial-select">
                Elegir
              </Link>
            ) : (
              <button
                type="button"
                className="btn-editorial-add"
                onClick={() => addToCart(p, 1)}
                disabled={p.stock <= 0}
              >
                {p.stock > 0 ? "Añadir +" : "Sin stock"}
              </button>
            )}
          </div>
        </div>
      </article>
    );
  };

  return (
    <main className="shop-main-container">
      {/* HERO EDITORIAL */}
      <section className="atelier-hero">
        <div className="hero-manifesto">
          <span className="hero-tagline">Mercería, Telas &amp; Hilados</span>
          <h1 className="hero-title">
            Materia noble para <em>creaciones</em> que perduran.
          </h1>
          <p className="hero-description">
            Hilados seleccionados, corte de telas por medida y todos los insumos
            de mercería para tus proyectos textiles. Envíos a todo el país.
          </p>
          <div className="hero-cta-row">
            <a href="#catalogo" className="btn-hero-primary">
              Explorar Catálogo
            </a>
            <a
              href="https://wa.me/5493435611122"
              target="_blank"
              rel="noreferrer"
              className="btn-hero-secondary"
            >
              Asesoramiento WhatsApp
            </a>
          </div>
        </div>

        <aside className="hero-workshop-card">
          <div className="workshop-card-badge">Atención Personalizada</div>
          <h3>¿Buscás un corte o color especial?</h3>
          <p>
            Cortamos telas y pesamos lanas a medida. Escribinos directamente y
            te asesoramos sobre grosores, tonos y disponibilidad en el local.
          </p>
          <div className="workshop-perks">
            <span>✓ Retiro sin cargo en local</span>
            <span>✓ Envíos por Correo Argentino</span>
          </div>
        </aside>
      </section>

      {/* PIEZAS DESTACADAS */}
      {featured.length > 0 && (
        <section className="featured-section">
          <div className="section-editorial-header">
            <div>
              <span className="section-kicker">Curaduría del taller</span>
              <h2>Piezas Destacadas</h2>
            </div>
            <Link to="/productos" className="link-see-all">
              Ver todo el catálogo →
            </Link>
          </div>
          <div className="shop-products-grid">
            {featured.map((p) => renderProductCard(p, "feat-"))}
          </div>
        </section>
      )}

      {/* NAVEGACIÓN POR RUBROS + BUSCADOR */}
      <section id="catalogo" className="swatch-nav-section">
        <div className="section-editorial-header">
          <div>
            <span className="section-kicker">Explorá por categoría</span>
            <h2>Catálogo de Rubros</h2>
          </div>

          <div className="catalog-search-box">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar cintas, hilos, telas, botones..."
              aria-label="Buscar productos"
            />
          </div>
        </div>

        <div className="swatches-grid">
          <button
            type="button"
            className={`swatch-card-btn ${selectedCatId === "all" ? "active" : ""}`}
            onClick={() => handleSelectCategory("all")}
          >
            <span className="swatch-index">00</span>
            <strong className="swatch-name">Todo el Taller</strong>
            <span className="swatch-count">{products.length} artículos</span>
          </button>

          {categories.map((cat, idx) => {
            const id = cat.idcategories || cat.id;
            const count = products.filter((p) => {
              const sub = subcategories.find(
                (s) => (s.idsubcategories || s.id) === p.subcategory_id,
              );
              return sub && String(sub.category_id) === String(id);
            }).length;

            return (
              <button
                key={id}
                type="button"
                className={`swatch-card-btn ${String(selectedCatId) === String(id) ? "active" : ""}`}
                onClick={() => handleSelectCategory(id)}
              >
                <span className="swatch-index">
                  {String(idx + 1).padStart(2, "0")}
                </span>
                <strong className="swatch-name">{cat.name}</strong>
                <span className="swatch-count">{count} artículos</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* GRILLA DE PRODUCTOS Y SUBCATEGORÍAS */}
      <section
        ref={resultsSectionRef}
        className="catalog-results-section"
        style={{ scrollMarginTop: "95px" }}
      >
        {activeSubcategories.length > 0 && (
          <div
            className="subcat-pills-track"
            style={{ marginBottom: "1.25rem" }}
          >
            <button
              type="button"
              className={`subcat-pill ${selectedSubId === "all" ? "active" : ""}`}
              onClick={() => handleSelectSubcategory("all")}
            >
              Todos en este rubro
            </button>
            {activeSubcategories.map((sub) => {
              const subId = sub.idsubcategories || sub.id;
              return (
                <button
                  key={subId}
                  type="button"
                  className={`subcat-pill ${String(selectedSubId) === String(subId) ? "active" : ""}`}
                  onClick={() => handleSelectSubcategory(subId)}
                >
                  {sub.name}
                </button>
              );
            })}
          </div>
        )}

        <div className="results-bar">
          <span>
            Mostrando <strong>{filteredProducts.length}</strong>{" "}
            {filteredProducts.length === 1 ? "producto" : "productos"}
          </span>
          {(selectedCatId !== "all" || searchQuery) && (
            <button
              type="button"
              className="btn-reset-filters"
              onClick={() => {
                setSelectedCatId("all");
                setSelectedSubId("all");
                setSearchQuery("");
              }}
            >
              Limpiar filtros ✕
            </button>
          )}
        </div>

        {filteredProducts.length === 0 ? (
          <div className="empty-catalog-box">
            <h3>No encontramos productos con ese filtro</h3>
            <p>
              Probá con otro término de búsqueda o explorá todos los rubros.
            </p>
            <button
              type="button"
              className="btn-hero-primary"
              onClick={() => {
                setSelectedCatId("all");
                setSelectedSubId("all");
                setSearchQuery("");
              }}
            >
              Ver todo el catálogo
            </button>
          </div>
        ) : (
          <div className="shop-products-grid">
            {filteredProducts.map((p) => renderProductCard(p))}
          </div>
        )}
      </section>
    </main>
  );
};

export default Home;
