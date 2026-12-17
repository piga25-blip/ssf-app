// ============================================
// VÉRIFICATION : recherche en cavité labyrinthique (SSF 034 et 035)
// ============================================
// Exécute donnees.js dans Node.js (comme le serveur) : lignes du tableau SSF 035, numéros,
// équipes suivantes, double vérification, « ligne traitée », aides au PC, textes de main courante,
// droits des postes de saisie, enregistrement dans equipes.json.
//
// Utilisation : node tests/verif-labyrinthe.js

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const RACINE = path.join(__dirname, '..');
const constantes = fs.readFileSync(path.join(RACINE, 'constants.js'), 'utf8');
const lire = (motif) => { const m = constantes.match(motif); if (!m) throw new Error('constante introuvable : ' + motif); return m[1]; };
const contexte = vm.createContext({ console });
vm.runInContext(`
    const DEFAULT_TOTAL_DAYS = ${lire(/const DEFAULT_TOTAL_DAYS = (\d+);/)};
    const SLOTS_PER_HOUR = ${lire(/const SLOTS_PER_HOUR = (\d+);/)};
    const SLOTS_PER_DAY = 24 * SLOTS_PER_HOUR;
    const getTotalSlots = (totalDays, startHour = 0) => Math.max(SLOTS_PER_HOUR, totalDays * SLOTS_PER_DAY - (startHour || 0) * SLOTS_PER_HOUR);
    let compteurId = 0;
    const nouvelId = () => 'id' + (++compteurId);
`, contexte);
vm.runInContext(fs.readFileSync(path.join(RACINE, 'donnees.js'), 'utf8'), contexte, { filename: 'donnees.js' });
vm.runInContext(fs.readFileSync(path.join(RACINE, 'extrait-partenaire.js'), 'utf8'), contexte, { filename: 'extrait-partenaire.js' });
const D = vm.runInContext(`({ reducteurDonnees, etatInitialDonnees, CLES_DONNEES, ACTIONS_SAISIE_DISTANTE, tableauRecherches,
    aidesRecherche, rechercheEnCours, texteDepartRecherche, texteRetourRecherche, labyrintheActif, TYPES_RECHERCHE, creerActionsDonnees,
    resumeRecherche, extraitPartenaire, htmlRechercheLabyrinthe, htmlExtraitPartenaire })`, contexte);
const { PARTIE_DE_CLE } = require('../serveur/stockage');

let ok = 0, ko = 0;
const verifier = (libelle, condition) => { if (condition) { ok++; console.log('✅ ' + libelle); } else { ko++; console.log('❌ ' + libelle); } };
const refuse = (f) => { try { f(); return false; } catch (e) { return !!e.refus; } };

const H = (hhmm) => `2027-03-14T${hhmm}:00.000Z`;
let etat = D.etatInitialDonnees(13);
const appliquer = (action) => { const avant = JSON.stringify(etat); const n = D.reducteurDonnees(etat, action); verifier(`${action.type} ne modifie pas l'état reçu`, JSON.stringify(etat) === avant); etat = n; };

verifier('Donnée « recherches » partagée et vide au départ', D.CLES_DONNEES.includes('recherches') && Array.isArray(etat.recherches) && etat.recherches.length === 0);
verifier('Enregistrée avec les équipes (equipes.json)', PARTIE_DE_CLE.recherches === 'equipes.json');
verifier('Départ et retour permis aux postes de saisie, pas la suppression',
    D.ACTIONS_SAISIE_DISTANTE.includes('RECHERCHES/AJOUTER') && D.ACTIONS_SAISIE_DISTANTE.includes('RECHERCHES/MODIFIER') && !D.ACTIONS_SAISIE_DISTANTE.includes('RECHERCHES/SUPPRIMER'));
verifier('Case non cochée : recherche en labyrinthe inactive', !D.labyrintheActif(etat.missionInfo) && D.labyrintheActif({ labyrinthe: { actif: true, phase: 1 } }));

