const authController = require("../controllers/authController.js");
const { verifyToken, requireAdmin } = require("../middlewares/authMiddleware.js");
const rateLimit = require("../middlewares/rateLimit.js");
const router = require("express").Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: "Demasiados intentos de ingreso. Probá de nuevo en 15 minutos.",
});

router.post("/login", loginLimiter, authController.login);
// Antes era público: cualquiera podía crearse una cuenta de administrador.
router.post("/register", verifyToken, requireAdmin, authController.registerAdmin);
router.get("/verify", authController.verifySession);
router.post("/logout", authController.logout);

module.exports = router;
