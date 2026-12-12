const multer = require("multer");

const notFoundHandler = (req, res) => {
  res.status(404).json({ message: "Ruta no encontrada" });
};

// Express 5 envía aquí los errores de los controladores async.
// Al cliente solo le llegan mensajes pensados para él; el detalle queda en el log.
// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  if (err.expose && err.status) {
    const body = { message: err.message };
    if (err.details) body.details = err.details;
    return res.status(err.status).json(body);
  }

  if (err instanceof multer.MulterError) {
    const messages = {
      LIMIT_FILE_SIZE: "La imagen supera el tamaño máximo permitido",
      LIMIT_FILE_COUNT: "Se pueden subir hasta 5 imágenes",
      LIMIT_UNEXPECTED_FILE: "Se pueden subir hasta 5 imágenes",
    };
    return res
      .status(400)
      .json({ message: messages[err.code] || "Error al subir las imágenes" });
  }

  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ message: "El cuerpo de la solicitud no es JSON válido" });
  }
  if (err.type === "entity.too.large") {
    return res.status(413).json({ message: "La solicitud es demasiado grande" });
  }

  if (err.code === "ER_DUP_ENTRY") {
    return res.status(409).json({ message: "Ya existe un registro con ese nombre" });
  }

  if (err.message === "Bloqueado por política CORS") {
    return res.status(403).json({ message: "Origen no permitido" });
  }

  console.error(`[${req.method} ${req.originalUrl}]`, err);
  return res.status(500).json({ message: "Error interno del servidor" });
};

module.exports = { notFoundHandler, errorHandler };
