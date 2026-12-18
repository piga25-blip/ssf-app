# Projets en étude

Deux projets ont été étudiés le 15/12/2026 à partir des imprimés nationaux du SSF (mallette du CTDS).
Le programme plongée a reçu le feu vert du TRSP le 18/12/2026 : il se construit dans un projet séparé,
`E:\Projets\SSF-Plongee` (lot 1 fait le 18/12/2026). La recherche en cavité labyrinthique est publiée
en 14.3.0 (17/12/2026).

| Projet | Imprimés | Solution proposée | Où en est-on |
| --- | --- | --- | --- |
| Programme plongée | SSF 079, 086, 087, 088, 090 (et 092) | Programme **séparé** « SSF Plongée », aucune modification de l'application actuelle | Feu vert du TRSP le 18/12/2026 ; **lot 1 fait** (programme, fichier des plongeurs, plongeurs et porteurs, main courante plongée) ; suite : lot 2, gaz SSF 090 |
| Recherche en cavité labyrinthique | SSF 034, 035 (et étiquettes 036 à 039) | **Ajout léger** dans l'application actuelle, visible seulement si une case est cochée | Codé le 17/12/2026, **publié en 14.3.0** |

Les deux propositions détaillées sont des documents en ligne, à relire et à commenter :

- Programme plongée : <https://claude.ai/artifact/KZLZdvbbZC1fUXMkamNDGS>
- Recherche en labyrinthe : <https://claude.ai/artifact/KTMFoHSNsxSF7yaiSR3jZs>

## 1. Programme « SSF Plongée »

**Pourquoi un programme à part** : la préparation de la plongée est le travail propre du gestionnaire
plongée (SSF 092), avant que l'équipe quitte le PC. L'application actuelle n'est pas alourdie.

**Deux phases** :

1. **Gestionnaire plongée (SSF Plongée)** : tout ce qui précède le départ du PC.
   - Plongeurs et porteurs : identité, qualifications, certificat médical, matériel personnel,
     intervalle de surface.
   - Bouteilles et gaz (SSF 090) : registre des blocs, fabrication, analyses ; un bloc non analysé ne
     peut pas partir.
   - Charges (SSF 086) : préparation, étiquettes de marquage, suivi.
   - Équipe prête à partir (SSF 087) : par plongeur, bloc, mélange, pression, autonomie, temps estimé,
     contrôle du matériel coché.
   - Matériel commun (SSF 088) et annuaire des caissons (SSF 079, liste de 2017 à mettre à jour).
   - Main courante plongée, lignes numérotées PLG-001, PLG-002…
2. **PC (application actuelle, inchangée)** : dès que l'équipe quitte le PC — départ, progression,
   entrée et sortie du siphon, incidents de l'intervention, retour.

Au retour de l'équipe, le gestionnaire plongée clôture ses fiches (heure de sortie, charges ramenées,
blocs à recycler).

**Ce que SSF Plongée envoie au PC** : seulement des lignes de main courante « [Plongée] » sur les
charges, les gaz et les incidents de préparation. Jamais la progression, ni les entrées et sorties du
siphon, ni les données médicales.

**Liaison, sans modifier l'application actuelle** :

- avec le réseau du PC : SSF Plongée se connecte au canal `/canal` (`serveur/canal.js`) comme une
  tablette, avec le code de session ; rôle Consultation pour lire les sauveteurs et les équipes, rôle
  Saisie (donné par le PC) pour envoyer ses lignes ;
- sans réseau : un fichier de main courante secondaire (`mcMode: 'secondaire'`,
  `mcIdentifiant: 'PLG'`), importé au PC par « Importer MC (aperçu) » comme pour le PC Base Arrière ;
- une ligne déjà envoyée en direct n'est pas remise dans le fichier (les numéros diffèrent, le
  garde-fou du PC ne suffirait pas) ;
- dépendance : SSF Plongée suit le format interne de l'application ; à revérifier à chaque version.

**Limites** : aucun calcul de décompression ; calculs de gaz et d'autonomie affichés comme aides à
vérifier ; données médicales gardées sur le poste plongée.

**Lots prévus** : 1 squelette (dossier, plongeurs, main courante plongée, sauvegardes) · 2 gaz (090) ·
3 charges (086) · 4 équipe prête (087) · 5 liaison avec le PC · 6 matériel (088) et caissons (079) ·
7 essais, installateur, notice, films.

## 2. Recherche en cavité labyrinthique (SSF 034 et 035)

**Pourquoi dans l'application actuelle** : la méthode s'appuie sur « la gestion habituelle SSF »
(main courante, planning) et sur le tableau SSF 035, qui suit des équipes partant du PC et y
revenant. Un programme à part referait la gestion des équipes du PC.

**Déjà couvert** : équipes, chef, ordre de mission (consignes), Départ PC et Retour PC, alerte
« équipe en mission depuis plus d'une heure », réengagement des sauveteurs, onglet Topo pour l'axe
principal.

