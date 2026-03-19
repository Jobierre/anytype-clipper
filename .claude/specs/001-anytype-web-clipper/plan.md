# Plan Technique - 001 Anytype Web Clipper

## Contexte Technique
- Stack : TypeScript + Manifest V3 (Chrome Extension) — projet from scratch
- Fichiers impactes : tous (nouveau projet)
- Dependencies existantes : aucune
- Dependencies nouvelles :
  - `defuddle` (^0.14.0) — extraction de contenu
  - `dompurify` (^3.x) — sanitization HTML
  - `turndown` (^7.x) — conversion HTML → Markdown
  - `vite` (^6.x) — build tool
  - `@anthropic-ai/vite-plugin-web-extension` ou config Vite manuelle — bundling extension

## Approche

Architecture en 3 couches classiques d'extension Chrome : **content script** (extraction dans la page), **popup** (UI utilisateur), **background service worker** (API Anytype). Le content script injecte Defuddle dans le DOM de la page active pour extraire le contenu propre. Le popup affiche un apercu editable et orchestre le flow. Le background gere toute la communication avec l'API Anytype (auth + CRUD) pour garantir la completion des requetes meme si le popup se ferme.

On privilegiera la simplicite : pas de framework UI (vanilla TS + HTML/CSS), pas de state management lib. Vite pour le build car rapide et TypeScript natif.

## Decisions Techniques

