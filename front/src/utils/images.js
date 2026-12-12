import { API_URL } from "../services/api.js";

const PLACEHOLDER = "https://placehold.co/400x400/ede4d8/9e5a44?text=Sin+imagen";

// Las imágenes nuevas son URLs absolutas de Cloudinary; las antiguas, rutas
// relativas servidas por el backend (/uploads/...).
export const resolveImageUrl = (path, placeholder = PLACEHOLDER) => {
  if (!path) return placeholder;
  return path.startsWith("http") ? path : `${API_URL}${path}`;
};
