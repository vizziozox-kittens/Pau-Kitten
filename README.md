<div align="center">

<img src="pau-kittens/public/img/logo.svg" alt="Pau & Kittens" width="320" />

# Pau & Kittens

**Tienda en línea de productos personalizados con diseñador 3D en tiempo real y panel de administración.**

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)
![Node](https://img.shields.io/badge/Node-%E2%89%A520-339933?logo=node.js&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Supabase-3ECF8E?logo=supabase&logoColor=white)
![Stripe](https://img.shields.io/badge/Pagos-Stripe-635BFF?logo=stripe&logoColor=white)
![Vercel](https://img.shields.io/badge/Deploy-Vercel-000000?logo=vercel&logoColor=white)

</div>

---

## Resumen

Pau & Kittens es una tienda de mercancía personalizada: pines, llaveros, termos, tazas, totebags, stickers, photocards, mousepads y más. Los clientes **decoran un modelo 3D del producto real** con sus propias imágenes y textos, ven el resultado al instante y pagan en línea. El dueño de la tienda gestiona catálogo, pedidos y ajustes desde un panel propio.

## Características

### Tienda
- 🛍️ Catálogo con categorías, subcategorías, búsqueda, favoritos y carrito.
- 🎨 **Personalizados en 3D:** el cliente sube su diseño, lo mueve, escala y rota sobre el modelo del producto, con vista previa en tiempo real.
- 💳 Pago con tarjeta mediante **Stripe** y pago manual, con confirmación por correo.
- 👤 Cuentas de usuario con verificación por código (OTP), recuperación de acceso e historial de pedidos.
- 🌗 Modo claro y oscuro, diseño adaptable a móvil y estados de carga.

### Panel de administración
- 📦 Productos, categorías e inventario.
- 🧊 Moldes 3D: sube modelos `.glb` y define las zonas imprimibles.
- 🧾 Pedidos con vista 3D del diseño del cliente y cambio de estado con aviso por correo.
- ✉️ Mensajes de contacto y ajustes de envíos, pagos y cuenta.

## Tecnologías

| Capa | Herramientas |
|---|---|
| Interfaz | React 19, Vite 6 (tienda y panel) |
| 3D | Motor WebGL propio (`viewer3d.js`, `glb.js`) |
| API | Funciones serverless de Vercel (Node ≥ 20) |
| Datos | PostgreSQL en Supabase |
| Archivos | Vercel Blob (modelos 3D) |
| Pagos | Stripe Checkout + webhooks |
| Correo | SMTP (Gmail, etc.) o Resend |


El panel de administración está en `http://localhost:5173/admin.html`.

## Estructura

```
pau-kittens/
├── index.html · admin.html   Entradas de la tienda y del panel
├── src/
│   ├── pages/                Una pantalla por archivo
│   ├── components/           Piezas reutilizables
│   ├── admin/                Panel de administración
│   ├── lib/                  Carrito, sesión, router, utilidades
│   └── api/client.js         Llamadas a /api
├── api/                      Funciones de Vercel
├── server/                   Rutas, base de datos, auth, correos y Stripe
├── public/                   Imágenes, estilos y motor 3D
└── scripts/                  Arranque local y revisión previa
```


## Seguridad

- Protección CSRF, límite de intentos y sesiones firmadas.
- Verificación por código en registro y cambios de cuenta.

---

<div align="center">

Hecho con 💗 por **Pau & Kittens**

</div>
