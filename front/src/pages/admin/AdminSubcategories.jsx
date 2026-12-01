import { useState, useEffect, useMemo } from "react";
import { Loader } from "../../components/Loader.jsx";
import { API_URL } from "../../services/api.js";
import { useAuth } from "../../context/AuthContext.jsx";
import "../../styles/adminSubcategories.css";

export const AdminSubcategories = () => {
  const { token } = useAuth();

  const [subcategories, setSubcategories] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  const [selectedCategoryId, setSelectedCategoryId] = useState("");
  const [subcategoryName, setSubcategoryName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState({ message: "", type: "" });

  // Buscador y filtro por categoría padre
  const [searchTerm, setSearchTerm] = useState("");
  const [filterCategory, setFilterCategory] = useState("all");

  const loadData = async () => {
    try {
      setLoading(true);
      const [resCats, resSubs] = await Promise.all([
        fetch(`${API_URL}/categories`),
        fetch(`${API_URL}/subcategories`),
      ]);

      if (resCats.ok && resSubs.ok) {
        const dataCats = await resCats.json();
        const dataSubs = await resSubs.json();
        setCategories(dataCats);
        setSubcategories(dataSubs);
      }
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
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

  const filteredSubcategories = useMemo(() => {
    const term = searchTerm.toLowerCase().trim();
    return subcategories.filter((sub) => {
      const matchesSearch =
        !term ||
        sub.name?.toLowerCase().includes(term) ||
        sub.category_name?.toLowerCase().includes(term) ||
        sub.slug?.toLowerCase().includes(term);

      const matchesParent =
        filterCategory === "all" ||
        String(sub.category_id) === String(filterCategory);

      return matchesSearch && matchesParent;
    });
  }, [subcategories, searchTerm, filterCategory]);

  const handleCreate = async (event) => {
    event.preventDefault();

    if (!subcategoryName.trim() || !selectedCategoryId || submitting) return;

    setSubmitting(true);
    setFeedback({ message: "", type: "" });

    try {
      const headers = {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      };
      const res = await fetch(`${API_URL}/subcategories`, {
        method: "POST",
        headers,
        credentials: "include",
        body: JSON.stringify({
          name: subcategoryName.trim(),
          category_id: selectedCategoryId,
          categoryId: selectedCategoryId,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Error al crear la subcategoría");
      }

      setFeedback({
        message: "Subcategoría creada con éxito",
        type: "success",
      });
      setSubcategoryName("");
      loadData();
    } catch (error) {
      console.error(error);
      setFeedback({
        message: error.message || "Error al crear la subcategoría",
        type: "danger",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="admin-subcat-container">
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

      <div className="admin-subcat-header">
        <h2>Gestión de Subcategorías</h2>
        <p className="admin-subcat-subtitle">
          Organizá tipos específicos dentro de cada categoría principal
        </p>
      </div>

      <div className="admin-subcat-grid">
        <section className="admin-card form-card">
          <h3>Nueva Subcategoría</h3>
          <form onSubmit={handleCreate} className="subcat-form">
            <div className="form-group">
              <label htmlFor="parentCat">Categoría Principal *</label>
              <select
                id="parentCat"
                value={selectedCategoryId}
                onChange={(e) => setSelectedCategoryId(e.target.value)}
                required
              >
                <option value="">-- Selecciona una categoría --</option>
                {categories.map((cat) => (
                  <option key={cat.idcategories} value={cat.idcategories}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="subName">Nombre de la Subcategoría *</label>
              <input
                id="subName"
                type="text"
                value={subcategoryName}
                onChange={(e) => setSubcategoryName(e.target.value)}
                placeholder="Ej: Cashmilon 4/7, Agujas de Bambú..."
                required
              />
            </div>

            <button
              type="submit"
              className="btn-primary"
              disabled={submitting || categories.length === 0}
            >
              {submitting ? "Guardando..." : "Guardar Subcategoría"}
            </button>
            {categories.length === 0 && (
              <small className="hint-text">
                Primero debés crear al menos una Categoría principal.
              </small>
            )}
          </form>
        </section>

        <section className="admin-card list-card">
          <div className="card-header-flex">
            <div>
              <h3>Subcategorías Registradas</h3>
              <span className="list-count-subtitle">
                Mostrando {filteredSubcategories.length} de{" "}
                {subcategories.length}
              </span>
            </div>
            <button onClick={loadData} className="btn-refresh-sm">
              ↻ Actualizar
            </button>
          </div>

          <div className="tax-filters-bar">
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar subcategoría..."
            />
            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
            >
              <option value="all">Todas las categorías</option>
              {categories.map((cat) => (
                <option key={cat.idcategories} value={cat.idcategories}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          {loading ? (
            <Loader message="Cargando subcategorías..." />
          ) : filteredSubcategories.length === 0 ? (
            <div className="empty-tax-box">
              <p>
                {subcategories.length === 0
                  ? "No hay subcategorías creadas aún."
                  : "No encontramos subcategorías con ese filtro."}
              </p>
              {(searchTerm || filterCategory !== "all") && (
                <button
                  type="button"
                  className="btn-refresh-sm"
                  onClick={() => {
                    setSearchTerm("");
                    setFilterCategory("all");
                  }}
                >
                  Limpiar filtros
                </button>
              )}
            </div>
          ) : (
            <div className="subcat-table-wrap">
              <table className="subcat-table">
                <thead>
                  <tr>
                    <th>Subcategoría</th>
                    <th>Categoría Padre</th>
                    <th>Slug</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredSubcategories.map((sub) => (
                    <tr key={sub.idsubcategories}>
                      <td>
                        <strong>{sub.name}</strong>
                      </td>
                      <td>
                        <span className="cat-badge">{sub.category_name}</span>
                      </td>
                      <td className="slug-cell">/{sub.slug}</td>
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