// Ancien dossier sans « recherches » : les actions fonctionnent quand même
const ancien = { ...etat }; delete ancien.recherches;
verifier('Ancien dossier sans tableau : la première ligne porte le n° 1',
    D.reducteurDonnees(ancien, { type: 'RECHERCHES/AJOUTER', ligne: { id: 'x', equipe: 'Équipe 1' } }).recherches[0].numero === 1);

// Phase 1 : axe principal, puis départs latéraux
appliquer({ type: 'RECHERCHES/AJOUTER', ligne: { id: 'L1', equipe: 'Équipe 1', chef: 'GIRARD Antoine', type: 'axe', zone: 'Axe principal', depart: H('13:52') } });
appliquer({ type: 'RECHERCHES/MODIFIER', id: 'L1', champs: { retour: H('15:01'), resultat: 'rien', fil: 1000, numero: 99 } });
appliquer({ type: 'RECHERCHES/AJOUTER', ligne: { id: 'L2', equipe: 'Équipe 2', type: 'rapide', zone: 'Réseau Est', precedente: 'L1', depart: H('15:05') } });
appliquer({ type: 'RECHERCHES/AJOUTER', ligne: { id: 'L4', equipe: 'Équipe 4', type: 'rapide', zone: 'Galerie des Marmites', precedente: 'L1', depart: H('15:10') } });
verifier('Numéros 1, 2, 3 attribués dans l’ordre ; le numéro ne se modifie pas', etat.recherches.map(l => l.numero).join(',') === '1,2,3');
verifier('Doublon (même identifiant reçu deux fois) ignoré',
    D.reducteurDonnees(etat, { type: 'RECHERCHES/AJOUTER', ligne: { id: 'L2', equipe: 'Équipe 2' } }).recherches.length === 3);
verifier('Zone reprise inexistante : refusé', refuse(() => D.reducteurDonnees(etat, { type: 'RECHERCHES/AJOUTER', ligne: { id: 'Z', equipe: 'Équipe 9', precedente: 'absente' } })));
verifier('Ligne inexistante modifiée : refusé', refuse(() => D.reducteurDonnees(etat, { type: 'RECHERCHES/MODIFIER', id: 'absente', champs: {} })));
verifier('Ligne qui reprendrait sa propre zone : refusé', refuse(() => D.reducteurDonnees(etat, { type: 'RECHERCHES/MODIFIER', id: 'L2', champs: { precedente: 'L2' } })));

verifier('Équipe 4 : ligne en cours trouvée pour le retour', D.rechercheEnCours(etat.recherches, 'Équipe 4').id === 'L4');
appliquer({ type: 'RECHERCHES/MODIFIER', id: 'L4', champs: { retour: H('16:42'), resultat: 'nonTerminee', observations: 'Trois départs non vus', fil: 420 } });
appliquer({ type: 'RECHERCHES/MODIFIER', id: 'L2', champs: { retour: H('16:10'), resultat: 'rien' } });
verifier('Équipe 4 revenue : plus de ligne en cours', D.rechercheEnCours(etat.recherches, 'Équipe 4') === null);

let t = D.tableauRecherches(etat.recherches);
const ligne = (id) => t.find(l => l.id === id);
verifier('Axe : équipes suivantes 2 et 4, ligne traitée (rien trouvé)', ligne('L1').suivantes.map(l => l.equipe).join(',') === 'Équipe 2,Équipe 4' && ligne('L1').traitee);
verifier('R / A selon le type (axe et rapide : R)', t.every(l => l.ra === 'R'));
verifier('Zone non terminée : ni traitée ni doublement vérifiée', !ligne('L4').traitee && !ligne('L4').doubleVerification);

let aides = D.aidesRecherche(etat.recherches, new Date(H('16:45')));
verifier('Aide : Galerie des Marmites à réengager', aides.aReengager.length === 1 && aides.aReengager[0].id === 'L4');
verifier('Bilan : 3 engagées, 2 rien trouvé, 1 non terminée, 0 en cours', JSON.stringify(aides.bilan) === JSON.stringify({ engagees: 3, rien: 2, nonTerminee: 1, victime: 0, enCours: 0 }));
verifier('Fil posé : 1 420 m', aides.fil === 1420);

