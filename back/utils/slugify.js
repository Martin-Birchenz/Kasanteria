// Genera un slug legible conservando las letras con tilde y la ñ
// ("Categoría" -> "categoria", "Cañamo" -> "canamo").
const slugify = (text) =>
  String(text || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");

module.exports = slugify;
