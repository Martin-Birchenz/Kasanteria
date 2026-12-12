const jwt = require("jsonwebtoken");

const SECRET_KEY = process.env.JWT_SECRET;

if (!SECRET_KEY) {
  // Sin secreto, jsonwebtoken rechazaría todo; mejor avisar claro al arrancar.
  console.error("Falta la variable de entorno JWT_SECRET");
}

// Solo se acepta el token en el encabezado Authorization: Bearer <token>.
// La cookie dejó de usarse para autenticar porque, con SameSite=None y CORS
// abierto a *.vercel.app, cualquier sitio de Vercel podía operar el panel
// con la sesión de un administrador que lo visitara.
const readToken = (req) => {
  const header = req.headers["authorization"] || "";
  const [scheme, token] = header.split(" ");
  return scheme === "Bearer" && token ? token : null;
};

const decode = (token) => {
  try {
    return jwt.verify(token, SECRET_KEY);
  } catch {
    return null;
  }
};

const verifyToken = (req, res, next) => {
  const token = readToken(req);
  if (!token) {
    return res.status(401).json({ message: "No autenticado" });
  }
  const decoded = decode(token);
  if (!decoded) {
    return res.status(401).json({ message: "Sesión inválida o expirada" });
  }
  req.user = decoded;
  next();
};

const requireAdmin = (req, res, next) => {
  if (req.user?.role !== "admin") {
    return res.status(403).json({ message: "Acceso restringido" });
  }
  next();
};

// Lee el token si está presente, sin exigirlo (rutas públicas que muestran
// más información a un administrador).
const optionalAuth = (req, res, next) => {
  const token = readToken(req);
  if (token) {
    const decoded = decode(token);
    if (decoded) req.user = decoded;
  }
  next();
};

const isAdmin = (req) => req.user?.role === "admin";

module.exports = {
  verifyToken,
  requireAdmin,
  optionalAuth,
  isAdmin,
  readToken,
  decode,
  SECRET_KEY,
};
