import { useEffect, useState, useMemo } from "react";
import { getProducts, getCategories, API_URL } from "../services/api.js";
import { useCart } from "../context/CartContext.jsx";
import { Link } from "react-router-dom";
import { Loader } from "../components/Loader.jsx";
import "../styles/catalog.css";

const resolveImageUrl = (path) => {
  if (!path)
    return "https://placehold.co/400x400/ede4d8/9e5a44?text=Nüdo+e+Hilarias";
  return path.startsWith("http") ? path : `${API_URL}${path}`;
};

const Catalog = () => {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [sortBy, setSortBy] = useState("default");

  const { addToCart } = useCart();

  useEffect(() => {
    const fetchProducts = async () => {
      try {
        setIsLoading(true);

        const [productsData, categoriesData] = await Promise.all([
          getProducts(),
          getCategories().catch(() => []),
        ]);

        const visibleProducts = (productsData || []).filter(
          (product) => Number(product.is_active) === 1,
        );

        setProducts(visibleProducts);
        setCategories(categoriesData || []);
      } catch (err) {
        setError(err.message || "Error al cargar los productos");
      } finally {
        setIsLoading(false);
      }
    };

    fetchProducts();
  }, []);

  const filteredProducts = useMemo(() => {
    return products
      .filter((product) => {
        const matchesSearch =
          product.name
            ?.toLowerCase()
            .includes(searchTerm.toLocaleLowerCase()) ||
          product.description
            ?.toLowerCase()
            .includes(searchTerm.toLocaleLowerCase()) ||
          product.subcategory_name
            ?.toLowerCase()
            .includes(searchTerm.toLocaleLowerCase());

        const matchesCategory =
          selectedCategory === "all" ||
          String(product.category_id) === String(selectedCategory);

        return matchesSearch && matchesCategory;
      })
      .sort((a, b) => {
        if (sortBy === "price-asc") return Number(a.price) - Number(b.price);
        if (sortBy === "price-desc") return Number(b.price) - Number(a.price);
        return (b.is_featured || 0) - (a.is_featured || 0);
      });
  }, [products, searchTerm, selectedCategory, sortBy]);

  if (isLoading) {
    return <Loader message="Cargando productos de la tienda..." />;
  }
  if (error) {
    return <h1 className="catalog-error">Error al obtener los productos</h1>;
  }

  return (
    <main className="catalog-container">
      <header className="catalog-header">
        <span className="catalog-kicker">Colección Completa</span>
        <h1>Catálogo de Productos</h1>
        <p>
          Insumos seleccionados para tus proyectos de tejido, costura y mercería
        </p>
      </header>

      <div className="filters-bar">
        <div className="search-box">
          <input
            type="text"
            placeholder="Buscar por nombre, material o rubro..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          {searchTerm && (
            <button
              type="button"
              className="clear-search"
              onClick={() => setSearchTerm("")}
            >
              ✕
            </button>
          )}
        </div>

        <div className="select-group">
          {categories.length > 0 && (
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="filter-select"
            >
              <option value="all">Todas las Categorías</option>
              {categories.map((cat) => (
                <option
                  key={cat.idcategories || cat.id}
                  value={cat.idcategories || cat.id}
                >
                  {cat.name}
                </option>
              ))}
            </select>
          )}

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="filter-select"
          >
            <option value="default">Ordenar: Destacados</option>
            <option value="price-asc">Precio: Menor a Mayor</option>
            <option value="price-desc">Precio: Mayor a Menor</option>
          </select>
        </div>
      </div>

      <div className="results-count">
        <span>
          Mostrando <strong>{filteredProducts.length}</strong>{" "}
          {filteredProducts.length === 1 ? "producto" : "productos"}
        </span>
        {(searchTerm || selectedCategory !== "all") && (
          <button
            type="button"
            className="btn-clear-filters"
            onClick={() => {
              setSearchTerm("");
              setSelectedCategory("all");
            }}
          >
            Limpiar filtros ✕
          </button>
        )}
      </div>

      {filteredProducts.length === 0 ? (
        <div className="empty-catalog">
          <h3>No encontramos productos 🧶</h3>
          <p>
            Probá con otros términos de búsqueda o seleccioná otra categoría.
          </p>
        </div>
      ) : (
        <div className="products-grid">
          {filteredProducts.map((product) => {
            const id = product.idproducts || product.id;
            const img = resolveImageUrl(product.image_path);
            const hasVariants =
              Array.isArray(product.variants) && product.variants.length > 0;
            const hasColors =
              Array.isArray(product.colors) && product.colors.length > 0;
            const requiresSelection = hasVariants || hasColors;

            return (
              <article key={id} className="product-card">
                <div className="product-image-wrap">
                  <Link to={`/productos/${id}`}>
                    <img src={img} alt={product.name} loading="lazy" />
                  </Link>

                  {product.is_featured === 1 && (
                    <span className="badge-featured">Destacado ★</span>
                  )}

                  {product.stock <= 0 && (
                    <span className="badge-out">Sin Stock</span>
                  )}
                </div>

                <div className="product-info">
                  <div className="product-meta-top">
                    <span>{product.subcategory_name || "Mercería"}</span>
                    {hasVariants && (
                      <span className="variants-pill">
                        {product.variants.length} medidas
                      </span>
                    )}
                  </div>

                  <Link to={`/productos/${id}`} className="product-title-link">
                    <h3>{product.name}</h3>
                  </Link>

                  {hasColors && (
                    <div className="catalog-color-dots">
                      {product.colors.slice(0, 6).map((c, idx) => (
                        <span
                          key={idx}
                          className="catalog-dot"
                          style={{ backgroundColor: c.hex }}
                          title={c.name}
                        />
                      ))}
                      {product.colors.length > 6 && (
                        <span className="catalog-dot-more">
                          +{product.colors.length - 6}
                        </span>
                      )}
                    </div>
                  )}

                  <div className="product-bottom">
                    <div className="price-column">
                      {hasVariants && (
                        <span className="price-from-label">Desde</span>
                      )}
                      <div>
                        <span className="product-price">
                          ${Number(product.price).toLocaleString("es-AR")}
                        </span>
                        <span className="product-unit">
                          /{product.unit_type || "un"}
                        </span>
                      </div>
                    </div>

                    {requiresSelection ? (
                      <Link to={`/productos/${id}`} className="btn-select-opt">
                        Elegir
                      </Link>
                    ) : (
                      <button
                        type="button"
                        className="btn-add"
                        onClick={() => addToCart(product, 1)}
                        disabled={product.stock <= 0}
                      >
                        {product.stock > 0 ? "Añadir +" : "Agotado"}
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
};

export default Catalog;
