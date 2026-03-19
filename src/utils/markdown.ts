// === Pipeline HTML → Markdown ===
// 1. Sanitize le HTML avec DOMPurify (supprime scripts, event handlers, etc.)
// 2. Convertit le HTML propre en Markdown avec Turndown
// S'execute dans le popup (pas besoin du DOM de la page)

import DOMPurify from 'dompurify';
import TurndownService from 'turndown';

// Configuration Turndown
const turndown = new TurndownService({
  headingStyle: 'atx',          // # Heading au lieu de Heading\n===
  bulletListMarker: '-',         // - item au lieu de * item
  codeBlockStyle: 'fenced',     // ```code``` au lieu d'indentation
  emDelimiter: '*',              // *italic* au lieu de _italic_
});

// Garder les images avec leur alt text
turndown.addRule('images', {
  filter: 'img',
  replacement(_content, node) {
    const el = node as HTMLImageElement;
    const alt = el.getAttribute('alt') || '';
    const src = el.getAttribute('src') || '';
    if (!src) return '';
    return `![${alt}](${src})`;
  },
});

/**
 * Convertit du HTML en Markdown propre.
 * Etape 1 : DOMPurify nettoie le HTML (XSS, scripts, event handlers)
 * Etape 2 : Turndown convertit en Markdown
 */
export function htmlToMarkdown(html: string): string {
  // Sanitize : supprime scripts, onclick, iframe, etc.
  const clean = DOMPurify.sanitize(html, {
    ALLOWED_TAGS: [
      'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
      'p', 'br', 'hr',
      'strong', 'b', 'em', 'i', 'u', 's', 'del',
      'a', 'img',
      'ul', 'ol', 'li',
      'blockquote', 'pre', 'code',
      'table', 'thead', 'tbody', 'tr', 'th', 'td',
      'figure', 'figcaption',
      'div', 'span', 'article', 'section',
    ],
    ALLOWED_ATTR: ['href', 'src', 'alt', 'title', 'colspan', 'rowspan'],
  });

  // Convertir en Markdown
  const markdown = turndown.turndown(clean);

  // Nettoyer les lignes vides excessives
  return markdown.replace(/\n{3,}/g, '\n\n').trim();
}

/**
 * Convertit du texte brut (selection manuelle) en Markdown minimal.
 * Preserve les sauts de ligne mais pas de formatage HTML.
 */
export function textToMarkdown(text: string): string {
  return text.trim();
}
