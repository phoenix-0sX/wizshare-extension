# Spikes de vérification M2-0 (9 déc. 2026), version française

Version anglaise (référence, avec tous les détails) : section « M2-0 verification spikes » de `docs/spikes.md`.

**Clé des preuves.** **Documentation** = lu dans une page officielle pendant cette session. **Automatisé** = exécuté
par un script. **Manuel** = nécessite Lanja dans un vrai navigateur. **Non effectué** = rien n'a été exécuté. Un test
manuel n'est **jamais** marqué réussi tant que Lanja ne l'a pas rapporté.

**Environnement des exécutions automatisées :** Chromium 153.0.8010.12, sans interface, bac à sable Linux, extension
construite avec `WXT_SPIKE=1`. Firefox ne peut pas tourner dans le bac à sable. Le Playwright du dépôt (1.65.1)
attend une révision de Chromium non installée là-bas : les sondes ont été exécutées avec le Playwright
préinstallé du bac à sable ; `spikes/run-m2-probes.mjs` contient la même logique mais **n'a pas été exécuté** avec le
Playwright du dépôt.

## Outillage ajouté (dev seulement, compilé uniquement avec `WXT_SPIKE=1`)

- Élément de menu contextuel **« WizShare spike: compare selection »** : lors d'un vrai clic, enregistre
  `info.selectionText`, `info.frameId`, `info.frameUrl`, plus une lecture côté page de la frame cliquée et de toutes les
  frames (plage de valeur et `getSelection()`), avec durées et erreurs. Affiché sur la page spike. Aucun texte capturé
  n'est envoyé à la console.
- Sections de la page spike : journal de comparaison (les `\n` rendus visibles), sondes de plateforme, échelle de
  longueurs par destination, méthodes d'ouverture de `mailto:`, boutons de taille de popup.
- Popup spike (`entrypoints/spike-popup/`) : vraie popup de la barre d'outils d'une taille demandée (via
  `action.setPopup`, sans nouvelle permission) qui affiche les tailles mesurées.
- Garde-fous : `wxt.config.ts` retire tout point d'entrée `spike*` des builds normaux ; `verify-manifest.mjs`
  échoue si `spike.html` ou `spike-popup.html` fuit. Vérifié : les builds de production ne contiennent aucune
  chaîne « spike ».

## Constats par point

**D. `selectionText` contre lecture côté page.** Automatisé : impossible (Playwright ne pilote pas un menu natif).
Manuel : MD-1 à MD-4, **non effectués**. Documentation : la page Chrome de `OnClickData` liste `frameId`, `frameUrl`,
`selectionText` et ne dit pas si les retours à la ligne sont conservés.

**U12. Iframes d'une autre origine avec `activeTab`.** Documentation (MDN) : `activeTab` donne l'accès aux scripts de la
page principale et des frames de **même origine** ; les iframes d'une autre origine exigent des permissions d'hôte ;
MV2 de Firefox le permettait mais MV3 l'a abandonné ; un clic de menu contextuel accorde `activeTab`. Comportement de
Chromium : **non vérifié** (MD-5, MD-6). Si confirmé : limite documentée, aucune nouvelle permission.

**E. Destinations**

