# Nüdo — E-commerce & Panel de Administración

Plataforma web de comercio electrónico y gestión integral desarrollada para **Nüdo** (mercería, telas e hilados). Permite la exploración interactiva del catálogo, armado de pedidos a medida y un panel de administración completo para el control de inventario, rubros y pedidos.

---

## Características Principales

### Tienda Pública (Storefront)
* **Catálogo interactivo:** Navegación dinámica por categorías, subcategorías y etiquetas de stock.
* **Ficha de producto detallada:** Galería de imágenes, selector de variantes/colores, cantidades y cálculo en vivo.
* **Carrito de compras:** Gestión de productos seleccionados y checkout guiado (pedidos por WhatsApp / contacto directo).
* **Piezas destacadas:** Exhibición prioritaria de productos en portada.

### Panel de Administración (Dashboard)
* **Gestión de Productos (CRUD):** Creación, edición, baja lógica (*soft delete*) y carga múltiple de imágenes.
* **Control de visibilidad y destacados:** Activación/pausa de productos y asignación a destacados en un clic.
* **Control de Stock y Alertas:** Umbral de stock mínimo con advertencias visuales automáticas.
* **Gestión de Rubros:** Creación y organización de categorías principales y subcategorías.
* **Gestión de Pedidos:** Visualización de órdenes entrantes, detalles de cliente/entrega y actualización de estado (*pendiente*, *completado*, *cancelado*).

---

## Stack Tecnológico

* **Frontend:**
  * React (Vite)
  * React Router DOM
  * Context API (Autenticación y Carrito de compras)
  * CSS3 puro (estética editorial / responsive)
* **Backend:**
  * Node.js & Express
  * Arquitectura por capas (Rutas, Controladores, Servicios, Repositorios)
  * Multer & `multer-storage-cloudinary`
  * JSON Web Tokens (JWT) para autenticación Bearer
* **Base de Datos:**
  * MySQL (Aiven Cloud)
* **Almacenamiento Multimedia:**
  * Cloudinary (persistencia y optimización de imágenes en la nube)
* **Despliegue e Infraestructura:**
  * Frontend: **Vercel**
  * Backend: **Render**

---

## Decisiones Clave de Arquitectura & Resiliencia

* **Estrategia de Autenticación Híbrida / Móvil:** Implementación de tokens JWT persistidos en el cliente y enviados mediante la cabecera `Authorization: Bearer <token>`, evitando el bloqueo de cookies de terceros (*Cross-Site Cookies/ITP*) en navegadores móviles (iOS Safari / Android Chrome).
* **Almacenamiento Multimedia Desacoplado:** Migración de almacenamiento local a Cloudinary, previniendo la pérdida de archivos ante el reinicio del sistema de archivos efímero de Render.
* **Integridad Referencial (Soft Delete):** Preservación del histórico de pedidos mediante bajas lógicas (`is_active = 0`) para productos con órdenes de compra asociadas.

---

## Estructura del proyecto

```text
├── front/                      # Frontend (React + Vite) — Vercel
│   └── src/
│       ├── components/         # Navbar, Footer, tarjetas, grilla de tienda
│       ├── config/shopConfig.js# Nombre, WhatsApp y datos del comercio
│       ├── context/            # AuthContext, CartContext
│       ├── pages/              # Tienda y panel (pages/admin)
│       ├── services/           # Llamadas a la API
│       ├── utils/              # Utilidades compartidas (imágenes)
│       └── styles/
└── back/                       # Backend (Node + Express 5) — Render
    ├── config/                 # Base de datos y Cloudinary
    ├── controllers/            # Endpoints (los errores van al manejador central)
    ├── middlewares/            # Autenticación, límite de intentos, errores
    ├── repositories/           # SQL parametrizado
    ├── services/               # Reglas de negocio: precios, checkout, envío
    ├── scripts/                # create-admin, check-db
    ├── tests/                  # node:test (unitarias y de punta a punta)
    └── utils/
```

## Puesta en marcha

```bash
# Backend
cd back && cp .env.example .env   # completar valores
npm install && npm run dev

# Frontend
cd front && cp .env.example .env
npm install && npm run dev
```

### Crear un administrador

El registro público de administradores fue eliminado. Para crear uno:

```bash
cd back && npm run create-admin -- "Nombre" email@dominio.com
```

Un administrador logueado también puede crear otro con `POST /auth/register`.

### Tests

```bash
cd back && npm test                 # unitarias (no necesitan base de datos)
```

Las pruebas de punta a punta levantan la API contra una base **de prueba** (nunca producción; el test se niega a correr contra Aiven):

```bash
E2E=1 DB_HOST=127.0.0.1 DB_PORT=3306 DB_USER=... DB_PASS=... DB_NAME=... \
DB_SSL=false JWT_SECRET=test npm test
```

## Reglas de negocio importantes

* **Precios:** el servidor calcula precios, stock y envío desde la base. Lo que manda el navegador sobre precios se ignora.
* **Stock:** los pedidos por WhatsApp reservan stock al crearse; los de Mercado Pago lo descuentan al confirmarse el pago. Cancelar un pedido devuelve el stock.
* **Autenticación:** solo por encabezado `Authorization: Bearer <token>`.
* **Mercado Pago:** configurar `FRONTEND_URL`, `BACKEND_URL` y, en el panel de Mercado Pago, el Webhook `POST {BACKEND_URL}/payments/webhook`. Con `MP_WEBHOOK_SECRET` se valida la firma de cada notificación.

Ver `CHANGELOG.md` para el detalle de cambios.
