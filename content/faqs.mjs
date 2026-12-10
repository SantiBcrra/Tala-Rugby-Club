// Preguntas frecuentes iniciales. Con el servidor se editan desde el panel (Preguntas frecuentes):
// este archivo carga la base la primera vez y sirve de respaldo del build. Formato: ver content/faq-render.mjs.
// Las que dicen "consultá" dependen de datos que cambian cada temporada: confirmarlas con el club.

export const FAQ_GROUPS = {
  sumarse: 'Sumarse',
  rugby: 'Rugby',
  hockey: 'Hockey',
  club: 'El club',
};

export const faqs = [
  {
    topic: 'sumarse',
    question: '¿Cómo me sumo al club?',
    answer: 'Escribinos desde el [formulario de contacto](/contacto.html) contando qué deporte te interesa y tu edad (o la de tu hijo o hija). También podés llamar o acercarte a Secretaría:\n\n- **Sede Central:** [03543 42-9468](tel:+543543429468), lunes a viernes de 9:30 a 13:30 y de 17 a 21, y sábados de 9:30 a 13.\n- **Talita:** [03543 40-7079](tel:+543543407079), lunes a jueves de 18:15 a 22.',
  },
  {
    topic: 'sumarse',
    question: '¿Desde qué edad se puede empezar?',
    answer: 'En rugby las categorías infantiles arrancan en **M6**. Como se arman por año de nacimiento, escribinos con la fecha de nacimiento y te decimos en qué categoría entra.',
  },
  {
    topic: 'sumarse',
    question: '¿Hace falta ser socio para entrenar?',
    answer: 'Consultalo en Secretaría: ahí te explican cómo es la inscripción y la cuota social de cada disciplina.',
  },
  {
    topic: 'rugby',
    question: '¿Qué días entrena cada categoría de rugby?',
    answer: '- **M6 a M10:** miércoles de 18 a 20.\n- **M11:** miércoles desde las 18 (consultá el horario).\n- **M12 y M13:** lunes y miércoles de 18 a 20.\n- **M14 a M17:** martes y jueves de 19 a 21.\n- **M19 y Pre-Intermedia:** martes y jueves de 20 a 22.\n- **Plantel superior:** lunes, martes y jueves de 20 a 22.\n\nLos horarios pueden cambiar durante la temporada: confirmalos con tu entrenador o con Secretaría. Están también en [Deportes](/deportes.html#horarios).',
  },
  {
    topic: 'rugby',
    question: '¿En qué torneos juega Tala?',
    answer: 'El plantel superior juega los torneos de la Unión Cordobesa de Rugby y del interior del país. En 2026 el club fue campeón del **Nacional de Clubes**, del **Torneo del Interior A** y del **Torneo de Córdoba**. Mirá el [palmarés completo](/#palmares).',
  },
  {
    topic: 'hockey',
    question: '¿Qué días entrena hockey?',
    answer: 'Los horarios de cada categoría de hockey los da Secretaría o la subcomisión de hockey. [Escribinos](/contacto.html?motivo=hockey) con la edad y te pasamos los días.',
  },
  {
    topic: 'club',
    question: '¿Dónde queda el club?',
    answer: 'La **Sede Central** está en Av. Eguía Zanón 9383, Villa Warcalde, Córdoba. **Talita**, el anexo, está sobre Av. Los Álamos. En [Contacto](/contacto.html#mapa) tenés el mapa y cómo llegar a las dos.',
  },
  {
    topic: 'club',
    question: '¿Mi empresa puede ser sponsor del club?',
    answer: 'Sí. Escribinos desde el [formulario de contacto](/contacto.html?motivo=sponsor) eligiendo «Empresas y sponsors» y te contamos las opciones.',
  },
];
