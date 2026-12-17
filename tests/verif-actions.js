// ============================================
// VÉRIFICATION : actions nommées de donnees.js (lot 0, B1)
// ============================================
// Exécute la fonction réductrice DIRECTEMENT DANS NODE.JS, sans l'application ni navigateur :
// - preuve que donnees.js peut tourner tel quel sur un serveur (phase réseau) ;
// - chaque action est vérifiée, y compris celles que le scénario de référence ne parcourt pas ;
// - l'état reçu n'est jamais modifié (fonction pure).
//
// Utilisation (depuis C:\Projets\SSF-Reseau) : node tests/verif-actions.js

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const RACINE = path.join(__dirname, '..');

// ---- Chargement de donnees.js dans un contexte isolé (comme sur un serveur)
// Dépendances : DEFAULT_TOTAL_DAYS, SLOTS_PER_DAY (constants.js) et getTotalSlots (utils.js)
const constantes = fs.readFileSync(path.join(RACINE, 'constants.js'), 'utf8');
const lire = (motif) => { const m = constantes.match(motif); if (!m) throw new Error('constante introuvable : ' + motif); return m[1]; };
const contexte = vm.createContext({ console });
vm.runInContext(`
    const DEFAULT_TOTAL_DAYS = ${lire(/const DEFAULT_TOTAL_DAYS = (\d+);/)};
    const SLOTS_PER_HOUR = ${lire(/const SLOTS_PER_HOUR = (\d+);/)};
    const SLOTS_PER_DAY = 24 * SLOTS_PER_HOUR;
    const getTotalSlots = (totalDays, startHour = 0) => Math.max(SLOTS_PER_HOUR, totalDays * SLOTS_PER_DAY - (startHour || 0) * SLOTS_PER_HOUR);
`, contexte);
vm.runInContext(fs.readFileSync(path.join(RACINE, 'donnees.js'), 'utf8'), contexte, { filename: 'donnees.js' });
const { reducteurDonnees, etatInitialDonnees, ACTIONS_DONNEES } = vm.runInContext('({ reducteurDonnees, etatInitialDonnees, ACTIONS_DONNEES })', contexte);

// ---- Outils de test
let nbOk = 0, nbKo = 0;
const actionsTestees = new Set();
const verifier = (libelle, condition, detail) => {
    if (condition) nbOk++; else { nbKo++; console.log(`❌ ${libelle}${detail !== undefined ? ' — obtenu : ' + JSON.stringify(detail).slice(0, 300) : ''}`); }
};
// Applique une action et vérifie que l'état d'origine n'a pas été modifié
const appliquer = (etat, action) => {
    actionsTestees.add(action.type);
    const avant = JSON.stringify(etat);
    const apres = reducteurDonnees(etat, action);
    verifier(`${action.type} : état d'origine inchangé`, JSON.stringify(etat) === avant);
    return apres;
};
// L'action doit être refusée (aucun changement) avec un message contenant « motif »
const refusee = (etat, action, motif) => {
    actionsTestees.add(action.type);
    try { reducteurDonnees(etat, action); return false; } catch (e) { return !!e.refus && e.message.includes(motif); }
};
const iso = (h, m = 0) => new Date(2026, 2, 14, h, m, 0).toISOString();   // samedi 14 mars 2026, heure locale
const ligne = (id, numero, extra = {}) => ({ id, numero, isoTimestamp: iso(8), dateHeure: '14/03/2026 08:00:00', evenement: 'Ligne ' + numero, fait: false, ...extra });

// État de départ : planning commencé à 8 h, 3 sauveteurs dans la liste
const base = () => {
    let e = etatInitialDonnees(8);
    for (const [id, name] of [['S1', 'ALPHA Anne'], ['S2', 'BRAVO Bob'], ['S3', 'CHARLIE Carl']]) {
        e = appliquer(e, { type: 'SAUVETEURS/LISTE_AJOUTER', sauveteur: { id, name, role: 'Secouriste', SSF: '00' } });
    }
    return e;
};