**Ajouts proposés** (invisibles tant que la case n'est pas cochée) :

1. Case « recherche en cavité labyrinthique (SSF 034) » dans les informations du secours.
2. Types de mission : pose de l'axe principal, recherche rapide, vérification de maillage, recherche
   approfondie, double vérification, vérificateur de cohérence.
3. Résultat au Retour PC, avec ligne de main courante : rien trouvé (bleu), non terminée (rouge),
   victime localisée (vert, ligne importante et alerte).
4. Tableau SSF 035 à l'écran, rempli à partir des équipes : type R/A, équipe précédente et suivante
   sur la zone, ligne traitée, double vérification faite.
5. Aides : zones non terminées à réengager, espacement de 5 minutes, vérificateur différent de celui
   qui a fouillé la zone, phase de la méthode affichée.
6. Impressions : tableau SSF 035 rempli, étiquettes SSF 036 à 039 avec le numéro d'équipe.
7. Facultatif : métrage de fil posé par équipe et stock (3 500 m, sept dévidoirs de 500 m).

**Pas proposé** : dessiner les fils posés sur la topo (la SSF 034 le juge « utopique et inutile »).

**Conséquence** : une nouvelle version de l'application (tests, scénario de formation, film, notice).

### Réalisation (17/12/2026)

Maquettes validées par l'utilisateur (`docs/maquettes-labyrinthe/`, données fictives), puis codé :

- **Données** (`donnees.js`) : réglage `missionInfo.labyrinthe = { actif, phase, filDisponible }` ;
  donnée partagée `recherches` (une ligne du tableau SSF 035 par départ d'équipe), enregistrée dans
  `equipes.json` ; actions `RECHERCHES/AJOUTER` et `RECHERCHES/MODIFIER` (permises aux postes de saisie)
  et `RECHERCHES/SUPPRIMER` (poste principal). Se déduisent sans être enregistrés : équipes suivantes,
  double vérification faite, ligne traitée, aides (`tableauRecherches`, `aidesRecherche`).
- **Infos du secours** (`Modals.jsx`) : case « 🧭 Recherche en cavité labyrinthique (méthode SSF 034) »,
  phase en cours, fil disponible. Sans la case, rien ne change.
- **Main courante** (`Events.jsx`) : « 🚀 Départ PC » sous terre → bloc « Mission de recherche » (type
  proposé selon la phase, zone, zone reprise) ; « 🏠 Retour PC » ou « Sort — rentre au PC » d'une
  équipe en recherche → bloc « Résultat » (rien trouvé / non terminée / victime localisée, observations,
  fil). Texte ajouté à la ligne ; victime localisée = ligne importante.
- **Onglet « 🧭 Recherche labyrinthe »** (`Labyrinthe.jsx`) : tableau SSF 035, aides au PC (zones à
  réengager, espacement de 5 min, vérificateur différent, équipes depuis plus d'1 h, victime), bilan
  et fil posé, changement de phase, ajout et correction de lignes, impression de la SSF 035 et des
  étiquettes 036 / 038 (blanches) ou 037 / 039 (jaunes, phases 3 et 4). Badge de la phase dans l'en-tête.
- **Corrections après l'exercice de Fontvieille** (17/12/2026, `Exercice Fontvieille/`) :
  - Topo : pendant un tracé ou un placement, les pastilles laissent passer les clics.
  - Résultat annoncé par téléphone : il se saisit dans l'onglet sans heure de retour (« équipe encore
    sous terre ») et se retrouve rempli au « 🏠 Retour PC ».
  - Vérification : l'application compare les personnes (champ `membres` de la ligne, composition au
    départ), pas seulement le numéro d'équipe ; alerte dès le choix de la zone, puis dans les aides.
  - Équipes : le mot « recherche » dans le titre propose le type « 🔍 Reconnaissance ».
- Export et import complets, remises à zéro : le tableau suit.
- **Partage** (choix de l'utilisateur, 17/12/2026) : le partenaire voit un **résumé sans noms** (phase,
  bilan, victime localisée, liste des zones avec leur état ; ni chef, ni observations, ni consignes),
  dans sa page en direct et dans la copie imprimée ou envoyée (`resumeRecherche`, `htmlRechercheLabyrinthe`
  dans `extrait-partenaire.js`). La copie CRON a une case « 🧭 Tableau SSF 035 », cochée par défaut :
  tableau complet avec chefs, observations, équipes précédentes et suivantes, fil.
- **Topo** (choix de l'utilisateur : le trait) : barre « 🧭 Zones de recherche » dans l'onglet Topo ;
  on choisit la ligne du tableau, puis on clique le long de la galerie parcourue (↶ dernier point,
  ✓ Terminer, Échap). Le trait est enregistré avec la ligne (`traces : { idTopo: [{x, y}] }`) et prend
  la couleur du résultat (bleu, rouge, vert ; gris en cours), avec le numéro de la ligne au départ.
  Postes principal et de saisie. Les traits ne sont pas montrés aux partenaires (résumé seulement).
- **Tests** : `tests/verif-labyrinthe.js` (données et partage, 46 contrôles) et `tests/verif-labyrinthe-ecran.js`
  (application : main courante, onglet, topo, copie CRON ; 29 contrôles, captures `tests/sortie/labyrinthe-*.png`),
  ajoutés à `npm test`.

Reste à faire avant publication : scénario de formation, film, notice ; le rapport de fin de secours
ne reprend pas encore le tableau SSF 035 (il s'imprime depuis l'onglet).

## 3. Où sont les imprimés

`C:\Users\Admin\Desktop\SPELEO\SSF\Malette` (hors du dépôt) : SSF 034 (MAJ 24/11/2011), 035
(26/11/2011), 079 (09/12/2017), 086, 087, 088 (05/06/2018), 090 (05/06/2018), 092 (15/07/2018).
