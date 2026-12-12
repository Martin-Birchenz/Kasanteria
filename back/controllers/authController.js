const userRepository = require("../repositories/userRepository.js");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { SECRET_KEY, readToken, decode } = require("../middlewares/authMiddleware.js");
const { badRequest, HttpError } = require("../utils/httpError.js");

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Hash fijo para comparar aunque el email no exista y no revelar, por el
// tiempo de respuesta, qué emails están registrados.
const DUMMY_HASH = bcrypt.hashSync("usuario-inexistente", 10);

const publicUser = (u) => ({ id: u.id ?? u.idusers, email: u.email, role: u.role, name: u.name });

const authController = {
  login: async (req, res) => {
    const { email, password } = req.body || {};
    if (typeof email !== "string" || typeof password !== "string" || !email || !password) {
      throw badRequest("Ingresá email y contraseña");
    }

    const user = await userRepository.findByEmail(email.trim().toLowerCase());
    const valid = await bcrypt.compare(password, user ? user.password : DUMMY_HASH);
    if (!user || !valid) {
      throw new HttpError(401, "Datos de acceso incorrectos");
    }

    const token = jwt.sign(
      { id: user.idusers, email: user.email, role: user.role, name: user.name },
      SECRET_KEY,
      { expiresIn: "7h" },
    );

    res.status(200).json({ message: "Login correcto", token, user: publicUser(user) });
  },

  // Solo un administrador logueado puede crear otro (ver authRoutes).
  registerAdmin: async (req, res) => {
    const { name, email, password } = req.body || {};
    if (typeof name !== "string" || !name.trim() || name.trim().length > 100) {
      throw badRequest("El nombre es obligatorio (máximo 100 caracteres)");
    }
    if (typeof email !== "string" || !EMAIL_RE.test(email.trim()) || email.length > 150) {
      throw badRequest("El email no es válido");
    }
    if (typeof password !== "string" || password.length < 10) {
      throw badRequest("La contraseña debe tener al menos 10 caracteres");
    }
    const hashedPassword = await bcrypt.hash(password, 10);
    const userId = await userRepository.create({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      hashedPassword,
    });
    res.status(201).json({ message: "Usuario creado", userId });
  },

  logout: async (req, res) => {
    // Limpia la cookie de versiones anteriores; el token vive en el navegador.
    res.clearCookie("puntoytrama", { httpOnly: true, secure: true, sameSite: "none" });
    res.status(200).json({ message: "Sesión cerrada" });
  },

  verifySession: async (req, res) => {
    const token = readToken(req);
    const decoded = token ? decode(token) : null;
    if (!decoded) {
      return res.status(200).json({ authenticated: false, user: null });
    }
    res.status(200).json({
      authenticated: true,
      user: { ...publicUser(decoded), name: decoded.name || "Administrador" },
    });
  },
};

module.exports = authController;
