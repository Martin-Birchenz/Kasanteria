import { useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext.jsx";
import { adminFetch, formatMoney } from "../../services/adminApi.js";
import { getCategories, getSubcategories } from "../../services/api.js";
import "../../styles/adminHome.css";

const ROUNDING = [
  { value: 1, label: "Sin redondear" },
  { value: 10, label: "A $10" },
  { value: 50, label: "A $50" },
  { value: 100, label: "A $100" },
];

const QUICK = [5, 10, 15, 20];

export const AdminPrices = () => {
  const { token } = useAuth();
  const [categories, setCategories] = useState([]);
  const [subcategories, setSubcategories] = useState([]);

  const [scope, setScope] = useState("all");
  const [categoryId, setCategoryId] = useState("");
  const [subcategoryId, setSubcategoryId] = useState("");
  const [percent, setPercent] = useState("10");
  const [roundTo, setRoundTo] = useState(50);
  const [includePaused, setIncludePaused] = useState(false);

  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  useEffect(() => {
    Promise.all([getCategories(), getSubcategories()])
      .then(([c, s]) => {
        setCategories(c);
        setSubcategories(s);
      })
      .catch(() => setError("No pudimos cargar las categorías."));
  }, []);

  // Cualquier cambio invalida la vista previa: hay que volver a revisarla.
  useEffect(() => {
    setPreview(null);
    setDone("");
  }, [scope, categoryId, subcategoryId, percent, roundTo, includePaused]);

  const params = () => ({
    percent: Number(String(percent).replace(",", ".")),
    roundTo,
    includePaused,
    scope,
    id: scope === "category" ? categoryId : scope === "subcategory" ? subcategoryId : undefined,
  });

  const scopeLabel = () => {
    if (scope === "category") {
      return `la categoría "${categories.find((c) => String(c.idcategories) === String(categoryId))?.name || ""}"`;
    }
    if (scope === "subcategory") {
      const s = subcategories.find((x) => String(x.idsubcategories) === String(subcategoryId));
      return `la subcategoría "${s ? `${s.category_name} › ${s.name}` : ""}"`;
    }
    return "toda la tienda";
  };

  const handlePreview = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      setPreview(await adminFetch("/admin/prices/preview", { token, method: "POST", body: params() }));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleApply = async () => {
    const p = params();
    const verb = p.percent > 0 ? "subir" : "bajar";
    if (!window.confirm(`¿Seguro que querés ${verb} un ${Math.abs(p.percent)}% los precios de ${preview.count} productos?`)) {
      return;
    }
    setError("");
    setBusy(true);
    try {
      const r = await adminFetch("/admin/prices/apply", { token, method: "POST", body: p });
      setPreview(null);
      setDone(`Listo: se actualizaron ${r.products} productos${r.variants ? ` y ${r.variants} medidas` : ""}.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const valid =
    Number(String(percent).replace(",", ".")) !== 0 &&
    !Number.isNaN(Number(String(percent).replace(",", "."))) &&
    (scope === "all" || (scope === "category" && categoryId) || (scope === "subcategory" && subcategoryId));

  return (
    <div className="home-wrap">
      <header className="home-header">
        <div>
          <h2>Actualizar precios</h2>
          <p>Subí o bajá precios por porcentaje en varios productos a la vez. Primero vas a ver cómo quedan.</p>
        </div>
      </header>

      {error && <div className="home-alert" role="alert">{error}</div>}
      {done && <div className="home-alert ok" role="status">{done}</div>}

      <form className="home-card prices-form" onSubmit={handlePreview}>
        <fieldset>
          <legend>1. ¿Qué productos?</legend>
          <div className="choice-row">
            {[
              ["all", "Toda la tienda"],
              ["category", "Una categoría"],
              ["subcategory", "Una subcategoría"],
            ].map(([value, label]) => (
              <label key={value} className={`choice ${scope === value ? "selected" : ""}`}>
                <input type="radio" name="scope" value={value} checked={scope === value} onChange={() => setScope(value)} />
                {label}
              </label>
            ))}
          </div>
          {scope === "category" && (
            <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} required>
              <option value="">Elegí una categoría</option>
              {categories.map((c) => (
                <option key={c.idcategories} value={c.idcategories}>{c.name}</option>
              ))}
            </select>
          )}
          {scope === "subcategory" && (
            <select value={subcategoryId} onChange={(e) => setSubcategoryId(e.target.value)} required>
              <option value="">Elegí una subcategoría</option>
              {subcategories.map((s) => (
                <option key={s.idsubcategories} value={s.idsubcategories}>
                  {s.category_name} › {s.name}
                </option>
              ))}
            </select>
          )}
          <label className="check-line">
            <input type="checkbox" checked={includePaused} onChange={(e) => setIncludePaused(e.target.checked)} />
            Incluir también los productos pausados
          </label>
        </fieldset>

        <fieldset>
          <legend>2. ¿Cuánto?</legend>
          <div className="choice-row">
            {QUICK.map((q) => (
              <button
                type="button"
                key={q}
                className={`choice ${Number(percent) === q ? "selected" : ""}`}
                onClick={() => setPercent(String(q))}
              >
                +{q}%
              </button>
            ))}
          </div>
          <label className="percent-input">
            Otro porcentaje
            <span>
              <input
                type="text"
                inputMode="decimal"
                value={percent}
                onChange={(e) => setPercent(e.target.value.replace(/[^\d.,-]/g, ""))}
                aria-describedby="percent-help"
              />
              %
            </span>
          </label>
          <small id="percent-help">Para bajar precios usá un número negativo, por ejemplo -10.</small>
        </fieldset>

        <fieldset>
          <legend>3. Redondeo</legend>
          <div className="choice-row">
            {ROUNDING.map((r) => (
              <label key={r.value} className={`choice ${roundTo === r.value ? "selected" : ""}`}>
                <input type="radio" name="round" checked={roundTo === r.value} onChange={() => setRoundTo(r.value)} />
                {r.label}
              </label>
            ))}
          </div>
          <small>Siempre se redondea hacia arriba. Ej.: $1.130 redondeado a $50 queda $1.150.</small>
        </fieldset>

        <button type="submit" className="btn-big" disabled={!valid || busy}>
          {busy && !preview ? "Calculando..." : "Ver cómo quedan los precios"}
        </button>
      </form>

      {preview && (
        <section className="home-card">
          <h3>
            {preview.count === 0
              ? "No hay productos para actualizar"
              : `Vas a cambiar ${preview.count} productos de ${scopeLabel()}`}
          </h3>
          {preview.withVariants > 0 && (
            <p className="home-more">
              {preview.withVariants} de ellos tienen medidas: cada medida sube en la misma proporción.
            </p>
          )}
          {preview.count > 0 && (
            <>
              <div className="preview-table-wrap">
                <table className="preview-table">
                  <thead>
                    <tr>
                      <th>Producto</th>
                      <th>Ahora</th>
                      <th>Nuevo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.sample.map((r) => (
                      <tr key={r.id}>
                        <td>{r.name}</td>
                        <td>{formatMoney(r.price)}</td>
                        <td><strong>{formatMoney(r.newPrice)}</strong></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {preview.count > preview.sample.length && (
                <p className="home-more">Se muestran {preview.sample.length} de {preview.count}.</p>
              )}
              <button type="button" className="btn-big confirm" onClick={handleApply} disabled={busy}>
                {busy ? "Aplicando..." : `Aplicar a ${preview.count} productos`}
              </button>
            </>
          )}
        </section>
      )}
    </div>
  );
};