| Destination        | Documentation officielle trouvée                                                                                                                                                                                          | Niveau de preuve                                                             | Statut pour M2                                                                                                                  |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Copier             | n/a (`navigator.clipboard.writeText`)                                                                                                                                                                                     | **Vérifié** manuellement en M1 (F2) et automatisé (Chromium)                 | **Inclure**                                                                                                                     |
| WhatsApp           | FAQ « click to chat » : `https://wa.me/?text=<urlencoded>` ; **aucune limite de longueur documentée**                                                                                                                     | Documentation ; limite réelle non mesurée                                    | **Candidate** : test réel et échelle de longueurs (E-1)                                                                         |
| Telegram           | `https://t.me/share/url?url=…&text=…` ; **`url` obligatoire**, `text` optionnel, les deux encodés ; aucune limite indiquée                                                                                                | Documentation ; limite réelle non mesurée                                    | **Candidate** (E-2). `url` étant obligatoire, un partage « texte seul » n'a pas de forme valide                                 |
| E-mail (`mailto:`) | RFC 6068 : les retours à la ligne du corps **doivent** être `%0D%0A` ; `?`, `=`, `&` échappés s'ils ne sont pas des délimiteurs ; `%` en `%25` ; destinataire optionnel dans la grammaire ; **aucune limite de longueur** | Documentation (norme) ; la gestion par navigateur/OS n'est pas couverte      | **Candidate** (E-5 à E-7)                                                                                                       |
| LinkedIn           | **Aucune documentation officielle d'un lien de partage par URL trouvée** ; la page officielle du Share Plugin ne documente qu'un plugin JavaScript (`data-url`)                                                           | **Non documenté**                                                            | **Non vérifié. Recommandation : exclure de M2**, sauf si vous acceptez une URL non documentée après E-3                         |
| Facebook           | La boîte de partage officielle documente `facebook.com/dialog/share` avec un **`app_id` obligatoire** (application Facebook enregistrée) ; `sharer.php` **n'est pas** sur cette page                                      | La voie documentée exige une application ; l'URL simple n'est pas documentée | **Non vérifié. Recommandation : exclure de M2** (votre règle : retirer si trop complexe ou peu fiable). E-4 ne fait qu'observer |

