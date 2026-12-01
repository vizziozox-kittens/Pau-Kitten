# Pau & Kittens

Tienda en línea con diseñador 3D de productos personalizados y panel de administración.

**React 19 + Vite** (tienda y panel) · **API en funciones de Vercel** · **PostgreSQL (Supabase)** · **Vercel Blob** (modelos 3D) · pagos con Stripe, correos por SMTP/Resend.

## Inicio
```bash
El panel de administración está en `/admin` (o `/admin.html`).

## Estructura
```
index.html · admin.html      Páginas de entrada (tienda y panel); Vite compila las dos
src/
  main.jsx · App.jsx         Arranque y rutas de la tienda (#/inicio, #/productos…)
  pages/                     Una pantalla por archivo (Home, Products, Checkout, Account…)
  components/                Piezas reutilizables (Layout, ProductCard, Otp, PayPanel…)
  lib/                       Utilidades: carrito, sesión, formato, router, iconos, carga de scripts
  api/client.js              Todas las llamadas a /api
  admin/                     Panel de administración (React)
api/                         Funciones de Vercel (entrada de la API y SEO)
server/                      Lógica del servidor: rutas, base de datos, auth, correos, Stripe
public/
  img/                       Imágenes y logo
  css/                       Estilos globales de la tienda y del panel
  js/                        Scripts clásicos: motor 3D (viewer3d, glb, multiview), editores de moldes, db.js
scripts/                     dev.js (arranque local) y check.js (revisión previa)
```


Suerte ikanna xd