// ===== Sauveteurs
{
    let e = base();
    verifier('Liste : 3 sauveteurs', e.masterSauveteursList.length === 3);
    verifier('Liste : identifiant saisi déjà pris → refusé', refusee(e, { type: 'SAUVETEURS/LISTE_AJOUTER', sauveteur: { id: 'S1', name: 'DOUBLON' } }, 'déjà utilisé'));
    let x = appliquer(e, { type: 'SAUVETEURS/LISTE_AJOUTER', sauveteur: { id: 'EXT-002', name: 'EXTERNE Un', idAuto: true } });
    x = appliquer(x, { type: 'SAUVETEURS/LISTE_AJOUTER', sauveteur: { id: 'EXT-002', name: 'EXTERNE Deux', idAuto: true } });
    verifier('Liste : identifiant automatique pris entre-temps → suivant libre attribué', x.masterSauveteursList.slice(-2).map(s => s.id + ':' + s.name).join('|') === 'EXT-002:EXTERNE Un|EXT-003:EXTERNE Deux' && !('idAuto' in x.masterSauveteursList[3]), x.masterSauveteursList.slice(-2));
    verifier('Liste : identifiant déjà présent ignoré', e.masterSauveteursList.length === 3 && e.masterSauveteursList[0].name === 'ALPHA Anne');
    e = appliquer(e, { type: 'SAUVETEURS/LISTE_MODIFIER', id: 'S2', name: 'BRAVO Robert', role: 'Médecin', SSF: '30' });
    verifier('Liste : modification', e.masterSauveteursList[1].name === 'BRAVO Robert' && e.masterSauveteursList[1].SSF === '30');
    e = appliquer(e, { type: 'SAUVETEURS/LISTE_IMPORTER', sauveteurs: [{ id: 'S3', name: 'CHARLIE Importé' }, { id: 'S4', name: 'DELTA Dan' }] });
    verifier('Liste : import (remplace le même identifiant, ajoute les nouveaux)', e.masterSauveteursList.map(s => s.name).join('|') === 'ALPHA Anne|BRAVO Robert|CHARLIE Importé|DELTA Dan');

    e = appliquer(e, { type: 'SAUVETEURS/ARRIVEE', ids: ['S1', 'S2'], horodatage: iso(10, 20), idEvenement: 'ev1', numero: 1 });
    verifier('Arrivée : sauveteurs actifs', JSON.stringify(e.activeSauveteurIds) === '["S1","S2"]');
    verifier('Arrivée : n° permanents 1 et 2', e.sauveteurPermanentNumbers.S1 === 1 && e.sauveteurPermanentNumbers.S2 === 2 && e.nextPermanentNumber === 3);
    verifier('Arrivée : « disponible » au créneau 10 h 15 (n° 9)', e.planning.S1[9] === 'disponible' && e.planning.S1[8] === 'nondef', e.planning.S1.slice(7, 11));
    verifier('Arrivée : ligne groupée', e.events.length === 1 && e.events[0].evenement === 'Arrivée de : ALPHA Anne, BRAVO Robert' && e.events[0].numero === '001' && e.events[0].secretaire === 'Système');

    // Base nationale : la liste est remplacée ; S1 et S2, déjà arrivés, restent même absents du fichier
    const r = appliquer(e, { type: 'SAUVETEURS/LISTE_REMPLACER', sauveteurs: [{ id: 'S3', name: 'CHARLIE Mis à jour' }, { id: 'N9', name: 'NOUVEAU Né' }] });
    verifier('Liste : remplacement (fichier + sauveteurs déjà venus ; DELTA absent du fichier retiré)', r.masterSauveteursList.map(s => s.id + ':' + s.name).join('|') === 'S3:CHARLIE Mis à jour|N9:NOUVEAU Né|S1:ALPHA Anne|S2:BRAVO Robert', r.masterSauveteursList);

    e = appliquer(e, { type: 'SAUVETEURS/LISTE_SUPPRIMER_INACTIFS' });
    verifier('Liste : suppression des inactifs', e.masterSauveteursList.map(s => s.id).join('|') === 'S1|S2');
    e = appliquer(e, { type: 'SAUVETEURS/LISTE_SUPPRIMER', id: 'S2' });
    verifier('Liste : suppression', e.masterSauveteursList.length === 1);

    // Départ : retiré des équipes (équipe vide conservée), créneaux vides comblés, « quitter le secours »
    let d = base();
    d = appliquer(d, { type: 'SAUVETEURS/ARRIVEE', ids: ['S1'], horodatage: iso(9), idEvenement: 'a', numero: 1 });
    d = { ...d, teams: [{ id: 'T1', name: 'Équipe 1', members: ['S1'], status: 'active' }] };
    d = appliquer(d, { type: 'SAUVETEURS/DEPART', ids: ['S1'], horodatage: iso(10), idEvenement: 'b', numero: 2 });
    verifier('Départ : retiré de l\'équipe, équipe vide conservée', d.teams.length === 1 && d.teams[0].members.length === 0);
    verifier('Départ : créneaux 9 h–10 h comblés puis « quitter_secours » à 10 h', d.planning.S1.slice(4, 9).join(',') === 'disponible,disponible,disponible,disponible,quitter_secours', d.planning.S1.slice(4, 9));
    verifier('Départ : ligne de main courante', d.events[1].evenement === 'Départ de : ALPHA Anne' && d.events[1].numero === '002');

    // Retour sur site d'un sauveteur déjà venu : garde son n° permanent
    d = appliquer(d, { type: 'SAUVETEURS/ARRIVEE', ids: ['S1'], horodatage: iso(11), idEvenement: 'c', numero: 3 });
    verifier('Retour sur site : même n° permanent, « disponible » à 11 h', d.sauveteurPermanentNumbers.S1 === 1 && d.nextPermanentNumber === 2 && d.planning.S1[12] === 'disponible');

    // Main courante secondaire : préfixe et libellé
    let s = { ...base(), mcMode: 'secondaire', mcIdentifiant: 'B' };
    s = appliquer(s, { type: 'SAUVETEURS/ARRIVEE', ids: ['S3'], horodatage: iso(10), idEvenement: 'x', numero: 7 });
    verifier('Arrivée en MC secondaire : « Sauveteurs requis », numéro B-001 attribué', s.events[0].evenement === 'Sauveteurs requis : CHARLIE Carl' && s.events[0].numero === 'B-001' && s.nextEventNumber === 2);

    // Numérotation à l'application des actions (lot 2) : marqueurs NUMERO_AUTO
    const { NUMERO_AUTO, NUMERO_AUTO_SANS_PREFIXE } = vm.runInContext('({ NUMERO_AUTO, NUMERO_AUTO_SANS_PREFIXE })', contexte);
    let q = { ...base(), mcMode: 'secondaire', mcIdentifiant: 'C', nextEventNumber: 5 };
    q = appliquer(q, { type: 'MC/AJOUTER', evenement: ligne('n1', NUMERO_AUTO) });
    q = appliquer(q, { type: 'MC/AJOUTER_PLUSIEURS', evenements: [ligne('n2', NUMERO_AUTO_SANS_PREFIXE), ligne('n3', NUMERO_AUTO)] });
    q = appliquer(q, { type: 'MC/INSERER', evenement: ligne('n4', '005.1'), idReference: 'n1', avant: false });
    verifier('Numéros attribués dans l\'ordre (préfixe ou non), numéro d\'insertion conservé', q.events.map(e => e.numero).join('|') === 'C-005|005.1|006|C-007' && q.nextEventNumber === 8, q.events.map(e => e.numero));

    let n = { ...base(), activeSauveteurIds: ['S1', 'S2'], sauveteurPermanentNumbers: { S1: 4 }, nextPermanentNumber: 5 };
    n = appliquer(n, { type: 'SAUVETEURS/NUMEROTER_MANQUANTS' });
    verifier('N° permanents manquants attribués', n.sauveteurPermanentNumbers.S2 === 5 && n.nextPermanentNumber === 6);
    verifier('N° permanents : rien à faire → même état', reducteurDonnees(n, { type: 'SAUVETEURS/NUMEROTER_MANQUANTS' }) === n);
}

// ===== Points phones et secrétaires
{
    let e = base();
    e = appliquer(e, { type: 'POINTS_PHONE/AJOUTER', lettre: 'A', nom: 'Entrée', typePP: 'entree', ordreSaisi: '' });
    e = appliquer(e, { type: 'POINTS_PHONE/AJOUTER', lettre: 'B', nom: 'Puits', typePP: 'souterre', ordreSaisi: '2.5' });
    verifier('Points phones : lettre déjà prise → refusée', refusee(e, { type: 'POINTS_PHONE/AJOUTER', lettre: 'A', nom: 'Doublon', typePP: 'surface', ordreSaisi: '' }, 'existe déjà'));
    verifier('Points phones : ajout', e.pointsPhone.map(p => p.lettre).join('|') === 'PC|A|B');
    verifier('Points phones : ordre automatique et saisi', e.pointsPhone[1].ordre === 1 && e.pointsPhone[2].ordre === 2.5 && e.pointsPhone[1].estEntree === true && e.pointsPhone[2].sousTerre === true);
    e = { ...e, events: [ligne('e1', '001', { pointPhone: 'B - Puits' }), ligne('e2', '002', { pointPhone: 'B' }), ligne('e3', '003', { pointPhone: 'A - Entrée' })] };
    e = appliquer(e, { type: 'POINTS_PHONE/MODIFIER', ancienneLettre: 'B', lettre: 'C', nom: 'Salle', typePP: 'souterre' });
    verifier('Points phones : modification (ordre conservé)', e.pointsPhone[2].lettre === 'C' && e.pointsPhone[2].ordre === 2.5);
    verifier('Points phones : lignes de main courante mises à jour', e.events.map(v => v.pointPhone).join('|') === 'C - Salle|C - Salle|A - Entrée');
    e = appliquer(e, { type: 'POINTS_PHONE/CHANGER_ORDRE', lettre: 'A', ordre: 7 });
    verifier('Points phones : changement d\'ordre', e.pointsPhone[1].ordre === 7);
    verifier('Points phones : renommer vers une lettre prise → refusé', refusee(e, { type: 'POINTS_PHONE/MODIFIER', ancienneLettre: 'A', lettre: 'C', nom: 'X', typePP: 'surface' }, 'existe déjà'));
    verifier('Points phones : modifier un point supprimé → refusé', refusee(e, { type: 'POINTS_PHONE/MODIFIER', ancienneLettre: 'Z', lettre: 'Z', nom: 'X', typePP: 'surface' }, "n'existe plus"));
    // Point phone démonté (transmissions coupées) puis remis en service : gardé, ligne de main courante
    const nbLignes = e.events.length;
    e = appliquer(e, { type: 'POINTS_PHONE/DEMONTER', lettre: 'C', demonte: true, equipe: 'Équipe 3', horodatage: '2026-12-04T15:10:00.000Z', idEvenement: 'dm1' });
    const ligneDm = e.events.find(v => v.id === 'dm1');
    verifier('Points phones : démonté (gardé, heure et équipe)', e.pointsPhone[2].lettre === 'C' && e.pointsPhone[2].demonte && e.pointsPhone[2].demonte.equipe === 'Équipe 3' && e.pointsPhone[2].demonte.heure === '2026-12-04T15:10:00.000Z');
    verifier('Points phones : démontage écrit en main courante', e.events.length === nbLignes + 1 && ligneDm.evenement === '📵 Point phone C – Salle démonté par Équipe 3 : transmissions coupées' && ligneDm.pointPhone === 'C - Salle' && ligneDm.equipe === 'Équipe 3');
    verifier('Points phones : démonter deux fois → même état', reducteurDonnees(e, { type: 'POINTS_PHONE/DEMONTER', lettre: 'C', demonte: true, horodatage: 'x', idEvenement: 'dm2' }) === e);
    e = appliquer(e, { type: 'POINTS_PHONE/MODIFIER', ancienneLettre: 'C', lettre: 'C', nom: 'Salle', typePP: 'souterre' });
    verifier('Points phones : la modification garde le démontage', !!e.pointsPhone[2].demonte);
    verifier('Points phones : le PC ne se démonte pas', refusee(e, { type: 'POINTS_PHONE/DEMONTER', lettre: 'PC', demonte: true }, 'ne se démonte pas'));
    e = appliquer(e, { type: 'POINTS_PHONE/DEMONTER', lettre: 'C', demonte: false, equipe: '', horodatage: '2026-12-04T15:30:00.000Z' });
    verifier('Points phones : remis en service (sans ligne, écrite par le formulaire)', !e.pointsPhone[2].demonte && e.events.length === nbLignes + 1);
    e = appliquer(e, { type: 'POINTS_PHONE/SUPPRIMER', lettre: 'A' });
    verifier('Points phones : suppression', e.pointsPhone.map(p => p.lettre).join('|') === 'PC|C');
    e = appliquer(e, { type: 'POINTS_PHONE/VIDER' });
    verifier('Points phones : vider (PC conservé)', e.pointsPhone.length === 1 && e.pointsPhone[0].lettre === 'PC');

    e = appliquer(e, { type: 'SECRETAIRES/AJOUTER', nom: 'Aline' });
    e = appliquer(e, { type: 'SECRETAIRES/AJOUTER', nom: 'Aline' });
    verifier('Secrétaires : ajout trié, sans doublon', e.secretaires.join('|') === 'Aline|Secrétaire 1|Secrétaire 2|Secrétaire 3');
    e = appliquer(e, { type: 'SECRETAIRES/SUPPRIMER', nom: 'Secrétaire 2' });
    verifier('Secrétaires : suppression', !e.secretaires.includes('Secrétaire 2'));
}

