# Extension WizShare — Plan d'implémentation M2 (tranche texte)

**Version :** FR · **Date :** 28 novembre 2026 · **Statut :** BROUILLON, en attente de votre approbation. **Aucun code M2 n'a été écrit.**
**Base :** votre dépôt GitHub `phoenix-0sX/wizshare-extension`, `main` au commit `6785a0f` (M1 clos, CI verte). Par rapport au zip utilisé d'abord, les seules différences sont Playwright en devDependency (`package.json`, lockfile) et le harnais qui l'importe directement ; tous les fichiers source sont identiques. Version anglaise : `M2_Plan_EN.md` (même contenu, mêmes identifiants).

Légende : **Vérifié** = contrôlé dans la documentation ou dans un vrai navigateur. **Non vérifié** = pas encore contrôlé, donc c'est une hypothèse et un test est prévu. **Recommandation** = ma proposition, la décision vous revient.

---

## 0. Ce que j'attends de vous

Merci d'approuver, modifier ou rejeter chaque point. Rien ne repose sur des hypothèses silencieuses.

| #      | Question                                                                                                                                                                                                                    | Ma recommandation                                                                                                                                            |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| A      | La **base du périmètre M2** de la section 1 (je n'ai pas retrouvé le découpage M2 d'origine dans les documents du projet ; je l'ai reconstruit à partir de vos décisions). Est-elle exacte ?                                | Confirmer ou corriger                                                                                                                                        |
| D-M2-1 | **Lecture de la sélection :** lire la sélection côté page pour que Chromium garde les retours à la ligne (section 3.1)                                                                                                      | Approuver : c'est la **popup** qui lit la page, sur les deux navigateurs, et le résultat n'est accepté que s'il correspond au texte du menu aux espaces près |
| D-M2-2 | **Contrat du transfert « pending » :** une clé de stockage par capture, la plus récente gagne, onglet/frame transportés, nettoyage en cas d'échec (section 3.2)                                                             | Approuver. Cela affine le contrat interne de M1 ; je demande donc au lieu de le changer en silence                                                           |
| D-M2-3 | **Taille de la popup :** largeur 360 px, hauteur max 560 px, plafonds par zone, compteur de caractères (section 3.3)                                                                                                        | Approuver                                                                                                                                                    |
| D-M2-4 | **Règle de compatibilité :** formats et destinations restent indépendants ; les destinations « lien seul » exigent le format « Lien de la page source » ; jamais de bascule automatique, jamais de troncature (section 3.4) | Approuver                                                                                                                                                    |
| D-M2-5 | **Libellés des résultats :** « Copié », « Compositeur ouvert », « Transfert tenté » ; jamais « partagé » ni « publié » (section 3.5)                                                                                        | Approuver                                                                                                                                                    |
| D-M2-6 | **Outillage de test :** aucune nouvelle dépendance (Playwright est déjà une devDependency dans votre dépôt GitHub) ; les contrôles navigateur Chromium restent des scripts hors CI, comme les spikes de M1 (section 11.1)   | Approuver                                                                                                                                                    |
| E      | **Mise en forme de « Titre + lien »** : je n'ai pas retrouvé la mise en forme texte exacte approuvée ; la section 7.2 montre ma lecture                                                                                     | Confirmer ou corriger                                                                                                                                        |

**Ce qui ne change pas** (pour vérifier rapidement) : MV3 pour les deux navigateurs ; permissions exactement `activeTab`, `contextMenus`, `storage`, `scripting` ; Firefox minimum 128 ; WXT + React + TypeScript + Tailwind ; deux dépôts, pas de backend, pas de paquet partagé ; règle de lint des couches pures ; le transfert « enregistrer dans `storage.session`, puis `openPopup()` immédiatement, sans `await` » ; presse-papiers uniquement via `navigator.clipboard.writeText()`. Si une étape ultérieure montre qu'un de ces points doit changer, je m'arrête et je demande.

### Glossaire (les termes que vous m'avez demandé d'expliquer)

- **Spike** : une courte expérience pour répondre à une question technique avant de construire. Le résultat est un constat, pas du code produit.
- **Gate (point d'arrêt)** : un moment où je m'arrête et j'attends votre résultat ou votre approbation avant de lancer la suite.
- **Race condition (condition de course)** : deux choses se produisent presque en même temps et le résultat dépend de laquelle finit en premier.
- **TTL** (durée de vie) : durée pendant laquelle une capture en attente reste valide (30 s aujourd'hui).
- **Activation utilisateur** : la trace gardée par le navigateur qu'un vrai clic ou une vraie touche vient d'avoir lieu. `writeText()` et `openPopup()` en ont besoin.
- **`activeTab`** : une permission accordée par le navigateur pour un seul onglet, uniquement après une action de l'utilisateur (clic sur la barre d'outils, clic dans le menu). Elle expire à la navigation.
- **Graphème** : un caractère tel qu'une personne le voit. Un emoji avec teinte de peau compte pour 1 graphème mais pour 4 unités ou plus dans le `length` de JavaScript.
- **At-most-once (au plus une fois)** : une capture est remise à la popup une fois ou jamais, mais jamais deux fois.
- **Port** : une petite interface reçue par le code d'interface, afin que les tests puissent remplacer le navigateur par un faux.

---

## 1. Contexte et base du périmètre

**État :** M1 clos le 27 nov. 2026 (six critères remplis, CI verte). Points reportés, aucun bloquant : envoi de validation AMO (reporté à la publication) ; Firefox 129–148 et Android non testables ; plusieurs rapports manuels de M1 étaient des résumés.

**Base utilisée.** Les documents du projet contiennent les _thèmes_ de M2 mais pas la liste d'éléments M2 d'origine. Seuls deux numéros d'éléments survivent dans le dépôt : **M2-4** (base du lien WhatsApp et limite de longueur) et **M2-6** (machine d'états de la popup). J'ai reconstruit le reste à partir de ces décisions approuvées (toutes issues de votre historique de décisions) :

- Tranche texte d'abord : capturer le texte sélectionné → aperçu avec la source → livraison (ordre de construction recommandé du Blueprint ; README : « M2 text slice »).
- Modèle de données : Capture → Composition → Payload → Delivery → Outcome.
- Règle de perte : les titres/légendes peuvent être supprimés si l'utilisateur en est clairement informé ; le sujet principal n'est jamais supprimé ni remplacé en silence.
- Formats et destinations sont indépendants ; une étape de compatibilité décide ce qui est supporté. Un presse-papiers réussi n'est pas une compatibilité de destination.
- Destinations : Copier, WhatsApp, Telegram, LinkedIn, Facebook (lien seul, retiré si peu fiable), E-mail.
- Attribution par défaut : titre + lien, mise en forme en texte brut.
- Contenu capturé immuable ; les modifications de l'aperçu ne changent que la composition.
- États de la popup : chargement, prêt, vide, non supporté, livraison en cours, succès, échec.
- Aucune nouvelle permission ; ni `clipboardWrite` ni `downloads` ; pas de `execCommand`.
- Tests de concurrence des captures en attente et de courses à l'ouverture de la popup (lecture/suppression dans storage.session).
- Hauteur max de la popup et compteur de caractères ; proposition de lecture de la sélection côté page.

J'ai gardé M2-4 et M2-6 tels quels. Les autres numéros de lots de travail (M2-0…M2-7) sont ma proposition.

---

## 2. Périmètre

### Inclus dans M2

1. Capturer du **texte sélectionné** par deux chemins : menu contextuel (« Share selection with WizShare ») et bouton de la barre d'outils.
2. **Aperçu et édition** du texte (les modifications ne changent que la composition).
3. Trois **formats** : _Texte avec source_ (par défaut), _Texte seul_, _Lien de la page source_.
4. Six **destinations** : Copier, WhatsApp, Telegram, E-mail, LinkedIn, Facebook (les trois dernières exigent le format lien ; Facebook est « lien seul » et est abandonné si les tests le montrent peu fiable).
5. **Résolution de compatibilité** avec raisons visibles, résultats honnêtes et aucune perte silencieuse.
6. La **machine d'états de la popup** (sept états), accessible et utilisable au clavier, avec hauteur max et compteur de caractères.
7. **Transfert « pending »** renforcé, avec les **tests de concurrence et de courses**.
8. Documentation et preuves de test en **EN et FR**.

