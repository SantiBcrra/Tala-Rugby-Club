# Tala Rugby Club · sitio web

Sitio estático (Vite, multipágina) para Tala Rugby Club, Villa Warcalde, Córdoba. Toma el estilo del sitio de Córdoba Rugby y lo pasa a la paleta del club: negro, blanco y el dorado del escudo.

## Comandos

```bash
npm run dev      # http://127.0.0.1:5208
npm run build    # genera dist/
npm run preview  # sirve dist/ en el puerto 5209
npm run brand    # regenera escudo, favicons, íconos y logos de sponsors desde brand-src/
npm run images   # regenera public/img/ (AVIF + WebP) y og.jpg desde fotos/
```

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