// ===== Main courante
{
    let e = { ...base(), events: [ligne('e1', '001', { dateRappel: '2026-03-14', heureRappel: '09:00' }), ligne('e2', '002')] };
    e = appliquer(e, { type: 'MC/AJOUTER', evenement: ligne('e3', '003') });
    e = appliquer(e, { type: 'MC/AJOUTER_PLUSIEURS', evenements: [ligne('e4', '004'), ligne('e5', '005')] });
    verifier('MC : ajout simple et multiple', e.events.map(v => v.id).join('|') === 'e1|e2|e3|e4|e5');
    e = appliquer(e, { type: 'MC/MODIFIER', id: 'e2', champs: { evenement: 'Corrigé', secretaire: 'Aline' } });
    verifier('MC : modification', e.events[1].evenement === 'Corrigé' && e.events[1].numero === '002');
    e = appliquer(e, { type: 'MC/INSERER', evenement: ligne('i1', '002.1'), idReference: 'e2', avant: false });
    e = appliquer(e, { type: 'MC/INSERER', evenement: ligne('i0', '000.1'), idReference: 'e1', avant: true });
    verifier('MC : insertion après et avant', e.events.map(v => v.id).join('|') === 'i0|e1|e2|i1|e3|e4|e5');
    e = appliquer(e, { type: 'MC/REPORTER_RAPPEL', id: 'e1', dateRappel: '2026-03-14', heureRappel: '09:05' });
    verifier('MC : report de rappel', e.events[1].heureRappel === '09:05');
    e = appliquer(e, { type: 'MC/VALIDER_RAPPEL', id: 'e1', evenementValidation: ligne('v1', '006') });
    verifier('MC : validation de rappel', e.events[1].fait === true && e.events[e.events.length - 1].id === 'v1');
    const nbAvant = e.events.length;
    e = appliquer(e, { type: 'MC/VALIDER_RAPPEL', id: 'e1', evenementValidation: ligne('v2', '007') });
    verifier('MC : rappel déjà validé → seconde validation ignorée (décision 8)', e.events.length === nbAvant && !e.events.some(x => x.id === 'v2'));
    // Historique des corrections (décision 9)
    let h = appliquer(e, { type: 'MC/MODIFIER', id: 'e3', champs: { evenement: 'Texte corrigé', destinataire: '', departDuPC: false }, par: 'Aline', horodatage: iso(10) });
    h = appliquer(h, { type: 'MC/MODIFIER', id: 'e3', champs: { evenement: 'Texte corrigé 2' }, par: 'Bob', horodatage: iso(11) });
    const e3 = h.events.find(x => x.id === 'e3');
    verifier('MC : historique des corrections (anciennes valeurs, auteur, heure ; champs vides ignorés)',
        e3.evenement === 'Texte corrigé 2' && e3.corrections.length === 2 && e3.corrections[0].avant.evenement === 'Ligne 003'
        && Object.keys(e3.corrections[0].avant).join() === 'evenement' && e3.corrections[1].par === 'Bob' && e3.corrections[1].le === iso(11), e3.corrections);
    const sansChangement = appliquer(h, { type: 'MC/MODIFIER', id: 'e3', champs: { evenement: 'Texte corrigé 2' }, par: 'Bob', horodatage: iso(12) });
    verifier('MC : modification sans changement → pas de nouvelle correction', sansChangement.events.find(x => x.id === 'e3').corrections.length === 2);
    e = appliquer(e, { type: 'MC/AJOUTER_PRESENTS_POINT_PHONE', id: 'e3', mention: 'Toute l\'équipe (Équipe 1)' });
    verifier('MC : présents au point phone', e.events.find(v => v.id === 'e3').evenement === 'Ligne 003\nPrésents au point phone : Toute l\'équipe (Équipe 1)');
    const r = appliquer({ ...e, nextEventNumber: 4 }, { type: 'MC/RESERVER_NUMEROS', jusqua: 9 });
    verifier('MC : réservation de numéros', r.nextEventNumber === 9 && reducteurDonnees(r, { type: 'MC/RESERVER_NUMEROS', jusqua: 5 }) === r);

    // Import d'une MC secondaire : tri par date/heure affichée, doublons d'identifiants, prochain numéro
    let m = { ...base(), nextEventNumber: 3, events: [
        { id: 'p1', numero: '001', dateHeure: '14/03/2026 08:00:00' },
        { id: 'p2', numero: '002', dateHeure: '14/03/2026 10:00:00' }] };
    m = appliquer(m, { type: 'MC/IMPORTER_SECONDAIRE', evenements: [
        { id: 'p1', numero: 'B-007', dateHeure: '14/03/2026 09:00:00' },
        { id: 's2', numero: 'B-008', dateHeure: '14/03/2026 11:00:00' }] });
    verifier('Import MC secondaire : fusion triée', m.events.map(v => v.numero).join('|') === '001|B-007|002|B-008');
    verifier('Import MC secondaire : identifiant en double renommé', m.events[1].id === 'p1~2' && new Set(m.events.map(v => v.id)).size === 4);
    verifier('Import MC secondaire : prochain numéro', m.nextEventNumber === 9);

    // Import d'événements : tri chronologique, lignes locales d'abord à égalité
    let i = { ...base(), events: [{ id: 'l1', isoTimestamp: iso(9), numero: '001' }, { id: 'l2', isoTimestamp: iso(11), numero: '002' }] };
    i = appliquer(i, { type: 'MC/IMPORTER_EVENEMENTS', evenements: [{ id: 'x1', isoTimestamp: iso(9), numero: 'A-001', importedFrom: 'A' }, { id: 'x2', isoTimestamp: iso(10), numero: 'A-002', importedFrom: 'A' }] });
    verifier('Import d\'événements : ordre chronologique', i.events.map(v => v.id).join('|') === 'l1|x1|x2|l2');

    // Garde-fou : un fichier déjà importé n'est pas remis en double (même numéro et même date/heure)
    const lignesB = [{ id: 'b1', numero: 'B-001', dateHeure: '14/03/2026 09:30:00', evenement: 'Départ équipe 1' },
                     { id: 'b2', numero: 'B-002', dateHeure: '14/03/2026 10:30:00', evenement: 'Équipe 1 au P40' }];
    let d = appliquer(base(), { type: 'MC/IMPORTER_SECONDAIRE', evenements: lignesB });
    const nbApres1 = d.events.length;
    d = appliquer(d, { type: 'MC/IMPORTER_SECONDAIRE', evenements: lignesB });
    verifier('Import MC secondaire deux fois : pas de doublon', d.events.length === nbApres1, d.events.map(v => v.numero));
    d = appliquer(d, { type: 'MC/IMPORTER_SECONDAIRE', evenements: [...lignesB, { id: 'b3', numero: 'B-003', dateHeure: '14/03/2026 11:30:00', evenement: 'Retour' }] });
    verifier('Import MC secondaire complétée : seule la nouvelle ligne arrive', d.events.length === nbApres1 + 1 && d.events.filter(v => v.numero === 'B-001').length === 1);
    d = appliquer(d, { type: 'MC/IMPORTER_EVENEMENTS', evenements: lignesB.map(v => ({ ...v, id: 'autre-' + v.id, importedFrom: 'B' })) });
    verifier('Import d\'événements déjà importés : pas de doublon', d.events.length === nbApres1 + 1);
    const { separerDejaImportes } = vm.runInContext('({ separerDejaImportes })', contexte);
    const s = separerDejaImportes(d.events, [{ numero: 'B-002', dateHeure: '14/03/2026 10:30:00', evenement: 'texte modifié' },
        { numero: 'B-002', dateHeure: '15/03/2026 10:30:00', evenement: 'Équipe 1 au P40' }, { dateHeure: '14/03/2026 12:00:00', evenement: 'sans numéro' },
        { dateHeure: '14/03/2026 12:00:00', evenement: 'sans numéro' }]);
    verifier('Garde-fou : même numéro et même heure = déjà importé, autre jour = nouveau, sans numéro comparé au texte',
        s.doublons.length === 2 && s.nouveaux.length === 2, s);
}

