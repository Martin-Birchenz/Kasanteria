// Crea un administrador desde la terminal (reemplaza el registro público).
// Uso: npm run create-admin -- "Nombre" email@dominio.com
// La contraseña se pide por la terminal para que no quede en el historial.
require("dotenv").config();
const readline = require("readline");
const bcrypt = require("bcryptjs");
const pool = require("../config/db.js");
const userRepository = require("../repositories/userRepository.js");

const ask = (question) =>
  new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer);
    });
  });

(async () => {
  const [name, email] = process.argv.slice(2);
  if (!name || !email) {
    console.error('Uso: npm run create-admin -- "Nombre" email@dominio.com');
    process.exit(1);
  }
  const password = process.env.ADMIN_PASSWORD || (await ask("Contraseña (mínimo 10 caracteres): "));
  if (!password || password.length < 10) {
    console.error("La contraseña debe tener al menos 10 caracteres");
    process.exit(1);
  }
  try {
    const id = await userRepository.create({
      name,
      email: email.trim().toLowerCase(),
      hashedPassword: await bcrypt.hash(password, 10),
    });
    console.log(`Administrador creado con id ${id}`);
  } catch (error) {
    console.error(error.code === "ER_DUP_ENTRY" ? "Ese email ya está registrado" : error.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
})();
