// === Client API Anytype ===
// Communication avec l'API REST locale d'Anytype (localhost:31009)
// Doc : https://developers.anytype.io/docs/reference/2025-11-08/

import type { Space } from '../types/messages';

// --- Constantes ---

const BASE_URL = 'http://localhost:31009';
const API_VERSION = '2025-11-08';
export const APP_NAME = 'anytype-clipper';

// --- Helper interne pour les requetes ---

interface ApiOptions {
  method: 'GET' | 'POST';
  path: string;
  apiKey?: string;
  body?: Record<string, unknown>;
}

async function apiRequest<T>(options: ApiOptions): Promise<T> {
  const headers: Record<string, string> = {};

  // Content-Type uniquement pour les requetes avec body (POST)
  // Certaines API rejettent Content-Type sur les GET
  if (options.method === 'POST') {
    headers['Content-Type'] = 'application/json';
    headers['Anytype-Version'] = API_VERSION;
  }

  if (options.apiKey) {
    headers['Authorization'] = `Bearer ${options.apiKey}`;
  }

  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${options.path}`, {
      method: options.method,
      headers,
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
  } catch (err) {
    // fetch() throw une TypeError si le reseau est injoignable
    // = Anytype desktop n'est pas lance
    throw new ApiError(0, 'Anytype n\'est pas accessible. Verifiez que l\'application est lancee.');
  }

  if (!response.ok) {
    const text = await response.text().catch(() => '');

    if (response.status === 401) {
      throw new ApiError(401, 'Token expire ou invalide. Reconnectez-vous.');
    }
    if (response.status === 429) {
      throw new ApiError(429, 'Trop de requetes. Reessayez dans quelques secondes.');
    }

    throw new ApiError(response.status, text);
  }

  return response.json();
}

// --- Classe d'erreur custom ---

export class ApiError extends Error {
  constructor(
    public status: number,
    public body: string,
  ) {
    super(`Anytype API error ${status}: ${body}`);
    this.name = 'ApiError';
  }
}

// --- Auth ---

/**
 * Etape 1 du pairing : cree un challenge.
 * Un code 4 digits s'affiche dans l'app Anytype desktop.
 */
export async function createChallenge(): Promise<{ challenge_id: string }> {
  return apiRequest({
    method: 'POST',
    path: '/v1/auth/challenges',
    body: { app_name: APP_NAME },
  });
}

/**
 * Etape 2 du pairing : echange le code 4 digits contre un api_key.
 * L'api_key est un Bearer token pour toutes les requetes suivantes.
 */
export async function exchangeCode(
  challengeId: string,
  code: string,
): Promise<{ api_key: string }> {
  return apiRequest({
    method: 'POST',
    path: '/v1/auth/api_keys',
    // La doc est inconsistante : le guide dit "code", la reference dit "solution"
    // On envoie les deux pour etre compatible
    body: { challenge_id: challengeId, code, solution: code },
  });
}

// --- Spaces ---

/**
 * Liste les spaces disponibles dans le vault Anytype.
 */
export async function listSpaces(apiKey: string): Promise<Space[]> {
  const data = await apiRequest<Record<string, unknown>>({
    method: 'GET',
    path: '/v1/spaces',
    apiKey,
  });

  // Debug : log la reponse pour diagnostiquer le format
  console.log('[anytype-api] listSpaces raw response:', JSON.stringify(data));

  // Extraire le tableau de spaces (robuste face aux variations de format)
  const rawSpaces = data.spaces ?? data.data;
  if (!Array.isArray(rawSpaces)) {
    throw new ApiError(0, `Format inattendu de /v1/spaces: ${JSON.stringify(data).slice(0, 300)}`);
  }

  // Normaliser : l'API peut utiliser "id" ou "space_id" selon l'endpoint
  return rawSpaces.map((s: Record<string, unknown>) => ({
    id: (s.id ?? s.space_id) as string,
    name: (s.name ?? 'Sans nom') as string,
    icon: s.icon as string | undefined,
  }));
}

// --- Objects ---

export interface ClipPayload {
  title: string;
  body: string;          // Contenu Markdown
  source_url: string;
  author?: string;
  description?: string;
}

/**
 * Cree un objet "page" dans Anytype avec le contenu clippe.
 * Ajoute automatiquement le tag "clipping" et l'auteur (si dispo).
 */
export async function createObject(
  apiKey: string,
  spaceId: string,
  payload: ClipPayload,
): Promise<{ object: { id: string } }> {
  // Construire le tableau de properties
  const properties: Record<string, unknown>[] = [
    // tag est une propriete multi-select : le champ s'appelle "tag" (pas "select")
    { key: 'tag', tag: ['clipping'] },
  ];

  if (payload.author) {
    properties.push({ key: 'author', text: payload.author });
  }

  if (payload.description) {
    properties.push({ key: 'description', text: payload.description });
  }

  return apiRequest({
    method: 'POST',
    path: `/v1/spaces/${spaceId}/objects`,
    apiKey,
    body: {
      name: payload.title,
      type_key: 'page',
      body: payload.body,
      source_url: payload.source_url,
      icon: { emoji: '\u{1F4CE}', format: 'emoji' },
      properties,
    },
  });
}
