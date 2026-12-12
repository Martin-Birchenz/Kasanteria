# Registro de cambios

## Fase 2 — Panel pensado para el uso diario (12/12/2026)

Sin cambios de esquema de base de datos.

- **Marca:** la tienda y el panel pasan a llamarse **Nüdo** (antes "Hilaria", "Kasanteria" y "Punto & Trama" según la pantalla).
- **Inicio del panel** (`/admin`): pedidos por confirmar con botón para escribirle al cliente por WhatsApp, lo vendido en el mes (y el mes anterior), productos para reponer con ajuste de stock en el lugar, accesos rápidos y lo más vendido de los últimos 30 días. Endpoint `GET /admin/summary`.
- **Aviso de pedidos nuevos:** el menú muestra cuántos pedidos esperan confirmación y el título de la pestaña también ("(3) Panel · Nüdo"). Se revisa cada minuto.
- **Actualizar precios** (`/admin/precios`): subir o bajar por porcentaje toda la tienda, una categoría o una subcategoría, con redondeo hacia arriba a $10, $50 o $100. Siempre muestra una vista previa antes de aplicar y ajusta también las medidas. Cuenta en decimal exacto (500 + 10% = 550, nunca 551). Endpoints `POST /admin/prices/preview` y `/admin/prices/apply`.
- **Stock rápido:** `PATCH /products/:id/stock` (productos sin medidas).
- **Categorías y subcategorías:** renombrar, mostrar u ocultar, y ver cuántos productos tiene cada una. Ocultar una categoría oculta sus productos y subcategorías en la tienda sin borrar nada.
- **Pedidos:** filtros por estado con contadores, búsqueda por nombre, teléfono o número, y en el celular cada pedido se ve como tarjeta (sin deslizar hacia el costado).
- Productos ahora en `/admin/productos`; el filtro "Stock bajo" se puede abrir directo desde Inicio.
- **Datos de contacto en un solo lugar** (`front/src/config/shopConfig.js`): email, Instagram, Facebook, dirección y horario. Los vacíos no se muestran (antes había botones a instagram.com/facebook.com genéricos y un email inexistente).
- Corregido: el WhatsApp del pie de página apuntaba a otro número (`+54 9 3435 12-3456`) distinto del de la tienda.
- Corregido: el botón "Escribirle" del panel no agregaba el 549 a teléfonos cargados como "343 555-1234".
- Tests: 18 unitarias y 22 escenarios de punta a punta.


## Fase 1 — Seguridad y flujos de compra (12/12/2026)

Sin cambios de esquema de base de datos.

### Seguridad
- `POST /auth/register` ya no es público: requiere un administrador logueado. Nuevo script `npm run create-admin`.
- Autenticación solo por encabezado `Authorization: Bearer`. La cookie `puntoytrama` (SameSite=None) ya no autentica: con CORS abierto a `*.vercel.app` permitía operar el panel desde cualquier sitio de Vercel.
- Todas las rutas de administración exigen rol `admin`.
- Límite de intentos: login (10 cada 15 min por IP), creación de pedidos y de pagos.
- Login con tiempo de respuesta constante (no revela qué emails existen).
- Errores internos ya no se devuelven al cliente; manejador central de errores y 404 en JSON.
- Validación de ids, estados de pedido, datos del cliente, largo de campos y tipo/tamaño de imágenes.
- Encabezados de seguridad básicos; `x-powered-by` desactivado; límite de 100 KB en JSON.
- TLS de la base configurable con certificado CA (`DB_CA_CERT` / `DB_CA_CERT_PATH`).
- `npm audit fix` sin cambios mayores (resueltas: `proxy-addr` crítica, `body-parser`, `qs`, `multer`).

### Pedidos y pagos
- Precios, stock y costo de envío se calculan en el servidor (`services/pricing.js`, `services/checkoutService.js`).
- Control de stock al crear el pedido, por producto y por medida; sin stock suficiente responde 409 con el detalle.
- Cancelar un pedido devuelve el stock; reactivarlo lo vuelve a descontar.
- Número de pedido derivado del id (`ORD-000123`), sin colisiones.
- Mercado Pago: webhook por `POST` (y `GET` por compatibilidad), validación opcional de firma `x-signature`, verificación de monto y moneda antes de confirmar, URLs de retorno y de notificación configurables (`FRONTEND_URL`, `BACKEND_URL`). Si falla la creación del link, el pedido se cancela.
- Corregido: los pedidos por WhatsApp se guardaban sin nombre, teléfono ni dirección.

### Catálogo
- `GET /products` y `GET /products/:id` solo devuelven productos activos; nuevo `GET /products/admin` para el panel.
- Alta y edición de productos (con medidas e imágenes) en una sola transacción.
- Slugs nuevos conservan letras con tilde y ñ (`categoria`, no `categora`).
- Subcategorías duplicadas dentro de la misma categoría rechazadas.

### Envío
- Corregido: `GET /shipping/calculate?cp=` leía el código postal del cuerpo y siempre fallaba.
- Si hay zonas superpuestas gana la más específica; tarifa de respaldo configurable y devuelta con 200.

### Frontend
- Checkout con errores en pantalla (sin `alert`), estados de carga y confirmación con número de pedido.
- El mensaje de WhatsApp usa los importes calculados por el servidor; si el pedido no se registra, no se envía.
- Código postal como texto numérico de 4 dígitos; email opcional para WhatsApp.
- Imágenes: una sola función compartida; eliminadas URLs a `localhost:3000`.
- Número de WhatsApp centralizado en `shopConfig`.
- Eliminada ruta índice duplicada.

### Mantenimiento
- Eliminados `config/mp.js`, `middlewares/upload.js` y `test.js` (sin uso); `cookie-parser` desinstalado.
- Tests: `npm test` (17 unitarias) y prueba de punta a punta de la API (16 escenarios).
- `.env.example` en `back/` y `front/`.

### Pendiente (requiere decisión o credenciales)
- `cloudinary` v1 y `multer-storage-cloudinary` tienen vulnerabilidades que solo se corrigen con versión mayor.
- Flujo de Mercado Pago no probado con credenciales reales.