// Reprise de la zone non terminée par l'équipe 5, puis double vérification du Réseau Est
appliquer({ type: 'RECHERCHES/AJOUTER', ligne: { id: 'L5', equipe: 'Équipe 5', type: 'rapide', zone: 'Galerie des Marmites (suite)', precedente: 'L4', depart: H('16:50') } });
aides = D.aidesRecherche(etat.recherches, new Date(H('16:52')));
verifier('Zone reprise : plus à réengager', aides.aReengager.length === 0);
verifier('Espacement de 5 min : prochain départ possible à 16:55', aides.prochainDepart === Date.parse(H('16:55')));
appliquer({ type: 'RECHERCHES/AJOUTER', ligne: { id: 'L6', equipe: 'Équipe 2', type: 'maillage', zone: 'Réseau Est', precedente: 'L2', depart: H('17:00') } });
aides = D.aidesRecherche(etat.recherches, new Date(H('18:10')));
verifier('Vérificateur identique à l’équipe qui a fouillé : signalé', aides.memeVerificateur.length === 1 && aides.memeVerificateur[0].id === 'L6');
verifier('Équipes en recherche depuis plus d’une heure : 5 et 2', aides.longues.map(l => l.equipe).sort().join(',') === 'Équipe 2,Équipe 5');

// Vérification par des personnes déjà passées sur la zone, même sous un autre numéro d'équipe (17/12/2026)
const fouille = { id: 'a', numero: 1, equipe: 'Équipe 7', membres: ['s1', 's2'], type: 'rapide', resultat: 'rien', retour: H('17:00') };
const verif = (membres, plus = {}) => D.aidesRecherche([fouille, { id: 'b', numero: 2, equipe: 'Équipe 9', type: 'maillage', precedente: 'a', ...(membres ? { membres } : {}), ...plus }], new Date(H('18:10')), [{ name: 'Équipe 9', status: 'dissolved', members: ['s2', 's5'] }]).memeVerificateur;
verifier('Autre numéro d’équipe mais un sauveteur déjà passé : signalé, avec son identifiant', verif(['s3', 's2']).length === 1 && verif(['s3', 's2'])[0].dejaPasses.join() === 's2');
verifier('Autres personnes : rien à signaler', verif(['s3', 's4']).length === 0);
verifier('Ancienne ligne sans composition : celle de l’équipe du même nom', verif(null).length === 1 && verif(null)[0].dejaPasses.join() === 's2');
verifier('Reprise qui n’est pas une vérification : rien à signaler', verif(['s1'], { type: 'rapide' }).length === 0);

// Résultat annoncé par téléphone, avant le retour de l'équipe (17/12/2026)
const annonce = [{ ...fouille, resultat: 'victime', retour: null, depart: H('16:50') }];
verifier('Victime annoncée avant le retour : localisée, équipe toujours en cours', D.aidesRecherche(annonce, new Date(H('17:00'))).bilan.victime === 1 && D.aidesRecherche(annonce, new Date(H('17:00'))).bilan.enCours === 1 && D.rechercheEnCours(annonce, 'Équipe 7').id === 'a');
appliquer({ type: 'RECHERCHES/MODIFIER', id: 'L6', champs: { retour: H('18:20'), resultat: 'rien' } });
appliquer({ type: 'RECHERCHES/MODIFIER', id: 'L5', champs: { retour: H('18:30'), resultat: 'victime' } });
t = D.tableauRecherches(etat.recherches);
verifier('Réseau Est : double vérification faite', ligne('L2').doubleVerification);
verifier('Zone non terminée traitée par l’équipe suivante (victime localisée)', ligne('L4').traitee && ligne('L5').traitee);

