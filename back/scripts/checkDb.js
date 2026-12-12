// Verifica la conexión a la base (reemplaza el antiguo test.js).
const pool = require("../config/db.js");

pool
  .query("SELECT 1 + 1 AS test, NOW() AS fecha")
  .then(([rows]) => {
    console.log("Conexión exitosa:", rows[0]);
    return pool.end();
  })
  .catch((error) => {
    console.error("Error al conectar:", error.message);
    process.exit(1);
  });