### Hors périmètre (nécessite une décision ultérieure)

Capture de page, capture d'image (URL ou fichier), sélecteur d'élément, captures d'écran, page de réglages, destination/format par défaut mémorisés, sauvegarde de brouillon, formats riches/HTML, transfert assisté par collage, analytique, comptes, backend, nouvelles permissions, Firefox pour Android, autres destinations (X, Reddit…), fiche de store.

---

## 3. Décisions à approuver

### 3.1 D-M2-1 — Lire la sélection côté page pour que Chromium garde les retours à la ligne

**Problème (vos tests, 26–27 nov.).** Sur Chromium, le vrai menu contextuel fournit `info.selectionText` sans retours à la ligne. Firefox les garde. Le harnais a montré que `getSelection().toString()` garde les `\n` (ex. `First item\nSecond item\nThird item`). Aucun des deux navigateurs ne garde les puces de liste ni le style ; le texte brut est le périmètre M2 convenu.

**Options**

| Option                                             | Comment                                                                                                                                                                                                                    | Avantages                                                                                                                                                | Inconvénients                                                                                                                                                            |
| -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| A. L'arrière-plan améliore la capture              | L'arrière-plan enregistre le texte du menu, ouvre la popup, puis lance `scripting.executeScript` et écrit un second « raffinement »                                                                                        | Popup simple                                                                                                                                             | Deux écrivains et une seconde clé de stockage : nouvelle course (le raffinement arrive après que la popup a consommé la première capture) ; plus de code en arrière-plan |
| B. L'arrière-plan lit d'abord, puis ouvre la popup | `await` de la lecture avant `openPopup()`                                                                                                                                                                                  | Données simples                                                                                                                                          | **Rompt la règle du spike A de M1 :** Firefox avant 149 peut perdre le geste utilisateur à travers un `await`. Rejetée                                                   |
| **C. La popup lit (recommandée)**                  | L'arrière-plan enregistre `selectionText` avec `tabId` et `frameId` et ouvre la popup (inchangé, sans `await`). La popup affiche le texte du menu, lit elle-même la frame cliquée et améliore sa propre capture en mémoire | Un seul consommateur, un seul écrivain ; aucune course entre contextes ; la même fonction sert le chemin barre d'outils ; pas de détection de navigateur | La popup fait un peu plus de travail ; le remplacement peut être visible s'il arrive tard (atténué ci-dessous)                                                           |

**Règles recommandées pour C**