// ===== Planning
{
    let e = appliquer(base(), { type: 'SAUVETEURS/ARRIVEE', ids: ['S1', 'S2'], horodatage: iso(8), idEvenement: 'a', numero: 1 });
    e = appliquer(e, { type: 'PLANNING/AFFECTER', cellules: [{ id: 'S1', slot: 2 }, { id: 'S3', slot: 3 }], activite: 'souterre', evenement: null });
    verifier('Planning : activité posée (ligne créée si besoin)', e.planning.S1[2] === 'souterre' && e.planning.S3[3] === 'souterre' && e.planning.S3.length === 3 * 96 - e.startHour * 4);
    verifier('Planning : sans ligne de main courante', e.events.length === 1);
    e = appliquer(e, { type: 'PLANNING/AFFECTER', cellules: [{ id: 'S2', slot: 1 }], activite: 'repos_site', evenement: ligne('p', '002') });
    verifier('Planning : avec ligne de main courante', e.events.length === 2);
    e = appliquer(e, { type: 'PLANNING/RECOPIER', copies: [{ id: 'S2', slot: 5, idSource: 'S1', slotSource: 2 }, { id: 'S1', slot: 6, idSource: 'S2', slotSource: 1 }, { id: 'S1', slot: 7, idSource: 'INCONNU', slotSource: 0 }] });
    verifier('Planning : recopie (contenu d\'avant la recopie)', e.planning.S2[5] === 'souterre' && e.planning.S1[6] === 'repos_site' && e.planning.S1[7] === 'nondef');
    let c = { ...e, planning: { ...e.planning, S1: e.planning.S1.map((v, k) => k === 9 ? 'approche' : v) } };
    c = appliquer(c, { type: 'PLANNING/COMBLER_CRENEAUX', remplissages: [{ id: 'S1', activite: 'souterre', slotDebut: 7, slotFin: 10 }] });
    verifier('Planning : créneaux vides comblés, case remplie entre-temps conservée', c.planning.S1.slice(7, 11).join(',') === 'souterre,souterre,approche,souterre', c.planning.S1.slice(7, 11));
    c = appliquer(c, { type: 'PLANNING/REGLER_DEBUT', startHour: 6 });
    c = appliquer(c, { type: 'PLANNING/REGLER_DUREE', totalDays: 5 });
    verifier('Planning : réglages début et durée', c.startHour === 6 && c.totalDays === 5);

    // Depuis la main courante : créneaux vides précédents comblés, puis activité
    let p = appliquer(base(), { type: 'SAUVETEURS/ARRIVEE', ids: ['S1'], horodatage: iso(8), idEvenement: 'a', numero: 1 });
    p = appliquer(p, { type: 'PLANNING/AFFECTER_DEPUIS_MC', evenement: ligne('m', '002'), ids: ['S1', 'S9'], activite: 'souterre', slot: 3 });
    verifier('Planning depuis la MC : comblement + activité + ligne', p.planning.S1.slice(0, 4).join(',') === 'disponible,disponible,disponible,souterre' && p.events.length === 2);
}

