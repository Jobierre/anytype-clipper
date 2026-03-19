# Taches - 001 Anytype Web Clipper

> Ce fichier guide l'implementation entre les sessions.
> Cocher les taches completees. Reprendre a la premiere tache non-cochee.
> Ne pas modifier l'ordre des taches sans raison.

## Phase 1 — Setup & Squelette

- [x] [T001] Init npm avec package.json (name, version, scripts build/dev) — `package.json`
- [x] [T002] Installer dependencies : defuddle, dompurify, turndown + types — `package.json`
- [x] [T003] Installer dev dependencies : vite, typescript, @types/chrome — `package.json`
- [x] [T004] Creer tsconfig.json (target ES2020, module ESNext, strict, outDir dist) — `tsconfig.json`
- [x] [T005] [REQ-011] Creer manifest.json Manifest V3 (permissions, host_permissions, service_worker, action, options_page) — `manifest.json`
- [x] [T006] Creer vite.config.ts multi-entrypoints (background, content, popup, settings) avec copie manifest + icons — `vite.config.ts`
- [x] [T007] Creer la structure de dossiers src/ (background, content, popup/, settings/, utils/, types/) — `src/`
- [x] [T008] Generer icones placeholder (SVG→PNG 16/32/48/128) — `icons/`
- [x] [T009] Valider que `npm run build` produit un dist/ chargeable dans chrome://extensions — `dist/`

## Phase 2 — Types & Utilitaires de Base

- [x] [T010] Creer les types de messages inter-composants (ExtractRequest, ExtractResponse, ClipRequest, ClipResponse, AuthMessages) — `src/types/messages.ts`
- [x] [T011] [REQ-005] Creer storage.ts : getAuth, setAuth, setDefaultSpace, clearAuth avec chrome.storage.local — `src/utils/storage.ts`
- [x] [T012] [REQ-004][REQ-012] Creer anytype-api.ts : constantes (BASE_URL, API_VERSION, APP_NAME) + fonction helper pour headers — `src/utils/anytype-api.ts`
- [x] [T013] [REQ-004] Implementer createChallenge() : POST /v1/auth/challenges — `src/utils/anytype-api.ts`
- [x] [T014] [REQ-004] Implementer exchangeCode() : POST /v1/auth/api_keys → retourne api_key — `src/utils/anytype-api.ts`
- [x] [T015] [REQ-006] Implementer listSpaces() : GET /v1/spaces — `src/utils/anytype-api.ts`
- [x] [T016] [REQ-003][REQ-012] Implementer createObject() : POST /v1/spaces/{id}/objects avec name, body, source_url, type_key, icon, properties — `src/utils/anytype-api.ts`
- [x] [T017] [REQ-009] Ajouter gestion erreurs dans anytype-api : network error (Anytype pas lance), 401 (token expire), 429 (rate limit) — `src/utils/anytype-api.ts`

## Phase 3 — Extraction de Contenu

- [x] [T018] [REQ-001][REQ-013] Creer extractor.ts : fonction extractWithDefuddle(document, url) qui appelle Defuddle avec les bonnes options — `src/utils/extractor.ts`
- [x] [T019] [REQ-008] Ajouter dans extractor.ts : fonction getSelection() qui detecte le texte selectionne via window.getSelection() — `src/utils/extractor.ts`
- [x] [T020] [REQ-010][REQ-002] Creer markdown.ts : pipeline sanitize (DOMPurify) + convert (Turndown) HTML → Markdown — `src/utils/markdown.ts`
- [x] [T021] [REQ-001][REQ-008] Creer content.ts : listener chrome.runtime.onMessage, action 'extract' → appelle extractor (selection ou Defuddle) → retourne resultat — `src/content.ts`

## Phase 4 — Background Service Worker

- [x] [T022] Creer background.ts : structure de base avec chrome.runtime.onMessage listener — `src/background.ts`
- [x] [T023] [REQ-004] Handler 'create-challenge' : appelle createChallenge(), retourne challenge_id — `src/background.ts`
- [x] [T024] [REQ-004][REQ-005] Handler 'exchange-code' : appelle exchangeCode(), stocke api_key via storage.ts — `src/background.ts`
- [x] [T025] [REQ-006] Handler 'list-spaces' : appelle listSpaces() avec api_key du storage — `src/background.ts`
- [x] [T026] [REQ-003] Handler 'create-clip' : appelle createObject() avec api_key + space_id du storage — `src/background.ts`

