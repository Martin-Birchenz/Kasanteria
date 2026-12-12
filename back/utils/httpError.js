// Error con código HTTP y mensaje seguro para mostrar al cliente.
class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.expose = true;
    if (details) this.details = details;
  }
}

const badRequest = (message, details) => new HttpError(400, message, details);
const notFound = (message = "Recurso no encontrado") =>
  new HttpError(404, message);
const conflict = (message, details) => new HttpError(409, message, details);

// Convierte un parámetro de ruta en un id entero positivo o lanza 400.
const parseId = (value, label = "id") => {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) {
    throw badRequest(`El ${label} no es válido`);
  }
  return id;
};

module.exports = { HttpError, badRequest, notFound, conflict, parseId };