1. Le même lecteur tourne sur les deux navigateurs. Sur Firefox il renverra le plus souvent un texte identique, donc rien ne change visiblement. Aucun test de user-agent.
2. **Règle d'acceptation :** le texte de la page n'est adopté que s'il est égal au texte du menu après normalisation des espaces (toutes les suites d'espaces, NBSP et séparateurs de ligne/paragraphe deviennent une seule espace ; trim). Sinon on garde le texte du menu. C'est ainsi que « le sujet principal n'est jamais remplacé en silence » est appliqué.
3. La popup attend au plus **300 ms** (réglable, `REFINE_WAIT_MS`) en `loading` le texte de la page avant le premier affichage. S'il arrive plus tard et que la composition est encore **intacte** (texte égal à celui de la capture), il est substitué avec une note discrète pour lecteur d'écran (« Retours à la ligne restaurés »). Si l'utilisateur a déjà modifié le texte, le texte tardif est **ignoré** (la modification de l'utilisateur prime ; ses mots ne sont pas perdus).
4. Le remplacement crée une **nouvelle révision de capture** (même `id`, nouveau `text`, `textSource: page-…`) ; aucun objet capture n'est modifié.
5. La lecture cible `{tabId, frameIds: [frameId]}` ; sans `frameId`, la frame principale. Elle utilise les permissions existantes `scripting` + `activeTab` (un clic dans le menu accorde `activeTab` : Vérifié, MDN).
6. Si la lecture échoue (page restreinte, frame d'une autre origine, onglet navigué, délai dépassé), on garde le texte du menu. Aucune erreur affichée, car rien n'est perdu.
7. Ordre de lecture dans la page : un `<input>`/`<textarea>` actif avec une plage utilisable emploie `value.slice(selectionStart, selectionEnd)` ; sinon `getSelection().toString()` (qui couvre aussi les shadow roots ouverts et `contenteditable`). C'est l'ordre déjà adopté au spike B de M1.

**Iframes d'une autre origine (U12, désormais répondu par la documentation).** MDN indique que `activeTab` couvre la page principale et les frames de même origine, pas les frames d'une autre origine, et que Firefox MV3 a abandonné le comportement MV2 (**Vérifié**, documentation ; comportement de Chromium à confirmer manuellement en M2-0). Donc dans une frame d'une autre origine, le chemin barre d'outils ne peut pas lire, et le chemin menu garde le `selectionText` du navigateur (les retours à la ligne peuvent être perdus sur Chromium dans ce cas). Je ne propose **aucune** nouvelle permission. C'est une limite documentée.

**Gate :** M2-0 mesure le vrai `selectionText` par rapport à la lecture côté page sur Chromium et Firefox avant de finaliser M2-5. Si la règle d'acceptation rejette des cas légitimes (écarts au-delà des espaces), je reviens vers vous avec les données.

### 3.2 D-M2-2 — Contrat du transfert « pending » (affine le contrat interne de M1)

La conception approuvée reste : l'arrière-plan enregistre dans `storage.session` et appelle `openPopup()` immédiatement ; la popup consomme. Ce que je propose de changer, c'est uniquement la **forme de ce qui est stocké**, car l'analyse du code M1 révèle de vrais défauts :

| Défaut dans `consumePending` (M1)                                 | Pourquoi                                                                                                                                  | Effet                                                                                                                               |
| ----------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Deux lectures qui se chevauchent renvoient toutes deux la capture | `get` puis `remove` n'est pas atomique ; les deux `get` finissent avant le premier `remove`                                               | Capture traitée deux fois (ex. chargement au montage et chargement sur `onChanged` dans la même popup)                              |
| `remove` supprime une capture **plus récente** qu'il n'a pas lue  | Un second clic de menu écrit la capture B entre le premier `get` (A) et le `remove` de la clé partagée                                    | B est perdue en silence                                                                                                             |
| Événement enregistré après l'écriture : manqué                    | L'enregistrement d'un écouteur atteint le navigateur de façon asynchrone ; un changement dans cet intervalle ne déclenche aucun événement | La popup reste sur « No capture yet » alors qu'une capture existe (**non vérifié** dans de vrais navigateurs ; les tests le diront) |
| Capture périmée venant d'un autre onglet                          | Si `openPopup()` échoue, la capture reste 30 s et un clic ultérieur sur la barre d'outils, dans un autre onglet, l'affiche                | Texte et lien de la mauvaise page                                                                                                   |
| Les erreurs de `savePending` / `openPopup` sont `void`-ées        | Les rejets sont seulement journalisés                                                                                                     | Popup vide sans explication                                                                                                         |

**Contrat proposé**

- Chaque capture est stockée sous **sa propre clé** `wizshare:pending:<captureId>` (en ajout seul par l'arrière-plan). Un consommateur liste les clés, prend la **plus récente** encore valide et supprime **uniquement cette clé**. Les clés plus anciennes ou expirées sont nettoyées. Cela supprime entièrement la classe « supprimer la capture d'un autre ». La plus récente gagne (documenté).
- L'enveloppe transporte `tabId` et `frameId` (nécessaires à D-M2-1) et `createdAt` ; le **TTL reste 30 s**.
- Dans une popup, la consommation passe par une **file d'attente série unique** et est **dédoublonnée par `captureId`**. La popup enregistre l'écouteur de changements **avant** sa première lecture et fait une **dernière revérification** avant d'afficher « vide ».
- Si `openPopup()` est rejeté, l'arrière-plan **supprime** sa capture en attente et journalise un avertissement sans texte. Si `savePending` échoue, la popup fonctionne quand même car sa lecture « barre d'outils » retrouve la sélection encore présente dans la page (dégradation gracieuse).
- Les enveloppes sont **validées** à la lecture ; les formes inconnues et l'ancienne clé M1 `wizshare:pending` sont ignorées et supprimées.
- **Limite connue (dite honnêtement) :** une consommation exactement une fois entre deux _pages d'extension simultanées_ exige un vrai verrou ou un arbitre unique. `storage.session` n'a pas de suppression atomique. Je propose d'**accepter « au plus une fois » au sein d'une popup** et de traiter la double consommation entre pages comme une limite documentée (une popup par fenêtre en usage normal). Je la testerai manuellement (PC-M1). Si elle apparaît, les options sont Web Locks (API de la plateforme, support dans les pages d'extension à vérifier) ou faire passer la consommation par l'arrière-plan. Aucune n'est prévue pour l'instant.
- « Au plus une fois » est préféré à « au moins une fois » : si la popup meurt dans les quelques millisecondes entre `remove` et l'affichage, l'utilisateur resélectionne simplement. (L'alternative « garder jusqu'à accusé de réception » ressusciterait de vieilles captures.)

### 3.3 D-M2-3 — Hauteur max de la popup et compteur de caractères

**Vérifié :** les popups sont plafonnées à **800 × 600 px** dans Firefox (MDN) et Chromium (source secondaire ; la page de Chrome lui-même n'a pas pu être récupérée dans cette session). Firefox dimensionne la popup à partir du `<body>` ; la largeur se met sur `<body>`. Au-delà du plafond, le navigateur ajoute une barre de défilement à toute la popup (ce que vous avez vu avec la fixture de 100k).

**Décision proposée :** largeur **360 px** (inchangée) ; `body` **max-height 560 px** (40 px de marge sous le plafond de 600 px pour le cadre du navigateur et les arrondis) ; la popup elle-même ne défile jamais. Ce sont les zones internes qui défilent.

| Zone                                                                          | Hauteur max (px)      |
| ----------------------------------------------------------------------------- | --------------------- |
| En-tête (logo, titre)                                                         | 40                    |
| Ligne source (titre et hôte, une ligne, tronquée)                             | 32                    |
| Sélecteur de format (3 options)                                               | 48                    |
| Éditeur de texte (5 lignes × 22 + bordures ; `overflow-y: auto`)              | 112                   |
| Ligne du compteur de caractères                                               | 24                    |
| Choix de destination (grille 3 × 2)                                           | 80                    |
| Aperçu du payload, lecture seule (3 lignes × 20 + marge ; `overflow-y: auto`) | 68                    |
| Ligne d'avis (perte/compatibilité/résultat ; réservée)                        | 40                    |
| Ligne d'action (bouton principal)                                             | 48                    |
| Espacements et marges extérieures                                             | 64                    |
| **Total**                                                                     | **556 (plafond 560)** |

**Compteur de caractères.** Affiché sous l'éditeur : « N caractères » (séparateur de milliers selon la langue), **compté en graphèmes** avec `Intl.Segmenter`, avec repli sur les points de code. L'en-tête de l'aperçu affiche « Message à envoyer : N caractères » pour la destination choisie. Limite interne distincte : les destinations qui transportent le texte dans une URL ont une **longueur maximale d'URL encodée** (trouvée en M2-0, jamais devinée). Si elle est dépassée, la destination est indisponible avec les chiffres (« environ 1 240 caractères de trop pour WhatsApp ») ; le texte n'est **jamais tronqué en silence**. Copier n'a pas de plafond.

**Non vérifié (contrôlé en M2-0) :** `Intl.Segmenter` et `String.prototype.toWellFormed()` sur Firefox 128 ; comportement avec zoom navigateur à 150 % et 200 % (critère : pas de barre de défilement extérieure à 100 % ; à ≥150 % tout reste accessible même si la popup défile).

### 3.4 D-M2-4 — Règle de compatibilité

Détaillée en section 7. En une ligne : **l'utilisateur choisit le format, la destination déclare ce qu'elle peut transporter, et un résolveur pur renvoie `ok`, `ok avec perte informée` ou `indisponible`.** L'application ne change jamais le format d'elle-même. LinkedIn et Facebook n'acceptent qu'un lien : avec un format texte ils s'affichent désactivés avec la raison et un bouton « Utiliser Lien de la page source » ; c'est l'utilisateur qui l'appuie.

### 3.5 D-M2-5 — Résultats

| Destination                            | Libellé du résultat (honnête)                                                                                                                  |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Copier                                 | « Copié dans le presse-papiers. Collez-le où vous voulez. »                                                                                    |
| WhatsApp, Telegram, LinkedIn, Facebook | « Compositeur ouvert. Relisez et envoyez depuis cette page. »                                                                                  |
| E-mail                                 | « Transfert tenté. Votre application de messagerie ou webmail devrait s'ouvrir. » (le navigateur ne peut pas savoir si un gestionnaire existe) |

Jamais « partagé », « posté » ni « publié ». La page de la destination peut encore refuser ou modifier le contenu ; nous ne pouvons pas l'observer.

---

## 4. Architecture : modules et responsabilités

La structure de M1 et la règle de pureté sont conservées (`lib/model`, `lib/formats`, `lib/share` sont purs : pas de WXT, pas de React, pas de globales navigateur, pas d'imports depuis `platform/`, `ui/`, `components/`, `entrypoints/`).

```
lib/model/            PUR    (existant : capture.ts, url.ts)
  capture.ts                 + champ textSource (par révision), toujours immuable
  composition.ts             type Composition + aides (isPristine, withText)
  rendering.ts               type Rendering (parties) partagé formats/share
  payload.ts                 types Payload, Delivery, Outcome
  session.ts                 types d'état de la popup + réducteur pur + gardes
  text.ts                    countGraphemes, normalizeForCompare, enveloppe toWellFormed
lib/formats/          PUR
  types.ts, registry.ts      interface de recette de format et liste
  text-with-source.ts, text-only.ts, source-link.ts
lib/share/            PUR
  types.ts                   descripteur de destination
  resolve.ts                 résolveur de compatibilité (point de décision unique)
  encode.ts                  aides d'encodage query/mailto
  destinations/              copy, whatsapp, telegram, email, linkedin, facebook
  registry.ts
lib/platform/         côté navigateur (importe wxt/browser)
  pending.ts                 magasin renforcé (D-M2-2)
  selection.ts               lecteur : enveloppe executeScript + choix du résultat
  selection-inject.ts        la fonction autonome injectée dans les pages
  active-tab.ts              enveloppe tabs.query, détection de page restreinte
  deliver.ts                 exécuteurs : presse-papiers, open-url (tabs.create)
components/popup/            vues React par état, Editor, FormatPicker,
                             DestinationList, PayloadPreview, StatusNotice
entrypoints/popup/           App.tsx (fin), usePopupSession.ts (relie ports + réducteur)
entrypoints/background.ts    gestionnaire du menu : stocke tabId/frameId, openPopup (sans await)
docs/                        decisions.md, spikes.md (D–G), manual-test-matrix.md (+FR)
```

**Responsabilités et règles**

- **Le résolveur est le seul endroit qui décide de la compatibilité.** L'interface et les adaptateurs ne la réimplémentent jamais.
- **Des ports, pas des frameworks.** Le hook reçoit `pendingStore`, `selectionReader`, `activeTab`, `deliverer`, `clock` comme simples arguments de fonction. Les tests passent des faux ; la production passe les vrais. Pas de bibliothèque d'injection.
- **L'arrière-plan reste minuscule :** enregistrer les écouteurs au niveau supérieur, stocker, ouvrir la popup. Il ne garde aucun état (les service workers Chromium et les event pages Firefox peuvent être déchargés à tout moment).
- **Règle de confidentialité :** le texte et les URL capturés ne sont jamais journalisés et ne quittent le navigateur que par le clic explicite « Livrer » de l'utilisateur. Pas de `fetch`, pas de XHR. (Petit contrôle CI proposé : chercher des appels réseau dans la sortie compilée.)
- **Contenu non fiable :** le texte capturé n'est affiché que comme texte (nœuds texte React / valeur de `<textarea>`). `react/no-danger` reste une erreur.
- **Dépendances :** aucune ajoutée. `Intl.Segmenter`, `toWellFormed`, `encodeURIComponent`, `URL` sont des API de la plateforme.

---

## 5. Contrats (tableaux de champs, sans code)

**Capture (étendue, immuable)** — `id`, `kind: text`, `capturedAt`, `origin: toolbar | context-menu`, `source {url, title}`, `text`, **nouveau** `textSource: menu | page-selection | page-input-range`. Une révision garde `id` et `capturedAt`.

**PendingEnvelope** — `capture`, `createdAt`, `tabId`, `frameId` (peut être absent). Stockée sous `wizshare:pending:<captureId>`.

**Composition** — `captureId`, `text` (commence égal à `capture.text` ; **les modifications ne changent que ceci**), `formatId`, `destinationId | none`. Dérivé : `pristine = text égal à capture.text`.

**Rendering** (sortie d'un format) — `parts` présentes parmi `text`, `title`, `url` (chacune une chaîne ou absente) ; `plain` (la mise en forme texte complète). Indique aussi quelles parties sont **requises** pour ce format (sujet principal) et lesquelles sont des **modificateurs**.

**Recette de format** — `id`, `label`, `description`, `parties requises`, `parties modificatrices`, `render(composition, source) → Rendering`.

**Descripteur de destination** — `id`, `label`, `delivery: clipboard | open-url`, `fields` (ex. `body`, `text`, `url`, `subject`, chacun avec les parties qu'il accepte), `maxEncodedUrlLength` (issu de M2-0, optionnel), `outcome: copied | composer-opened | handoff-attempted`, `evidence: verified | unverified` (conservé dans la doc, non montré aux utilisateurs), `build(rendering) → Payload`.

**Resolution** (sortie de `resolve(rendering, destination)`) — `status: ok | ok-with-loss | unavailable` ; `payload` (si non indisponible) ; `losses[]` (chacune : partie supprimée, message en langage clair) ; `reason` (si indisponible : `cannot-carry-primary | too-long | no-shareable-url | empty`) ; `suggestedFormatId` (simple indice, jamais appliqué automatiquement) ; `counts {characters, encodedUrlLength}`.

**Payload** — ce qui sera réellement transmis : pour `clipboard` un `text` ; pour `open-url` une chaîne `url` finale plus le `plain` lisible utilisé dans l'aperçu.

**Delivery** — une tentative : `payload`, `attemptId`, `startedAt`. **Outcome** — `kind` (copied / composer-opened / handoff-attempted / failed), `message`, `errorCode` (échec seulement ; aucun texte capturé dedans).

**Session (état de la popup)** — `status` (7 valeurs), `reason?`, `capture?`, `composition?`, `delivery?`, `outcome?`, `attemptId`. Le réducteur est pur ; tout résultat asynchrone porte `captureId` ou `attemptId` et est ignoré s'il est périmé.

---

## 6. Flux de données : capture → aperçu → livraison

### 6.1 Chemin menu contextuel

```
L'utilisateur sélectionne du texte, clic droit, choisit "Share selection with WizShare"
 → arrière-plan (geste utilisateur) : stocke l'enveloppe {capture(texte du menu), tabId, frameId}  [sans await]
                                      action.openPopup()                                         [sans await]
 → la popup se monte : status = loading
     1. enregistre l'écouteur de changements de storage.session
     2. consomme la capture en attente la plus récente et valide (file série, dédoublonnée par captureId)
     3. capture trouvée → lance la lecture de page sur {tabId, frameId} (délai 3 s)
          · le texte de la page correspond au texte du menu aux espaces près → nouvelle révision
          · écart / erreur / délai → on garde le texte du menu
        attend au plus 300 ms l'étape 3, puis status = ready (un résultat tardif ne remplace que si intact)
 → ready : l'utilisateur modifie le texte (composition), choisit un format, choisit une destination
     resolve(rendering, destination) → ok / ok-with-loss / unavailable
     l'aperçu montre Payload.plain + compteur ; l'avis montre les pertes ou la raison
 → Livrer (clic de l'utilisateur) : status = delivering
     presse-papiers : writeText() appelé de façon synchrone dans le gestionnaire de clic
     open-url :       tabs.create({url})
 → success (libellé honnête)  ou  failure (erreur + Réessayer / Retour)
```

### 6.2 Chemin barre d'outils

```
L'utilisateur clique sur le bouton de la barre d'outils (accorde activeTab)
 → la popup se monte : loading → enregistre l'écouteur → consomme la capture en attente
     une capture existe et son tabId égale l'onglet actif → on l'utilise (comme ci-dessus)
     sinon → enveloppe d'onglet actif → page restreinte ? → unsupported
             sinon lecture de page avec allFrames:true (plage de valeur, puis getSelection)
                · une seule frame non vide (priorité : focalisée, puis principale) → capture(origin = toolbar)
                · aucune → dernière revérification de la capture en attente → empty (no-selection)
 → suite comme 6.1 à partir de « ready »
```

### 6.3 Où vivent les données

La capture et la composition vivent **dans la mémoire de la popup**. Seule l'enveloppe « pending » touche `storage.session` (en mémoire seulement, effacée à la fermeture du navigateur). **Pas de persistance de brouillon dans M2.** Conséquence importante : la popup se ferme quand elle perd le focus, donc les modifications non sauvegardées sont perdues ; voir le risque X-1 et la question Q-2.

---

## 7. Compatibilité formats et destinations

### 7.1 Principe

Formats et destinations sont des **listes indépendantes**. Le résolveur les combine. Un format est une recette qui dit quelles parties il contient et lesquelles sont essentielles. Une destination dit quelles parties chacun de ses champs peut transporter.

Résolution pour chaque paire (format, destination), dans cet ordre :

1. **Préconditions.** Le texte ne doit pas être vide après trim. Si le format a besoin d'une URL (ou si l'attribution est voulue) et que l'URL source n'est pas http(s) (`about:`, `file:`, pages d'extension), la partie URL manque : pour _Texte avec source_ c'est une perte informée (« pas de lien partageable pour cette page ») ; pour _Lien de la page source_ c'est `unavailable: no-shareable-url`.
2. **Sujet principal.** Si une partie **requise** ne peut pas être transportée par les champs de la destination : `unavailable: cannot-carry-primary`. L'application ne remplace jamais le sujet.
3. **Modificateurs.** Un modificateur (titre, URL de l'attribution) qui ne peut pas être transporté est supprimé avec un message : `ok-with-loss`. Un modificateur déplacé vers un autre champ (objet de l'e-mail) n'est **pas** une perte.
4. **Longueur.** Si l'URL encodée finale dépasse le plafond vérifié de la destination : `unavailable: too-long` avec les chiffres. Pas de troncature.
5. Sinon `ok`, avec le payload et les compteurs.

### 7.2 Formats (ma lecture de la mise en forme approuvée, à confirmer — point E)

| Format                         | Requis | Modificateurs | Mise en forme (texte brut)                                                                                                                |
| ------------------------------ | ------ | ------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| **Texte avec source** (défaut) | texte  | titre, lien   | texte sélectionné, ligne vide, titre de la page, lien sur sa propre ligne                                                                 |
| **Texte seul**                 | texte  | aucun         | texte sélectionné                                                                                                                         |
| **Lien de la page source**     | lien   | titre         | lien (le titre peut l'accompagner là où la destination peut le transporter). _Votre texte sélectionné n'est pas envoyé_ : l'aperçu le dit |

Exemple de la mise en forme par défaut :

```
The quick brown fox jumps over the lazy dog.

Example Domain
https://example.com/page
```

### 7.3 Matrice attendue (capture de texte, page http/https)

`✔` ok · `≈` ok avec perte informée · `✖` indisponible (raison affichée). Les lignes « non vérifié » dépendent des résultats de M2-0 ; une destination dont les faits ne peuvent pas être vérifiés **n'est pas livrée** (Facebook : retiré si peu fiable, comme décidé).

| Destination | Texte avec source                                      | Texte seul                                  | Lien de la page source | Preuves aujourd'hui                                                                                                               |
| ----------- | ------------------------------------------------------ | ------------------------------------------- | ---------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Copier      | ✔                                                      | ✔                                           | ✔                      | Vérifié (F2, deux navigateurs)                                                                                                    |
| WhatsApp    | ✔ (tout dans le texte du message)                      | ✔                                           | ✔                      | Forme d'URL `wa.me/?text=` **vérifiée** (FAQ WhatsApp, aucune limite de longueur documentée) ; plafond réel **non vérifié** (U8)  |
| Telegram    | ✔ (lien dans le champ lien, texte dans le champ texte) | ✔ si le lien n'est pas obligatoire, sinon ✖ | ✔                      | Forme d'URL et règles **non vérifiées** (page officielle inaccessible dans cette session)                                         |
| E-mail      | ✔ (objet = titre, corps = texte + lien)                | ✔ (objet vide)                              | ✔                      | Règles de `mailto:` **non vérifiées** (ouverture depuis une page d'extension, encodage des retours à la ligne, limites de taille) |
| LinkedIn    | ✖ ne peut pas transporter de texte                     | ✖                                           | ≈ (titre non envoyé)   | **Non vérifié** (supposé « lien seul »)                                                                                           |
| Facebook    | ✖ ne peut pas transporter de texte                     | ✖                                           | ≈ (titre non envoyé)   | **Non vérifié** (supposé « lien seul ») ; premier candidat au retrait                                                             |

### 7.4 Ce que voit l'utilisateur

- Les boutons de destination utilisent `aria-disabled` (et non `disabled`) pour que la raison reste accessible au clavier et au lecteur d'écran. La raison est un texte visible, par ex. « LinkedIn n'accepte qu'un lien. » plus un bouton « Utiliser Lien de la page source ».
- L'aperçu montre toujours le **Payload** (ce qui quitte la popup), pas la composition. Les pertes sont listées au-dessus du bouton principal en mots simples (« Le titre de la page ne sera pas envoyé à LinkedIn. »).
- Le choix du format n'est jamais changé par l'application. Changer de format conserve le texte de la composition.

---

## 8. Popup

### 8.1 États (les sept états approuvés)

| État          | Signification                                                  | Sous-raison (donnée)             |
| ------------- | -------------------------------------------------------------- | -------------------------------- |
| `loading`     | Consommation de la capture en attente et/ou lecture de la page | aucune                           |
| `ready`       | Capture disponible ; modifier, choisir format et destination   | aucune                           |
| `empty`       | Rien à partager                                                | `no-selection`, `expired`        |
| `unsupported` | Impossible de lire cette page depuis la barre d'outils         | `restricted-page`, `read-failed` |
| `delivering`  | Livraison en cours                                             | aucune                           |
| `success`     | Résultat enregistré (voir 3.5)                                 | type de résultat                 |
| `failure`     | La livraison a échoué                                          | code d'erreur                    |

### 8.2 Transitions (les événements portent `captureId` / `attemptId` ; les événements périmés sont ignorés)

| De                 | Événement                                          | Vers                 | Notes                                                                     |
| ------------------ | -------------------------------------------------- | -------------------- | ------------------------------------------------------------------------- |
| (début)            | `MOUNT`                                            | loading              |                                                                           |
| loading            | `CAPTURE_READY`                                    | ready                | depuis la capture en attente ou la lecture barre d'outils                 |
| loading            | `NO_CAPTURE`                                       | empty (no-selection) | après la dernière revérification                                          |
| loading            | `PENDING_EXPIRED`                                  | empty (expired)      | seulement si rien d'autre n'a été trouvé                                  |
| loading            | `READ_BLOCKED`                                     | unsupported          | chemin barre d'outils seulement                                           |
| ready              | `EDIT_TEXT`, `CHOOSE_FORMAT`, `CHOOSE_DESTINATION` | ready                | met à jour la composition seulement                                       |
| ready              | `TEXT_REFINED`                                     | ready                | **seulement si intact**, sinon ignoré                                     |
| ready              | `NEW_PENDING`                                      | ready                | **seulement si intact**, sinon ignoré (le travail de l'utilisateur prime) |
| ready              | `DELIVER`                                          | delivering           | garde : la résolution n'est pas `unavailable`, texte non vide             |
| delivering         | `DELIVERY_OK`                                      | success              |                                                                           |
| delivering         | `DELIVERY_FAILED`                                  | failure              |                                                                           |
| delivering         | `NEW_PENDING`, `TEXT_REFINED`                      | delivering           | ignorés                                                                   |
| success            | `EDIT_AGAIN`                                       | ready                | conserve la composition                                                   |
| failure            | `RETRY`                                            | delivering           | nouveau clic = nouvelle activation utilisateur                            |
| failure            | `BACK`                                             | ready                | conserve la composition                                                   |
| empty, unsupported | `RECHECK`                                          | loading              | bouton « Réessayer »                                                      |
| empty, unsupported | `NEW_PENDING`                                      | ready                |                                                                           |
| toute autre paire  | tout                                               | inchangé             | couvert par un test exhaustif de la table                                 |

**Note sur `success` pour les destinations à compositeur.** L'ouverture d'un nouvel onglet prend normalement le focus et le navigateur ferme la popup ; l'utilisateur peut donc ne jamais voir `success` pour WhatsApp/Telegram/LinkedIn/Facebook/E-mail : il voit le compositeur lui-même. L'état existe quand même pour la justesse et pour Copier, où la popup reste ouverte. Le test manuel MT-22 l'observe sur chaque navigateur.

### 8.3 Accessibilité

Focus visible ; ordre de tabulation logique (éditeur → format → destinations → action principale) ; messages d'état dans une région `aria-live="polite"` ; groupe de destinations en groupe radio étiqueté ; contraste avec les jetons approuvés (`primary-strong` pour du texte sur couleur) ; `prefers-reduced-motion` déjà respecté.

---

## 9. Phases d'implémentation

Taille : S ≈ petite, M ≈ moyenne, L ≈ grande (relatif). Chaque phase se termine par `pnpm check` vert, CI verte et documentation à jour.

### M2-0 — Spikes de vérification (mesurer d'abord)

**Objectif :** remplacer les faits non vérifiés par des preuves avant que du code en dépende.
**Travail :** (D) mesurer le vrai `selectionText` par rapport à la lecture côté page sur Chromium (158 ou dernière) et Firefox 128 + dernière, avec de nouvelles fixtures ; (E) recherche sur les destinations : documentation officielle puis ouvertures réelles pour Telegram, LinkedIn, Facebook, WhatsApp (plafond par essais : noter la longueur où cela casse), `mailto:` (comment l'ouvrir depuis une page d'extension sans nouvelle permission, encodage des retours à la ligne, taille) ; (F) sonde du budget de la popup (texte de 100k, zoom 100/150/200 %) ; (G) `Intl.Segmenter`, `toWellFormed`, `info.frameId` sur Firefox 128 ; comportement des iframes d'une autre origine avec `activeTab` sur Chromium (U12).
**Taille :** M. Nécessite vos tests manuels. Résultats dans `docs/spikes.md` (spikes D–G).
**Critères d'acceptation :** chaque élément a un résultat (Vérifié / Échoué) avec navigateur et version ; pour chaque destination la décision finale est écrite (livrer / livrer avec plafond X / abandonner) ; toute surprise touchant une décision approuvée vous est signalée avant la poursuite de M2-4/M2-5. **Gate G1.**

### M2-1 — Modèle et composition (pur) · Taille S

**Objectif :** types et aides pures pour la révision de Capture, Composition, Rendering, Payload/Delivery/Outcome, utilitaires de texte.
**Critères d'acceptation :** compile en TS strict ; lint de pureté OK ; tests unitaires pour `countGraphemes` (emoji ZWJ, CJK, RTL, caractères combinants, chaîne de 100k), `normalizeForCompare`, enveloppe `toWellFormed` (demi-paires orphelines), `isPristine`.

### M2-2 — Formats (pur) · Taille S

**Objectif :** les trois recettes et le registre.
**Critères d'acceptation :** tests pilotés par tables pour chaque format × (page normale, page `file:`, titre vide, titre avec retour à la ligne, texte avec lignes vides au début/à la fin, entrée CRLF, texte très long) ; le rendu ne modifie jamais la capture ; la mise en forme correspond à l'exemple confirmé (point E).

### M2-3 — Résolveur de compatibilité (pur) · Taille M

**Objectif :** `resolve()` et aides d'encodage, couvrant toutes les règles de 7.1.
**Critères d'acceptation :** un test exhaustif sur chaque cellule format × destination × (page http / page non http / texte vide / au-delà du plafond) vérifiant statut, pertes, raison et payload ; vecteurs d'encodage (`& < > # % + ? = / " '`, emoji, CJK, RTL, `\n`, `\r\n`, demi-paire orpheline) produisant des URL valides qui se décodent vers l'original ; « ne tronque jamais » et « ne change jamais le format automatiquement » vérifiés explicitement. **Point de revue 1** (noyau pur).

### M2-5 — Capture et transfert (plateforme) · Taille L

**Objectif :** magasin D-M2-2, lecteur D-M2-1, enveloppe d'onglet actif, modification de l'arrière-plan (stocker `tabId`/`frameId`, effacer la capture en attente si `openPopup()` est rejeté).
**Critères d'acceptation :** tous les tests automatisés **PC** et **PR** passent (sections 11.3 et 11.4) ; `selection-inject` testé sous jsdom pour chaque type de fixture ; vérification du manifeste inchangée (mêmes quatre permissions, aucune permission d'hôte) ; le gestionnaire d'arrière-plan n'a toujours aucun `await` entre le stockage et `openPopup` ; le harnais Chromium montre les retours à la ligne conservés pour `#multi`. **Point de revue 2** (capture et courses).

### M2-4 — Destinations et livraison · Taille M

**Objectif :** descripteurs et constructeurs d'après les résultats de M2-0, plus les exécuteurs de `deliver.ts` (presse-papiers et open-url).
**Critères d'acceptation :** pour chaque destination, l'URL construite pour l'ensemble de chaînes difficiles se décode correctement ; plafonds de M2-0 appliqués par le résolveur ; `writeText` est appelé de façon synchrone dans le gestionnaire de clic (le test vérifie l'absence d'`await` avant) ; les erreurs d'exécuteur sont converties en résultats d'échec sans fuite du texte capturé ; Facebook/LinkedIn/Telegram ne sont inclus que si M2-0 les a vérifiés.

### M2-6 — Machine d'états de la popup et interface · Taille L

**Objectif :** réducteur, hook, composants, budget de mise en page, accessibilité, câblage.
**Critères d'acceptation :** le test exhaustif des transitions passe ; les sept états sont atteignables et affichés ; la mise en page respecte 3.3 (`scrollHeight ≤ 560` pour 100k et pour 3 lignes à 100 % de zoom dans le harnais Chromium) ; compteur affiché et exact ; parcours entièrement au clavier de ready jusqu'à la livraison ; étiquettes pour lecteur d'écran présentes (lint jsx-a11y plus contrôle manuel) ; aucun `dangerouslySetInnerHTML`. **Point de revue 3** (version candidate).

### M2-7 — Clôture · Taille S

**Objectif :** preuves, documentation et point de sortie.
**Critères d'acceptation :** matrice de tests manuels remplie **uniquement avec les tests réellement effectués** (résultats automatisés et manuels séparés, par navigateur et version) ; `docs/decisions.md`, `docs/spikes.md`, README mis à jour ; versions EN et FR du journal de décisions M2 et de la matrice ; `verify-manifest` et la reproductibilité des sources passent toujours ; CI verte ; liste des limites acceptées rédigée.

---

## 10. Séquence et points d'arrêt

```
G0 vous approuvez ce plan
 ├─ M2-0 spikes (nécessite vos tests manuels) ──────────► G1 résultats examinés
 └─ M2-1 → M2-2 → M2-3 (pur, sans navigateur) ─────────► Point de revue 1
                                   M2-5 (après G1 pour le lecteur) ► Point de revue 2
                                   M2-4 (après G1 pour les destinations + M2-3)
                                   M2-6 (après M2-3, M2-4, M2-5) ► Point de revue 3
                                   M2-7 clôture ► vous déclarez M2 clos
```

M2-0 et les phases pures avancent en parallèle car le noyau pur ne dépend pas de faits liés au navigateur. Je livre un zip/PR à chaque point de revue et j'attends votre feu vert avant la phase suivante.

---

## 11. Stratégie de test

### 11.1 Niveaux

| Niveau                           | Quoi                                                                                                                   | Où / comment                                                                                                                   | En CI                                                                             |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------- |
| Statique                         | Lint de pureté, `react/no-danger`, jsx-a11y, types, `verify-manifest`, reproductibilité des sources                    | existant                                                                                                                       | oui                                                                               |
| Unitaire (pur)                   | formats, résolveur, encodage, utilitaires de texte, réducteur                                                          | Vitest, jsdom                                                                                                                  | oui                                                                               |
| Unitaire (plateforme avec faux)  | magasin pending, lecteur de sélection, exécuteurs de livraison, gestionnaire d'arrière-plan                            | Vitest + `fakeBrowser`, ports                                                                                                  | oui                                                                               |
| Intégration                      | hook de popup + composants avec faux ports, minuteries, ordre des événements                                           | Vitest + Testing Library                                                                                                       | oui                                                                               |
| Navigateur automatisé (Chromium) | mise en page de la popup, fixtures de lecture de page, clic de menu simulé, concurrence avec un vrai `storage.session` | script comme `spikes/run-chromium.mjs` (Playwright est déjà une devDependency, `^1.65.1`, et le harnais l'importe directement) | **non** (D-M2-6 : évite les téléchargements de navigateur et l'instabilité en CI) |
| Manuel                           | vrai menu, vraie popup, vraies destinations, Firefox 128 + dernière, Chromium dernière                                 | matrice, section 11.6                                                                                                          | non                                                                               |

Règle de preuve (la vôtre) : un test n'est « Réussi » que s'il a été effectué ; sinon « Non effectué ». Les résultats automatisés et manuels sont notés séparément, par navigateur et version.

### 11.2 Données de test

Un ensemble commun de « chaînes difficiles » utilisé par les formats, le résolveur et les encodeurs : texte simple ; `& < > # % + ? = / \ " '` ; guillemets typographiques ; emoji ZWJ et teintes de peau ; CJK ; RTL (arabe) avec sélection partielle ; caractères combinants ; `\n`, `\r\n`, tabulations, lignes vides au début/à la fin ; NBSP ; demi-paire orpheline ; 100k caractères ; 1 caractère ; vide/espaces seulement. Les fixtures de `docs/test-pages/` reçoivent des ajouts : `<pre>`, lignes `<br>`, listes imbriquées, tableau, long paragraphe (200k), texte dans un `contenteditable`, iframe de même origine et d'une autre origine.

### 11.3 Tests de concurrence des captures en attente (demandés)

Automatisés sauf mention contraire. « Aujourd'hui » signifie ce que ferait le **code M1 actuel**, pour montrer que ces cas ne sont pas théoriques.

| ID               | Scénario                                                                                                      | Attendu après M2-5                                                                                                                         | Aujourd'hui (code M1)                                                      |
| ---------------- | ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------- |
| PC-1             | Deux appels `consume()` lancés ensemble, une capture                                                          | Un seul la renvoie, l'autre `null`                                                                                                         | **Les deux la renvoient** (les lectures finissent avant le premier remove) |
| PC-2             | `get(A)` terminé, puis capture B enregistrée, puis la suppression de A s'exécute                              | B survit et est livrée ensuite ; la suppression de A ne touche jamais B                                                                    | **B supprimée, perdue** (clé partagée)                                     |
| PC-3             | A enregistrée, B enregistrée avant toute consommation                                                         | B livrée, A nettoyée, aucune clé résiduelle                                                                                                | B écrase A (fonctionne par hasard, rien nettoyé)                           |
| PC-4             | `remove` rejette après `get`                                                                                  | La capture reste affichée une fois dans cette popup ; la prochaine consommation dans le TTL peut la renvoyer (documenté) ; pas de plantage | Rejet non géré                                                             |
| PC-5             | Limite du TTL : âge = TTL, TTL+1, âge négatif (horloge reculée)                                               | TTL accepté, TTL+1 écarté et supprimé, âge négatif traité comme récent                                                                     | Idem pour les deux premiers, non spécifié pour le troisième                |
| PC-6             | Enveloppe corrompue, mauvaise forme, ancienne clé `wizshare:pending`                                          | Ignorée et supprimée, pas de plantage                                                                                                      | La valeur corrompue est renvoyée comme capture                             |
| PC-7             | Rafale `onChanged` (set, remove, set) avec le même `captureId`                                                | Affichée une fois ; le réducteur ignore la répétition                                                                                      | Relance le chargement à chaque fois                                        |
| PC-8             | `savePending` rejette (quota ou autre) alors que `openPopup` réussit                                          | La popup se rabat sur la lecture barre d'outils et atteint `ready` avec `origin = toolbar`                                                 | Popup vide                                                                 |
| PC-9             | Capture de 100k caractères enregistrée puis consommée                                                         | Aller-retour identique                                                                                                                     | Non testé                                                                  |
| PC-10            | Enveloppe pour l'onglet 7 alors que l'onglet actif est le 9                                                   | Ignorée, supprimée                                                                                                                         | Affichée (mauvaise page)                                                   |
| PC-M1 _(manuel)_ | Deux pages d'extension ouvertes en même temps (page popup dans un onglet et vraie popup) ; déclencher le menu | Au plus une l'affiche dans les essais ; si les deux, noter comme limite connue                                                             | Inconnu                                                                    |

### 11.4 Tests de courses à l'ouverture de la popup (demandés)

| ID               | Scénario                                                                                                                        | Attendu                                                                                                                          |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| PR-1             | Capture en attente écrite **avant** le montage de la popup                                                                      | `loading → ready`, pas d'éclair de « vide »                                                                                      |
| PR-2             | Capture en attente écrite **après** la première lecture de la popup                                                             | Reprise par l'écouteur ; `ready`                                                                                                 |
| PR-3             | Capture écrite **entre** la première lecture et l'enregistrement de l'écouteur, événement perdu (le faux supprime l'événement)  | Récupérée par la dernière revérification ; jamais bloquée sur « vide »                                                           |
| PR-4             | Lecture barre d'outils en cours, puis arrivée d'une capture pour le même onglet                                                 | La capture en attente gagne si l'utilisateur n'a pas modifié ; sinon ignorée                                                     |
| PR-5             | La popup se démonte en pleine lecture                                                                                           | Aucune mise à jour d'état, aucun avertissement React ; gestion de la capture comme PC-4                                          |
| PR-6             | `openPopup()` rejette (simulé)                                                                                                  | L'arrière-plan supprime la capture en attente ; aucune capture périmée n'apparaît lors d'un clic ultérieur sur la barre d'outils |
| PR-7             | Deux clics de menu avant le montage de la popup                                                                                 | Dernière capture affichée ; la précédente écartée (comme PC-3 vu depuis la popup)                                                |
| PR-8             | Popup déjà ouverte avec des modifications, une nouvelle capture arrive                                                          | Modifications conservées, nouvelle capture ignorée                                                                               |
| PR-9             | La lecture de page dépasse 300 ms, puis 3 s                                                                                     | Prête avec le texte du menu à 300 ms ; texte tardif substitué seulement si intact ; à 3 s la lecture est abandonnée              |
| PR-10            | L'onglet navigue entre le clic de menu et la lecture de page                                                                    | La lecture échoue, texte du menu conservé, aucune erreur affichée                                                                |
| PR-M1 _(manuel)_ | Vrai clic de menu sur Firefox 128, Firefox dernière, Chromium, sur une page lourde et une page au repos, 20 répétitions chacune | La popup affiche la bonne capture à chaque fois ; pas d'éclair de « vide » ; noter les échecs                                    |
| PR-M2 _(manuel)_ | Cliquer sur l'élément du menu juste après la fermeture d'une popup précédente                                                   | Idem                                                                                                                             |

### 11.5 Autres tests automatisés

- **Lecteur de sélection (jsdom + harnais Chromium) :** texte simple, Unicode, RTL, liste, lignes `<br>`, `<pre>`, champ avec plage, `type=email` (plage nulle → repli), textarea, `contenteditable`, shadow root ouvert, frame de même origine, frame d'une autre origine (échec gracieux), 100k, sélection d'espaces seulement.
- **Règle d'acceptation :** égal aux espaces près → adopté ; texte différent → rejeté ; sélection modifiée après le clic → rejeté.
- **Matrice du résolveur** et **table exhaustive du réducteur** (chaque état × chaque événement).
- **Livraison :** `writeText` appelé dans le tour du clic (aucun `await` avant) ; `tabs.create` reçoit l'URL exacte ; échecs convertis sans texte capturé.
- **Mise en page (harnais Chromium) :** `scrollHeight ≤ 560`, barres de défilement des zones présentes, compteur exact pour 100k.

### 11.6 Matrice de tests manuels (Firefox 128, Firefox dernière, Chromium dernière ; ne remplir que ce que vous effectuez)

| ID    | Scénario                                                                                                          | Attendu                                                                                                                                         |
| ----- | ----------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| MT-01 | Menu sur `#plain`                                                                                                 | La popup affiche texte, source, origine ; format par défaut et Copier sélectionnés                                                              |
| MT-02 | Menu sur la liste `#multi`                                                                                        | **Chromium garde les trois lignes** dans l'éditeur et l'aperçu ; Firefox inchangé (D-M2-1)                                                      |
| MT-03 | Menu sur `<pre>`, lignes `<br>`, tableau                                                                          | Retours à la ligne conservés là où la page en a ; aucune structure attendue                                                                     |
| MT-04 | Menu sur `#unicode`, `#rtl` (partiel), emoji                                                                      | Texte identique ; compteur en graphèmes                                                                                                         |
| MT-05 | Menu sur `#long` (100k)                                                                                           | Hauteur de la popup ≤ 560, pas de barre extérieure, éditeur et aperçu défilent, compteur exact, Copier fonctionne                               |
| MT-06 | Menu dans un input, textarea, `contenteditable`, shadow root                                                      | Texte exact ; un textarea multiligne garde ses lignes                                                                                           |
| MT-07 | Menu dans une iframe de même origine                                                                              | Texte de la frame                                                                                                                               |
| MT-08 | Menu dans une iframe d'une autre origine                                                                          | Texte via le texte du navigateur ; pas de plantage ; noter le comportement des retours à la ligne                                               |
| MT-09 | Barre d'outils avec une sélection                                                                                 | Capture `origin = toolbar`                                                                                                                      |
| MT-10 | Barre d'outils sans sélection                                                                                     | `empty` (no-selection) avec une indication utile                                                                                                |
| MT-11 | Barre d'outils sur `about:`/`chrome://`, AMO/Chrome Web Store, visionneuse PDF, `view-source:`                    | `unsupported`, message clair, aucune erreur console qui casse la popup                                                                          |
| MT-12 | Menu sur une page restreinte (là où le menu apparaît)                                                             | Le texte est quand même partagé ; attribution supprimée avec un avis informé                                                                    |
| MT-13 | Modifier le texte, changer de format et de destination dans les deux sens                                         | Modifications conservées ; capture d'origine inchangée ; l'aperçu correspond toujours à ce qui est envoyé                                       |
| MT-14 | LinkedIn / Facebook avec _Texte avec source_                                                                      | Désactivés avec raison ; « Utiliser Lien de la page source » fonctionne ; le format ne change jamais seul                                       |
| MT-15 | WhatsApp, Telegram, E-mail, LinkedIn, Facebook avec chaque format permis                                          | Le compositeur s'ouvre avec le contenu attendu ; noter le comportement réel, les plafonds et l'encodage de `& # % +`, emoji, retours à la ligne |
| MT-16 | Texte plus long que le plafond d'une destination                                                                  | Destination indisponible avec chiffres ; Copier fonctionne toujours                                                                             |
| MT-17 | Copier puis coller dans une zone de texte                                                                         | Identique octet pour octet, retours à la ligne et emoji compris                                                                                 |
| MT-18 | Copier sans nouveau clic (réessai après échec)                                                                    | Fonctionne au nouveau clic                                                                                                                      |
| MT-19 | Clavier seul : ouvrir, modifier, choisir, livrer                                                                  | Atteignable et utilisable, focus visible                                                                                                        |
| MT-20 | Passage avec lecteur d'écran (un lecteur par système dont vous disposez)                                          | Étiquettes, messages dynamiques, raisons de désactivation annoncés                                                                              |
| MT-21 | Zoom 150 % et 200 %                                                                                               | Pas de défilement extérieur à 100 % ; tout atteignable à zoom supérieur                                                                         |
| MT-22 | Après l'ouverture d'un compositeur, la popup reste-t-elle ouverte ou se ferme-t-elle ?                            | Noter par navigateur ; le libellé de `success` reste honnête                                                                                    |
| MT-23 | Cycle de vie du pending : clic de menu, attendre 40 s, ouvrir la popup depuis la barre d'outils                   | Capture périmée non affichée                                                                                                                    |
| MT-24 | Clic de menu, changer vite d'onglet, ouvrir la popup depuis la barre d'outils                                     | Capture du mauvais onglet non affichée                                                                                                          |
| MT-25 | `pnpm dev` et `pnpm dev:firefox` se chargent toujours ; les builds de production ont les mêmes quatre permissions | Réussi                                                                                                                                          |

---

## 12. Risques et cas limites

| ID   | Risque / cas limite                                                                                                                     | Gravité     | Atténuation / décision                                                                                                       |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------- | ----------- | ---------------------------------------------------------------------------------------------------------------------------- |
| X-1  | La popup se ferme à la perte du focus, donc les **modifications non sauvegardées sont perdues**                                         | Élevée (UX) | Hors M2 par le périmètre ; décider en Q-2 d'ajouter ensuite une persistance de brouillon dans `storage.session`              |
| X-2  | `success` n'est pas visible pour les destinations à compositeur (la popup se ferme)                                                     | Moyenne     | Libellés honnêtes ; état conservé pour la justesse ; observé en MT-22                                                        |
| X-3  | Contrats d'URL de Telegram, LinkedIn, Facebook, `mailto:` non vérifiés ; plafond WhatsApp inconnu                                       | Élevée      | Gate M2-0 ; échec fermé : non vérifié = non livré                                                                            |
| X-4  | `mailto:` ne donne aucun retour si aucun gestionnaire n'existe ; l'ouvrir depuis une page d'extension peut différer selon le navigateur | Moyenne     | M2-0 ; libellé « Transfert tenté »                                                                                           |
| X-5  | La destination tronque en silence un texte long de son côté                                                                             | Moyenne     | Plafonds issus d'essais, marge prudente, documentés ; ne jamais affirmer plus que « compositeur ouvert »                     |
| X-6  | Firefox avant 149 perd le geste utilisateur à travers un `await`                                                                        | Moyenne     | Gestionnaire d'arrière-plan inchangé (sans `await`) ; la lecture de page est séparée ; `writeText` appelé avant tout `await` |
| X-7  | Iframes d'une autre origine illisibles sur le chemin barre d'outils                                                                     | Faible      | Limite documentée ; le chemin menu fonctionne ; aucune nouvelle permission                                                   |
| X-8  | Double consommation entre pages (deux pages d'extension)                                                                                | Faible      | Au plus une fois dans une popup ; PC-M1 manuel ; options d'escalade listées en 3.2                                           |
| X-9  | Les demi-paires orphelines font lever `encodeURIComponent`                                                                              | Moyenne     | Normaliser avec `toWellFormed` avant l'encodage ; testé unitairement (nécessite le contrôle M2-0 sur Firefox 128)            |
| X-10 | Le texte lu dans la page diffère du texte du menu au-delà des espaces                                                                   | Faible      | La règle d'acceptation garde le texte du menu ; M2-0 mesure les vrais écarts                                                 |
| X-11 | `activeTab` expire à la navigation (Firefox : tout nouveau document)                                                                    | Faible      | Un échec de lecture garde le texte du menu ; le chemin barre d'outils demande de réessayer                                   |
| X-12 | Grandes sélections (100k+) : performance du compteur et de l'affichage                                                                  | Faible      | Compteur temporisé, repli de `Intl.Segmenter` vers les points de code au-delà d'un seuil, zones défilantes                   |
| X-13 | Contenu capturé dans les journaux ou rapports de plantage                                                                               | Moyenne     | Règle : ne jamais journaliser texte ni URL ; codes d'erreur seulement ; vérifié dans la liste de contrôle des PR             |
| X-14 | Firefox 129–148 et Android non testés                                                                                                   | Faible      | Déjà accepté en M1 ; indiqué à la clôture                                                                                    |
| X-15 | Les tests jsdom ne peuvent pas prouver le comportement d'une vraie popup                                                                | Moyenne     | La matrice manuelle et le harnais Chromium comblent l'écart ; la règle de preuve garde les rapports honnêtes                 |
| X-16 | Ma base M2 (section 1) diffère de ce que vous avez approuvé                                                                             | Moyenne     | Point A de la section 0                                                                                                      |
| X-17 | Le titre est vide ou très long                                                                                                          | Faible      | Repli sur le nom d'hôte ; tronquer seulement dans l'affichage de la ligne source, jamais dans le payload                     |
| X-18 | Le texte ne contient que des espaces                                                                                                    | Faible      | Traité comme état vide ; Livrer désactivé                                                                                    |

---

## 13. Questions ouvertes

- **Q-1.** Confirmer ou corriger la mise en forme de 7.2 et la base du périmètre de la section 1 (points A et E).
- **Q-2.** Persistance de brouillon (garder les modifications si la popup se ferme) : hors M2 comme proposé. D'accord, ou la voulez-vous dans M2 ?
- **Q-3.** Destination sélectionnée par défaut dans la popup : je propose **Copier** (aucun effet externe). D'accord ?
- **Q-4.** Dois-je aussi recopier ce plan et les décisions M2 dans le `docs/` du dépôt après approbation ? (Recommandé, en EN et FR, comme pour M1.)

---

## 14. Définition de « terminé » pour M2

M2 est clos quand tout ce qui suit est vrai :

1. Depuis le menu contextuel et la barre d'outils, sur Firefox 128, Firefox dernière et Chromium dernière, un utilisateur peut sélectionner du texte, l'afficher et le modifier, choisir un format, choisir une destination et livrer vers chaque destination vérifiée par M2-0, avec des résultats honnêtes.
2. Chromium garde les retours à la ligne pour les sélections multilignes (D-M2-1), et aucun navigateur ne remplace en silence le texte sélectionné.
3. Aucune perte silencieuse : chaque partie supprimée est annoncée ; aucune troncature ; les formats ne changent jamais seuls.
4. La popup ne dépasse jamais 560 px de hauteur à 100 % de zoom, défile dans ses zones et affiche le compteur de caractères.
5. Tous les tests automatisés PC et PR passent ; les essais manuels de course (PC-M1, PR-M1, PR-M2) sont effectués et consignés.
6. Les permissions sont toujours exactement `activeTab`, `contextMenus`, `storage`, `scripting` ; aucune permission d'hôte ; minimum Firefox 128 ; CI verte ; le zip des sources reproduit toujours le build.
7. La documentation et les preuves de test existent en EN et FR, résultats automatisés et manuels séparés, et les tests non effectués apparaissent comme « Non effectué ».
8. Les limites acceptées sont listées (frames d'une autre origine sur le chemin barre d'outils, double consommation entre pages, pas de persistance de brouillon sauf si Q-2 dit autrement, Firefox 129–148 et Android non testés).

---

## Sources consultées pour ce plan

- MDN, [Popups](https://developer.mozilla.org/Add-ons/WebExtensions/Popups) : popup Firefox jusqu'à 800 × 600 px, dimensionnée à partir de `<body>`.
- extension.js.org, [Popup sizing](https://extension.js.org/docs/implementation-guide/popup-sizing) : maximum Chromium 800 × 600 (source secondaire).
- MDN, [activeTab permission](https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/activeTab_permission) : un clic dans le menu contextuel l'accorde ; page principale et frames de même origine seulement ; Firefox y met fin à toute navigation vers un nouveau document.
- Chrome, [API contextMenus](https://developer.chrome.com/docs/extensions/reference/api/contextMenus) : `OnClickData.frameId`, `frameUrl`, `selectionText` (ne dit pas si les retours à la ligne sont conservés ; votre test Chromium montre qu'ils ne le sont pas).
- MDN, [action.openPopup()](https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/API/action/openPopup) : rejette si la popup n'est pas ouverte ; règle de la fenêtre sans focus à partir de Firefox 149 et dans Chrome.
- WhatsApp, [How to use click to chat](https://whatsapp.com/faq/en/general/26000030) : `wa.me/?text=<urlencoded>` ; aucune limite de longueur documentée.
- Inaccessibles dans cette session (donc **non vérifiés**) : documentation officielle de partage de Telegram, Facebook et LinkedIn ; pages de Chrome sur activeTab et la taille des popups.
