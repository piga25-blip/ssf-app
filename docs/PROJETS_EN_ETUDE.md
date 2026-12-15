# Projets en étude

Deux projets ont été étudiés le 15/12/2026 à partir des imprimés nationaux du SSF (mallette du CTDS).
**Rien n'est codé** : chacun attend la relecture des spécialistes concernés.

| Projet | Imprimés | Solution proposée | Où en est-on |
| --- | --- | --- | --- |
| Programme plongée | SSF 079, 086, 087, 088, 090 (et 092) | Programme **séparé** « SSF Plongée », aucune modification de l'application actuelle | Plan validé par l'utilisateur, transmis au responsable plongée |
| Recherche en cavité labyrinthique | SSF 034, 035 (et étiquettes 036 à 039) | **Ajout léger** dans l'application actuelle, visible seulement si une case est cochée | Proposition à faire relire |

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

## 3. Où sont les imprimés

`C:\Users\Admin\Desktop\SPELEO\SSF\Malette` (hors du dépôt) : SSF 034 (MAJ 24/11/2011), 035
(26/11/2011), 079 (09/12/2017), 086, 087, 088 (05/06/2018), 090 (05/06/2018), 092 (15/07/2018).
