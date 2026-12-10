// Datos del club que usan el build y el sitio (también lo importa el navegador: nada de node:fs acá).
// Cambiar acá y volver a compilar. Los sponsors están en content/sponsors.json (npm run brand).

export const SITE = {
  name: 'Tala Rugby Club',
  url: 'https://www.talarc.com.ar', // dominio actual del club: confirmar dónde se publica este sitio
  founded: '1944-11-11',
  street: 'Av. Eguía Zanón 9383',
  hood: 'Villa Warcalde',
  zip: '5149',
  city: 'Córdoba',
  // Sede Central y Talita (anexo de infantiles y juveniles), con los teléfonos y horarios de Secretaría de talarc.com.ar
  sedes: {
    central: { phone: '+543543429468', phoneDisplay: '03543 42-9468', hours: 'Lunes a viernes de 9:30 a 13:30 y de 17 a 21 · Sábados de 9:30 a 13' },
    talita: { street: 'Av. Los Álamos', phone: '+543543407079', phoneDisplay: '03543 40-7079', hours: 'Lunes a jueves de 18:15 a 22' },
  },
  // Instagram: @talarugbycluboficial (confirmar con el club)
  instagram: 'https://www.instagram.com/talarugbycluboficial/',
  instagramUser: 'talarugbycluboficial',
  youtube: 'https://www.youtube.com/channel/UCLXbVNj-mPpLwxYiT1jcJKA',
  // WhatsApp de Secretaría con código de país, sin + ni espacios (ej. 5493511234567).
  // Mientras esté vacío, el formulario copia el mensaje y abre el chat de Instagram del club.
  whatsapp: '5493518859000', // 351 885-9000
  mapsQuery: 'Tala Rugby Club, Av. Eguía Zanón 9383, Villa Warcalde, Córdoba',
  mapsTalita: 'Talita, Tala Rugby Club, Av. Los Álamos, Villa Warcalde, Córdoba',
};

export const ROUTE = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(SITE.mapsQuery)}`;
export const ROUTE_TALITA = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(SITE.mapsTalita)}`;
export const MAPS = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(SITE.mapsQuery)}`;
export const MAP_EMBED = `https://maps.google.com/maps?q=${encodeURIComponent(SITE.mapsQuery)}&z=15&hl=es&output=embed`;
export const IG_DM = `https://ig.me/m/${SITE.instagramUser}`;

// Motivos del formulario de contacto: clave → etiqueta que va en el mensaje.
export const MOTIVOS = {
  rugby: 'Rugby',
  hockey: 'Hockey',
  infantiles: 'Infantiles y juveniles',
  socio: 'Hacerme socio / cuota social',
  sponsor: 'Empresas y sponsors',
  otro: 'Otra consulta',
};

