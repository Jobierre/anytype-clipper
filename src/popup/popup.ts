// === Popup Logic ===
// Orchestre l'UI : auth flow, extraction, preview/edit, clip

import { getAuth, setDefaultSpace } from '../utils/storage';
import { htmlToMarkdown, textToMarkdown } from '../utils/markdown';
import type {
  ExtractResponse,
  CreateChallengeResponse,
  ExchangeCodeResponse,
  ListSpacesResponse,
  CreateClipResponse,
} from '../types/messages';

// --- Elements DOM ---

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const authScreen = $<HTMLElement>('auth-screen');
const clipScreen = $<HTMLElement>('clip-screen');

// Auth elements
const btnConnect = $<HTMLButtonElement>('btn-connect');
const authCodeDiv = $<HTMLElement>('auth-code');
const inputCode = $<HTMLInputElement>('input-code');
const btnValidateCode = $<HTMLButtonElement>('btn-validate-code');
const authSpaceDiv = $<HTMLElement>('auth-space');
const selectSpace = $<HTMLSelectElement>('select-space');
const btnValidateSpace = $<HTMLButtonElement>('btn-validate-space');

// Clip elements
const clipLoading = $<HTMLElement>('clip-loading');
const clipForm = $<HTMLElement>('clip-form');
const clipFallback = $<HTMLElement>('clip-fallback');
const inputTitle = $<HTMLInputElement>('input-title');
const inputAuthor = $<HTMLInputElement>('input-author');
const inputUrl = $<HTMLInputElement>('input-url');
const inputTags = $<HTMLInputElement>('input-tags');
const wordCount = $<HTMLElement>('word-count');
const metaExtra = $<HTMLElement>('meta-extra');
const metaSite = $<HTMLElement>('meta-site');
const metaPublished = $<HTMLElement>('meta-published');
const btnClip = $<HTMLButtonElement>('btn-clip');
const btnSettings = $<HTMLButtonElement>('btn-settings');

// Feedback
const feedback = $<HTMLElement>('feedback');
const feedbackIcon = $<HTMLElement>('feedback-icon');
const feedbackText = $<HTMLElement>('feedback-text');

// --- State ---

let challengeId: string | null = null;
let extractedData: ExtractResponse | null = null;

// --- Init ---

document.addEventListener('DOMContentLoaded', init);

async function init() {
  // Bouton settings → ouvre la page options
  btnSettings.addEventListener('click', () => {
    chrome.runtime.openOptionsPage();
  });

  const auth = await getAuth();
  if (!auth) {
    showAuthScreen();
  } else {
    showClipScreen();
    startExtraction();
  }
}

// =============================================
// AUTH FLOW
// =============================================

function showAuthScreen() {
  authScreen.hidden = false;
  clipScreen.hidden = true;

  btnConnect.addEventListener('click', startChallenge);
  btnValidateCode.addEventListener('click', submitCode);
  btnValidateSpace.addEventListener('click', submitSpace);
}

async function startChallenge() {
  btnConnect.disabled = true;
  btnConnect.textContent = 'Connexion...';

  const response = await sendToBackground<CreateChallengeResponse>({
    action: 'create-challenge',
  });

  if (!response.success || !response.challenge_id) {
    showFeedback('error', response.error || 'Impossible de contacter Anytype.');
    btnConnect.disabled = false;
    btnConnect.textContent = 'Se connecter a Anytype';
    return;
  }

  challengeId = response.challenge_id;

  // Passer a l'etape du code
  btnConnect.parentElement!.hidden = true;
  authCodeDiv.hidden = false;
  inputCode.focus();
}

async function submitCode() {
  const code = inputCode.value.trim();
  if (code.length !== 4) {
    showFeedback('error', 'Le code doit contenir 4 chiffres.');
    return;
  }

  btnValidateCode.disabled = true;
  btnValidateCode.textContent = 'Verification...';

  const response = await sendToBackground<ExchangeCodeResponse>({
    action: 'exchange-code',
    challenge_id: challengeId!,
    code,
  });

  if (!response.success) {
    showFeedback('error', response.error || 'Code invalide.');
    btnValidateCode.disabled = false;
    btnValidateCode.textContent = 'Valider';
    return;
  }

  // Auth reussie — charger les spaces
  await loadSpaces();
}

