import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { getProductById, API_URL } from "../services/api.js";
import { Loader } from "../components/Loader.jsx";
import { useCart } from "../context/CartContext.jsx";
import "../styles/productDetail.css";

const resolveImageUrl = (path) => {
  if (!path)
    return "https://placehold.co/500x500/ede4d8/a0604a?text=Nüdo+e+Hilarias";
  return path.startsWith("http") ? path : `${API_URL}${path}`;
};

export const ProductDetail = () => {
  const { id } = useParams();
  const { addToCart } = useCart();

  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedImage, setSelectedImage] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [selectedVariant, setSelectedVariant] = useState(null);
  const [selectedColor, setSelectedColor] = useState("");
  const [error, setError] = useState(null);
  const [addedMessage, setAddedMessage] = useState(false);

  useEffect(() => {
    const fetchProduct = async () => {
      try {
        setLoading(true);
        const data = await getProductById(id);
        setProduct(data);

        // Imagen principal
        if (data.images && data.images.length > 0) {
          const primary =
            data.images.find((img) => img.is_primary === 1) || data.images[0];
          setSelectedImage(resolveImageUrl(primary.image_path));
        } else if (data.image_path) {
          setSelectedImage(resolveImageUrl(data.image_path));
        }

        // Preseleccionar primera medida si tiene variantes
        if (Array.isArray(data.variants) && data.variants.length > 0) {
          const firstAvailable =
            data.variants.find((v) => Number(v.stock) > 0) || data.variants[0];
          setSelectedVariant(firstAvailable);
        } else {
          setSelectedVariant(null);
        }

        // Preseleccionar primer color si tiene colores estructurados
        if (Array.isArray(data.colors) && data.colors.length > 0) {
          setSelectedColor(data.colors[0].name);
        } else {
          setSelectedColor("");
        }
      } catch (err) {
        console.error(err);
        setError(err);
      } finally {
        setLoading(false);
      }
    };
    fetchProduct();
  }, [id]);

  if (loading)
    return (
      <div className="detail-loader-wrap">
        <Loader message="Cargando detalles del producto..." />
      </div>
    );

  if (!product) {
    return (
      <div className="detail-error-wrap">
        <h2>Producto no encontrado</h2>
        <Link to="/productos">Volver a la página de productos</Link>
      </div>
    );
  }

  const hasVariants =
    Array.isArray(product.variants) && product.variants.length > 0;

  // Precio y stock activos según si hay una medida seleccionada o es producto simple
  const activePrice =
    hasVariants && selectedVariant
      ? Number(selectedVariant.price)
      : Number(product.price);

  const activeStock =
    hasVariants && selectedVariant
      ? Number(selectedVariant.stock)
      : Number(product.stock);

  // Colores estructurados (nuevo sistema) o fallback desde descripción (productos anteriores)
  const structuredColors =
    Array.isArray(product.colors) && product.colors.length > 0
      ? product.colors
      : [];

  const legacyColors =
    structuredColors.length === 0 &&
    product.description?.toLowerCase().includes("colores:")
      ? product.description
          .split(/colores:/i)[1]
          ?.split(".")[0]
          .split(",")
          .map((c) => ({ name: c.trim(), hex: null }))
          .filter((c) => c.name)
      : [];

  const colorOptions =
    structuredColors.length > 0 ? structuredColors : legacyColors;

  const handleSelectVariant = (variant) => {
    setSelectedVariant(variant);
    setQuantity(1); // Reiniciar cantidad al cambiar de medida para no exceder stock
  };

  const handleQuantityChange = (delta) => {
    const nextVal = quantity + delta;
    if (nextVal >= 1 && nextVal <= activeStock) {
      setQuantity(nextVal);
    }
  };

  const handleAdd = () => {
    if (activeStock <= 0) return;

    // Armamos el producto con el precio y medida elegidos para el carrito
    const itemToAdd = {
      ...product,
      price: activePrice,
      stock: activeStock,
      selectedMeasure: selectedVariant ? selectedVariant.measure : null,
      variantId: selectedVariant ? selectedVariant.idvariant : null,
    };

    addToCart(itemToAdd, quantity, selectedColor, selectedVariant?.measure);
    setAddedMessage(true);
    setTimeout(() => setAddedMessage(false), 2500);
  };

  const isLowStock = activeStock > 0 && activeStock <= (product.min_stock || 5);

  return (
    <main className="product-detail-container">
      <nav className="breadcrumb-nav">
        <Link to="/">Inicio</Link> <span>/</span>
        <span className="breadcrumb-current">{product.name}</span>
      </nav>

      <div className="product-detail-grid">
        <section className="detail-gallery">
          <div className="main-image-frame">
            <img
              src={
                selectedImage ||
                "https://placehold.co/500x500/ede4d8/a0604a?text=Nüdo+e+Hilarias"
              }
              alt={product.name}
            />
            {product.is_featured === 1 && (
              <span className="badge-featured-detail">Destacado ⭐</span>
            )}
          </div>

          {product.images && product.images.length > 1 && (
            <div className="thumbnails-track">
              {product.images.map((img) => {
                const fullUrl = resolveImageUrl(img.image_path);
                return (
                  <button
                    key={img.idproduct_image}
                    type="button"
                    className={`thumb-btn ${selectedImage === fullUrl ? "active" : ""}`}
                    onClick={() => setSelectedImage(fullUrl)}
                  >
                    <img src={fullUrl} alt="Vista adicional" />
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <section className="detail-info-panel">
          <span className="detail-category-badge">
            {product.category_name} ➔ {product.subcategory_name}
          </span>

          <h1 className="detail-title">{product.name}</h1>

          <div className="detail-price-box">
            <span className="detail-price">
              ${activePrice.toLocaleString("es-AR")}
            </span>
            <span className="detail-unit">
              por {product.unit_type || "unidad"}
            </span>
          </div>

          <div className="detail-stock-status">
            {activeStock > 0 ? (
              <span
                className={`stock-pill ${isLowStock ? "low" : "available"}`}
              >
                {isLowStock
                  ? `¡Últimas ${activeStock} ${product.unit_type || "unidades"} en stock!`
                  : `Disponible: ${activeStock} ${product.unit_type || "unidades"}`}
              </span>
            ) : (
              <span className="stock-pill out">Sin stock por el momento</span>
            )}
          </div>

          {/* SELECTOR DE MEDIDAS (Si el producto tiene variantes) */}
          {hasVariants && (
            <div className="detail-option-group">
              <label>
                Medida:{" "}
                {selectedVariant && <strong>{selectedVariant.measure}</strong>}
              </label>
              <div className="color-pills">
                {product.variants.map((variant) => {
                  const isSelected =
                    selectedVariant?.idvariant === variant.idvariant;
                  const outOfStock = Number(variant.stock) <= 0;
                  return (
                    <button
                      key={variant.idvariant}
                      type="button"
                      className={`color-pill ${isSelected ? "selected" : ""}`}
                      onClick={() => handleSelectVariant(variant)}
                      style={{
                        opacity: outOfStock ? 0.5 : 1,
                        textDecoration: outOfStock ? "line-through" : "none",
                      }}
                    >
                      {variant.measure}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* SELECTOR DE COLORES */}
          {colorOptions.length > 0 && (
            <div className="detail-option-group">
              <label>
                Color: {selectedColor && <strong>{selectedColor}</strong>}
              </label>
              <div className="color-pills">
                {colorOptions.map((col, idx) => (
                  <button
                    key={idx}
                    type="button"
                    className={`color-pill ${selectedColor === col.name ? "selected" : ""}`}
                    onClick={() => setSelectedColor(col.name)}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "0.45rem",
                    }}
                  >
                    {col.hex && (
                      <span
                        style={{
                          width: "14px",
                          height: "14px",
                          borderRadius: "50%",
                          backgroundColor: col.hex,
                          border: "1px solid rgba(0,0,0,0.25)",
                          display: "inline-block",
                          flexShrink: 0,
                        }}
                      />
                    )}
                    {col.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="detail-option-group">
            <label>Cantidad ({product.unit_type || "unidad"}):</label>
            <div className="quantity-counter">
              <button
                type="button"
                onClick={() => handleQuantityChange(-1)}
                disabled={quantity <= 1 || activeStock <= 0}
              >
                -
              </button>
              <span className="qty-number">{quantity}</span>
              <button
                type="button"
                onClick={() => handleQuantityChange(1)}
                disabled={quantity >= activeStock || activeStock <= 0}
              >
                +
              </button>
            </div>
          </div>

          <div className="detail-actions">
            <button
              className="btn-detail-add"
              onClick={handleAdd}
              disabled={activeStock <= 0}
            >
              {activeStock > 0 ? "Añadir al Carrito" : "Agotado"}
            </button>
            {addedMessage && (
              <span className="cart-feedback-pill">¡Agregado al carrito!</span>
            )}
          </div>

          {product.description && (
            <div className="detail-description">
              <h3>Descripción del producto</h3>
              <p>{product.description}</p>
            </div>
          )}
        </section>
      </div>
    </main>
  );
};
