// === Content Script ===
// S'execute dans le contexte de la page web (acces au DOM)
// Ecoute les messages du popup pour extraire le contenu

import { getSelection, extractWithDefuddle } from './utils/extractor';
import type { ExtractRequest, ExtractResponse } from './types/messages';

chrome.runtime.onMessage.addListener(
  (msg: ExtractRequest, _sender, sendResponse: (response: ExtractResponse) => void) => {
    if (msg.action !== 'extract') return;

    // Priorite 1 : si l'utilisateur a selectionne du texte, utiliser ca
    const selection = getSelection();
    if (selection) {
      sendResponse(selection);
      return true;
    }

    // Priorite 2 : extraction Defuddle du contenu principal
    const result = extractWithDefuddle(document, window.location.href);
    sendResponse(result);

    // return true = on repond de maniere synchrone ici,
    // mais le return true est requis pour que Chrome garde le canal ouvert
    return true;
  }
);
