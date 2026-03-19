# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Build Commands

```bash
npm run build      # Build production → dist/
npm run dev        # Watch mode (rebuild on change)
npm run typecheck  # TypeScript check (no emit)
```

Apres build, charger `dist/` dans `chrome://extensions/` (mode developpeur → Charger l'extension non empaquetee).

## Architecture

Extension Chrome Manifest V3 avec 3 couches qui communiquent via `chrome.runtime.sendMessage()` :

```
POPUP (popup.ts)          → UI : auth, preview, edit, clip
  ↕ messages
BACKGROUND (background.ts) → API Anytype (localhost:31009)
  ↕ messages
CONTENT SCRIPT (content.ts) → Extraction Defuddle dans le DOM de la page
```

- **Content script** : injecte dynamiquement via `chrome.scripting.executeScript` (pas declare dans manifest). Bundle Defuddle dedans (~163KB standalone).
- **Background service worker** : module ES (`"type": "module"` dans manifest). Orchestre tous les appels API Anytype. Pattern : `handleMessage(msg).then(sendResponse); return true;`
- **Popup** : vanilla TS, pas de framework. Delegue les API calls au background, fait la conversion Markdown (DOMPurify + Turndown).
- **Settings** : page options separee pour changer le space par defaut.

## API Anytype — Pieges importants

L'API locale Anytype (localhost:31009) a des comportements non documentes :

### Headers selon le verbe HTTP
POST/PATCH : envoyer `Content-Type: application/json` + `Anytype-Version: 2025-11-08`
GET : NE PAS envoyer Content-Type ni Anytype-Version (l'API les rejette sur GET).

### Properties — format des valeurs
Le champ JSON de la valeur depend du format de la property Anytype :

| Format property | Champ JSON | Type valeur |
|----------------|------------|-------------|
| text | `text` | string |
| checkbox | `checkbox` | boolean |
| select | `select` | string |
| url | `text` (**pas** `url`) | string |
| multi_select | `multi_select` | string[] (**tag IDs**, pas noms) |

Pour les tags multi_select, il faut d'abord chercher l'ID via `GET /v1/spaces/{id}/properties/{prop_id}/tags`.

### Properties — toujours dynamiques
Ne jamais hardcoder les property keys ou IDs. Utiliser `GET /v1/spaces/{id}/properties` pour les trouver. Les properties system et custom peuvent avoir le meme nom mais des keys differentes (ex: "source" existait en double).

### Auth flow
Le champ pour le code 4 digits est inconsistant dans la doc (`code` vs `solution`). On envoie les deux.
`getAuth()` exige api_key + space_id. Utiliser `getApiKey()` quand seul le token est necessaire (ex: list-spaces pendant le flow d'auth).

## Vite Config

`root: src/` + `base: ''` pour que les HTML sortent au bon chemin avec des chemins relatifs (obligatoire pour les extensions Chrome). Plugin custom `copy-extension-files` copie manifest.json et icons/ dans dist/.

## Specs et bugs

Les specifications, le plan technique et l'historique des bugs resolus sont dans `.claude/specs/001-anytype-web-clipper/`. Consulter `bug_resolve.md` avant de modifier l'API client.
