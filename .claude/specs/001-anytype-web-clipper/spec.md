# 001 - Anytype Web Clipper

## Metadata
- Cree : 2026-03-19
- Status : In Progress
- Branche : feature/001-anytype-web-clipper

## Resume
Extension Chrome qui extrait le contenu principal d'une page web (article, auteur, URL) en ignorant le bruit (nav bars, icones reseaux sociaux, pubs) et le sauvegarde comme objet Markdown dans Anytype via l'API REST locale, avec un tag "clipping" automatique.

## Contexte & Motivation
Les extensions Anytype existantes (dont le Web Clipper officiel v0.0.8) capturent la page entiere sans filtrage intelligent du contenu. Le resultat est pollue par les barres de navigation, icones reseaux sociaux, footers, pubs, etc. L'objectif est une extension qui extrait **uniquement le contenu pertinent**, inspiree de l'approche Obsidian Web Clipper.

## Architecture Technique

### Stack
- **Manifest V3** (Chrome Extension)
- **TypeScript** — langage principal
- **Defuddle** (^0.14.0+) — extraction intelligente de contenu (meme lib que l'Obsidian Clipper)
  - Browser : `new Defuddle(document, { url, removeExactSelectors: true, removePartialSelectors: true }).parse()`
  - Retourne : `content` (HTML), `title`, `author`, `published`, `description`, `domain`, `site`, `favicon`, `image`, `wordCount`
  - Options `removeExactSelectors` et `removePartialSelectors` sont `true` par defaut → supprime pubs, boutons sociaux, nav automatiquement
  - **Note** : En mode browser, Defuddle retourne du HTML. La conversion Markdown n'est dispo qu'en mode Node (`markdown: true`). Il faut donc Turndown cote browser.
- **DOMPurify** — sanitization HTML avant traitement
- **Turndown** — conversion HTML → Markdown (necessaire car Defuddle browser retourne du HTML)
- **webextension-polyfill** — compatibilite cross-browser (optionnel, future Firefox)

### Communication avec Anytype
- **API REST locale** : `http://localhost:31009`
- **Version API** : `Anytype-Version: 2025-11-08`
- **Authentification** : Challenge-based (4-digit code affiche dans l'app desktop)
  1. `POST /v1/auth/challenges` avec `{ "app_name": "anytype-clipper" }` → recoit `{ "challenge_id": "..." }`
  2. L'utilisateur saisit le code 4 digits affiche dans Anytype desktop
  3. `POST /v1/auth/api_keys` avec `{ "challenge_id": "...", "code": "1234" }` → recoit `{ "api_key": "..." }`
- **Creation d'objet** : `POST /v1/spaces/{space_id}/objects`
  ```json
  {
    "name": "Titre de l'article",
    "type_key": "page",
    "body": "## Contenu Markdown extrait...",
    "source_url": "https://example.com/article",
    "icon": { "emoji": "📎", "format": "emoji" },
    "properties": [
      { "key": "tag", "select": "clipping" },
      { "key": "author", "text": "Nom de l'auteur" },
      { "key": "description", "text": "Description/excerpt" }
    ]
  }
  ```
- **Headers requis** : `Authorization: Bearer <api_key>`, `Content-Type: application/json`, `Anytype-Version: 2025-11-08`

### Structure de l'extension
```
src/
  background.ts        — Service worker, gestion lifecycle
  content.ts           — Content script, extraction via Defuddle
  popup/               — UI popup (HTML + TS + CSS)
    popup.html
    popup.ts
    popup.css
  settings/            — Page de configuration
    settings.html
    settings.ts
  utils/
    anytype-api.ts     — Client API Anytype (auth, CRUD)
    extractor.ts       — Extraction contenu + conversion Markdown
    sanitizer.ts       — Nettoyage HTML (DOMPurify)
manifest.json          — Manifest V3
```

## Scenarios Utilisateur

### [P1] Clip rapide d'une page web
**Description** : L'utilisateur est sur une page web (article, blog, doc) et veut sauvegarder le contenu principal dans Anytype.
**Criteres d'acceptation** :
- GIVEN l'utilisateur est sur une page web avec du contenu textuel
- WHEN il clique sur l'icone de l'extension
- THEN un popup s'ouvre avec un apercu du contenu extrait (titre, auteur detecte, URL) et un bouton "Clip"

- GIVEN le popup est ouvert avec le contenu extrait
- WHEN l'utilisateur clique sur "Clip"
- THEN l'objet est cree dans Anytype via `POST /v1/spaces/{space_id}/objects` avec :
  - `name` = titre, `body` = contenu Markdown, `source_url` = URL de la page
  - `properties` incluant `tag: "clipping"` et `author` (si detecte)
  - `type_key` = "page"
- AND une notification de succes s'affiche

### [P1] Edition avant sauvegarde
**Description** : L'utilisateur peut modifier les metadonnees avant de clipper.
**Criteres d'acceptation** :
- GIVEN le popup est ouvert avec le contenu extrait
- WHEN l'utilisateur modifie le titre, ajoute/retire des tags, ou change l'auteur
- THEN les modifications sont prises en compte lors de la sauvegarde

### [P1] Premiere connexion (pairing)
**Description** : L'utilisateur connecte l'extension a son instance Anytype pour la premiere fois.
**Criteres d'acceptation** :
- GIVEN l'extension est installee et pas encore connectee
- WHEN l'utilisateur ouvre le popup
- THEN il voit un ecran de connexion avec un bouton "Se connecter a Anytype"

- GIVEN l'utilisateur clique sur "Se connecter"
- WHEN l'API de challenge est appelee
- THEN un code 4 digits s'affiche dans l'app Anytype desktop
- AND l'extension demande de saisir ce code

- GIVEN l'utilisateur saisit le code correct
- WHEN le token est genere avec succes
- THEN le token est stocke de facon securisee (chrome.storage.local)
- AND l'utilisateur est redirige vers le popup principal

### [P1] Selection manuelle (fallback)
**Description** : Quand Defuddle ne peut pas extraire de contenu propre (SPA, page dynamique), l'utilisateur peut selectionner manuellement du texte.
**Criteres d'acceptation** :
- GIVEN l'utilisateur a selectionne du texte sur la page avant de cliquer sur l'extension
- WHEN il ouvre le popup
- THEN le contenu selectionne est utilise a la place de l'extraction automatique
- AND le titre et l'URL sont quand meme extraits automatiquement

- GIVEN Defuddle ne detecte pas de contenu principal
- WHEN le popup s'ouvre
- THEN un message indique que l'extraction automatique n'a pas fonctionne
- AND propose de selectionner manuellement du texte sur la page

### [P2] Configuration du Space par defaut
**Description** : L'utilisateur configure le space Anytype de destination.
**Criteres d'acceptation** :
- GIVEN l'utilisateur ouvre les parametres de l'extension
- WHEN il selectionne un space dans la liste (recuperee via l'API)
- THEN ce space est sauvegarde comme destination par defaut pour les futurs clips

### [P2] Gestion des erreurs de connexion
**Description** : L'extension gere proprement les cas ou Anytype n'est pas lance.
**Criteres d'acceptation** :
- GIVEN l'app Anytype desktop n'est pas lancee
- WHEN l'utilisateur essaie de clipper
- THEN un message d'erreur clair s'affiche : "Anytype n'est pas lance. Demarrez l'application et reessayez."

## Requirements
- REQ-001 : L'extension utilise Defuddle pour extraire le contenu principal de la page en ignorant nav bars, headers, footers, pubs, icones reseaux sociaux
- REQ-002 : Le contenu extrait est converti en Markdown propre avant envoi a Anytype
- REQ-003 : L'objet cree dans Anytype contient : `name` (titre), `body` (Markdown), `source_url`, `type_key: "page"`, et `properties` avec tag "clipping" + auteur (si detecte)
- REQ-004 : L'authentification utilise le flow challenge 4-digits : `POST /v1/auth/challenges` → `POST /v1/auth/api_keys` (localhost:31009)
- REQ-005 : Le token API est stocke dans chrome.storage.local et reutilise pour les requetes suivantes
- REQ-006 : Un space par defaut est configurable dans les settings de l'extension
- REQ-007 : Le popup permet de modifier le titre, l'auteur et les tags avant sauvegarde
- REQ-008 : Si du texte est selectionne sur la page, il est utilise a la place de l'extraction automatique
- REQ-009 : L'extension affiche un message d'erreur explicite si Anytype n'est pas accessible (localhost:31009 unreachable)
- REQ-010 : Le HTML extrait est sanitize via DOMPurify avant traitement
- REQ-011 : L'extension utilise Manifest V3 (Chrome)
- REQ-012 : Le contenu est envoye via `POST /v1/spaces/{space_id}/objects` avec les headers `Authorization: Bearer`, `Content-Type: application/json`, `Anytype-Version: 2025-11-08`
- REQ-013 : Defuddle est configure avec `removeExactSelectors: true` et `removePartialSelectors: true` pour supprimer automatiquement pubs, boutons sociaux, nav
- REQ-014 : Les metadonnees enrichies de Defuddle (published, image, favicon, site, description) sont exploitees quand disponibles

## Hors Scope
- Support Firefox/Safari (future iteration)
- Extraction de contenu multimedia (videos, podcasts)
- Templates personnalisables (a la Obsidian Clipper)
- Synchronisation bidirectionnelle avec Anytype
- Mode highlight/annotation sur la page
- Side panel (uniquement popup)
- Gestion offline / queue de clips

## Criteres de Succes
- L'extraction de contenu produit du Markdown propre sur 90%+ des sites d'articles/blogs testes
- Le temps entre le clic et la confirmation de sauvegarde est < 3 secondes
- Le pairing avec Anytype fonctionne du premier coup avec le flow challenge
- Le tag "clipping" est systematiquement applique sur chaque objet cree
