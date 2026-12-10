# Tala Rugby Club · sitio web

Sitio estático (Vite, multipágina) para Tala Rugby Club, Villa Warcalde, Córdoba. Toma el estilo del sitio de Córdoba Rugby y lo pasa a la paleta del club: negro, blanco y el dorado del escudo.

## Comandos

```bash
npm run dev       # sitio + panel en http://127.0.0.1:5208 (panel: /admin/, root@tala.local / root1234, datos en .data/)
npm run dev:site  # solo el sitio con Vite (puerto 5209), sin servidor
npm run build     # genera dist/
npm start         # servidor de producción (Fastify + SQLite) sirviendo dist/
npm test          # pruebas del servidor y el panel (necesita dist/)
npm run brand     # regenera escudo, favicons, íconos y logos de sponsors desde brand-src/
npm run images    # regenera public/img/ (AVIF + WebP) y og.jpg desde fotos/
```

## Panel de gestión (/admin/)

Sin socios ni cuotas. Incluye:

- **Resumen:** visitas propias sin cookies (páginas, notas del blog, de dónde llegan, dispositivos, clics a redes y mapas), contactos sin atender, alertas y modo demo.
- **Contactos:** lo que llega por el formulario, con estados, notas y exportación CSV.
- **Blog:** crear, editar, ocultar y borrar notas, con portada subida o elegida entre las fotos del sitio. Las 3 más nuevas salen en el inicio. Cada nota vive en `/blog/<dirección>`.
- **Imágenes:** las 3 fotos de la presentación de la portada, las tarjetas de Deportes, el fondo de "Vení al Tala", la portada de El club y la foto de Las sedes, además de la galería de El club.
- **Preguntas frecuentes:** crear, editar, ordenar y publicar.
- **Redes sociales:** Instagram, Facebook, YouTube, TikTok, X y WhatsApp de Secretaría (pie, menú, formulario y JSON-LD). Conexión a Instagram con token: las últimas 8 publicaciones van al inicio. YouTube (TRC Play) se lee del feed público del canal, sin token, y se actualiza cada hora.
- **SEO y avisos, Correo (SMTP), Ajustes** (usuarios, respaldo de la base, actividad).

Las notas y preguntas iniciales salen de `content/posts.mjs` y `content/faqs.mjs`; se cargan en la base la primera vez.

## Coolify

Build Pack **Dockerfile**, puerto 80, con un **volumen persistente en `/data`** (sin él se pierden contactos, notas y fotos subidas en cada deploy). Variables: `ADMIN_EMAIL` y `ADMIN_PASSWORD` para el primer usuario del panel; SMTP opcional desde el panel. Healthcheck en `/healthz`.

## Dónde se edita

| Qué | Dónde |
| --- | --- |
| Dirección, teléfonos, horarios de Secretaría, redes, WhatsApp | `content/site.mjs` (`SITE`) |
| Motivos del formulario de contacto | `content/site.mjs` (`MOTIVOS`) |
| Textos de cada página | `index.html`, `club.html`, `deportes.html`, `contacto.html` |
| Header, menú, loader, footer, sponsors | `partials/` |
| Estilos y colores (`--ink`, `--oro`, …) | `src/style.css` |
| Logos de sponsors | `brand-src/sponsors/*.png`, después `npm run brand`. El orden y los nombres están en `scripts/brand.mjs` |
| Fotos | `fotos/*.jpg`, después `npm run images` |
| Video del inicio | `public/video/tala-1080.mp4` y `tala-540.mp4` (sin audio, H.264) |

En el HTML, `<img data-pic src="/img/nombre.jpg">` se convierte solo en `<picture>` con AVIF y WebP.

## Formulario de contacto

No necesita servidor. Arma el mensaje y, si `SITE.whatsapp` tiene un número, abre WhatsApp. Si está vacío, copia el texto y abre el chat de Instagram del club.

## Pendiente de confirmar con el club

- Usuario de Instagram: `@talarugbycluboficial`
- WhatsApp de Secretaría (hoy vacío, por eso el formulario usa Instagram)
- Dominio y hosting (`SITE.url`)
- Horarios de hockey (la página dice "consultá en Secretaría")
- Horario de M11
- Facebook o X, si los usan
- Lista y orden de sponsors
- Autoridades actuales (no figuran en el sitio)