// ===== Équipes
{
    let e = appliquer(base(), { type: 'SAUVETEURS/ARRIVEE', ids: ['S1', 'S2', 'S3'], horodatage: iso(8), idEvenement: 'a', numero: 1 });
    const equipe = (id, membres, mission = 'Reconnaissance') => ({ id, name: 'Équipe ' + id.slice(1), mission, members: membres, status: 'active', history: [] });
    e = appliquer(e, { type: 'EQUIPES/CREER', equipe: equipe('T1', ['S1', 'S2']), horodatage: iso(9), evenements: [ligne('c1', '002'), ligne('c2', '003')] });
    verifier('Équipes : création (+ numéro mémorisé, « engage », 2 lignes)', e.teams.length === 1 && e.usedTeamNumbers[0].numero === 'T1' && e.planning.S1[4] === 'engage' && e.events.length === 3);
    e = appliquer(e, { type: 'EQUIPES/CREER', equipe: equipe('T2', ['S2', 'S3'], 'Gestion PC'), horodatage: iso(9, 15), evenements: [] });
    verifier('Équipes : numéro déjà pris (créée sur un autre poste) → refusée', refusee(e, { type: 'EQUIPES/CREER', equipe: equipe('T1', ['S3']), horodatage: iso(9, 20), evenements: [] }, 'existe déjà'));
    verifier('Équipes : scission vers un nom existant → refusée', refusee(e, { type: 'EQUIPES/SCINDER', idSource: 'T1', nouvelleEquipe: equipe('T2', ['S1']), evenements: [] }, 'existe déjà'));
    verifier('Équipes : un membre quitte son ancienne équipe ; « gestion »', JSON.stringify(e.teams[0].members) === '["S1"]' && e.planning.S2[5] === 'gestion');
    e = appliquer(e, { type: 'EQUIPES/MODIFIER', id: 'T1', champs: { mission: 'Brancardage', ordreMission: 'Sortir la victime', typeMission: 'Brancardage', lieu: 'souterre' }, horodatage: iso(9, 30), ancienneMission: 'Reconnaissance', evenement: null });
    verifier('Équipes : modification + historique', e.teams[0].mission === 'Brancardage' && e.teams[0].history[0].details.ancienne_mission === 'Reconnaissance' && e.events.length === 3);
    e = appliquer(e, { type: 'EQUIPES/REORDONNER_MEMBRES', id: 'T2', membres: ['S3', 'S2'], changementChef: true, horodatage: iso(9, 45), evenement: ligne('r', '004') });
    verifier('Équipes : changement de chef', e.teams[1].members[0] === 'S3' && e.teams[1].history[0].details.nouveau_chef === 'CHARLIE Carl' && e.teams[1].history[0].details.ancien_chef === 'BRAVO Bob');
    e = appliquer(e, { type: 'EQUIPES/REORDONNER_MEMBRES', id: 'T2', membres: ['S3', 'S2'], changementChef: false, horodatage: iso(9, 50), evenement: null });
    verifier('Équipes : réordonner sans changement de chef → pas d\'historique', e.teams[1].history.length === 1);
    e = appliquer(e, { type: 'EQUIPES/AJOUTER_MEMBRES', id: 'T1', membres: ['S3'], horodatage: iso(10), evenement: ligne('am', '005') });
    verifier('Équipes : ajout de membre (retiré de son équipe)', JSON.stringify(e.teams[0].members) === '["S1","S3"]' && JSON.stringify(e.teams[1].members) === '["S2"]' && e.planning.S3[8] === 'engage');
    e = appliquer(e, { type: 'EQUIPES/DEPLACER_MEMBRE', idOrigine: 'T2', idDestination: 'T1', idMembre: 'S2', horodatage: iso(10, 15), evenement: null, evenementDissolution: ligne('dd', '005b') });
    const t2 = e.teams.find(t => t.id === 'T2');
    verifier('Équipes : déplacement du dernier membre → équipe vidée dissoute (conservée, historique, ligne)',
        e.teams.length === 2 && e.teams[0].members.includes('S2') && t2.status === 'dissolved' && t2.dissolvedAt === iso(10, 15)
        && t2.members.length === 0 && t2.history[t2.history.length - 1].action === 'dissolution' && e.events[e.events.length - 1].id === 'dd', t2);
    e = appliquer(e, { type: 'EQUIPES/LIBERER_MEMBRE', idEquipe: 'T1', idMembre: 'S3', horodatage: iso(10, 30), evenement: ligne('l', '006') });
    verifier('Équipes : libération vers le PC (« disponible »)', !e.teams[0].members.includes('S3') && e.planning.S3[10] === 'disponible');
    e = appliquer(e, { type: 'EQUIPES/SCINDER', idSource: 'T1', nouvelleEquipe: equipe('T1B', ['S2']), evenements: [ligne('s', '007')] });
    verifier('Équipes : scission', JSON.stringify(e.teams[0].members) === '["S1"]' && e.teams[2].id === 'T1B');
    {
        const avant = e.events.length;
        const l = appliquer(e, { type: 'EQUIPES/LIBERER_MEMBRE', idEquipe: 'T1B', idMembre: 'S2', horodatage: iso(10, 45), evenement: ligne('lb', '007b'), evenementDissolution: ligne('db', '007c') });
        const t1b = l.teams.find(t => t.id === 'T1B');
        verifier('Équipes : dernier membre libéré vers le PC → fin de mission (gardé dans l\'équipe, « disponible », 2 lignes)',
            t1b && t1b.status === 'dissolved' && JSON.stringify(t1b.members) === '["S2"]' && t1b.history[t1b.history.length - 1].action === 'dissolution'
            && l.planning.S2[11] === 'disponible' && l.events.length === avant + 2 && l.teams.length === 3, t1b);
        // Sans ligne de dissolution (dernier membre devenu seul après un changement sur un autre poste)
        const sansLigne = appliquer(e, { type: 'EQUIPES/LIBERER_MEMBRE', idEquipe: 'T1B', idMembre: 'S2', horodatage: iso(10, 45), evenement: null });
        verifier('Équipes : dernier membre libéré sans ligne de dissolution → dissoute quand même',
            sansLigne.teams.find(t => t.id === 'T1B').status === 'dissolved' && sansLigne.events.length === avant);
    }
    e = appliquer(e, { type: 'EQUIPES/DISSOUDRE', id: 'T1', horodatage: iso(11), evenement: null });
    verifier('Équipes : ajout de membres à une équipe terminée → refusé', refusee({ ...e, teams: e.teams.map(t => t.id === 'T1' ? { ...t, status: 'dissolved' } : t) }, { type: 'EQUIPES/AJOUTER_MEMBRES', id: 'T1', membres: ['S2'], horodatage: iso(11), evenement: ligne('z', '009') }, 'terminé sa mission'));
    verifier('Équipes : fin de mission (conservée, « disponible »)', e.teams[0].status === 'dissolved' && e.teams[0].dissolvedAt === iso(11) && e.planning.S1[12] === 'disponible');
    e = appliquer(e, { type: 'EQUIPES/REACTIVER', id: 'T1', horodatage: iso(11, 15), evenement: ligne('ra', '008') });
    verifier('Équipes : réactivation (« engage »)', e.teams[0].status === 'active' && e.teams[0].dissolvedAt === null && e.planning.S1[13] === 'engage');
}

// ===== Équipe vidée par une création, un ajout ou une scission : dissoute, pas laissée vide
{
    let e = appliquer(base(), { type: 'SAUVETEURS/ARRIVEE', ids: ['S1', 'S2', 'S3'], horodatage: iso(8), idEvenement: 'a', numero: 1 });
    const equipe = (id, membres) => ({ id, name: 'Équipe ' + id.slice(1), mission: 'Reconnaissance', members: membres, status: 'active', createdAt: iso(9), history: [] });
    e = appliquer(e, { type: 'EQUIPES/CREER', equipe: equipe('T1', ['S1']), horodatage: iso(9), evenements: [] });
    e = appliquer(e, { type: 'EQUIPES/CREER', equipe: equipe('T2', ['S2']), horodatage: iso(9), evenements: [] });
    e = appliquer(e, { type: 'EQUIPES/CREER', equipe: equipe('T3', ['S1', 'S3']), horodatage: iso(9, 30), evenements: [ligne('c3', '002'), ligne('d1', '003')] });
    const t1 = e.teams.find(t => t.id === 'T1');
    verifier('Équipe vidée par une création → dissoute (historique)', t1.status === 'dissolved' && t1.dissolvedAt === iso(9, 30) && t1.history[t1.history.length - 1].action === 'dissolution', t1);
    e = appliquer(e, { type: 'EQUIPES/AJOUTER_MEMBRES', id: 'T3', membres: ['S2'], horodatage: iso(10), evenement: ligne('am', '004'), evenementsDissolution: [ligne('d2', '005')] });
    const t2 = e.teams.find(t => t.id === 'T2');
    verifier('Équipe vidée par un ajout de membres → dissoute (+ ligne)', t2.status === 'dissolved' && e.events[e.events.length - 1].id === 'd2', t2);
    const s = appliquer(e, { type: 'EQUIPES/SCINDER', idSource: 'T3', nouvelleEquipe: equipe('T3B', ['S1', 'S2', 'S3']), evenements: [] });
    verifier('Équipe vidée par une scission (autre poste) → dissoute', s.teams.find(t => t.id === 'T3').status === 'dissolved');
    verifier('Équipe déjà dissoute : pas dissoute une seconde fois', t1.history.filter(h => h.action === 'dissolution').length === 1 && e.teams.find(t => t.id === 'T1').history.length === t1.history.length);
}

