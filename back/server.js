require("dotenv").config();
const express = require("express");
const cors = require("cors");
const path = require("path");
const pool = require("./config/db.js");
const { notFoundHandler, errorHandler } = require("./middlewares/errorHandler.js");

const categoryRoutes = require("./routes/categoryRoutes.js");
const productRoutes = require("./routes/productRoutes.js");
const authRoutes = require("./routes/authRoutes.js");
const paymentRoutes = require("./routes/paymentRoutes.js");
const orderRoutes = require("./routes/orderRoutes.js");
const subcategoryRoutes = require("./routes/subcategoryRoutes.js");
const shippingRoutes = require("./routes/shippingRoutes.js");
const adminRoutes = require("./routes/adminRoutes.js");

const app = express();
const PORT = process.env.PORT || 3000;

// Render pone un proxy delante: necesario para que req.ip sea la IP real
// (lo usa el limitador de intentos).
app.set("trust proxy", 1);
app.disable("x-powered-by");

const allowedOrigins = [
  "http://localhost:5173",
  "https://punto-y-trama.vercel.app",
  process.env.FRONTEND_URL,
  ...(process.env.EXTRA_ALLOWED_ORIGINS || "").split(","),
]
  .map((o) => (o || "").trim().replace(/\/+$/, ""))
  .filter(Boolean);

// Las vistas previas de Vercel (*.vercel.app) siguen permitidas. Es seguro
// porque la autenticación ya no usa cookies: un sitio ajeno no tiene el token.
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      if (allowedOrigins.includes(origin) || /^https:\/\/[a-z0-9-]+\.vercel\.app$/.test(origin)) {
        return callback(null, true);
      }
      return callback(new Error("Bloqueado por política CORS"));
    },
    credentials: true,
  }),
);

app.use((req, res, next) => {
  res.set({
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
  });
  next();
});

app.use(express.json({ limit: "100kb" }));
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

app.get("/health", async (req, res) => {
  try {
    await pool.query("SELECT 1");
    res.status(200).json({ status: "ok" });
  } catch {
    res.status(503).json({ status: "db_unavailable" });
  }
});

app.use("/categories", categoryRoutes);
app.use("/products", productRoutes);
app.use("/auth", authRoutes);
app.use("/payments", paymentRoutes);
app.use("/orders", orderRoutes);
app.use("/subcategories", subcategoryRoutes);
app.use("/shipping", shippingRoutes);
app.use("/admin", adminRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

if (require.main === module) {
  pool
    .getConnection()
    .then((connection) => {
      console.log("Conexión a la base de datos establecida");
      connection.release();
    })
    .catch((error) => console.error("Error al conectar a la base de datos:", error.message));

  app.listen(PORT, () => console.log(`Servidor escuchando en el puerto ${PORT}`));
}

module.exports = app;
