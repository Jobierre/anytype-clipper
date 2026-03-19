# Bugs Resolus — 001 Anytype Web Clipper

## BUG-001 — TypeError: Cannot read properties of undefined (reading 'textContent')
**Symptome** : Le popup crashe au clic sur "Se connecter a Anytype"
**Cause** : `getAuth()` exige `api_key` ET `space_id`. Apres l'echange de code, seul `api_key` est stocke. Quand `list-spaces` est appele, le background dit "Non connecte".
**Fix** : Nouvelle fonction `getApiKey()` dans storage.ts qui retourne juste le token sans exiger le space_id. `handleListSpaces` utilise `getApiKey()` au lieu de `getAuth()`.
**Fichiers** : `src/utils/storage.ts`, `src/background.ts`

## BUG-002 — Impossible de charger les spaces
**Symptome** : Apres l'auth, le dropdown de spaces ne se charge pas
**Cause** : L'API `GET /v1/spaces` rejetait les requetes avec `Content-Type: application/json` sur un GET. Les exemples de la doc ne montrent que le header `Authorization` pour les GET.
**Fix** : `apiRequest()` n'envoie `Content-Type` et `Anytype-Version` que sur les POST/PATCH, pas sur les GET.
**Fichiers** : `src/utils/anytype-api.ts`

## BUG-003 — Reponse listSpaces format inattendu
**Symptome** : "Impossible de charger les spaces" meme apres fix BUG-002
**Cause** : Le format de reponse de `GET /v1/spaces` pouvait varier. Le champ des spaces dans l'objet retourne pouvait utiliser `id` ou `space_id`.
**Fix** : `listSpaces()` normalise la reponse avec fallback (`data.spaces ?? data.data`), et mappe `id ?? space_id` pour chaque space.
**Fichiers** : `src/utils/anytype-api.ts`

## BUG-004 — code vs solution dans POST /v1/auth/api_keys
**Symptome** : Potentiel echec de l'echange de code selon la version d'Anytype
**Cause** : La doc est inconsistante — le guide dit `code`, la reference API dit `solution`.
**Fix** : On envoie les deux champs : `{ challenge_id, code, solution: code }`.
**Fichiers** : `src/utils/anytype-api.ts`

## BUG-005 — property "tag" must be an array of tag ids or keys
**Symptome** : Erreur 400 lors de la creation d'un objet avec `{ key: "tag", select: "clipping" }`
**Cause** : La property "tag" dans Anytype est de format `multi_select`, pas `select`. Le champ `select` attend une string, mais les tags multi-select attendent un tableau.
**Fix intermediaire** : Change en `{ key: "tag", multi_select: ["clippings"] }` — mais echoue car l'API attend des **tag IDs**, pas des noms.
**Fix final** : Appel `GET /v1/spaces/{id}/properties/{tag_prop_id}/tags` pour trouver l'ID du tag "clippings", puis utilise `{ key: "tag", multi_select: ["bafyrei..."] }`.
**Fichiers** : `src/utils/anytype-api.ts`

## BUG-006 — URL source non exportee vers Anytype
**Symptome** : L'objet est cree mais la property "Source" est vide
**Cause 1** : Le champ `url` dans les properties JSON est silencieusement ignore par l'API. Il faut utiliser `text` meme pour les properties de format `url`.
**Cause 2** : Conflit entre la property system `key="source"` et une property custom qui avait aussi le nom "source". L'utilisateur a renomme sa property custom en "URL".
**Fix** : Utilise `{ key: "...", text: "https://..." }` au lieu de `url`, et lookup dynamique des properties par format pour eviter les conflits de noms.
**Fichiers** : `src/utils/anytype-api.ts`

## Lecons apprises

### API Anytype — Formats de properties non documentes
Les seuls champs documentes sont `text`, `checkbox`, `select`. En realite :
| Format property | Champ JSON | Type de valeur |
|----------------|------------|----------------|
| text | `text` | string |
| checkbox | `checkbox` | boolean |
| select | `select` | string |
| url | `text` | string (pas `url` !) |
| multi_select | `multi_select` | string[] (tag **IDs**, pas noms) |

### Toujours lister les properties dynamiquement
Ne jamais hardcoder les property keys ou IDs. Utiliser `GET /v1/spaces/{id}/properties` pour trouver les bonnes keys a chaque fois. Les properties system et custom peuvent avoir le meme nom mais des keys differentes.

### Toujours checker context7 AVANT de coder
Chaque erreur API a coute un aller-retour de debug. Verifier la doc (context7) en amont evite ces iterations.
