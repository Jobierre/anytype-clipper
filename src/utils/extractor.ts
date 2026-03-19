// === Extraction de contenu ===
// Wrapper autour de Defuddle pour extraire le contenu principal d'une page
// S'execute dans le content script (acces au DOM de la page)

import Defuddle from 'defuddle';
import type { ExtractResponse } from '../types/messages';

/**
 * Recupere le texte selectionne par l'utilisateur sur la page.
 * Retourne null si rien n'est selectionne.
 */
export function getSelection(): ExtractResponse | null {
  const selection = window.getSelection();
  const text = selection?.toString().trim();

  if (!text || text.length === 0) {
    return null;
  }

  return {
    mode: 'selection',
    content: text,
    title: document.title,
    url: window.location.href,
  };
}

/**
 * Extrait le contenu principal de la page via Defuddle.
 * Defuddle supprime automatiquement : nav bars, pubs, boutons sociaux, footers
 * (removeExactSelectors et removePartialSelectors sont true par defaut)
 */
export function extractWithDefuddle(doc: Document, url: string): ExtractResponse {
  try {
    const result = new Defuddle(doc, { url }).parse();

    // Si Defuddle n'a rien trouve (contenu vide ou trop court)
    if (!result.content || result.content.length < 50) {
      return {
        mode: 'error',
        content: '',
        title: doc.title,
        url,
        error: 'Impossible d\'extraire le contenu principal de cette page.',
      };
    }

    return {
      mode: 'defuddle',
      content: result.content,           // HTML nettoye
      title: result.title || doc.title,
      url,
      author: result.author || undefined,
      published: result.published || undefined,
      description: result.description || undefined,
      site: result.site || result.domain || undefined,
      image: result.image || undefined,
      favicon: result.favicon || undefined,
      wordCount: result.wordCount || undefined,
    };
  } catch (err) {
    return {
      mode: 'error',
      content: '',
      title: doc.title,
      url,
      error: `Erreur d'extraction: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}
