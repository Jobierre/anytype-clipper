// === Background Service Worker ===
// Gere toute la communication avec l'API Anytype
// Centralise les appels API pour garantir leur completion meme si le popup se ferme

import { createChallenge, exchangeCode, listSpaces, createObject, listProperties, ApiError } from './utils/anytype-api';
import type { ClipPayload } from './utils/anytype-api';
import { getAuth, getApiKey, setAuth, setDefaultSpace } from './utils/storage';
import type {
  BackgroundRequest,
  CreateChallengeResponse,
  ExchangeCodeResponse,
  ListSpacesResponse,
  CreateClipResponse,
} from './types/messages';

chrome.runtime.onMessage.addListener((msg: BackgroundRequest, _sender, sendResponse) => {
  // Chaque action est geree par une fonction async
  // On appelle handleMessage() et on retourne true pour garder le canal ouvert
  handleMessage(msg).then(sendResponse);
  return true;
});

async function handleMessage(
  msg: BackgroundRequest
): Promise<CreateChallengeResponse | ExchangeCodeResponse | ListSpacesResponse | CreateClipResponse> {
  try {
    switch (msg.action) {
      case 'create-challenge':
        return await handleCreateChallenge();
      case 'exchange-code':
        return await handleExchangeCode(msg.challenge_id, msg.code);
      case 'list-spaces':
        return await handleListSpaces();
      case 'create-clip':
        return await handleCreateClip(msg);
      default:
        return { success: false, error: 'Action inconnue' };
    }
  } catch (err) {
    const message = err instanceof ApiError
      ? err.message
      : `Erreur inattendue: ${err instanceof Error ? err.message : String(err)}`;
    return { success: false, error: message };
  }
}

// --- Handlers ---

async function handleCreateChallenge(): Promise<CreateChallengeResponse> {
  const data = await createChallenge();
  return { success: true, challenge_id: data.challenge_id };
}

async function handleExchangeCode(
  challengeId: string,
  code: string,
): Promise<ExchangeCodeResponse> {
  const data = await exchangeCode(challengeId, code);
  await setAuth(data.api_key);
  return { success: true };
}

async function handleListSpaces(): Promise<ListSpacesResponse> {
  // Utilise getApiKey() car pendant le flow d'auth, le space_id n'est pas encore defini
  const apiKey = await getApiKey();
  if (!apiKey) {
    return { success: false, error: 'Non connecte. Veuillez vous authentifier.' };
  }
  console.log('[background] listSpaces: apiKey found, calling API...');
  const spaces = await listSpaces(apiKey);
  console.log('[background] listSpaces: got', spaces.length, 'spaces');
  return { success: true, spaces };
}

async function handleCreateClip(
  msg: { title: string; body: string; source_url: string; author?: string; description?: string },
): Promise<CreateClipResponse> {
  const auth = await getAuth();
  if (!auth) {
    return { success: false, error: 'Non connecte. Veuillez vous authentifier.' };
  }

  // Debug : lister les properties du space pour trouver les bonnes keys
  try {
    const props = await listProperties(auth.apiKey, auth.spaceId);
    console.log('[background] Properties disponibles dans le space:');
    for (const p of props) {
      console.log(`  - key="${p.key}" name="${p.name}" format="${p.format}" id="${p.id}"`);
    }
  } catch (err) {
    console.warn('[background] Impossible de lister les properties:', err);
  }

  const payload: ClipPayload = {
    title: msg.title,
    body: msg.body,
    source_url: msg.source_url,
    author: msg.author,
    description: msg.description,
  };

  const result = await createObject(auth.apiKey, auth.spaceId, payload);
  return { success: true, object_id: result.object.id };
}
