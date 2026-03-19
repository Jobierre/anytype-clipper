// === Settings Page Logic ===
// Gestion du space par defaut et deconnexion

import { getAuth, setDefaultSpace, clearAuth, getDefaultSpaceName } from '../utils/storage';
import type { ListSpacesResponse } from '../types/messages';

// --- Elements DOM ---

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const statusConnected = $<HTMLElement>('status-connected');
const statusDisconnected = $<HTMLElement>('status-disconnected');
const sectionSpace = $<HTMLElement>('section-space');
const sectionDisconnect = $<HTMLElement>('section-disconnect');
const selectSpace = $<HTMLSelectElement>('select-space');
const btnSaveSpace = $<HTMLButtonElement>('btn-save-space');
const spaceSaved = $<HTMLElement>('space-saved');
const btnDisconnect = $<HTMLButtonElement>('btn-disconnect');

// --- Init ---

document.addEventListener('DOMContentLoaded', init);

async function init() {
  const auth = await getAuth();

  if (!auth) {
    statusDisconnected.hidden = false;
    return;
  }

  // Connecte — afficher les sections
  statusConnected.hidden = false;
  sectionSpace.hidden = false;
  sectionDisconnect.hidden = false;

  // Charger les spaces
  const response = await chrome.runtime.sendMessage({ action: 'list-spaces' }) as ListSpacesResponse;

  if (response.success && response.spaces) {
    const currentSpaceName = await getDefaultSpaceName();

    for (const space of response.spaces) {
      const option = document.createElement('option');
      option.value = space.id;
      option.textContent = space.name;
      // Pre-selectionner le space actuel
      if (space.id === auth.spaceId) {
        option.selected = true;
      }
      selectSpace.appendChild(option);
    }
  }

  // Event listeners
  btnSaveSpace.addEventListener('click', saveSpace);
  btnDisconnect.addEventListener('click', disconnect);
}

async function saveSpace() {
  const spaceId = selectSpace.value;
  const spaceName = selectSpace.options[selectSpace.selectedIndex].textContent || '';

  await setDefaultSpace(spaceId, spaceName);

  spaceSaved.hidden = false;
  setTimeout(() => { spaceSaved.hidden = true; }, 3000);
}

async function disconnect() {
  await clearAuth();
  // Recharger la page pour refleter l'etat deconnecte
  window.location.reload();
}