// ===== Recopie d'une main courante papier (PC Base Arrière)
{
    let e = etatInitialDonnees(8);
    e = appliquer(e, { type: 'SECOURS/CONFIGURER_MC', mode: 'secondaire', identifiant: 'VEHICULE1', recopie: { auteur: 'Paul PAPIER', commenceLe: iso(20) } });
    verifier('Recopie : configuration (auteur du papier)', e.mcMode === 'secondaire' && e.mcRecopie && e.mcRecopie.auteur === 'Paul PAPIER');
    const papier = (id, h, m) => ({ id, numero: '#AUTO', isoTimestamp: iso(h, m), dateHeure: '', secretaire: 'Paul PAPIER', evenement: 'Papier ' + id, fait: false, recopie: { par: 'Rita', le: iso(20) } });
    e = appliquer(e, { type: 'MC/RECOPIER', evenement: papier('p1', 14, 30) });
    e = appliquer(e, { type: 'MC/RECOPIER', evenement: papier('p2', 16, 5) });
    e = appliquer(e, { type: 'MC/RECOPIER', evenement: papier('p3', 15, 10) });
    verifier('Recopie : ligne oubliée rangée à sa place et renumérotée', e.events.map(x => x.id + ' ' + x.numero).join() === 'p1 VEHICULE1-001,p3 VEHICULE1-002,p2 VEHICULE1-003' && e.nextEventNumber === 4, e.events.map(x => x.id + ' ' + x.numero));
    e = appliquer(e, { type: 'MC/MODIFIER', id: 'p2', champs: { isoTimestamp: iso(13), dateHeure: '14/03/2026 13:00:00' }, par: 'Rita', horodatage: iso(21) });
    verifier('Recopie : heure corrigée → rangée à nouveau, correction gardée', e.events.map(x => x.id + ' ' + x.numero).join() === 'p2 VEHICULE1-001,p1 VEHICULE1-002,p3 VEHICULE1-003'
        && e.events[0].corrections.length === 1 && e.events[0].corrections[0].avant.isoTimestamp === iso(16, 5), e.events.map(x => x.id + ' ' + x.numero));
    e = appliquer(e, { type: 'MC/MODIFIER', id: 'p3', champs: { evenement: 'Texte corrigé' }, par: 'Rita', horodatage: iso(21) });
    verifier('Recopie : correction du texte seul → ordre inchangé', e.events.map(x => x.id).join() === 'p2,p1,p3' && e.events[2].evenement === 'Texte corrigé');
}