// Partage (17/12/2026) : résumé sans noms pour le partenaire, tableau complet pour la CRON
const avecCase = { ...etat, missionInfo: { ...etat.missionInfo, nomCavite: 'Test', labyrinthe: { actif: true, phase: 1, filDisponible: 3500 } } };
etat.recherches = etat.recherches.map(l => l.id === 'L4' ? { ...l, chef: 'DUBOIS Chloé' } : l);
const avecCase2 = { ...avecCase, recherches: etat.recherches };
verifier('Case non cochée : pas de résumé', D.resumeRecherche(etat, false) === null && D.extraitPartenaire(etat).recherche === null);
const rp = D.resumeRecherche(avecCase2, false), rc = D.resumeRecherche(avecCase2, true);
verifier('Partenaire : zones, état, bilan', rp.zones.length === 5 && rp.zones.find(z => z.numero === 3).etat === 'nonTerminee' && rp.bilan.victime === 1);
verifier('Partenaire : ni chef, ni observations, ni consignes', rp.zones.every(z => !('chef' in z) && !('observations' in z) && !('consignes' in z)));
verifier('CRON : chef, observations, équipes suivantes, double vérification', rc.zones.find(z => z.numero === 3).chef === 'DUBOIS Chloé'
    && rc.zones.find(z => z.numero === 3).observations === 'Trois départs non vus' && rc.zones.find(z => z.numero === 3).suivantes.join() === '4'
    && rc.zones.find(z => z.numero === 2).doubleVerification === true);
const htmlP = D.htmlExtraitPartenaire(D.extraitPartenaire(avecCase2), {});
verifier('Page partenaire : section « Recherche en cavité labyrinthique », victime localisée, sans le nom du chef',
    htmlP.includes('🧭 Recherche en cavité labyrinthique') && htmlP.includes('🟢 Victime localisée') && !htmlP.includes('DUBOIS'));
verifier('Copie CRON : tableau avec le chef et les observations', D.htmlRechercheLabyrinthe(rc, true).includes('DUBOIS Chloé') && D.htmlRechercheLabyrinthe(rc, true).includes('Trois départs non vus'));

// Le serveur (moteur, donnees.js dans son propre contexte) fabrique le même résumé pour la page partenaire
const moteurD = require('../serveur/moteur').chargerDonneesJS(RACINE);
const rServeur = moteurD.extraitPartenaire(JSON.parse(JSON.stringify(avecCase2))).recherche;
verifier('Serveur : résumé de la recherche dans l’extrait partenaire, sans noms', !!rServeur && rServeur.zones.length === 5 && rServeur.zones.every(z => !('chef' in z)));

// Textes de main courante
const l4 = etat.recherches.find(l => l.id === 'L4');
verifier('Texte du départ', D.texteDepartRecherche(l4) === '🧭 Recherche n° 3 — Recherche rapide — zone « Galerie des Marmites »');
const tr = D.texteRetourRecherche(l4, 'nonTerminee', 'Trois départs non vus', 420);
verifier('Texte du retour (résultat, observations, fil)', tr.includes('🔴 NON TERMINÉE') && tr.includes('Observations : Trois départs non vus') && tr.includes('Fil posé : 420 m'));

// Suppression (poste principal) : les lignes qui reprenaient la zone n'ont plus de précédente
appliquer({ type: 'RECHERCHES/SUPPRIMER', id: 'L4' });
verifier('Ligne supprimée ; l’équipe 5 ne reprend plus de zone', !etat.recherches.some(l => l.id === 'L4') && etat.recherches.find(l => l.id === 'L5').precedente === null);

// Actions préparées côté poste : identifiant fourni
const envoyees = [];
const actions = D.creerActionsDonnees((a) => envoyees.push(a));
actions.ajouterRecherche({ equipe: 'Équipe 7' });
verifier('ajouterRecherche fournit un identifiant', envoyees[0].type === 'RECHERCHES/AJOUTER' && !!envoyees[0].ligne.id);

console.log(`\n${ko === 0 ? '✅' : '❌'} ${ok} contrôles réussis, ${ko} en échec`);
process.exit(ko === 0 ? 0 : 1);
