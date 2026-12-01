import { useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext.jsx";
import {
  getProducts,
  getCategories,
  getSubcategories,
} from "../../services/api";
import {
  createProductWithImages,
  updateProductWithImages,
  toggleProductsStatus,
  toggleFeaturedStatus,
  deleteProduct,
} from "../../services/adminService.js";
import { Loader } from "../../components/Loader.jsx";
import "../../styles/adminDashboard.css";
import { API_URL } from "../../services/api.js";

const PRESET_COLORS = [
  { name: "Blanco", hex: "#FFFFFF" },
  { name: "Negro", hex: "#1A1A1A" },
  { name: "Crudo / Natural", hex: "#F5F0E6" },
  { name: "Beige", hex: "#D8C3A5" },
  { name: "Marrón", hex: "#6F4E37" },
  { name: "Gris", hex: "#8E8E93" },
  { name: "Rojo", hex: "#C81D25" },
  { name: "Bordó", hex: "#6B0F1A" },
  { name: "Coral", hex: "#FF6F61" },
  { name: "Rosa", hex: "#F4A4B8" },
  { name: "Fucsia", hex: "#D90368" },
  { name: "Lila", hex: "#B39DDB" },
  { name: "Violeta", hex: "#6A1B9A" },
  { name: "Azul Marino", hex: "#1B263B" },
  { name: "Azul Francia", hex: "#1D4ED8" },
  { name: "Celeste", hex: "#7CC6FE" },
  { name: "Verde Agua", hex: "#80CBC4" },
  { name: "Verde Botella", hex: "#1B4332" },
  { name: "Amarillo", hex: "#FACC15" },
  { name: "Naranja", hex: "#F97316" },
  { name: "Dorado", hex: "#D4AF37" },
  { name: "Plateado", hex: "#C0C0C0" },
];

const resolveImageUrl = (path) => {
  if (!path)
    return "https://placehold.co/400x400/ede4d8/a0604a?text=Nüdo+e+Hilarias";
  return path.startsWith("http") ? path : `${API_URL}${path}`;
};

export const AdminDashboard = () => {
  const { token } = useAuth();

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [subcategories, setSubcategories] = useState([]);
  const [filteredSubcategories, setFilteredSubcategories] = useState([]);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [message, setMessage] = useState(null);

  const [editingId, setEditingId] = useState(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState("");
  const [unitType, setUnitType] = useState("unidad");
  const [minStock, setMinStock] = useState("5");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [subcategoryId, setSubcategoryId] = useState("");
  const [images, setImages] = useState([]);
  const [imagePreviews, setImagePreviews] = useState([]);

  // Estados para variantes (medidas) y colores
  const [variants, setVariants] = useState([]);
  const [selectedColors, setSelectedColors] = useState([]);
  const [customColorName, setCustomColorName] = useState("");
  const [customColorHex, setCustomColorHex] = useState("#a0604a");

  const loadData = async () => {
    try {
      setLoading(true);
      const [productsData, categoriesData, subcategoriesData] =
        await Promise.all([getProducts(), getCategories(), getSubcategories()]);
      setProducts(productsData);
      setCategories(categoriesData);
      setSubcategories(subcategoriesData);
    } catch (error) {
      console.error(error);
      setError(error.message || "Error al cargar los productos");
    } finally {
      setLoading(false);
    }
  };

  const handleCategoryChange = (event) => {
    const categoryId = event.target.value;
    setSelectedCategory(categoryId);
    setSubcategoryId("");

    if (!categoryId) {
      setFilteredSubcategories([]);
    } else {
      const filtered = subcategories.filter(
        (sub) => String(sub.category_id) === String(categoryId),
      );
      setFilteredSubcategories(filtered);
    }
  };

  // Manejo de Variantes (Medidas)
  const handleAddVariant = () => {
    setVariants((prev) => [...prev, { measure: "", price: "", stock: "" }]);
  };

  const handleVariantChange = (index, field, value) => {
    setVariants((prev) =>
      prev.map((item, i) => (i === index ? { ...item, [field]: value } : item)),
    );
  };

  const handleRemoveVariant = (index) => {
    setVariants((prev) => prev.filter((_, i) => i !== index));
  };

  // Manejo de Colores
  const handleToggleColor = (colorObj) => {
    setSelectedColors((prev) => {
      const exists = prev.some(
        (c) => c.name.toLowerCase() === colorObj.name.toLowerCase(),
      );
      if (exists) {
        return prev.filter(
          (c) => c.name.toLowerCase() !== colorObj.name.toLowerCase(),
        );
      }
      return [...prev, colorObj];
    });
  };

  const handleAddCustomColor = () => {
    const trimmed = customColorName.trim();
    if (!trimmed) return;
    const exists = selectedColors.some(
      (c) => c.name.toLowerCase() === trimmed.toLowerCase(),
    );
    if (!exists) {
      setSelectedColors((prev) => [
        ...prev,
        { name: trimmed, hex: customColorHex },
      ]);
    }
    setCustomColorName("");
  };

  const handleEditClick = (product) => {
    setEditingId(product.idproducts || product.id);
    setName(product.name);
    setDescription(product.description || "");
    setPrice(product.price);
    setStock(product.stock);
    setUnitType(product.unit_type || "unidad");
    setMinStock(product.min_stock || 5);

    // Cargar variantes si el producto tiene medidas
    if (Array.isArray(product.variants) && product.variants.length > 0) {
      setVariants(
        product.variants.map((v) => ({
          measure: v.measure,
          price: v.price,
          stock: v.stock,
        })),
      );
    } else {
      setVariants([]);
    }

    // Cargar colores si el producto tiene colores
    if (Array.isArray(product.colors) && product.colors.length > 0) {
      setSelectedColors(product.colors);
    } else {
      setSelectedColors([]);
    }

    const currentSub = subcategories.find(
      (sub) => String(sub.idsubcategories) === String(product.subcategory_id),
    );

    if (currentSub) {
      setSelectedCategory(currentSub.category_id);
      setFilteredSubcategories(
        subcategories.filter(
          (sub) => String(sub.category_id) === String(currentSub.category_id),
        ),
      );
      setSubcategoryId(currentSub.idsubcategories);
    }

    setImages([]);
    setImagePreviews([]);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setName("");
    setDescription("");
    setPrice("");
    setStock("");
    setUnitType("unidad");
    setMinStock(5);
    setSelectedCategory("");
    setSubcategoryId("");
    setFilteredSubcategories([]);
    setImages([]);
    setImagePreviews([]);
    setVariants([]);
    setSelectedColors([]);
    setCustomColorName("");
  };

  const handleToggle = async (productId, currentStatus) => {
    try {
      await toggleProductsStatus(productId, currentStatus, token);
      setProducts((prev) =>
        prev.map((p) => {
          const id = p.idproducts || p.id;
          if (id === productId) {
            return { ...p, is_active: currentStatus === 1 ? 0 : 1 };
          }
          return p;
        }),
      );
    } catch (error) {
      console.error(error);
      setError(error.message || "Error al actualizar estado");
    }
  };

  const handleDelete = async (productId) => {
    if (
      !window.confirm("¿Estás seguro de que quieres eliminar este producto?")
    ) {
      return;
    }

    setError(null);
    setMessage(null);

    try {
      const response = await deleteProduct(productId, token);

      if (response?.archived) {
        setProducts((prev) =>
          prev.map((p) =>
            (p.idproducts || p.id) === productId ? { ...p, is_active: 0 } : p,
          ),
        );
        setMessage(response.message);
      } else {
        setProducts((prev) =>
          prev.filter((p) => (p.idproducts || p.id) !== productId),
        );
        setMessage(response?.message || "Producto eliminado con éxito");
      }
    } catch (error) {
      console.error(error);
      setError(error.message || "Error al procesar la eliminación");
    }
  };

  useEffect(() => {
    loadData();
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

  const handleImageChange = (event) => {
    const files = Array.from(event.target.files);
    setImages(files);
    const previews = files.map((file) => URL.createObjectURL(file));
    setImagePreviews(previews);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!subcategoryId) {
      setError("Selecciona una subcategoría");
      return;
    }

    const validVariants = variants.filter(
      (v) => v.measure.trim() !== "" && v.price !== "",
    );

    if (validVariants.length === 0 && !price) {
      setError(
        "Ingresá un precio general o agregá al menos una medida con precio",
      );
      return;
    }

    setSubmitting(true);
    setError(null);
    setMessage(null);

    try {
      const formData = new FormData();
      formData.append("name", name);
      formData.append("description", description);
      formData.append("price", price || 0);
      formData.append("stock", stock || 0);
      formData.append("subcategory_id", subcategoryId);
      formData.append("unit_type", unitType);
      formData.append("min_stock", minStock);
      formData.append("variants", JSON.stringify(validVariants));
      formData.append("colors", JSON.stringify(selectedColors));

      images.forEach((file) => {
        formData.append("images", file);
      });

      if (editingId) {
        await updateProductWithImages(editingId, formData, token);
        setMessage("Producto actualizado exitosamente");
      } else {
        await createProductWithImages(formData, token);
        setMessage("Producto creado exitosamente");
      }

      handleCancelEdit();
      loadData();
    } catch (error) {
      console.error(error);
      setError(error.message || "Error al guardar el producto");
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleFeatured = async (productId, currentFeatured) => {
    try {
      await toggleFeaturedStatus(productId, currentFeatured, token);
      setProducts((prev) =>
        prev.map((p) => {
          const id = p.idproducts || p.id;
          if (id === productId) {
            return { ...p, is_featured: currentFeatured === 1 ? 0 : 1 };
          }
          return p;
        }),
      );
    } catch (error) {
      console.error(error);
      setError(error.message || "Error al actualizar destacado");
    }
  };

  const hasVariants = variants.length > 0;

  return (
    <div className="admin-container">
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

      <div className="admin-grid">
        <section className="admin-card">
          <h2>{editingId ? "Editar Producto" : "Nuevo Producto"}</h2>
          <form className="admin-form" onSubmit={handleSubmit}>
            <div className="form-group">
              <label>Nombre del producto *</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ej: Cinta Raso Doble Faz"
                required
              />
            </div>

            <div className="form-row">
              <div className="form-group col-half">
                <label>Categoría *</label>
                <select
                  value={selectedCategory}
                  onChange={handleCategoryChange}
                  required
                >
                  <option value="">Selecciona categoría</option>
                  {categories.map((c) => (
                    <option key={c.idcategories} value={c.idcategories}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group col-half">
                <label>Subcategoría *</label>
                <select
                  value={subcategoryId}
                  onChange={(e) => setSubcategoryId(e.target.value)}
                  disabled={!selectedCategory}
                  required
                >
                  <option value="">
                    {!selectedCategory
                      ? "Elige categoría primero"
                      : "Selecciona subcategoría"}
                  </option>
                  {filteredSubcategories.map((s) => (
                    <option key={s.idsubcategories} value={s.idsubcategories}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-row">
              <div className="form-group col-half">
                <label>Unidad de Venta *</label>
                <select
                  value={unitType}
                  onChange={(e) => setUnitType(e.target.value)}
                >
                  <option value="unidad">Por Unidad</option>
                  <option value="metro">Por Metro</option>
                  <option value="100g">Por 100 gramos</option>
                  <option value="kilo">Por Kilo</option>
                  <option value="paquete">Por Paquete</option>
                </select>
              </div>

              <div className="form-group col-half">
                <label>Alerta de Stock Mínimo</label>
                <input
                  type="number"
                  value={minStock}
                  onChange={(e) => setMinStock(e.target.value)}
                  placeholder="Avisar cuando baje de..."
                />
              </div>
            </div>

            {/* SECCIÓN DE MEDIDAS / VARIANTES */}
            <div
              className="form-group"
              style={{
                background: "#faf7f2",
                padding: "1rem",
                borderRadius: "8px",
                border: "1px solid #e6ddd0",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: "0.6rem",
                }}
              >
                <label style={{ margin: 0, fontWeight: 600 }}>
                  Medidas y Precios (Opcional)
                </label>
                <button
                  type="button"
                  onClick={handleAddVariant}
                  style={{
                    background: "#a0604a",
                    color: "#fff",
                    border: "none",
                    borderRadius: "6px",
                    padding: "0.35rem 0.75rem",
                    fontSize: "0.85rem",
                    cursor: "pointer",
                  }}
                >
                  + Agregar medida
                </button>
              </div>

              {!hasVariants ? (
                <>
                  <small
                    style={{
                      display: "block",
                      color: "#6b5e54",
                      marginBottom: "0.75rem",
                    }}
                  >
                    Si el producto viene en una única medida, completá precio y
                    stock acá. Si tiene varias medidas con distintos precios,
                    tocá &quot;+ Agregar medida&quot;.
                  </small>
                  <div className="form-row">
                    <div className="form-group col-half">
                      <label>Precio ($) *</label>
                      <input
                        type="number"
                        step="0.01"
                        value={price}
                        onChange={(e) => setPrice(e.target.value)}
                        placeholder="0.00"
                        required={!hasVariants}
                      />
                    </div>
                    <div className="form-group col-half">
                      <label>Stock Disponible *</label>
                      <input
                        type="number"
                        value={stock}
                        onChange={(e) => setStock(e.target.value)}
                        placeholder="Cantidad actual"
                        required={!hasVariants}
                      />
                    </div>
                  </div>
                </>
              ) : (
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "0.6rem",
                  }}
                >
                  {variants.map((v, idx) => (
                    <div
                      key={idx}
                      style={{
                        display: "grid",
                        gridTemplateColumns: "1.4fr 1fr 0.9fr auto",
                        gap: "0.5rem",
                        alignItems: "center",
                      }}
                    >
                      <input
                        type="text"
                        placeholder="Medida (ej: 15mm, N° 4)"
                        value={v.measure}
                        onChange={(e) =>
                          handleVariantChange(idx, "measure", e.target.value)
                        }
                        required
                      />
                      <input
                        type="number"
                        step="0.01"
                        placeholder="Precio $"
                        value={v.price}
                        onChange={(e) =>
                          handleVariantChange(idx, "price", e.target.value)
                        }
                        required
                      />
                      <input
                        type="number"
                        placeholder="Stock"
                        value={v.stock}
                        onChange={(e) =>
                          handleVariantChange(idx, "stock", e.target.value)
                        }
                        required
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveVariant(idx)}
                        title="Quitar medida"
                        style={{
                          background: "#fee2e2",
                          color: "#b91c1c",
                          border: "none",
                          borderRadius: "6px",
                          padding: "0.45rem 0.65rem",
                          cursor: "pointer",
                          fontWeight: "bold",
                        }}
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* SECCIÓN DE COLORES */}
            <div
              className="form-group"
              style={{
                background: "#faf7f2",
                padding: "1rem",
                borderRadius: "8px",
                border: "1px solid #e6ddd0",
              }}
            >
              <label style={{ fontWeight: 600, marginBottom: "0.5rem" }}>
                Colores disponibles ({selectedColors.length} seleccionados)
              </label>

              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: "0.45rem",
                  marginBottom: "0.8rem",
                }}
              >
                {PRESET_COLORS.map((color) => {
                  const isSelected = selectedColors.some(
                    (c) => c.name.toLowerCase() === color.name.toLowerCase(),
                  );
                  return (
                    <button
                      key={color.name}
                      type="button"
                      onClick={() => handleToggleColor(color)}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "0.4rem",
                        padding: "0.3rem 0.6rem",
                        borderRadius: "999px",
                        border: isSelected
                          ? "2px solid #a0604a"
                          : "1px solid #d6ccc2",
                        background: isSelected ? "#f3e5dc" : "#ffffff",
                        fontSize: "0.8rem",
                        cursor: "pointer",
                        fontWeight: isSelected ? "600" : "400",
                      }}
                    >
                      <span
                        style={{
                          width: "12px",
                          height: "12px",
                          borderRadius: "50%",
                          backgroundColor: color.hex,
                          border: "1px solid rgba(0,0,0,0.2)",
                          display: "inline-block",
                        }}
                      />
                      {color.name}
                    </button>
                  );
                })}
              </div>

              {/* Agregar color personalizado */}
              <div
                style={{
                  display: "flex",
                  gap: "0.5rem",
                  alignItems: "center",
                }}
              >
                <input
                  type="color"
                  value={customColorHex}
                  onChange={(e) => setCustomColorHex(e.target.value)}
                  style={{
                    width: "38px",
                    height: "36px",
                    padding: "2px",
                    cursor: "pointer",
                  }}
                  title="Elegir tono"
                />
                <input
                  type="text"
                  value={customColorName}
                  onChange={(e) => setCustomColorName(e.target.value)}
                  placeholder="Otro color (ej: Verde Manzana, Salmón...)"
                  style={{ flex: 1 }}
                />
                <button
                  type="button"
                  onClick={handleAddCustomColor}
                  style={{
                    background: "#5c4d42",
                    color: "#fff",
                    border: "none",
                    borderRadius: "6px",
                    padding: "0.45rem 0.75rem",
                    fontSize: "0.85rem",
                    cursor: "pointer",
                  }}
                >
                  Agregar
                </button>
              </div>
            </div>

            <div className="form-group">
              <label>Descripción / Detalles</label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Material, composición, usos recomendados..."
                rows="3"
              />
            </div>

            <div className="form-group">
              <label>
                {editingId
                  ? "Agregar más imágenes (opcional)"
                  : "Imágenes del producto"}
              </label>
              <input
                type="file"
                multiple
                accept="image/*"
                onChange={handleImageChange}
              />
            </div>

            {imagePreviews.length > 0 && (
              <div className="preview-container">
                {imagePreviews.map((src, i) => (
                  <img
                    key={i}
                    src={src}
                    alt="Preview"
                    className="image-preview"
                  />
                ))}
              </div>
            )}

            <div className="form-actions">
              <button
                type="submit"
                className="submit-button"
                disabled={submitting}
              >
                {submitting
                  ? "Guardando..."
                  : editingId
                    ? "Guardar Cambios"
                    : "Publicar Producto"}
              </button>
              {editingId && (
                <button
                  type="button"
                  className="btn-cancel"
                  onClick={handleCancelEdit}
                >
                  Cancelar
                </button>
              )}
            </div>
          </form>
        </section>

        <section className="admin-card">
          <div className="card-header-flex">
            <h3>Inventario ({products.length})</h3>
            <button className="btn-refresh-sm" onClick={loadData}>
              Actualizar
            </button>
          </div>

          {loading ? (
            <Loader message="Cargando inventario..." />
          ) : (
            <div className="table-responsive">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Foto</th>
                    <th>Producto</th>
                    <th>Precio</th>
                    <th>Stock</th>
                    <th>Destacado</th>
                    <th>Visibilidad</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((p) => {
                    const id = p.idproducts || p.id;
                    const img = resolveImageUrl(p.image_path);
                    const isLowStock =
                      Number(p.stock) <= Number(p.min_stock || 5);
                    const prodVariants = Array.isArray(p.variants)
                      ? p.variants
                      : [];
                    const prodColors = Array.isArray(p.colors) ? p.colors : [];

                    return (
                      <tr
                        key={id}
                        className={isLowStock ? "row-low-stock" : ""}
                      >
                        <td>
                          <img
                            src={img}
                            alt={p.name}
                            className="table-thumbnail"
                          />
                        </td>
                        <td>
                          <strong>{p.name}</strong>
                          <div className="table-subcat-badge">
                            {p.category_name} ➔ {p.subcategory_name}
                          </div>
                          {prodVariants.length > 0 && (
                            <div
                              style={{
                                fontSize: "0.75rem",
                                color: "#6b5e54",
                                marginTop: "2px",
                              }}
                            >
                              Medidas:{" "}
                              {prodVariants.map((v) => v.measure).join(", ")}
                            </div>
                          )}
                          {prodColors.length > 0 && (
                            <div
                              style={{
                                display: "flex",
                                gap: "3px",
                                marginTop: "4px",
                                flexWrap: "wrap",
                              }}
                            >
                              {prodColors.map((c, idx) => (
                                <span
                                  key={idx}
                                  title={c.name}
                                  style={{
                                    width: "11px",
                                    height: "11px",
                                    borderRadius: "50%",
                                    backgroundColor: c.hex,
                                    border: "1px solid rgba(0,0,0,0.25)",
                                    display: "inline-block",
                                  }}
                                />
                              ))}
                            </div>
                          )}
                        </td>
                        <td>
                          {prodVariants.length > 0 ? (
                            <>
                              Desde ${Number(p.price).toFixed(2)}
                              <small className="unit-label">
                                /{p.unit_type || "un"}
                              </small>
                            </>
                          ) : (
                            <>
                              ${Number(p.price).toFixed(2)}
                              <small className="unit-label">
                                /{p.unit_type || "un"}
                              </small>
                            </>
                          )}
                        </td>
                        <td>
                          <span
                            className={
                              isLowStock ? "badge-low-stock" : "badge-ok-stock"
                            }
                          >
                            {p.stock} {p.unit_type || "un."}
                            {isLowStock && " ⚠️"}
                          </span>
                        </td>
                        <td>
                          <button
                            type="button"
                            className={`btn-toggle-badge ${p.is_featured === 1 ? "featured-yes" : "featured-no"}`}
                            onClick={() =>
                              handleToggleFeatured(id, p.is_featured)
                            }
                            title="Alternar destacado"
                          >
                            {p.is_featured === 1 ? "⭐ Sí" : "☆ No"}
                          </button>
                        </td>
                        <td>
                          <button
                            type="button"
                            className={`btn-toggle-badge ${p.is_active === 1 ? "active-yes" : "active-no"}`}
                            onClick={() => handleToggle(id, p.is_active)}
                          >
                            {p.is_active === 1 ? "Visible" : "Pausado"}
                          </button>
                        </td>
                        <td>
                          <div className="actions-cell">
                            <button
                              className="btn-action-edit"
                              onClick={() => handleEditClick(p)}
                              title="Editar producto"
                            >
                              Editar
                            </button>
                            <button
                              className="btn-action-delete"
                              onClick={() => handleDelete(id)}
                              title="Eliminar producto"
                            >
                              Eliminar
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