// ===== Dossier et secours
{
    let e = base();
    e = appliquer(e, { type: 'DOSSIER/CHARGER', valeurs: { events: [ligne('d1', '001')], nextEventNumber: 2, teams: [] } });
    verifier('Dossier : chargement (données fournies seulement)', e.events.length === 1 && e.nextEventNumber === 2 && e.masterSauveteursList.length === 3);
    let erreur = null;
    try { reducteurDonnees(e, { type: 'DOSSIER/CHARGER', valeurs: { inconnu: 1 } }); } catch (x) { erreur = x.message; }
    verifier('Dossier : donnée inconnue refusée', /Donnée inconnue/.test(erreur || ''));
    actionsTestees.add('DOSSIER/REINITIALISER');
    e = appliquer(e, { type: 'DOSSIER/REINITIALISER', valeurs: { masterSauveteursList: [], events: [], nextEventNumber: 1, startHour: 7 } });
    verifier('Dossier : remise à zéro', e.masterSauveteursList.length === 0 && e.events.length === 0 && e.startHour === 7);
    e = appliquer(e, { type: 'SECOURS/DEFINIR_INFOS', missionInfo: { typeSecours: 'exercice', nomCavite: 'Test', commune: 'Ici', delaiAlerteOccupation: 360 } });
    e = appliquer(e, { type: 'SECOURS/CONFIGURER_MC', mode: 'secondaire', identifiant: 'B' });
    verifier('Secours : infos et configuration MC', e.missionInfo.nomCavite === 'Test' && e.mcMode === 'secondaire' && e.mcIdentifiant === 'B' && e.mcConfigured === true);
    e = appliquer(e, { type: 'SECOURS/CLOTURER', horodatageCloture: iso(12), evenement: ligne('cl', 'B-001') });
    verifier('Secours : clôture', e.clotureInfo.isoTimestamp === iso(12) && /14\/03\/2026/.test(e.clotureInfo.dateHeure) && e.events.length === 1);
    e = appliquer(e, { type: 'SECOURS/ROUVRIR' });
    verifier('Secours : réouverture', e.clotureInfo === null);
    // Partage avec les partenaires : réglage des catégories, gardé quand les infos du secours changent
    // Topographies : ajout, placement d'un point phone, suivi du renommage du point phone, retrait
    e = appliquer(e, { type: 'POINTS_PHONE/AJOUTER', lettre: 'T', nom: 'Puits', typePP: 'souterre', ordreSaisi: '' });
    const topoTest = { id: 'a1b2c3d4e5f6a7b8c9d0e1f2', nom: 'Plan', fichier: 'a1b2c3d4e5f6a7b8c9d0e1f2.png', largeur: 600, hauteur: 800 };
    e = appliquer(e, { type: 'TOPOS/AJOUTER', topo: topoTest });
    verifier('Topo : ajout', e.topos.length === 1 && e.topos[0].nom === 'Plan' && JSON.stringify(e.topos[0].positions) === '{}');
    let erreurTopo = null;
    try { reducteurDonnees(e, { type: 'TOPOS/AJOUTER', topo: { ...topoTest, id: 'x', fichier: '../main.js' } }); } catch (x) { erreurTopo = x.message; }
    verifier('Topo : fichier invalide refusé', /invalide/.test(erreurTopo || ''));
    e = appliquer(e, { type: 'TOPOS/PLACER_POINT_PHONE', id: topoTest.id, lettre: 'T', x: 0.25, y: 0.5 });
    verifier('Topo : point phone placé', JSON.stringify(e.topos[0].positions.T) === '{"x":0.25,"y":0.5}');
    erreurTopo = null;
    try { reducteurDonnees(e, { type: 'TOPOS/PLACER_POINT_PHONE', id: topoTest.id, lettre: 'T', x: 1.5, y: 0.5 }); } catch (x) { erreurTopo = x.message; }
    verifier('Topo : position hors de l’image refusée', /hors/.test(erreurTopo || ''));
    e = appliquer(e, { type: 'POINTS_PHONE/MODIFIER', ancienneLettre: 'T', lettre: 'U', nom: 'Puits', typePP: 'souterre' });
    verifier('Topo : la position suit le point phone renommé', !!e.topos[0].positions.U && !e.topos[0].positions.T);
    // Repères (point chaud, tente, victime…)
    e = appliquer(e, { type: 'TOPOS/AJOUTER_REPERE', id: topoTest.id, repere: { id: 'r1', type: 'pointchaud', nom: ' Point chaud du P40 ', x: 0.123456, y: 0.4 }, heure: iso(10) });
    verifier('Topo : repère ajouté', e.topos[0].reperes.length === 1 && e.topos[0].reperes[0].nom === 'Point chaud du P40' && e.topos[0].reperes[0].x === 0.1235 && e.topos[0].reperes[0].heure === iso(10));
    erreurTopo = null;
    try { reducteurDonnees(e, { type: 'TOPOS/AJOUTER_REPERE', id: topoTest.id, repere: { id: 'r2', type: 'piscine', x: 0.1, y: 0.1 } }); } catch (x) { erreurTopo = x.message; }
    verifier('Topo : type de repère inconnu refusé', /invalide/.test(erreurTopo || ''));
    e = appliquer(e, { type: 'TOPOS/AJOUTER_REPERE', id: topoTest.id, repere: { id: 'r2', type: 'victime', nom: 'M. DUPONT', x: 0.5, y: 0.5 }, heure: iso(11) });
    e = appliquer(e, { type: 'TOPOS/MODIFIER_REPERE', id: topoTest.id, idRepere: 'r2', champs: { x: 0.6, y: 0.7 } });
    verifier('Topo : repère déplacé, nom et type gardés', JSON.stringify(e.topos[0].reperes[1]) === JSON.stringify({ id: 'r2', type: 'victime', nom: 'M. DUPONT', x: 0.6, y: 0.7, heure: iso(11) }));
    e = appliquer(e, { type: 'TOPOS/MODIFIER_REPERE', id: topoTest.id, idRepere: 'r1', champs: { type: 'tente', nom: 'Tente' } });
    verifier('Topo : repère modifié', e.topos[0].reperes[0].type === 'tente' && e.topos[0].reperes[0].nom === 'Tente' && e.topos[0].reperes[0].x === 0.1235);
    e = appliquer(e, { type: 'TOPOS/SUPPRIMER_REPERE', id: topoTest.id, idRepere: 'r1' });
    verifier('Topo : repère supprimé', e.topos[0].reperes.length === 1 && e.topos[0].reperes[0].id === 'r2');
    // Ventilation (sens du courant d'air) et civière portée par une équipe, avec l'historique des porteurs
    e = appliquer(e, { type: 'TOPOS/AJOUTER_REPERE', id: topoTest.id, repere: { id: 'r3', type: 'ventilation', nom: '', x: 0.3, y: 0.3, angle: -90 }, heure: iso(11) });
    e = appliquer(e, { type: 'TOPOS/MODIFIER_REPERE', id: topoTest.id, idRepere: 'r3', champs: { angle: 450 } });
    verifier('Topo : ventilation, sens du courant d’air', e.topos[0].reperes[1].angle === 90);
    e = appliquer(e, { type: 'TOPOS/AJOUTER_REPERE', id: topoTest.id, repere: { id: 'r4', type: 'civiere', nom: '', x: 0.9, y: 0.9, equipe: 'Équipe 3' }, heure: iso(12) });
    e = appliquer(e, { type: 'TOPOS/MODIFIER_REPERE', id: topoTest.id, idRepere: 'r4', champs: { equipe: '', x: 0.6, y: 0.7 }, heure: iso(13) });
    e = appliquer(e, { type: 'TOPOS/MODIFIER_REPERE', id: topoTest.id, idRepere: 'r4', champs: { equipe: 'Équipe 5' }, heure: iso(14) });
    e = appliquer(e, { type: 'TOPOS/MODIFIER_REPERE', id: topoTest.id, idRepere: 'r4', champs: { equipe: 'Équipe 5', nom: 'Civière 1' }, heure: iso(15) });
    e = appliquer(e, { type: 'TOPOS/MODIFIER_REPERE', id: topoTest.id, idRepere: 'r4', champs: { avecVictime: true }, heure: iso(16) });
    const civ = e.topos[0].reperes[2];
    verifier('Topo : civière, équipes qui l’ont portée, victime installée', civ.equipe === 'Équipe 5' && civ.nom === 'Civière 1' && civ.avecVictime === true
        && JSON.stringify(civ.porteurs) === JSON.stringify([{ equipe: 'Équipe 3', depuis: iso(12), avecVictime: false }, { equipe: '', depuis: iso(13), avecVictime: false },
            { equipe: 'Équipe 5', depuis: iso(14), avecVictime: false }, { equipe: 'Équipe 5', depuis: iso(16), avecVictime: true }]));
    // Type personnalisé : icône et nom portés par le repère
    e = appliquer(e, { type: 'TOPOS/AJOUTER_REPERE', id: topoTest.id, repere: { id: 'r5', type: 'perso', nom: '', icone: '📡', libelle: ' Relais radio ', x: 0.2, y: 0.2 }, heure: iso(12) });
    verifier('Topo : repère d’un type personnalisé', e.topos[0].reperes[3].icone === '📡' && e.topos[0].reperes[3].libelle === 'Relais radio');
    erreurTopo = null;
    try { reducteurDonnees(e, { type: 'TOPOS/AJOUTER_REPERE', id: topoTest.id, repere: { id: 'r6', type: 'perso', icone: '', libelle: 'X', x: 0.2, y: 0.2 } }); } catch (x) { erreurTopo = x.message; }
    verifier('Topo : type personnalisé sans icône refusé', /invalide/.test(erreurTopo || ''));
    e = appliquer(e, { type: 'TOPOS/MODIFIER_REPERE', id: topoTest.id, idRepere: 'r5', champs: { type: 'perso', icone: '🔦', libelle: 'Éclairage' } });
    verifier('Topo : type personnalisé modifié', e.topos[0].reperes[3].icone === '🔦' && e.topos[0].reperes[3].libelle === 'Éclairage');
    e = appliquer(e, { type: 'TOPOS/SUPPRIMER_REPERE', id: topoTest.id, idRepere: 'r5' });
    // Lignes de main courante de la civière (quand l'action apporte idEvenement et horodatage)
    const nbLignes = e.events.length;
    e = appliquer(e, { type: 'TOPOS/MODIFIER_REPERE', id: topoTest.id, idRepere: 'r4', champs: { equipe: 'Équipe 6' }, heure: iso(17), horodatage: iso(17), idEvenement: 'civ-1' });
    e = appliquer(e, { type: 'TOPOS/MODIFIER_REPERE', id: topoTest.id, idRepere: 'r4', champs: { avecVictime: false }, heure: iso(18) });
    const lignesCiv = e.events.slice(nbLignes);
    verifier('Topo : civière, ligne de main courante (et aucune sans identifiant)', lignesCiv.length === 1 && lignesCiv[0].id === 'civ-1'
        && lignesCiv[0].evenement === '🛏️ Civière « Civière 1 » prise en charge par Équipe 6 (avec la victime)' && lignesCiv[0].categorie === 'secours' && !/AUTO/.test(lignesCiv[0].numero));
    e = appliquer(e, { type: 'TOPOS/SUPPRIMER_REPERE', id: topoTest.id, idRepere: 'r3' });
    e = appliquer(e, { type: 'TOPOS/SUPPRIMER_REPERE', id: topoTest.id, idRepere: 'r4' });
    const reperesPartenaire = vm.runInContext('topoPartenaire', contexte)(e).topos[0].reperes;
    verifier('Topo : les partenaires voient la victime sans sa précision', reperesPartenaire.length === 1 && reperesPartenaire[0].type === 'victime' && reperesPartenaire[0].nom === '' && reperesPartenaire[0].x === 0.6);
    // Repère placé aussi sur une autre topo, comme un point phone (demande du 09/12/2026)
    const topo2 = { ...topoTest, id: 'b'.repeat(16), fichier: 'b'.repeat(16) + '.png' };
    e = appliquer(e, { type: 'TOPOS/AJOUTER', topo: topo2 });
    e = appliquer(e, { type: 'TOPOS/MODIFIER_REPERE', id: topoTest.id, idRepere: 'r2', champs: { surTopo: topo2.id, x: 0.123456, y: 0.2 } });
    let r2 = e.topos[0].reperes[0];
    verifier('Topo : repère placé sur une 2e topo, sa place sur la 1re inchangée', JSON.stringify(r2.places) === JSON.stringify({ [topo2.id]: { x: 0.1235, y: 0.2 } }) && r2.x === 0.6 && r2.y === 0.7);
    e = appliquer(e, { type: 'TOPOS/MODIFIER_REPERE', id: topoTest.id, idRepere: 'r2', champs: { surTopo: topo2.id, x: null, y: null } });
    verifier('Topo : repère retiré de la 2e topo', !e.topos[0].reperes[0].places[topo2.id]);
    erreurTopo = null;
    try { reducteurDonnees(e, { type: 'TOPOS/MODIFIER_REPERE', id: topoTest.id, idRepere: 'r2', champs: { surTopo: topoTest.id, x: null, y: null } }); } catch (x) { erreurTopo = x.message; }
    verifier('Topo : retrait de sa seule topo refusé (le supprimer)', /que sur cette topo/.test(erreurTopo || ''));
    e = appliquer(e, { type: 'TOPOS/MODIFIER_REPERE', id: topoTest.id, idRepere: 'r2', champs: { surTopo: topo2.id, x: 0.3, y: 0.4 } });
    e = appliquer(e, { type: 'TOPOS/MODIFIER_REPERE', id: topoTest.id, idRepere: 'r2', champs: { surTopo: topoTest.id, x: null, y: null } });
    r2 = e.topos[1].reperes[0];
    verifier('Topo : retiré de sa topo d’origine, le repère passe sur l’autre', e.topos[0].reperes.length === 0 && e.topos[1].reperes.length === 1
        && r2.id === 'r2' && r2.x === 0.3 && r2.y === 0.4 && !r2.places);
    // Civière posée à un point phone : placée aussi sur les autres topos où ce point phone est placé
    e = appliquer(e, { type: 'TOPOS/PLACER_POINT_PHONE', id: topoTest.id, lettre: 'U', x: 0.25, y: 0.5 });
    e = appliquer(e, { type: 'TOPOS/AJOUTER_REPERE', id: topo2.id, repere: { id: 'r7', type: 'civiere', nom: '', x: 0.9, y: 0.9, equipe: 'Équipe 3' }, heure: iso(12) });
    e = appliquer(e, { type: 'TOPOS/MODIFIER_REPERE', id: topo2.id, idRepere: 'r7', champs: { equipe: '', x: 0.5, y: 0.5, lettrePose: 'U' }, heure: iso(13) });
    const r7 = e.topos[1].reperes.find(r => r.id === 'r7');
    verifier('Topo : civière posée au point phone, placée aussi sur l’autre topo', r7.x === 0.5 && JSON.stringify(r7.places) === JSON.stringify({ [topoTest.id]: { x: 0.25, y: 0.5 } }));
    e = appliquer(e, { type: 'TOPOS/SUPPRIMER', id: topo2.id });
    verifier('Topo : 2e topo retirée, la civière qui y était posée passe sur la 1re', e.topos.length === 1 && e.topos[0].reperes.length === 1
        && e.topos[0].reperes[0].id === 'r7' && e.topos[0].reperes[0].x === 0.25 && !('places' in e.topos[0].reperes[0]));
    e = appliquer(e, { type: 'TOPOS/SUPPRIMER_REPERE', id: topoTest.id, idRepere: 'r7' });
    e = appliquer(e, { type: 'TOPOS/RENOMMER', id: topoTest.id, nom: 'Coupe' });
    verifier('Topo : renommée', e.topos[0].nom === 'Coupe');
    e = appliquer(e, { type: 'POINTS_PHONE/SUPPRIMER', lettre: 'U' });
    verifier('Topo : position retirée avec le point phone', !e.topos[0].positions.U);
    e = appliquer(e, { type: 'TOPOS/SUPPRIMER', id: topoTest.id });
    verifier('Topo : retirée', e.topos.length === 0);
    e = appliquer(e, { type: 'SECOURS/REGLER_PARTAGE', categories: ['intendance', 'secours'] });
    verifier('Secours : réglage du partage avec les partenaires', JSON.stringify(e.missionInfo.partagePartenaires) === '{"categories":["intendance","secours"]}' && e.missionInfo.nomCavite === 'Test');
    e = appliquer(e, { type: 'SECOURS/DEFINIR_INFOS', missionInfo: { typeSecours: 'exercice', nomCavite: 'Test 2', commune: 'Ici', delaiAlerteOccupation: 360 } });
    verifier('Secours : réglage du partage gardé quand les infos changent', e.missionInfo.nomCavite === 'Test 2' && e.missionInfo.partagePartenaires.categories.length === 2);
    e = appliquer(e, { type: 'SECOURS/REGLER_PARTAGE', topo: true });
    verifier('Secours : onglet Topo partagé, catégories inchangées', e.missionInfo.partagePartenaires.topo === true && e.missionInfo.partagePartenaires.categories.join() === 'intendance,secours');
    e = appliquer(e, { type: 'SECOURS/REGLER_PARTAGE', categories: ['secours'] });
    verifier('Secours : catégories changées, partage de la topo gardé', e.missionInfo.partagePartenaires.topo === true && e.missionInfo.partagePartenaires.categories.join() === 'secours');
    e = appliquer(e, { type: 'SECOURS/REGLER_PARTAGE', topo: false });
    verifier('Secours : onglet Topo plus partagé', !e.missionInfo.partagePartenaires.topo);
    let erreurPartage = null;
    try { reducteurDonnees(e, { type: 'SECOURS/REGLER_PARTAGE', topo: 'oui' }); } catch (x) { erreurPartage = x.message; }
    verifier('Secours : réglage du partage invalide refusé', /invalide/.test(erreurPartage || ''));
    // Recherche en cavité labyrinthique (tableau SSF 035) : détails dans tests/verif-labyrinthe.js
    e = appliquer(e, { type: 'RECHERCHES/AJOUTER', ligne: { id: 'rech1', equipe: 'Équipe 1', type: 'axe', depart: iso(14) } });
    e = appliquer(e, { type: 'RECHERCHES/AJOUTER', ligne: { id: 'rech2', equipe: 'Équipe 2', type: 'rapide', precedente: 'rech1', depart: iso(15) } });
    e = appliquer(e, { type: 'RECHERCHES/MODIFIER', id: 'rech2', champs: { retour: iso(16), resultat: 'nonTerminee' } });
    verifier('Recherche : lignes n° 1 et 2, résultat enregistré', e.recherches.map(l => l.numero).join() === '1,2' && e.recherches[1].resultat === 'nonTerminee');
    e = appliquer(e, { type: 'RECHERCHES/SUPPRIMER', id: 'rech1' });
    verifier('Recherche : ligne supprimée, la suivante ne reprend plus de zone', e.recherches.length === 1 && e.recherches[0].precedente === null);
    let erreur2 = null;
    try { reducteurDonnees(e, { type: 'ACTION/INEXISTANTE' }); } catch (x) { erreur2 = x.message; }
    verifier('Action inconnue refusée', /Action inconnue/.test(erreur2 || ''));
}

// ---- Toutes les actions doivent avoir été testées
const nonTestees = Object.keys(ACTIONS_DONNEES).filter(a => !actionsTestees.has(a));
verifier(`Toutes les actions sont testées (${Object.keys(ACTIONS_DONNEES).length})`, nonTestees.length === 0, nonTestees);

console.log(`${nbOk} contrôle(s) réussi(s), ${nbKo} échec(s), ${Object.keys(ACTIONS_DONNEES).length} actions nommées.`);
console.log(nbKo === 0 ? '\n✅ Actions nommées conformes (exécutées dans Node.js, hors application).' : '\n❌ Actions nommées non conformes.');
process.exitCode = nbKo === 0 ? 0 : 1;
