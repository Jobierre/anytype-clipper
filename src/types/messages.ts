// === Types pour les messages entre composants de l'extension ===
// Content script <-> Popup <-> Background communiquent via chrome.runtime.sendMessage
// Chaque message a un `action` qui identifie son type (comme un "endpoint")

// --- Extraction (Popup -> Content Script) ---

export interface ExtractRequest {
  action: 'extract';
}

export interface ExtractResponse {
  mode: 'defuddle' | 'selection' | 'error';
  content: string;       // HTML (defuddle) ou texte brut (selection)
  title: string;
  url: string;
  author?: string;
  published?: string;
  description?: string;
  site?: string;
  image?: string;
  favicon?: string;
  wordCount?: number;
  error?: string;        // Message d'erreur si mode === 'error'
}

// --- Auth (Popup -> Background) ---

export interface CreateChallengeRequest {
  action: 'create-challenge';
}

export interface CreateChallengeResponse {
  success: boolean;
  challenge_id?: string;
  error?: string;
}

export interface ExchangeCodeRequest {
  action: 'exchange-code';
  challenge_id: string;
  code: string;
}

export interface ExchangeCodeResponse {
  success: boolean;
  error?: string;
}

// --- Spaces (Popup/Settings -> Background) ---

export interface ListSpacesRequest {
  action: 'list-spaces';
}

export interface ListSpacesResponse {
  success: boolean;
  spaces?: Space[];
  error?: string;
}

export interface Space {
  id: string;
  name: string;
  icon?: string;
}

// --- Clip (Popup -> Background) ---

export interface CreateClipRequest {
  action: 'create-clip';
  title: string;
  body: string;          // Contenu Markdown
  source_url: string;
  author?: string;
  description?: string;
}

export interface CreateClipResponse {
  success: boolean;
  object_id?: string;
  error?: string;
}

// --- Union types pour le dispatch des messages ---

export type BackgroundRequest =
  | CreateChallengeRequest
  | ExchangeCodeRequest
  | ListSpacesRequest
  | CreateClipRequest;

export type BackgroundResponse =
  | CreateChallengeResponse
  | ExchangeCodeResponse
  | ListSpacesResponse
  | CreateClipResponse;
