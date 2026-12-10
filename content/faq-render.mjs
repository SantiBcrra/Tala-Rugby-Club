// HTML de las preguntas frecuentes. Lo usa el build (vite.config.js, con content/faqs.mjs).
//
// Formato de las respuestas (texto simple en content/faqs.mjs):
//   línea en blanco = párrafo nuevo · "- " al principio = viñeta · **texto** = negrita
//   [texto](https://…), [texto](/contacto.html) o [texto](tel:+54351…) = enlace

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const inline = (text) => esc(text)
  .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
  .replace(/\[([^\]]+)\]\(((?:https:\/\/|\/|tel:|mailto:)[^)\s]*)\)/g, (m, label, url) => {
    const ext = url.startsWith('https://');
    return `<a href="${url}"${ext ? ' target="_blank" rel="noopener"' : ''}>${label}</a>`;
  });

export const answerHtml = (text) => String(text).trim().split(/\n{2,}/).map((block) => {
  const lines = block.split('\n');
  if (lines.every((l) => l.startsWith('- '))) return `<ul>${lines.map((l) => `<li>${inline(l.slice(2))}</li>`).join('')}</ul>`;
  return `<p>${lines.map(inline).join('<br>')}</p>`;
}).join('');

export const plain = (text) => String(text).replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\*\*([^*]+)\*\*/g, '$1').replace(/^- /gm, '');

// rows: [{ topic, question, answer }] ya ordenadas y publicadas
export function faqTabsHtml(groups, rows) {
  return Object.entries(groups)
    .filter(([k]) => rows.some((r) => r.topic === k))
    .map(([k, v]) => `<button type="button" class="chip" data-faq-filter="${k}" aria-pressed="false">${esc(v)}</button>`)
    .join('');
}

export function faqListHtml(groups, rows) {
  if (!rows.length) return '<p class="faq__empty">Todavía no hay preguntas publicadas. <a href="/contacto.html">Escribinos</a> y te respondemos.</p>';
  return rows.map((r, i) => `
<div class="acc__item" data-faq-group="${esc(r.topic)}">
  <h3 class="acc__h"><button type="button" class="acc__btn" id="faq-q${i}" aria-expanded="false" aria-controls="faq-a${i}">
    <span class="acc__tag">${esc(groups[r.topic] || r.topic)}</span><span class="acc__q">${esc(r.question)}</span><span class="acc__icon" aria-hidden="true"></span>
  </button></h3>
  <div class="acc__panel" id="faq-a${i}" role="region" aria-labelledby="faq-q${i}"><div class="acc__inner">${answerHtml(r.answer)}</div></div>
</div>`).join('');
}

export function faqLdHtml(rows) {
  if (!rows.length) return '';
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: rows.map((r) => ({ '@type': 'Question', name: r.question, acceptedAnswer: { '@type': 'Answer', text: plain(r.answer) } })),
  };
  return `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`;
}