## Phase 5 — Popup UI

- [x] [T027] Creer popup.html : structure de base avec zones auth, preview, et feedback — `src/popup/popup.html`
- [x] [T028] Creer popup.css : styles minimalistes (variables CSS, layout flex, champs input, boutons, etats loading/success/error) — `src/popup/popup.css`
- [x] [T029] [REQ-004] Popup Auth : ecran connexion (bouton "Se connecter"), input 4 digits, appels background create-challenge + exchange-code — `src/popup/popup.ts`
- [x] [T030] [REQ-006] Popup Auth suite : apres auth reussie, appel list-spaces, selection du space par defaut, stockage — `src/popup/popup.ts`
- [x] [T031] [REQ-001][REQ-014] Popup Extract : injection content script dans tab active via chrome.scripting.executeScript, reception des donnees extraites — `src/popup/popup.ts`
- [x] [T032] [REQ-007][REQ-014] Popup Preview : affichage champs editables (titre, auteur, tags, URL, site, published) pre-remplis — `src/popup/popup.ts`
- [x] [T033] [REQ-008] Popup Fallback : si extraction echouee, afficher message + proposer de selectionner du texte manuellement — `src/popup/popup.ts`
- [x] [T034] [REQ-002][REQ-003] Popup Clip : bouton "Clip" → sanitize + convert Markdown → envoyer create-clip au background → afficher loader → feedback succes/erreur — `src/popup/popup.ts`
- [x] [T035] [REQ-009] Popup Erreurs : messages d'erreur explicites (Anytype pas lance, token expire, extraction echouee) — `src/popup/popup.ts`

## Phase 6 — Settings

- [x] [T036] Creer settings.html : structure page config (space selector, status connexion, bouton deconnexion) — `src/settings/settings.html`
- [x] [T037] Creer settings.css : styles page settings — `src/settings/settings.css`
- [x] [T038] [REQ-006] Creer settings.ts : charger spaces depuis API, afficher dropdown, sauvegarder selection, gerer deconnexion — `src/settings/settings.ts`

## Phase 7 — Integration & Validation

- [ ] [T039] Build complet + corriger erreurs TypeScript eventuelles — `vite.config.ts`
- [ ] [T040] Tester le flow auth : installer extension → ouvrir popup → pairing avec Anytype desktop — test manuel
- [ ] [T041] Tester extraction : ouvrir un article de blog → clic extension → verifier preview dans popup — test manuel
- [ ] [T042] Tester clip complet : editer titre/tags → clic Clip → verifier objet cree dans Anytype avec tag "clipping" — test manuel
- [ ] [T043] Tester fallback selection : selectionner du texte → clic extension → verifier que la selection est utilisee — test manuel
- [ ] [T044] Tester erreur : fermer Anytype desktop → clic extension → verifier message d'erreur — test manuel
- [ ] [T045] Tester settings : ouvrir options → changer space par defaut → verifier que le prochain clip utilise le bon space — test manuel

## Notes de Session

### Session 2026-03-19 09:30
- Complete : T001→T009 — Phase 1 Setup terminee (package.json, deps, tsconfig, manifest, vite config, structure, icones, build valide)
- Observations : Le `root: srcDir` + `base: ''` dans Vite etait necessaire pour que les HTML sortent au bon endroit avec des chemins relatifs. Background service worker declare en `"type": "module"` pour supporter les imports ES.
- Prochaine : T010 (Phase 2 — Types & Utilitaires)

### Session 2026-03-19 (suite)
- Complete : T010→T038 — Phases 2, 3, 4, 5 et 6 terminees
- Tout le code est implementé : types, API client, extraction Defuddle, content script, background SW, popup UI, settings page
- Vite produit un chunk partage `storage.js` entre popup, settings et background
- Hook securite a detecte innerHTML → remplace par DOM methods
- Prochaine : T039 (Phase 7 — Integration & Validation)
