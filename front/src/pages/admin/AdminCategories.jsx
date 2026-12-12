import { useState, useEffect, useMemo } from "react";
import { Loader } from "../../components/Loader.jsx";
import { API_URL } from "../../services/api.js";
import { useAuth } from "../../context/AuthContext.jsx";
import { adminFetch } from "../../services/adminApi.js";
import { EditableName, VisibilityToggle } from "../../components/admin/TaxonomyRowActions.jsx";
import "../../styles/adminCategories.css";

export const AdminCategories = () => {
  const { token } = useAuth();

  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newCatName, setNewCatName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState({ message: "", type: "" });

  // Buscador y ordenamiento
  const [searchTerm, setSearchTerm] = useState("");
  const [sortOrder, setSortOrder] = useState("recent");

  const loadCategories = async () => {
    try {
      setLoading(true);
      setCategories(await adminFetch("/categories/admin", { token }));
    } catch (error) {
      setFeedback({ message: error.message, type: "danger" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCategories();
  }, []);

  useEffect(() => {
    if (feedback.message) {
      const timer = setTimeout(
        () => setFeedback({ message: "", type: "" }),
        5000,
      );
      return () => clearTimeout(timer);
    }
  }, [feedback]);

  const filteredCategories = useMemo(() => {
    const term = searchTerm.toLowerCase().trim();
    return categories
      .filter(
        (cat) =>
          !term ||
          cat.name?.toLowerCase().includes(term) ||
          cat.slug?.toLowerCase().includes(term),
      )
      .sort((a, b) => {
        if (sortOrder === "alpha") return a.name.localeCompare(b.name);
        return Number(b.idcategories) - Number(a.idcategories);
      });
  }, [categories, searchTerm, sortOrder]);

  const updateCategory = async (cat, changes, successMessage) => {
    try {
      await adminFetch(`/categories/${cat.idcategories}`, { token, method: "PUT", body: changes });
      setCategories((prev) =>
        prev.map((c) => (c.idcategories === cat.idcategories ? { ...c, ...changes } : c)),
      );
      setFeedback({ message: successMessage, type: "success" });
      return true;
    } catch (error) {
      setFeedback({ message: error.message, type: "danger" });
      return false;
    }
  };

  const handleCreateCategory = async (event) => {
    event.preventDefault();
    if (!newCatName.trim() || submitting) return;
    setSubmitting(true);
    setFeedback({ message: "", type: "" });

    try {
      const headers = {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      };
      const res = await fetch(`${API_URL}/categories`, {
        method: "POST",
        headers,
        credentials: "include",
        body: JSON.stringify({ name: newCatName.trim() }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || data.error || "Error al crear la categoría");
      }

      setFeedback({ message: "Categoría creada con éxito", type: "success" });
      setNewCatName("");
      loadCategories();
    } catch (error) {
      console.error(error);
      setFeedback({
        message: error.message || "Error al crear la categoría",
        type: "danger",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="admin-cat-container">
      {feedback.message && (
        <div
          className={`admin-alert ${feedback.type === "danger" ? "danger" : "success"}`}
        >
          <span>{feedback.message}</span>
          <button
            type="button"
            className="alert-close-btn"
            onClick={() => setFeedback({ message: "", type: "" })}
          >
            ✕
          </button>
        </div>
      )}

      <div className="admin-cat-header">
        <h2>Gestión de Categorías</h2>
        <p className="admin-cat-subtitle">
          Creá rubros principales para organizar lanas, hilos, agujas y mercería
        </p>
      </div>

      <div className="admin-cat-grid">
        <section className="admin-card form-card">
          <h3>Nueva Categoría</h3>
          <form onSubmit={handleCreateCategory} className="cat-form">
            <div className="form-group">
              <label htmlFor="catName">Nombre de la categoría *</label>
              <input
                id="catName"
                type="text"
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="Ej: Lanas de Invierno, Macramé, Agujas..."
                required
              />
            </div>
            <button type="submit" className="btn-primary" disabled={submitting}>
              {submitting ? "Creando..." : "Guardar Categoría"}
            </button>
          </form>
        </section>

        <section className="admin-card list-card">
          <div className="card-header-flex">
            <div>
              <h3>Categorías Existentes</h3>
              <span className="list-count-subtitle">
                Mostrando {filteredCategories.length} de {categories.length}
              </span>
            </div>
            <button onClick={loadCategories} className="btn-refresh-sm">
              ↻ Actualizar
            </button>
          </div>

          <div className="tax-filters-bar">
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar categoría por nombre..."
            />
            <select
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)}
            >
              <option value="recent">Más recientes primero</option>
              <option value="alpha">Orden alfabético (A-Z)</option>
            </select>
          </div>

          {loading ? (
            <Loader message="Cargando categorías..." />
          ) : filteredCategories.length === 0 ? (
            <div className="empty-tax-box">
              <p>
                {categories.length === 0
                  ? "No hay categorías registradas aún."
                  : "No encontramos categorías con ese nombre."}
              </p>
              {searchTerm && (
                <button
                  type="button"
                  className="btn-refresh-sm"
                  onClick={() => setSearchTerm("")}
                >
                  Limpiar búsqueda
                </button>
              )}
            </div>
          ) : (
            <div className="cat-table-wrap">
              <table className="cat-table">
                <thead>
                  <tr>
                    <th>Nombre</th>
                    <th>Productos</th>
                    <th>En la tienda</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCategories.map((cat) => (
                    <tr key={cat.idcategories} className={Number(cat.is_active) === 1 ? "" : "row-hidden"}>
                      <td>
                        <EditableName
                          key={cat.name}
                          name={cat.name}
                          onSave={(name) => updateCategory(cat, { name }, "Nombre actualizado")}
                        />
                      </td>
                      <td className="num-cell">
                        {cat.products}
                        <small> en {cat.subcategories} subcat.</small>
                      </td>
                      <td>
                        <VisibilityToggle
                          active={cat.is_active}
                          label={cat.name}
                          onToggle={(on) =>
                            updateCategory(
                              cat,
                              { is_active: on ? 1 : 0 },
                              on ? `"${cat.name}" vuelve a verse en la tienda` : `"${cat.name}" quedó oculta`,
                            )
                          }
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