| Decision | Choix | Raison | Alternatives rejetees |
|----------|-------|--------|-----------------------|
| Build tool | **Vite** config manuelle | Rapide, TS natif, config legere pour multi-entrypoints | Webpack (trop verbeux), esbuild brut (pas de dev server) |
| Framework UI | **Vanilla TS + HTML/CSS** | MVP rapide, pas de overhead, popup simple | React/Preact (overkill pour 2 ecrans), Svelte (dep supplementaire) |
| Extraction contenu | **Defuddle dans content script** | Besoin d'acces au DOM de la page. Meme lib que l'Obsidian Clipper, prouvee | Readability.js (moins de features, plus ancien) |
| Conversion Markdown | **Turndown dans le popup** | Pas besoin du DOM de la page, allege le content script | Defuddle `markdown: true` (Node-only, pas dispo browser) |
| API calls | **Background service worker** | Plus fiable que le popup (qui peut se fermer), centralise la logique API | Popup direct (risque de requete interrompue) |
| Stockage auth | **chrome.storage.local** | Persiste entre sessions, accessible depuis popup + background | localStorage (pas accessible depuis service worker) |
| CSS | **Plain CSS** avec variables | Simple, pas de build step supplementaire, suffisant pour un popup | Tailwind (overhead pour si peu d'UI) |

## Flux de Donnees

```
┌─────────────┐     chrome.scripting      ┌──────────────┐
│             │ ───── executeScript ─────> │              │
│   POPUP     │                           │ CONTENT SCRIPT│
│ (popup.ts)  │ <── chrome.runtime.msg ── │ (content.ts)  │
│             │     {title, author,       │  Defuddle     │
│  - Preview  │      html, url, ...}      │  extraction   │
│  - Edit     │                           └──────────────┘
│  - Clip btn │
└──────┬──────┘
       │ chrome.runtime.sendMessage
       │ {action: "create-clip", data: {...}}
       ▼
┌──────────────┐      fetch()       ┌──────────────────┐
│  BACKGROUND  │ ──────────────────>│  ANYTYPE API      │
│ (background  │                    │  localhost:31009   │
│   .ts)       │ <─── response ─────│                    │
│              │                    │  /v1/auth/...     │
│ - Auth flow  │                    │  /v1/spaces/...   │
│ - API calls  │                    │  /v1/spaces/x/    │
│ - Storage    │                    │    objects        │
└──────────────┘                    └──────────────────┘
```

## Structure des Changements

### Fichiers a creer

```
anytype-clipper/
├── manifest.json                    — Manifest V3 Chrome Extension
├── package.json                     — Dependencies + scripts npm
├── tsconfig.json                    — Config TypeScript
├── vite.config.ts                   — Config Vite multi-entrypoints
├── src/
│   ├── background.ts                — Service worker : API Anytype, auth, messaging
│   ├── content.ts                   — Content script : extraction Defuddle + selection
│   ├── popup/
│   │   ├── popup.html               — Structure HTML du popup
│   │   ├── popup.ts                 — Logique popup : preview, edit, clip, auth UI
│   │   └── popup.css                — Styles du popup
│   ├── settings/
│   │   ├── settings.html            — Page de configuration
│   │   ├── settings.ts              — Logique settings : space selector, deconnexion
│   │   └── settings.css             — Styles settings
│   ├── utils/
│   │   ├── anytype-api.ts           — Client API Anytype (auth challenge, create object, list spaces)
│   │   ├── extractor.ts             — Wrapper Defuddle + fallback selection manuelle
│   │   ├── markdown.ts              — Sanitization DOMPurify + conversion Turndown
│   │   └── storage.ts               — Helpers chrome.storage.local (get/set api_key, space_id)
│   └── types/
│       └── messages.ts              — Types TypeScript pour les messages inter-composants
├── icons/
│   ├── icon-16.png
│   ├── icon-32.png
│   ├── icon-48.png
│   └── icon-128.png
└── README.md                        — Instructions d'installation et d'utilisation
```

### manifest.json (structure prevue)

```json
{
  "manifest_version": 3,
  "name": "Anytype Clipper",
  "version": "0.1.0",
  "description": "Clip web articles to Anytype with clean content extraction",
  "permissions": [
    "activeTab",
    "scripting",
    "storage"
  ],
  "host_permissions": [
    "http://localhost:31009/*"
  ],
  "background": {
    "service_worker": "src/background.ts"
  },
  "action": {
    "default_popup": "src/popup/popup.html",
    "default_icon": {
      "16": "icons/icon-16.png",
      "32": "icons/icon-32.png",
      "48": "icons/icon-48.png",
      "128": "icons/icon-128.png"
    }
  },
  "icons": {
    "16": "icons/icon-16.png",
    "48": "icons/icon-48.png",
    "128": "icons/icon-128.png"
  },
  "options_page": "src/settings/settings.html"
}
```

## Mapping Requirements → Implementation

| Requirement | Fichier(s) | Approche |
|-------------|-----------|----------|
| REQ-001 Extraction Defuddle | `content.ts`, `extractor.ts` | `new Defuddle(document, { url }).parse()` dans content script, retourne HTML + metadata |
| REQ-002 Conversion Markdown | `markdown.ts` | DOMPurify.sanitize(html) → TurndownService().turndown(cleanHtml) dans le popup |
| REQ-003 Objet Anytype complet | `anytype-api.ts`, `background.ts` | POST /v1/spaces/{id}/objects avec name, body, source_url, type_key, properties[tag, author] |
| REQ-004 Auth challenge | `anytype-api.ts`, `popup.ts` | POST /v1/auth/challenges → UI code 4 digits → POST /v1/auth/api_keys |
| REQ-005 Stockage token | `storage.ts` | chrome.storage.local.set({api_key}) / .get(['api_key']) |
| REQ-006 Space configurable | `settings.ts`, `anytype-api.ts` | GET /v1/spaces → dropdown → chrome.storage.local.set({space_id}) |
| REQ-007 Edition avant clip | `popup.ts`, `popup.html` | Champs input editables : titre, auteur, tags. Pre-remplis par Defuddle |
| REQ-008 Selection manuelle | `content.ts`, `extractor.ts` | `window.getSelection()` avant Defuddle. Si selection non-vide → utiliser a la place |
| REQ-009 Erreur connexion | `anytype-api.ts`, `popup.ts` | try/catch sur fetch localhost:31009, affiche message explicite si TypeError (network) |
| REQ-010 Sanitization | `markdown.ts` | DOMPurify.sanitize(html) avant Turndown |
| REQ-011 Manifest V3 | `manifest.json` | manifest_version: 3, service_worker, action, permissions |
| REQ-012 Headers API | `anytype-api.ts` | Headers Authorization, Content-Type, Anytype-Version sur chaque requete |
| REQ-013 Options Defuddle | `extractor.ts` | removeExactSelectors + removePartialSelectors sont true par defaut, rien a configurer |
| REQ-014 Metadonnees enrichies | `content.ts`, `popup.ts` | Afficher published, image, site dans le popup quand dispo. Stocker description dans properties |

## Detail Implementation par Composant

### 1. `src/utils/anytype-api.ts` — Client API

```typescript
// Constantes
const BASE_URL = 'http://localhost:31009';
const API_VERSION = '2025-11-08';
const APP_NAME = 'anytype-clipper';

// Fonctions exportees :
export async function createChallenge(): Promise<{challenge_id: string}>
export async function exchangeCode(challengeId: string, code: string): Promise<{api_key: string}>
export async function listSpaces(apiKey: string): Promise<Space[]>
export async function createObject(apiKey: string, spaceId: string, payload: ClipPayload): Promise<AnytypeObject>

// Chaque fonction :
// - Ajoute les headers requis (Authorization, Anytype-Version, Content-Type)
// - Gere les erreurs HTTP (401 → token expire, 429 → rate limit, network error → Anytype pas lance)
```

### 2. `src/content.ts` — Content Script

```typescript
// Ecoute les messages du popup
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.action === 'extract') {
    const selection = window.getSelection()?.toString();

    if (selection && selection.length > 0) {
      // Fallback : selection manuelle
      sendResponse({
        mode: 'selection',
        content: selection,
        title: document.title,
        url: window.location.href
      });
    } else {
      // Extraction Defuddle
      const result = new Defuddle(document, { url: window.location.href }).parse();
      sendResponse({
        mode: 'defuddle',
        content: result.content,       // HTML
        title: result.title,
        author: result.author,
        published: result.published,
        description: result.description,
        site: result.site,
        image: result.image,
        favicon: result.favicon,
        url: window.location.href,
        wordCount: result.wordCount
      });
    }
    return true; // async response
  }
});
```

### 3. `src/popup/popup.ts` — Popup Logic

```
Flux principal :
1. onLoad → check storage for api_key
   → Si absent : afficher ecran auth
   → Si present : envoyer msg 'extract' au content script
2. Reception reponse extraction → remplir les champs du formulaire
3. Gestion des champs editables (titre, auteur, tags)
4. Clic "Clip" →
   a. Sanitize HTML (DOMPurify)
   b. Convertir en Markdown (Turndown)
   c. Envoyer msg 'create-clip' au background
   d. Afficher loader
5. Reception reponse → afficher succes/erreur
```

### 4. `src/background.ts` — Service Worker

```
Message handlers :
- 'create-challenge' → anytype-api.createChallenge()
- 'exchange-code'    → anytype-api.exchangeCode(challengeId, code) → store api_key
- 'list-spaces'      → anytype-api.listSpaces(apiKey)
- 'create-clip'      → anytype-api.createObject(apiKey, spaceId, payload)

Chaque handler :
1. Recupere api_key/space_id depuis chrome.storage.local
2. Appelle la fonction API correspondante
3. Retourne le resultat ou l'erreur au caller
```

### 5. `src/utils/storage.ts` — Storage Helpers

```typescript
interface StorageData {
  api_key?: string;
  space_id?: string;
  space_name?: string;
}

export async function getAuth(): Promise<{apiKey: string, spaceId: string} | null>
export async function setAuth(apiKey: string): Promise<void>
export async function setDefaultSpace(spaceId: string, spaceName: string): Promise<void>
export async function clearAuth(): Promise<void>
```

## Phases d'Implementation (ordre recommande)

### Phase 1 — Squelette (30 min)
1. Init npm, installer deps (defuddle, dompurify, turndown, vite, typescript)
2. Creer manifest.json, tsconfig.json, vite.config.ts
3. Structure des dossiers
4. Build de base qui produit un dist/ chargeable dans Chrome

### Phase 2 — Auth Flow (1h)
1. `anytype-api.ts` : createChallenge + exchangeCode
2. `storage.ts` : get/set api_key
3. `background.ts` : message handlers auth
4. `popup.ts` + `popup.html` : ecran de connexion avec input 4 digits
5. Test : pairing avec Anytype desktop

### Phase 3 — Extraction de Contenu (1h)
1. `extractor.ts` : wrapper Defuddle
2. `content.ts` : extraction + detection selection
3. `markdown.ts` : DOMPurify + Turndown pipeline
4. `popup.ts` : envoi message extract, affichage preview
5. Test : extraire un article de blog

### Phase 4 — Clip & Sauvegarde (45 min)
1. `anytype-api.ts` : createObject avec payload complet
2. `background.ts` : handler create-clip
3. `popup.ts` : bouton Clip, formulaire editable, envoi, feedback
4. Test : clipper un article et verifier dans Anytype

### Phase 5 — Settings & Polish (30 min)
1. `anytype-api.ts` : listSpaces
2. `settings.ts` + `settings.html` : page config space par defaut
3. Gestion erreurs (Anytype pas lance, token expire, extraction echouee)
4. Icons de l'extension
5. Test end-to-end complet

## Risques et Mitigations

| Risque | Impact | Probabilite | Mitigation |
|--------|--------|-------------|------------|
| Defuddle ne fonctionne pas dans un content script MV3 (CSP) | Haut | Moyen | Tester tot en Phase 1. Fallback : injecter via `chrome.scripting.executeScript` dans le main world |
| L'API Anytype ne cree pas automatiquement le tag "clipping" s'il n'existe pas | Moyen | Moyen | Tester en Phase 4. Si besoin : ajouter un step de creation de tag via l'API tags |
| Le popup se ferme avant la fin de la requete API | Moyen | Bas | Les API calls passent par le background service worker, pas le popup |
| Turndown produit du Markdown degrade sur certains sites | Bas | Moyen | Configurer les rules Turndown (headings, links, images). Acceptable pour MVP |
| CORS bloque les requetes vers localhost:31009 | Haut | Bas | `host_permissions` dans manifest.json devrait suffire. Le background service worker n'est pas soumis aux memes restrictions CORS |
| Selection manuelle retourne du texte brut sans mise en forme | Bas | Haut | Acceptable pour MVP. Phase future : recuperer le HTML de la selection via Range API |

## Questions Resolues

1. **Icones** : Placeholders generes (SVG simples). A remplacer plus tard.
2. **Tag "clipping"** : Existe deja dans Anytype — pas besoin de logique de creation de tag.
3. **Type d'objet** : `type_key: "page"` confirme.
