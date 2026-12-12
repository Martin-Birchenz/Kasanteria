const fs = require("fs");
const mysql = require("mysql2/promise");
require("dotenv").config();

// TLS hacia la base:
// - DB_SSL=false       sin TLS (solo para desarrollo local)
// - DB_CA_CERT_PATH    ruta al certificado CA de Aiven: verifica el servidor
// - sin ninguna        TLS sin verificar el certificado (comportamiento anterior)
const sslConfig = () => {
  if (process.env.DB_SSL === "false") return undefined;
  if (process.env.DB_CA_CERT_PATH) {
    return { ca: fs.readFileSync(process.env.DB_CA_CERT_PATH, "utf8"), rejectUnauthorized: true };
  }
  if (process.env.DB_CA_CERT) {
    return { ca: process.env.DB_CA_CERT.replace(/\\n/g, "\n"), rejectUnauthorized: true };
  }
  return { rejectUnauthorized: false };
};

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASS,
  database: process.env.DB_NAME,
  port: Number(process.env.DB_PORT),
  ssl: sslConfig(),
  waitForConnections: true,
  connectionLimit: Number(process.env.DB_POOL_SIZE) || 10,
  queueLimit: 0,
  decimalNumbers: false,
});

module.exports = pool;
