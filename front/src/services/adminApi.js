import { API_URL } from "./api.js";

// Llamada autenticada del panel. Si la sesión venció, vuelve al login.
export const adminFetch = async (path, { token, method = "GET", body } = {}) => {
  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 401) {
    window.location.href = "/login";
    throw new Error("Tu sesión venció. Volvé a ingresar.");
  }
  let data = {};
  try {
    data = await res.json();
  } catch {
    // sin cuerpo
  }
  if (!res.ok) throw new Error(data.message || "Algo salió mal. Probá de nuevo.");
  return data;
};

export const formatMoney = (n) =>
  `$${Number(n || 0).toLocaleString("es-AR", { maximumFractionDigits: 2 })}`;
