// === Helpers chrome.storage.local ===
// Centralise tous les acces au stockage de l'extension
// chrome.storage.local persiste entre les sessions et est accessible
// depuis le popup, le background et les content scripts

interface StorageData {
  api_key?: string;
  space_id?: string;
  space_name?: string;
}

const STORAGE_KEYS: (keyof StorageData)[] = ['api_key', 'space_id', 'space_name'];

/**
 * Recupere le token API et le space par defaut.
 * Retourne null si pas encore connecte.
 */
export async function getAuth(): Promise<{ apiKey: string; spaceId: string } | null> {
  const data = await chrome.storage.local.get(['api_key', 'space_id']) as StorageData;
  if (!data.api_key || !data.space_id) {
    return null;
  }
  return { apiKey: data.api_key, spaceId: data.space_id };
}

/**
 * Recupere uniquement le token API (sans exiger le space_id).
 * Utile pendant le flow d'auth quand le space n'est pas encore choisi.
 */
export async function getApiKey(): Promise<string | null> {
  const data = await chrome.storage.local.get(['api_key']) as StorageData;
  return data.api_key ?? null;
}

/**
 * Stocke le token API apres un pairing reussi.
 */
export async function setAuth(apiKey: string): Promise<void> {
  await chrome.storage.local.set({ api_key: apiKey });
}

/**
 * Stocke le space par defaut choisi par l'utilisateur.
 */
export async function setDefaultSpace(spaceId: string, spaceName: string): Promise<void> {
  await chrome.storage.local.set({ space_id: spaceId, space_name: spaceName });
}

/**
 * Recupere le nom du space par defaut (pour affichage).
 */
export async function getDefaultSpaceName(): Promise<string | null> {
  const data = await chrome.storage.local.get(['space_name']) as StorageData;
  return data.space_name ?? null;
}

/**
 * Supprime toutes les donnees stockees (deconnexion).
 */
export async function clearAuth(): Promise<void> {
  await chrome.storage.local.remove(STORAGE_KEYS);
}
