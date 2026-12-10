// Notas iniciales del blog. Con el servidor, las notas viven en la base de datos y se editan desde el panel
// (Blog): este archivo solo se usa para cargar la base la primera vez y como respaldo del build sin servidor.
// cover = nombre de una foto de /fotos (sin extensión). body: ver el formato en content/blog-render.mjs.
// Textos armados con los datos públicos del club (historia y palmarés): revisarlos con el club antes de publicar.

export const CATEGORIES = {
  campeones: 'Campeones',
  rugby: 'Rugby',
  hockey: 'Hockey',
  infantiles: 'Infantiles',
  club: 'Vida de club',
  historia: 'Historia',
};

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const formatDate = (iso) => {
  const [y, m, d] = String(iso).split('-').map(Number);
  return `${d} de ${MONTHS[m - 1]} de ${y}`;
};

export const posts = [
  {
    slug: 'campeones-nacional-de-clubes-2026',
    title: 'Tala, campeón del Nacional de Clubes 2026',
    excerpt: 'Después de dos finales perdidas, en 2006 y en 2017, el club levantó por primera vez la copa del Nacional de Clubes. Fue el cierre de un año en el que también ganó el Torneo del Interior A y el Torneo de Córdoba.',
    date: '2026-12-01',
    category: 'campeones',
    cover: 'copa-noche-2',
    body: `En 2026 Tala Rugby Club se consagró **campeón del Nacional de Clubes**, el torneo que reúne a los mejores equipos del país. Es el primer título nacional de la historia del club.

## Tres finales, una copa

Tala ya había llegado a la final del Nacional dos veces: en **2006** y en **2017** terminó subcampeón. La tercera fue la vencida, y la copa viajó a Villa Warcalde.

> La pasión blanquinegra, campeona del país.

## Un año redondo

El Nacional coronó una temporada histórica. En 2026 el plantel superior también ganó:

- el **Torneo del Interior A**, que ya había ganado en 2004;
- el **Torneo de Córdoba**, el título número 26 del club en el torneo local.

Gracias a cada jugador, entrenador, familia, socio y sponsor que acompañó el camino. Las fotos de los festejos están en la [galería del club](/club.html#galeria).`,
  },
  {
    slug: 'el-rey-de-copas-26-titulos-de-cordoba',
    title: 'El Rey de Copas: 26 veces campeón de Córdoba',
    excerpt: 'Ningún club ganó tantas veces el Torneo de Córdoba. Repasamos los 26 títulos de Tala, de 1971 a 2026.',
    date: '2026-11-25',
    category: 'campeones',
    cover: 'festejo-tribuna',
    body: `A Tala le dicen **«El Rey de Copas»**, y los números lo explican: el club ganó **26 veces el Torneo de Córdoba**, el campeonato de la Unión Cordobesa de Rugby.

## Los 26 títulos

- 1971, 1972 y 1975
- 1979, 1980, 1981, 1982, 1983, 1984, 1985 y 1986: ocho seguidos
- 1989 y 1990
- 1995, 1998 y 1999
- 2004, 2007 y 2011
- 2014, 2015, 2016, 2017 y 2018
- 2025 y 2026

## Rachas que hicieron historia

Entre 1979 y 1986 Tala ganó ocho torneos seguidos, y entre 2014 y 2018 sumó otros cinco. En 2025 y 2026 volvió a festejar dos veces seguidas.

Mirá el [palmarés completo](/#palmares), con el Nacional de Clubes, el Torneo del Interior y el Torneo del Centro.`,
  },
  {
    slug: 'a-la-sombra-de-un-tala-1944',
    title: 'A la sombra de un tala: así nació el club en 1944',
    excerpt: 'El 11 de noviembre de 1944, en un vagón de tren y bajo un árbol de tala, nació el club blanquinegro de Villa Warcalde.',
    date: '2026-11-11',
    category: 'historia',
    cover: 'aereo',
    body: `Tala Rugby Club se fundó el **11 de noviembre de 1944**. La primera reunión se hizo en un vagón de tren, a la sombra de un árbol de tala, y de ahí salió el nombre del club.

## Blanco y negro

Desde el principio los colores fueron el **blanco y el negro**, los de la camiseta a rayas que hoy se ve en todas las canchas de Córdoba.

## Dos sedes en Villa Warcalde

- La **Sede Central**, en Av. Eguía Zanón 9383, Villa Warcalde.
- **Talita**, el anexo sobre Av. Los Álamos, donde entrenan muchas de las categorías infantiles y juveniles.

En [El club](/club.html) está la historia completa, con los momentos que marcaron estos 82 años.`,
  },
];