**Décisions G1 proposées (à vous de trancher) :** livrer Copier ; livrer WhatsApp, Telegram et E-mail seulement si
leurs tests manuels réussissent ; exclure LinkedIn et Facebook de la version M2 (conservés comme descripteurs de
données marqués `unverified`, non proposés dans l'interface). **Tant que E-1 à E-7 ne sont pas effectués, aucune
destination n'a de longueur maximale vérifiée.**

**F. Taille de la popup et zoom.** Documentation : maximum 800 × 600 px CSS dans Firefox (MDN) et Chromium (source
secondaire). Automatisé : la page de la popup spike se charge dans un onglet Chromium, ce qui ne dit rien des limites
d'une vraie popup : **non effectué**. Manuel : F-1 à F-3, **non effectués**.

**G. API de plateforme.** Chromium 153 (automatisé) : `Intl.Segmenter` présent ; `toWellFormed` présent
(`a\uD83Db` donne `a%EF%BF%BDb`) ; `encodeURIComponent` sur une demi-paire orpheline **lève `URIError`** (également
dans Node 22), ce qui confirme le risque X-9 ; `navigator.locks` présent (pas prévu d'usage) ; quota de
`storage.session` 10 485 760 octets ; permissions effectives exactement `activeTab`, `contextMenus`, `storage`,
`scripting`, sans origines. **Firefox 128 et dernière : non vérifié** (G-1 manuel). `info.frameId` sur Firefox :
non vérifié (enregistré par MD-1).

Leçon de sonde (conservée volontairement) : un premier passage a indiqué « no throw » pour la demi-paire orpheline
parce que le bundler avait réécrit le littéral et le minifieur supprimé l'appel inutilisé. La sonde corrigée
construit la chaîne à l'exécution et utilise le résultat.

## Tests manuels nécessitant Lanja

Mise en place : `WXT_SPIKE=1 pnpm exec wxt build` (Chromium) ou `WXT_SPIKE=1 pnpm exec wxt build -b firefox`, charger
l'extension, ouvrir `spike.html` depuis l'URL de la page d'extension, et servir les fixtures :
`cd docs/test-pages && python3 -m http.server 8801` et un second serveur sur le port 8802 ; ouvrir
`http://127.0.0.1:8801/index.html?xo=http://127.0.0.1:8802/iframe.html`. Tester **Firefox 128**, **Firefox dernière**
et **Chromium dernière**. Reconstruire sans `WXT_SPIKE` pour l'usage normal.

| ID   | À faire                                                                                                                  | À rapporter                                                                                                                                                                                                   |
| ---- | ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| MD-1 | Sélectionner `#multi` (liste), clic droit, **WizShare spike: compare selection**, lire l'enregistrement sur `spike.html` | `menu.selectionText` contient-il `\n` ? `clickedFrame.results[0].selection` contient-il `\n` ? Le bloc `verdict`. `menu.frameId` est-il présent (surtout Firefox 128) ?                                       |
| MD-2 | Répéter sur `#plain`, `#unicode`, `#rtl` (sélection partielle), `#long`                                                  | Verdict de chacun ; durée en ms pour le long texte                                                                                                                                                            |
| MD-3 | Répéter dans `#input-text` (partiel), `#textarea` (deux lignes), `#input-email`, `#editable`, `#shadow-p`                | `range` contre `selection` contre texte du menu                                                                                                                                                               |
| MD-4 | Répéter sur un `<pre>` et un paragraphe multiligne avec `<br>`                                                           | Mêmes champs                                                                                                                                                                                                  |
| MD-5 | Sélectionner du texte dans l'iframe de **même origine**, lancer l'élément du menu                                        | Résultat ou erreur de `clickedFrame` ; entrées de `allFrames`                                                                                                                                                 |
| MD-6 | Sélectionner dans l'iframe d'**autre origine** (port 8802), lancer l'élément du menu                                     | Texte d'erreur de `clickedFrame` ; quelles frames apparaissent dans `allFrames` ; le texte du menu arrive-t-il quand même ?                                                                                   |
| G-1  | Appuyer sur **Run probes** sur `spike.html`                                                                              | Le JSON complet, par navigateur et version                                                                                                                                                                    |
| E-1  | Échelle WhatsApp, puis Custom text                                                                                       | Plus grande longueur où le compositeur montre encore le `END-N` final ; que se passe-t-il au-delà (erreur, coupure silencieuse, vide) ; arrivée de `& # % +`, emoji, retours à la ligne. Êtes-vous connecté ? |
| E-2  | Échelle Telegram et Custom text                                                                                          | Idem ; le compositeur demande-t-il de choisir une discussion ?                                                                                                                                                |
| E-3  | LinkedIn (non documenté) : ouvrir                                                                                        | Un compositeur s'ouvre-t-il avec le lien ? Autre chose ?                                                                                                                                                      |
| E-4  | Facebook (non documenté) : ouvrir                                                                                        | Idem                                                                                                                                                                                                          |
| E-5  | `mailto:` avec chacune des quatre méthodes d'ouverture                                                                   | Lesquelles ouvrent votre messagerie ou webmail ; onglet vide laissé ; la page d'extension reste-t-elle ouverte ; Chromium et Firefox                                                                          |
| E-6  | `mailto:` contrôle du corps : objet `Example title ✨`, corps avec `&`, `#`, `%`, `+`, retours à la ligne                | Le corps est-il exact ? Retours à la ligne conservés ?                                                                                                                                                        |
| E-7  | Échelle de longueurs du corps `mailto:`                                                                                  | Plus grand corps qui s'ouvre encore avec la fin intacte                                                                                                                                                       |
| F-1  | Appuyer sur `360x560`, cliquer sur le bouton de la barre d'outils ; noter les valeurs                                    | La popup montre-t-elle toute la boîte ? Barre de défilement extérieure ? Valeurs affichées                                                                                                                    |
| F-2  | Idem pour `360x600`, `360x700`, `360x900`                                                                                | Où le navigateur cesse de grandir ou ajoute une barre de défilement                                                                                                                                           |
| F-3  | Répéter F-1/F-2 à un zoom de 150 % et 200 %                                                                              | Idem ; la hauteur utilisable diminue-t-elle en pixels CSS ?                                                                                                                                                   |

Une fois fini, appuyer sur **Restore normal popup**. Merci d'envoyer les résultats en texte ; je remplirai les
tableaux et ne marquerai chaque test que comme rapporté.

## État de G1

L'outillage M2-0 est terminé. **Aucun test manuel n'a été effectué : D, U12, E (toute preuve de compositeur réel et de
limite), F et la colonne Firefox de G restent ouverts.** En attente de vos résultats et de votre décision sur LinkedIn
et Facebook.
