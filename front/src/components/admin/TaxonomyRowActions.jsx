import { useState } from "react";
import "../../styles/taxonomyActions.css";

// Nombre editable + interruptor "En la tienda" para categorías y subcategorías.
export const EditableName = ({ name, onSave, className = "" }) => {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(name);
  const [saving, setSaving] = useState(false);

  if (!editing) {
    return (
      <span className={`tax-name ${className}`}>
        <strong>{name}</strong>
        <button
          type="button"
          className="tax-edit-btn"
          onClick={() => {
            setValue(name);
            setEditing(true);
          }}
          aria-label={`Renombrar ${name}`}
        >
          ✏️
        </button>
      </span>
    );
  }

  const submit = async (e) => {
    e.preventDefault();
    if (!value.trim() || value.trim() === name) {
      setEditing(false);
      return;
    }
    setSaving(true);
    const ok = await onSave(value.trim());
    setSaving(false);
    if (ok) setEditing(false);
  };

  return (
    <form className="tax-rename-form" onSubmit={submit}>
      <input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        maxLength={45}
        autoFocus
        aria-label="Nuevo nombre"
        onKeyDown={(e) => e.key === "Escape" && setEditing(false)}
      />
      <button type="submit" disabled={saving}>
        {saving ? "..." : "Guardar"}
      </button>
      <button type="button" className="ghost" onClick={() => setEditing(false)}>
        Cancelar
      </button>
    </form>
  );
};

export const VisibilityToggle = ({ active, onToggle, label }) => {
  const [busy, setBusy] = useState(false);
  const on = Number(active) === 1;
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={`${label}: ${on ? "visible en la tienda" : "oculta"}`}
      className={`visibility-switch ${on ? "on" : "off"}`}
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await onToggle(!on);
        setBusy(false);
      }}
    >
      <span className="knob" />
      {on ? "Visible" : "Oculta"}
    </button>
  );
};
