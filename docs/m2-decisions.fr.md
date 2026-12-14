# Journal des décisions M2 (FR)

Version anglaise : `docs/m2-decisions.md`. Plan : `docs/m2-plan.fr.md`. Preuves sur le navigateur et les
destinations : `docs/spikes.fr.md` (et section M2-0 de `docs/spikes.md`).

## Approbations G0 (Lanja)

| ID     | Décision                                                                                                                                                            | Statut   |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| A      | Base du périmètre M2 : la tranche texte du plan                                                                                                                     | Approuvé |
| D-M2-1 | La popup lit la sélection côté page ; résultat adopté seulement s'il est égal au texte du menu après normalisation des espaces, sinon on garde le texte du menu     | Approuvé |
| D-M2-2 | Transfert « pending » : une clé par capture, la plus récente gagne, enveloppes validées, pas de double consommation dans une popup, transfert sans `await` conservé | Approuvé |
| D-M2-3 | Popup large de 360 px, haute de 560 px max, défilement interne, compteur en graphèmes                                                                               | Approuvé |
| D-M2-4 | Formats et destinations indépendants ; jamais de troncature silencieuse ; jamais de changement automatique du format choisi                                         | Approuvé |
| D-M2-5 | Libellés de résultat honnêtes ; jamais « partagé », « posté » ni « publié »                                                                                         | Approuvé |
| D-M2-6 | Aucune nouvelle dépendance pour l'automatisation navigateur ; contrôles Chromium hors CI                                                                            | Approuvé |
| E      | Mise en forme du texte avec source : texte sélectionné, ligne vide, titre de la page, URL source                                                                    | Approuvé |
| Q-2    | La persistance de brouillon reste hors M2 ; les modifications peuvent être perdues à la fermeture de la popup (limite documentée)                                   | Approuvé |
| Q-3    | Destination par défaut : Copier                                                                                                                                     | Approuvé |
| Q-4    | Journal de décisions, matrice de tests et documentation M2 tenus en EN et FR dans le dépôt                                                                          | Approuvé |

Les six destinations sont des **candidates**. Une destination n'est livrée qu'avec des preuves consignées ;
sinon elle est marquée non vérifiée ou échouée et exclue.

## Notes d'implémentation (9-10 déc. 2026)

| Note                                                                                                                                                                                                                                        | Pourquoi                                                                                                                                                                                   |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Nouvelle raison d'indisponibilité `missing-required-field` (en plus de la liste du plan)                                                                                                                                                    | Telegram documente `url` comme obligatoire : un partage « texte seul » n'a pas de forme valide. Une destination peut déclarer `requiredFields`.                                            |
| `Capture.textSource` est **optionnel** pour l'instant                                                                                                                                                                                       | Le code et les tests M1 créent des captures sans lui. Il devient obligatoire quand M2-5 modifie le gestionnaire d'arrière-plan.                                                            |
| Les destinations sont des données (`fields`, modèle d'`url`, `requiredFields`, `maxEncodedUrlLength`, `evidence`) ; le résolveur et le constructeur d'URL sont génériques                                                                   | Permet d'appliquer plus tard les résultats vérifiés de M2-0 sans changer le code. `maxEncodedUrlLength` n'est fixé qu'à partir de preuves consignées ; absent = « aucun plafond vérifié ». |
| Seule `copy` est enregistrée                                                                                                                                                                                                                | C'est la seule destination avec preuves (M1 F2). Les faux de test de `resolve.test.ts` sont étiquetés comme n'étant pas des preuves.                                                       |
| `source-link` rend le titre et le lien ; le titre est un modificateur                                                                                                                                                                       | Conforme à la matrice du plan (les destinations « lien seul » abandonnent le titre avec une perte informée).                                                                               |
| La config Wxt retire tout point d'entrée `spike*` des builds normaux ; `verify-manifest.mjs` contrôle les deux pages spike                                                                                                                  | L'outillage M2-0 ajoute `spike-popup`. Aucun changement de permission ni de manifeste.                                                                                                     |
| Défauts M1 confirmés sur le vrai code avec `fakeBrowser` (test jetable, non commité) : deux consommations simultanées renvoient toutes deux la capture ; une capture plus récente est supprimée par le `remove` d'une lecture plus ancienne | Résultats en navigateur simulé, pas en vrai navigateur. Les contrôles en vrai navigateur restent dans la matrice manuelle.                                                                 |

## Points d'arrêt

| Point                                    | État                                                                                                |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------- |
| G1 (résultats M2-0)                      | **Ouvert.** Outillage fait ; aucun test manuel effectué ; décision sur LinkedIn et Facebook requise |
| Point de revue 1 (noyau pur M2-1 à M2-3) | **Prêt pour revue** (voir le rapport)                                                               |
| M2-5, M2-4, M2-6, M2-7                   | Non commencés                                                                                       |