async function loadSpaces() {
  authCodeDiv.hidden = true;
  authSpaceDiv.hidden = false;

  const response = await sendToBackground<ListSpacesResponse>({
    action: 'list-spaces',
  });

  if (!response.success || !response.spaces) {
    showFeedback('error', response.error || 'Impossible de charger les spaces.');
    return;
  }

  // Vider le dropdown (methode safe, pas d'innerHTML)
  while (selectSpace.firstChild) {
    selectSpace.removeChild(selectSpace.firstChild);
  }

  for (const space of response.spaces) {
    const option = document.createElement('option');
    option.value = space.id;
    option.textContent = space.name;
    selectSpace.appendChild(option);
  }
}

async function submitSpace() {
  const spaceId = selectSpace.value;
  const spaceName = selectSpace.options[selectSpace.selectedIndex].textContent || '';

  await setDefaultSpace(spaceId, spaceName);

  // Passer a l'ecran de clip
  authScreen.hidden = true;
  showClipScreen();
  startExtraction();
}

// =============================================
// EXTRACTION
// =============================================

function showClipScreen() {
  clipScreen.hidden = false;
  clipLoading.hidden = false;
  clipForm.hidden = true;
  clipFallback.hidden = true;
}

async function startExtraction() {
  clipLoading.hidden = false;
  clipForm.hidden = true;
  clipFallback.hidden = true;

  // Recuperer l'onglet actif
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) {
    showFallback();
    return;
  }

  try {
    // Injecter le content script dans la page
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ['content.js'],
    });

    // Demander l'extraction au content script
    const response = await chrome.tabs.sendMessage(tab.id, { action: 'extract' }) as ExtractResponse;
    handleExtractResponse(response);
  } catch (err) {
    console.error('Extraction failed:', err);
    showFallback();
  }
}

function handleExtractResponse(response: ExtractResponse) {
  extractedData = response;

  if (response.mode === 'error') {
    showFallback();
    return;
  }

  // Remplir les champs du formulaire
  inputTitle.value = response.title || '';
  inputAuthor.value = response.author || '';
  inputUrl.value = response.url;

  if (response.wordCount) {
    wordCount.textContent = String(response.wordCount);
  }

  // Metadata optionnelles
  if (response.site) {
    metaSite.textContent = response.site;
    metaSite.hidden = false;
    metaExtra.hidden = false;
  }
  if (response.published) {
    metaPublished.textContent = response.published;
    metaPublished.hidden = false;
    metaExtra.hidden = false;
  }

  // Afficher le formulaire
  clipLoading.hidden = true;
  clipForm.hidden = false;

  // Brancher le bouton Clip
  btnClip.addEventListener('click', handleClip);
}

function showFallback() {
  clipLoading.hidden = true;
  clipFallback.hidden = false;
}

// =============================================
// CLIP
// =============================================

async function handleClip() {
  if (!extractedData) return;

  btnClip.disabled = true;
  btnClip.textContent = 'Envoi en cours...';

  // Convertir le contenu en Markdown
  const markdown = extractedData.mode === 'selection'
    ? textToMarkdown(extractedData.content)
    : htmlToMarkdown(extractedData.content);

  const response = await sendToBackground<CreateClipResponse>({
    action: 'create-clip',
    title: inputTitle.value,
    body: markdown,
    source_url: inputUrl.value,
    author: inputAuthor.value || undefined,
    description: extractedData.description || undefined,
  });

  if (response.success) {
    showFeedback('success', 'Clippe dans Anytype !');
    // Fermer le popup apres 1.5s
    setTimeout(() => window.close(), 1500);
  } else {
    showFeedback('error', response.error || 'Erreur lors de la sauvegarde.');
    btnClip.disabled = false;
    btnClip.textContent = 'Clipper dans Anytype';
  }
}

// =============================================
// HELPERS
// =============================================

function showFeedback(type: 'success' | 'error', message: string) {
  feedback.hidden = false;
  feedback.className = `feedback ${type}`;
  feedbackIcon.textContent = type === 'success' ? '\u2713' : '\u2717';
  feedbackText.textContent = message;

  // Auto-hide apres 5s pour les erreurs
  if (type === 'error') {
    setTimeout(() => { feedback.hidden = true; }, 5000);
  }
}

async function sendToBackground<T>(message: Record<string, unknown>): Promise<T> {
  const response = await chrome.runtime.sendMessage(message);
  // Si le background ne repond pas (crash, SW non charge), response est undefined
  if (response === undefined) {
    return { success: false, error: 'Pas de reponse du background. Rechargez l\'extension.' } as T;
  }
  return response;
}
