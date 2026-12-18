// ============================================
// DONNÉES PARTAGÉES DU SECOURS ET ACTIONS NOMMÉES (lot 0, B1)
// ============================================
// Toutes les données partagées d'un secours (celles qui seront communes à tous les postes
// en réseau) sont rassemblées ici, et toutes leurs modifications passent par des ACTIONS
// NOMMÉES traitées par une seule fonction : reducteurDonnees(etat, action) → nouvel état.
//
// Règles (pour que le serveur puisse exécuter exactement la même fonction en réseau) :
// - fonction PURE : aucun accès à l'horloge, au hasard, au stockage, aux fenêtres
//   (alert, confirm) ni à l'écran ;
// - l'action apporte tout ce qui ne se calcule pas : identifiants (nouvelId()), heure
//   (horodatage ISO) ; les numéros de main courante sont attribués ici (NUMERO_AUTO) ;
// - l'état n'est jamais modifié en place : on renvoie un nouvel objet.

// Données partagées (les réglages propres à un poste — secrétaire courant, affichage — n'y sont pas)
const CLES_DONNEES = [
    'masterSauveteursList', 'activeSauveteurIds', 'sauveteurPermanentNumbers', 'nextPermanentNumber',
    'teams', 'usedTeamNumbers', 'secretaires', 'pointsPhone',
    'events', 'nextEventNumber',
    'planning', 'startHour', 'totalDays',
    'missionInfo', 'clotureInfo',
    'mcMode', 'mcIdentifiant', 'mcConfigured', 'mcRecopie',
    'topos',
    'recherches',
];

// Actions permises aux postes de saisie (autres postes du réseau, quand le poste principal autorise
// la saisie) — rôle « Saisie » de la décision 2 : main courante, points phones (lot 2), inscriptions,
// équipes et planning (lot 3). Restent au poste principal : dossier, infos et clôture du secours,
// imports, remises à zéro, secrétaires, réglages du planning, suppressions en masse.
const ACTIONS_SAISIE_DISTANTE = [
    // Main courante et points phones (lot 2)
    'MC/AJOUTER', 'MC/AJOUTER_PLUSIEURS', 'MC/MODIFIER', 'MC/INSERER', 'MC/VALIDER_RAPPEL', 'MC/REPORTER_RAPPEL',
    'MC/AJOUTER_PRESENTS_POINT_PHONE', 'PLANNING/AFFECTER_DEPUIS_MC', 'MC/RECOPIER',
    // Inscriptions (lot 3)
    'SAUVETEURS/LISTE_AJOUTER', 'SAUVETEURS/LISTE_MODIFIER', 'SAUVETEURS/LISTE_SUPPRIMER', 'SAUVETEURS/ARRIVEE', 'SAUVETEURS/DEPART',
    // Points phones (lot 3)
    'POINTS_PHONE/AJOUTER', 'POINTS_PHONE/MODIFIER', 'POINTS_PHONE/CHANGER_ORDRE', 'POINTS_PHONE/SUPPRIMER', 'POINTS_PHONE/DEMONTER',
    // Équipes (lot 3)
    'EQUIPES/CREER', 'EQUIPES/MODIFIER', 'EQUIPES/DISSOUDRE', 'EQUIPES/REACTIVER', 'EQUIPES/AJOUTER_MEMBRES',
    'EQUIPES/LIBERER_MEMBRE', 'EQUIPES/DEPLACER_MEMBRE', 'EQUIPES/REORDONNER_MEMBRES', 'EQUIPES/SCINDER',
    // Civière confiée à une équipe depuis la main courante ou la création d'équipe, ou nouvelle civière (décembre 2026)
    'TOPOS/MODIFIER_REPERE', 'TOPOS/AJOUTER_REPERE',
    // Planning (lot 3)
    'PLANNING/AFFECTER', 'PLANNING/RECOPIER', 'PLANNING/COMBLER_CRENEAUX',
    // Recherche en cavité labyrinthique (SSF 034 / 035) : départ et retour des équipes de recherche
    'RECHERCHES/AJOUTER', 'RECHERCHES/MODIFIER',
];

const POINT_PHONE_PC = { lettre: 'PC', nom: 'Poste de Commandement', sousTerre: false, typePP: 'surface', ordre: 0 };

// État d'un nouveau secours. startHour : heure de début du planning (fournie par l'appelant,
// car elle dépend de l'heure courante).
const etatInitialDonnees = (startHour) => ({
    masterSauveteursList: [],
    activeSauveteurIds: [],
    sauveteurPermanentNumbers: {},
    nextPermanentNumber: 1,
    teams: [],
    usedTeamNumbers: [],
    secretaires: ['Secrétaire 1', 'Secrétaire 2', 'Secrétaire 3'],
    pointsPhone: [POINT_PHONE_PC],
    events: [],
    nextEventNumber: 1,
    planning: {},
    startHour,
    totalDays: DEFAULT_TOTAL_DAYS,
    missionInfo: { typeSecours: 'secours', nomCavite: '', commune: '', delaiAlerteOccupation: 6 },
    clotureInfo: null,
    mcMode: 'principale',
    mcIdentifiant: '',
    mcConfigured: false,
    mcRecopie: null, // PC Base Arrière en recopie d'une main courante papier : { auteur, commenceLe }
    // Topographies de la cavité (onglet 🗺️ Topo) : [{ id, nom, fichier, largeur, hauteur, positions }]
    // fichier : image enregistrée par le serveur (dossier « topos » des données de l'application) ;
    // positions : { lettre du point phone: { x, y } }, x et y entre 0 et 1 (fraction de l'image)
    topos: [],
    // Recherche en cavité labyrinthique (SSF 034), lignes du tableau SSF 035 : voir « RECHERCHE EN
    // CAVITÉ LABYRINTHIQUE » plus bas. Utilisé seulement si missionInfo.labyrinthe.actif.
    recherches: [],
});

// ---------- Numéros de main courante (lot 2) ----------
// Les écrans ne choisissent pas le numéro d'une nouvelle ligne : ils mettent l'un de ces marqueurs,
// remplacé ici par le prochain numéro au moment où l'action est appliquée. Tous les postes
// appliquant les actions dans l'ordre fixé par le serveur, ils obtiennent les mêmes numéros.
const NUMERO_AUTO = '#AUTO';                        // avec le préfixe de la MC secondaire (B-012)
const NUMERO_AUTO_SANS_PREFIXE = '#AUTO-SANS-PREFIXE'; // sans préfixe (certaines lignes système)

// ---------- Refus (lot 3) ----------
// Une action incompatible avec l'état actuel (ex. deux postes créent « Équipe 3 » au même instant)
// est refusée : le serveur ne l'applique pas et renvoie ce message au poste qui l'a envoyée.
const refuser = (message) => { const e = new Error(message); e.refus = true; throw e; };

// ---------- Outils internes (purs) ----------

// Numéro affiché d'une ligne de main courante (préfixe en main courante secondaire)
const formaterNumeroMC = (etat, n, avecPrefixe = true) => {
    const base = n.toString().padStart(3, '0');
    return (avecPrefixe && etat.mcMode === 'secondaire' && etat.mcIdentifiant) ? `${etat.mcIdentifiant}-${base}` : base;
};

// Heure « jj/mm/aaaa hh:mm:ss » affichée dans la main courante, à partir de l'horodatage ISO
const dateHeureFr = (iso) => new Date(iso).toLocaleString('fr-FR');

// Ligne de main courante créée par le système (numéro attribué à l'application de l'action)
// Texte de la main courante d'un point phone démonté ou remis en service
const texteDemontage = (pp, demonte, equipe) => {
    const nom = `${pp.lettre}${pp.nom ? ' – ' + pp.nom : ''}`;
    return demonte ? `📵 Point phone ${nom} démonté${equipe ? ' par ' + equipe : ''} : transmissions coupées`
        : `🔁 Point phone ${nom} remis en service${equipe ? ' par ' + equipe : ''}`;
};

const evenementSysteme = (etat, a, champs, avecPrefixe = true) => ({
    id: a.idEvenement,
    isoTimestamp: a.horodatage,
    secretaire: 'Système',
    dateHeure: dateHeureFr(a.horodatage),
    messageImportant: false,
    numero: avecPrefixe ? NUMERO_AUTO : NUMERO_AUTO_SANS_PREFIXE,
    fait: false,
    ...champs,
});

// Remplace les marqueurs NUMERO_AUTO des lignes par les numéros suivants, dans l'ordre des lignes
const numeroterLignes = (etat) => {
    if (!etat.events.some(e => e && (e.numero === NUMERO_AUTO || e.numero === NUMERO_AUTO_SANS_PREFIXE))) return etat;
    let n = etat.nextEventNumber;
    const events = etat.events.map(e => {
        if (!e || (e.numero !== NUMERO_AUTO && e.numero !== NUMERO_AUTO_SANS_PREFIXE)) return e;
        return { ...e, numero: formaterNumeroMC(etat, n++, e.numero === NUMERO_AUTO) };
    });
    return { ...etat, events, nextEventNumber: n };
};

// Recopie d'une main courante papier : lignes rangées par date/heure écrite sur le papier,
// puis renumérotées dans cet ordre (une ligne oubliée se range à sa place)
const rangerRecopie = (etat) => {
    const events = [...etat.events]
        .sort((a, b) => (Date.parse(a.isoTimestamp) || 0) - (Date.parse(b.isoTimestamp) || 0))
        .map((e, i) => ({ ...e, numero: formaterNumeroMC(etat, i + 1) }));
    return { ...etat, events, nextEventNumber: events.length + 1 };
};

// ---------- Recherche en cavité labyrinthique (SSF 034 et 035) ----------
// Réglage dans les infos du secours : missionInfo.labyrinthe = { actif, phase (1 à 4), filDisponible (m) }.
// Une ligne du tableau SSF 035 par départ d'équipe en recherche (etat.recherches) :
//   { id, numero, equipe (nom), membres (ids au départ), chef, type (TYPES_RECHERCHE), zone, consignes, depart (ISO),
//     retour (ISO ou null), resultat (null, 'rien', 'nonTerminee', 'victime' ; il peut être connu avant
//     le retour, annoncé par téléphone), observations,
//     fil (mètres ou null), precedente (id de la ligne dont l'équipe reprend la zone, ou null) }
// Ce qui se déduit n'est pas enregistré : équipes suivantes, double vérification faite, ligne traitée.
const PHASES_LABYRINTHE = {
    1: 'Recherche rapide',
    2: 'Vérification du maillage',
    3: 'Recherche approfondie',
    4: 'Double vérification approfondie',
};
// ra : R (rapide, étiquettes blanches SSF 036 / 038) ou A (approfondie, étiquettes jaunes SSF 037 / 039)
// verifie : l'équipe vérifie la zone d'une autre (double vérification)
const TYPES_RECHERCHE = {
    axe: { libelle: "Pose de l'axe principal", ra: 'R', phase: 1 },
    rapide: { libelle: 'Recherche rapide', ra: 'R', phase: 1 },
    maillage: { libelle: 'Vérification du maillage', ra: 'R', phase: 2, verifie: true },
    approfondie: { libelle: 'Recherche approfondie', ra: 'A', phase: 3 },
    double: { libelle: 'Double vérification approfondie', ra: 'A', phase: 4, verifie: true },
    coherence: { libelle: 'Vérification de la cohérence', ra: 'R', phase: 0 },
};
const RESULTATS_RECHERCHE = {
    rien: { libelle: 'Rien trouvé', couleur: '#2563eb', pastille: '🔵' },
    nonTerminee: { libelle: 'Non terminée', couleur: '#dc2626', pastille: '🔴' },
    victime: { libelle: 'Victime localisée', couleur: '#16a34a', pastille: '🟢' },
};
const labyrintheActif = (missionInfo) => !!(missionInfo && missionInfo.labyrinthe && missionInfo.labyrinthe.actif);

// Tableau SSF 035 calculé : chaque ligne avec ses équipes suivantes, la double vérification et
// « ligne traitée » (recherche aboutie, par l'équipe ou par les suivantes sur la zone)
const tableauRecherches = (recherches) => {
    const lignes = [...(recherches || [])].sort((a, b) => (a.numero || 0) - (b.numero || 0));
    const parId = {};
    lignes.forEach(l => { parId[l.id] = l; });
    const suivantes = (l) => lignes.filter(x => x.precedente === l.id);
    const traitee = (l, vues = {}) => {
        if (vues[l.id]) return false;
        vues[l.id] = true;
        if (l.resultat === 'rien' || l.resultat === 'victime') return true;
        return suivantes(l).some(x => traitee(x, vues));
    };
    return lignes.map(l => ({
        ...l,
        ra: (TYPES_RECHERCHE[l.type] || TYPES_RECHERCHE.rapide).ra,
        precedenteLigne: l.precedente ? parId[l.precedente] || null : null,
        suivantes: suivantes(l),
        doubleVerification: suivantes(l).some(x => (TYPES_RECHERCHE[x.type] || {}).verifie && x.resultat === 'rien'),
        traitee: traitee(l),
        enCours: !l.retour,
    }));
};

// Membres d'une équipe de recherche : ceux du départ, sinon (anciennes lignes) ceux de l'équipe du même nom
const membresRecherche = (ligne, teams) => {
    if (ligne && Array.isArray(ligne.membres)) return ligne.membres;
    const equipe = ligne ? (teams || []).find(t => t.name === ligne.equipe && t.status !== 'dissolved') || (teams || []).find(t => t.name === ligne.equipe) : null;
    return (equipe && equipe.members) || [];
};
// Sauveteurs (ids) qui vérifieraient une zone qu'ils ont eux-mêmes fouillée, même dans une autre équipe
const verificateursDejaPasses = (verification, fouille, teams) => {
    const deja = membresRecherche(fouille, teams);
    return membresRecherche(verification, teams).filter(id => deja.includes(id));
};

// Aides au PC (méthode SSF 034) : zones à réengager, espacement des départs, vérificateur différent,
// équipes en recherche depuis plus d'une heure, bilan. maintenant : Date ; teams : équipes (composition des
// anciennes lignes)
const aidesRecherche = (recherches, maintenant, teams) => {
    const t = tableauRecherches(recherches);
    const ms = (iso) => Date.parse(iso) || 0;
    // Zone à réengager : dernière ligne de la zone, non terminée (aucune équipe ne l'a reprise)
    const aReengager = t.filter(l => l.resultat === 'nonTerminee' && l.suivantes.length === 0);
    const departs = t.map(l => ms(l.depart)).filter(Boolean).sort((a, b) => b - a);
    const dernierDepart = departs[0] || null;
    const prochainDepart = dernierDepart ? dernierDepart + 5 * 60000 : null;
    // Vérificateurs : une zone se vérifie par d'autres personnes que celles qui l'ont fouillée (dejaPasses : ids)
    const memeVerificateur = t.filter(l => (TYPES_RECHERCHE[l.type] || {}).verifie && l.precedenteLigne)
        .map(l => ({ ...l, dejaPasses: verificateursDejaPasses(l, l.precedenteLigne, teams) }))
        .filter(l => l.dejaPasses.length > 0 || l.precedenteLigne.equipe === l.equipe);
    const longues = t.filter(l => l.enCours && ms(l.depart) && maintenant - ms(l.depart) > 3600000);
    const fil = t.reduce((s, l) => s + (Number(l.fil) || 0), 0);
    return {
        tableau: t, aReengager, prochainDepart: prochainDepart && prochainDepart > maintenant ? prochainDepart : null, dernierDepart,
        memeVerificateur, longues, fil,
        bilan: {
            engagees: t.length,
            rien: t.filter(l => l.resultat === 'rien').length,
            nonTerminee: t.filter(l => l.resultat === 'nonTerminee').length,
            victime: t.filter(l => l.resultat === 'victime').length,
            enCours: t.filter(l => l.enCours).length,
        },
    };
};

// Ligne de recherche encore en cours d'une équipe (la plus récente)
const rechercheEnCours = (recherches, equipe) => [...(recherches || [])]
    .filter(l => l.equipe === equipe && !l.retour)
    .sort((a, b) => (b.numero || 0) - (a.numero || 0))[0] || null;

// Texte de main courante du départ et du retour d'une équipe de recherche
const texteDepartRecherche = (l) => `🧭 Recherche n° ${l.numero || '?'} — ${(TYPES_RECHERCHE[l.type] || TYPES_RECHERCHE.rapide).libelle}${l.zone ? ' — zone « ' + l.zone + ' »' : ''}`;
const texteRetourRecherche = (l, resultat, observations, fil) => {
    const r = RESULTATS_RECHERCHE[resultat];
    return `🧭 Recherche n° ${l.numero || '?'}${l.zone ? ' (zone « ' + l.zone + ' »)' : ''} : ${r ? r.pastille + ' ' + r.libelle.toUpperCase() : 'résultat non indiqué'}`
        + (observations ? `\nObservations : ${observations}` : '') + (Number(fil) > 0 ? `\nFil posé : ${Number(fil)} m` : '');
};

// Résumé de la recherche pour le partage (17/12/2026) : null si la case n'est pas cochée.
// interne = false (partenaire) : ni chef d'équipe, ni observations, ni consignes (jamais de nom de sauveteur) ;
// interne = true (copie CRON) : tableau SSF 035 complet.
const resumeRecherche = (etat, interne) => {
    if (!labyrintheActif(etat && etat.missionInfo)) return null;
    const laby = etat.missionInfo.labyrinthe;
    const phase = laby.phase || 1;
    const aides = aidesRecherche(etat.recherches || [], Date.now());
    return {
        phase, phaseLibelle: PHASES_LABYRINTHE[phase] || '',
        bilan: aides.bilan, fil: aides.fil, filDisponible: laby.filDisponible || null,
        aReengager: aides.aReengager.map(l => l.numero),
        zones: aides.tableau.map(l => ({
            numero: l.numero, equipe: l.equipe, zone: l.zone || '', type: (TYPES_RECHERCHE[l.type] || TYPES_RECHERCHE.rapide).libelle, ra: l.ra,
            etat: l.resultat || (l.retour ? 'nonIndique' : 'enCours'), traitee: l.traitee, depart: l.depart || '', retour: l.retour || '',
            ...(interne ? {
                chef: l.chef || '', consignes: l.consignes || '', observations: l.observations || '', fil: l.fil || null,
                precedente: l.precedenteLigne ? l.precedenteLigne.numero : null, suivantes: l.suivantes.map(x => x.numero),
                doubleVerification: l.doubleVerification,
            } : {}),
        })),
    };
};

// ---------- Partage avec les partenaires (PC pompiers…) ----------
// Une ligne est transmise si sa catégorie est cochée dans le réglage du secours, sauf exception
// choisie à la saisie : transmission « non » (🔒 jamais) ou « oui » (📤 toujours).
// Seuls quelques champs sortent : ni secrétaire, ni personne concernée, ni pièce jointe, ni rappel.
const CATEGORIES_PARTAGEES_DEFAUT = ['secours', 'progression', 'incident', 'logistique'];
const categoriesPartagees = (etat) => {
    const p = etat && etat.missionInfo && etat.missionInfo.partagePartenaires;
    return (p && Array.isArray(p.categories)) ? p.categories : CATEGORIES_PARTAGEES_DEFAUT;
};
const ligneTransmise = (etat, e) => !!e && e.transmission !== 'non'
    && (e.transmission === 'oui' || categoriesPartagees(etat).includes(e.categorie || 'autre'));
// Onglet Topo partagé avec les partenaires (case dans la fenêtre « 🤝 Extrait pour un partenaire ») :
// non partagé tant que le poste principal ne l'a pas coché.
// Types de repères posés sur une topo (libellés et couleurs : Topo.jsx)
// civiere : portée par une équipe (equipe), vide ou avec la victime (avecVictime), avec l'historique
// (porteurs : { equipe, depuis, avecVictime } à chaque changement d'équipe ou de chargement) ;
// ventilation : sens du courant d'air (angle en degrés, 0 = vers la droite, 90 = vers le bas).
// perso : type ajouté par le gestionnaire, le repère porte son icône et son libellé (icone, libelle).
const TYPES_REPERES = ['victime', 'civiere', 'pointchaud', 'tente', 'materiel', 'desobstruction', 'plongee', 'ventilation', 'danger', 'autre', 'perso'];
const typePersoRepere = (r) => {
    const icone = String(r.icone || '').trim(), libelle = String(r.libelle || '').trim();
    if (!icone || icone.length > 16 || !libelle) refuser('Type de repère personnalisé invalide (icône et nom)');
    return { icone, libelle: libelle.slice(0, 40) };
};
// Ligne de main courante d'un changement de civière (équipe qui la porte, victime installée ou retirée)
// lieu : « point phone B – Galerie » où la civière est posée (donné par l'écran, facultatif)
const texteCiviere = (r, avant, lieu) => {
    const nom = r.nom ? `Civière « ${r.nom} »` : 'Civière';
    const charge = r.avecVictime ? ' (avec la victime)' : ' (vide)';
    if (!avant) return `🛏️ ${nom} mise en place${r.equipe ? `, portée par ${r.equipe}` : ''}${charge}`;
    const morceaux = [];
    if ((avant.equipe || '') !== (r.equipe || '')) morceaux.push(r.equipe ? `🛏️ ${nom} prise en charge par ${r.equipe}${charge}` : `🛏️ ${nom} posée${avant.equipe ? ` par ${avant.equipe}` : ''}${lieu ? ` au ${lieu}` : ''}${charge}`);
    if (!!avant.avecVictime !== !!r.avecVictime) morceaux.push(r.avecVictime ? `🆘 Victime installée dans la civière${r.nom ? ` « ${r.nom} »` : ''}${r.equipe ? ` (portée par ${r.equipe})` : ''}` : `🛏️ Victime retirée de la civière${r.nom ? ` « ${r.nom} »` : ''}`);
    return morceaux.join(' — ');
};
const angleRepere = (a) => ((Math.round(Number(a)) % 360) + 360) % 360;
const topoPartagee = (etat) => {
    const p = etat && etat.missionInfo && etat.missionInfo.partagePartenaires;
    return !!(p && p.topo);
};
// Données de l'onglet Topo des partenaires : topos et positions des points phone, équipes en cours
// (nom, mission, nombre de membres : jamais les noms des sauveteurs), appels depuis un point phone
// (heure, équipe, point phone ; jamais le texte du message, décision du 03/12/2026).
const topoPartenaire = (etat) => {
    const lettre = (pp) => (pp && typeof pp === 'object') ? pp.lettre : (pp ? String(pp).split(' - ')[0].trim() : '');
    return {
        // Repères : le nom donné à la victime n'est pas transmis (les partenaires voient « Victime »)
        topos: (etat.topos || []).map(t => ({ id: t.id, nom: t.nom, fichier: t.fichier, largeur: t.largeur, hauteur: t.hauteur, positions: t.positions || {},
            reperes: (t.reperes || []).map(r => ({ id: r.id, type: r.type, nom: r.type === 'victime' ? '' : (r.nom || ''), x: r.x, y: r.y, heure: r.heure || '',
                ...(r.places ? { places: r.places } : {}),
                ...(r.angle !== undefined ? { angle: r.angle } : {}), ...(r.type === 'perso' ? { icone: r.icone, libelle: r.libelle } : {}), ...(r.type === 'civiere' ? { equipe: r.equipe || '', avecVictime: !!r.avecVictime, porteurs: r.porteurs || [] } : {}) })) })),
        pointsPhone: (etat.pointsPhone || []).filter(pp => lettre(pp)).map(pp => (typeof pp === 'object'
            ? { lettre: pp.lettre, nom: pp.nom || '', typePP: pp.typePP || '', sousTerre: !!pp.sousTerre, estEntree: !!pp.estEntree, ...(pp.demonte ? { demonte: { heure: pp.demonte.heure || '' } } : {}) }
            : { lettre: lettre(pp), nom: '' })),
        equipes: (etat.teams || []).filter(t => t && t.status !== 'dissolved').map(t => ({
            name: t.name, status: t.status || 'active', mission: t.mission || '', typeMission: t.typeMission || '', nbMembres: (t.members || []).length,
        })),
        appels: (etat.events || []).filter(e => e && e.equipe && lettre(e.pointPhone)).map(e => ({
            id: e.id, numero: e.numero || '', isoTimestamp: e.isoTimestamp || '', equipe: e.equipe, pointPhone: lettre(e.pointPhone),
            evenement: '',
        })),
    };
};
const extraitPartenaire = (etat) => {
    const nomsPP = {};
    (etat.pointsPhone || []).forEach(pp => { if (pp && pp.lettre) nomsPP[pp.lettre] = pp.nom || ''; });
    const mi = etat.missionInfo || {};
    return {
        typeSecours: mi.typeSecours || 'secours',
        nomCavite: mi.nomCavite || '',
        commune: mi.commune || '',
        cloture: etat.clotureInfo ? etat.clotureInfo.dateHeure || '' : '',
        clotureIso: etat.clotureInfo ? etat.clotureInfo.isoTimestamp || '' : '',
        categories: categoriesPartagees(etat),
        topo: topoPartagee(etat) ? topoPartenaire(etat) : null,
        // Recherche en cavité labyrinthique : résumé sans noms (null si la case n'est pas cochée)
        recherche: resumeRecherche(etat, false),
        lignes: (etat.events || []).filter(e => ligneTransmise(etat, e)).map(e => ({
            id: e.id,
            numero: e.numero || '',
            dateHeure: e.dateHeure || '',
            isoTimestamp: e.isoTimestamp || '',
            categorie: e.categorie || 'autre',
            important: !!e.messageImportant,
            evenement: e.evenement || '',
            pointPhone: e.pointPhone ? (e.pointPhone + (nomsPP[e.pointPhone] ? ' — ' + nomsPP[e.pointPhone] : '')) : '',
            equipe: e.equipe || '',
        })),
    };
};

// ===== Copie pour la CRON (conseillers techniques nationaux du SSF, demande du 09/12/2026) =====
// Document INTERNE SSF, plus complet que l'extrait partenaire : la main courante entière (ou les catégories
// choisies), les équipes avec leurs membres, les sauveteurs sur site (département, fonctions, activité du
// moment) et les topos avec les noms. options : { categories (null = toutes), maintenant (ISO) }.
const extraitCRON = (etat, options = {}) => {
    const lettre = (pp) => (pp && typeof pp === 'object') ? pp.lettre : (pp ? String(pp).split(' - ')[0].trim() : '');
    const nomsPP = {};
    (etat.pointsPhone || []).forEach(pp => { if (pp && pp.lettre) nomsPP[pp.lettre] = pp.nom || ''; });
    const cats = Array.isArray(options.categories) ? options.categories : null;
    const sauveteur = (id) => (etat.masterSauveteursList || []).find(s => s.id === id) || { id, name: id };
    const equipesActives = (etat.teams || []).filter(t => t && t.status !== 'dissolved');
    // Activité du moment (planning) : la case du créneau actuel, sinon la dernière remplie avant
    const maintenant = options.maintenant || (etat.clotureInfo && etat.clotureInfo.isoTimestamp) || new Date().toISOString();
    const slot = indexCreneau({ startHour: etat.startHour || 0 }, maintenant);
    const activite = (id) => {
        const ligne = (etat.planning || {})[id];
        if (!Array.isArray(ligne)) return '';
        for (let s = Math.min(slot, ligne.length - 1); s >= 0; s--) {
            const v = ligne[s];
            if (!creneauVide(v)) { const a = typeof ACTIVITIES !== 'undefined' && ACTIVITIES.find(x => x.id === v); return a ? a.name : v; }
        }
        return '';
    };
    const appels = (etat.events || []).filter(e => e && e.equipe && lettre(e.pointPhone));
    const dernierAppel = (nom) => {
        const a = appels.filter(e => e.equipe === nom).sort((x, y) => String(x.isoTimestamp || '').localeCompare(String(y.isoTimestamp || ''))).pop();
        return a ? { lettre: lettre(a.pointPhone), nom: nomsPP[lettre(a.pointPhone)] || '', isoTimestamp: a.isoTimestamp || '' } : null;
    };
    const topo = topoPartenaire(etat);
    // Topos : les noms donnés aux repères (victime comprise) et les membres des équipes
    topo.topos = (etat.topos || []).map((t, i) => ({ ...topo.topos[i], reperes: (t.reperes || []).map((r, j) => ({ ...topo.topos[i].reperes[j], nom: r.nom || '' })) }));
    topo.equipes = equipesActives.map(t => ({ name: t.name, status: t.status || 'active', mission: t.mission || '', typeMission: t.typeMission || '',
        nbMembres: (t.members || []).length, membres: (t.members || []).map(id => sauveteur(id).name || id) }));
    topo.appels = appels.map(e => ({ id: e.id, numero: e.numero || '', isoTimestamp: e.isoTimestamp || '', equipe: e.equipe, pointPhone: lettre(e.pointPhone), evenement: e.evenement || '' }));
    const mi = etat.missionInfo || {};
    return {
        typeSecours: mi.typeSecours || 'secours', nomCavite: mi.nomCavite || '', commune: mi.commune || '',
        cloture: etat.clotureInfo ? etat.clotureInfo.dateHeure || '' : '', clotureIso: etat.clotureInfo ? etat.clotureInfo.isoTimestamp || '' : '',
        debut: (etat.events || []).reduce((min, e) => (e && e.isoTimestamp && (!min || e.isoTimestamp < min)) ? e.isoTimestamp : min, ''),
        categories: cats || CATEGORIES_TOUTES,
        lignes: (etat.events || []).filter(e => e && (!cats || cats.includes(e.categorie || 'autre'))).map(e => ({
            id: e.id, numero: e.numero || '', dateHeure: e.dateHeure || '', isoTimestamp: e.isoTimestamp || '', categorie: e.categorie || 'autre',
            important: !!e.messageImportant, evenement: e.evenement || '', secretaire: e.secretaire || '',
            pointPhone: e.pointPhone ? (e.pointPhone + (nomsPP[e.pointPhone] ? ' — ' + nomsPP[e.pointPhone] : '')) : '', equipe: e.equipe || '',
        })),
        equipes: equipesActives.map(t => {
            const membres = (t.members || []).map(id => sauveteur(id).name || id);
            return { nom: t.name, mission: t.mission || '', typeMission: t.typeMission || '', lieu: t.lieu || '', chef: membres[0] || '', membres,
                depuis: t.createdAt || '', dernierAppel: dernierAppel(t.name) };
        }),
        sauveteurs: (etat.activeSauveteurIds || []).map(id => {
            const s = sauveteur(id);
            const eq = equipesActives.find(t => (t.members || []).includes(id));
            return { nom: s.name || id, ssf: s.SSF || '', fonctions: s.role || '', activite: activite(id), equipe: eq ? eq.name : '' };
        }).sort((a, b) => a.nom.localeCompare(b.nom)),
        topo,
        // Recherche en cavité labyrinthique : tableau SSF 035 complet (null si la case n'est pas cochée)
        recherche: resumeRecherche(etat, true),
    };
};
const CATEGORIES_TOUTES = ['secours', 'logistique', 'communication', 'equipe', 'progression', 'intendance', 'incident', 'administratif', 'personnel', 'autre'];

// Applique une transformation aux positions des points phone de chaque topo
const positionsTopos = (etat, transformer) => (etat.topos || []).map(t => ({ ...t, positions: transformer(t.positions || {}) }));

// Index du créneau de 15 min du planning correspondant à un horodatage (heure locale)
const indexCreneau = (etat, iso) => {
    const d = new Date(iso);
    let minutes = d.getHours() * 60 + d.getMinutes() - etat.startHour * 60;
    if (minutes < 0) minutes += 24 * 60;
    return Math.floor(minutes / 15);
};

// Case de planning vide
const creneauVide = v => !v || v === 'nondef' || v === 'effacer';

// Affecte une activité au créneau slot d'une ligne de planning ; les créneaux vides qui le
// précèdent reprennent la dernière activité connue. Renvoie une nouvelle ligne.
const affecterCreneau = (ligne, slot, activite) => {
    const r = [...ligne];
    let derniere = null;
    for (let s = slot - 1; s >= 0; s--) { if (!creneauVide(r[s])) { derniere = r[s]; break; } }
    if (derniere) {
        for (let s = slot - 1; s >= 0; s--) { if (creneauVide(r[s])) r[s] = derniere; else break; }
    }
    r[slot] = activite;
    return r;
};

// Met une activité sur le créneau actuel (horodatage) des sauveteurs indiqués qui ont une
// ligne de planning ; rien si l'heure est hors du planning. Renvoie le nouveau planning.
const affecterAuCreneauActuel = (etat, ids, horodatage, activite) => {
    const slot = indexCreneau(etat, horodatage);
    if (slot < 0 || slot >= getTotalSlots(etat.totalDays, etat.startHour)) return etat.planning;
    const planning = { ...etat.planning };
    ids.forEach(id => { if (planning[id]) { const r = [...planning[id]]; r[slot] = activite; planning[id] = r; } });
    return planning;
};

// Instant (ms) d'une date/heure affichée « jj/mm/aaaa hh:mm(:ss) » ou « jj/mm/aaaa à hh:mm »,
// à la minute (tri de l'import d'une main courante secondaire)
const dateHeureAffichee = (texte) => {
    try {
        const parts = texte.replace(' à ', ' ').split(/[\/\s:]/);
        if (parts.length >= 5) {
            const [jour, mois, annee, heure, minute] = parts.map(p => parseInt(p, 10));
            return new Date(annee, mois - 1, jour, heure, minute).getTime();
        }
    } catch (e) { /* format inattendu */ }
    return 0;
};

// Instant (ms) d'une ligne de main courante : horodatage ISO, sinon ancien identifiant
// numérique (Date.now(), anciennes versions), sinon date/heure affichée
const horodatageEvenement = (ev) => {
    if (ev.isoTimestamp) { const t = Date.parse(ev.isoTimestamp); if (!isNaN(t)) return t; }
    if (typeof ev.id === 'number' && ev.id > 1000000000000) return ev.id;
    if (ev.dateHeure) {
        const m = ev.dateHeure.match(/(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2})(?::(\d{2}))?/);
        if (m) { const [, j, mo, a, h, mi, s = '00'] = m; return new Date(a, mo - 1, j, h, mi, s).getTime(); }
        const t = Date.parse(ev.dateHeure);
        if (!isNaN(t)) return t;
    }
    return 0;
};

// Identifiants uniques, de façon déterministe (version pure de garantirIdsUniques) :
// un doublon reçoit « identifiant~2 », « ~3 »…
const idsUniques = (events) => {
    const vus = new Set(events.map(e => e.id));
    const deja = new Set();
    return events.map(e => {
        if (!deja.has(e.id)) { deja.add(e.id); return e; }
        let n = 2;
        while (vus.has(`${e.id}~${n}`)) n++;
        const id = `${e.id}~${n}`;
        vus.add(id); deja.add(id);
        return { ...e, id };
    });
};

// Garde-fou des imports de main courante : une ligne importée est déjà présente quand une
// ligne a le même numéro et la même date/heure (le texte compte si la ligne n'a pas de numéro).
// Une ligne modifiée depuis le premier import n'est donc pas réimportée non plus.
const cleLigneMC = (ev) => [ev.numero || '', ev.dateHeure || '', ev.numero ? '' : (ev.evenement || '').trim()].join('|');
const separerDejaImportes = (existants, importes) => {
    const vus = new Set(existants.map(cleLigneMC));
    const nouveaux = [], doublons = [];
    importes.forEach(ev => {
        const cle = cleLigneMC(ev);
        if (vus.has(cle)) doublons.push(ev); else { vus.add(cle); nouveaux.push(ev); }
    });
    return { nouveaux, doublons };
};

// Prochain identifiant libre « EXT-nnn » de la liste des sauveteurs
const prochainIdExterne = (etat) => {
    const nums = etat.masterSauveteursList.map(s => (String(s.id).match(/^EXT-(\d{1,4})$/) || [])[1]).filter(Boolean).map(Number);
    return `EXT-${String((nums.length ? Math.max(...nums) : 0) + 1).padStart(3, '0')}`;
};

// Lettre d'un point phone (anciennes données : simple chaîne ; actuelles : objet)
const lettrePointPhone = (pp) => (typeof pp === 'object' ? pp.lettre : pp);

const nomsSauveteurs = (etat, ids) => ids
    .map(id => etat.masterSauveteursList.find(s => s.id === id))
    .filter(Boolean)
    .map(s => s.name);

// Équipe en fin de mission : conservée (équipes dissoutes, réactivable), date et historique notés
const equipeDissoute = (t, horodatage) => ({
    ...t, status: 'dissolved', dissolvedAt: horodatage,
    history: [...(t.history || []), { timestamp: horodatage, action: 'dissolution', details: {} }],
});
// Équipes actives vidées de tous leurs membres par l'action (création, ajout, scission…) :
// dissoutes au lieu de rester vides parmi les équipes actives
const dissoudreEquipesVidees = (avant, teams, horodatage) => teams.map(t =>
    t.status !== 'dissolved' && t.members.length === 0 && avant.some(a => a.id === t.id && a.members.length > 0) ? equipeDissoute(t, horodatage) : t);

// ---------- Actions ----------

const ACTIONS_DONNEES = {

    // ===== Sauveteurs : liste des sauveteurs =====

    // idAuto : identifiant EXT-nnn proposé par le poste ; s'il vient d'être pris par un autre poste,
    // le suivant libre est attribué. Identifiant saisi à la main et déjà pris : refus.
    'SAUVETEURS/LISTE_AJOUTER'(etat, { sauveteur }) {
        const { idAuto, ...s } = sauveteur;
        const existant = etat.masterSauveteursList.find(x => x.id === s.id);
        if (existant) {
            if (!idAuto) refuser(`L'identifiant ${s.id} est déjà utilisé (« ${existant.name} »).`);
            s.id = prochainIdExterne(etat);
        }
        return { ...etat, masterSauveteursList: [...etat.masterSauveteursList, s] };
    },

    'SAUVETEURS/LISTE_MODIFIER'(etat, { id, name, role, SSF }) {
        return { ...etat, masterSauveteursList: etat.masterSauveteursList.map(s => s.id === id ? { ...s, name, role, SSF } : s) };
    },

    'SAUVETEURS/LISTE_SUPPRIMER'(etat, { id }) {
        return { ...etat, masterSauveteursList: etat.masterSauveteursList.filter(s => s.id !== id) };
    },

    // Supprime tous les sauveteurs qui ne sont pas actifs au planning
    'SAUVETEURS/LISTE_SUPPRIMER_INACTIFS'(etat) {
        return { ...etat, masterSauveteursList: etat.masterSauveteursList.filter(s => etat.activeSauveteurIds.includes(s.id)) };
    },

    // Import d'un fichier : les sauveteurs importés remplacent ceux de même identifiant
    'SAUVETEURS/LISTE_IMPORTER'(etat, { sauveteurs }) {
        const conserves = etat.masterSauveteursList.filter(s => !sauveteurs.some(n => n.id === s.id));
        return { ...etat, masterSauveteursList: [...conserves, ...sauveteurs] };
    },

    // Import de l'export Excel de la base nationale : la liste est REMPLACÉE par celle du fichier.
    // Les sauveteurs absents du fichier mais déjà venus sur ce secours (arrivée enregistrée, n°
    // permanent) sont conservés : le planning, les équipes et la main courante y font référence.
    'SAUVETEURS/LISTE_REMPLACER'(etat, { sauveteurs }) {
        const dansFichier = new Set(sauveteurs.map(s => s.id));
        const venus = new Set([...etat.activeSauveteurIds, ...Object.keys(etat.sauveteurPermanentNumbers || {})]);
        const conserves = etat.masterSauveteursList.filter(s => !dansFichier.has(s.id) && venus.has(s.id));
        return { ...etat, masterSauveteursList: [...sauveteurs, ...conserves] };
    },

    // ===== Sauveteurs : arrivée et départ =====

    // Arrivée sur site : activation, n° permanent, créneau « disponible » au planning,
    // une ligne groupée de main courante. Un sauveteur déjà venu (parti puis revenu)
    // garde son n° et sa ligne de planning. a.activites : { id: 'gestion' | 'conseiller_technique' }
    // pour ceux qui arrivent dans cette fonction (une ligne de main courante par fonction).
    'SAUVETEURS/ARRIVEE'(etat, a) {
        const activites = a.activites || {};
        const totalSlots = getTotalSlots(etat.totalDays, etat.startHour);
        const slot = indexCreneau(etat, a.horodatage);
        const dansPlanning = slot >= 0 && slot < totalSlots;
        let { activeSauveteurIds, sauveteurPermanentNumbers, nextPermanentNumber } = etat;
        const planning = { ...etat.planning };
        a.ids.forEach(id => {
            if (!activeSauveteurIds.includes(id)) {
                activeSauveteurIds = [...activeSauveteurIds, id];
                sauveteurPermanentNumbers = { ...sauveteurPermanentNumbers, [id]: nextPermanentNumber };
                nextPermanentNumber++;
                const ligne = Array(totalSlots).fill('nondef');
                if (dansPlanning) ligne[slot] = activites[id] || 'disponible';
                planning[id] = ligne;
            } else if (dansPlanning) {
                const ligne = planning[id] ? [...planning[id]] : Array(totalSlots).fill('nondef');
                while (ligne.length < totalSlots) ligne.push('nondef');
                ligne[slot] = activites[id] || 'disponible';
                planning[id] = ligne;
            }
        });
        const noms = nomsSauveteurs(etat, a.ids).join(', ');
        const evenement = evenementSysteme(etat, a, {
            categorie: 'personnel',
            evenement: etat.mcMode === 'secondaire' ? `Sauveteurs requis : ${noms}` : `Arrivée de : ${noms}`,
        });
        // Arrivée en gestion ou comme conseiller technique : ligne « 👔 Activité … affectée à »
        const lignesFonction = dansPlanning ? ['gestion', 'conseiller_technique'].map((act, i) => {
            const ids = a.ids.filter(id => activites[id] === act);
            if (ids.length === 0) return null;
            const nom = act === 'gestion' ? 'Gestion - PC' : 'Conseiller technique';
            return evenementSysteme(etat, { ...a, idEvenement: a.idEvenement + '-' + (i + 1) }, {
                categorie: 'equipe',
                evenement: `👔 Activité "${nom}" affectée à : ${nomsSauveteurs(etat, ids).join(', ')}`,
            });
        }).filter(Boolean) : [];
        return {
            ...etat, activeSauveteurIds, sauveteurPermanentNumbers, nextPermanentNumber, planning,
            events: [...etat.events, evenement, ...lignesFonction],
        };
    },

    // Départ du secours : retiré des équipes (les équipes devenues vides sont conservées),
    // gardé au planning avec « Quitter le secours » sur le créneau actuel (les créneaux vides
    // qui précèdent reprennent la dernière activité), une ligne de main courante.
    'SAUVETEURS/DEPART'(etat, a) {
        const totalSlots = getTotalSlots(etat.totalDays, etat.startHour);
        const slot = indexCreneau(etat, a.horodatage);
        const vide = v => !v || v === 'nondef' || v === 'effacer';
        const planning = { ...etat.planning };
        a.ids.forEach(id => {
            if (!planning[id]) return;
            const ligne = [...planning[id]];
            let derniere = null;
            for (let s = slot - 1; s >= 0; s--) { if (!vide(ligne[s])) { derniere = ligne[s]; break; } }
            if (derniere) {
                for (let s = slot - 1; s >= 0; s--) { if (vide(ligne[s])) ligne[s] = derniere; else break; }
            }
            if (slot >= 0 && slot < totalSlots) ligne[slot] = 'quitter_secours';
            planning[id] = ligne;
        });
        const teams = etat.teams.map(t => ({ ...t, members: t.members.filter(id => !a.ids.includes(id)) }));
        const evenement = evenementSysteme(etat, a, {
            categorie: 'personnel',
            evenement: 'Départ de : ' + nomsSauveteurs(etat, a.ids).join(', '),
        });
        return { ...etat, planning, teams, events: [...etat.events, evenement] };
    },

    // ===== Points phones (repérés par leur lettre, unique) =====

    // ordreSaisi : position saisie (texte) ; vide ou invalide → après le dernier
    'POINTS_PHONE/AJOUTER'(etat, { lettre, nom, typePP, ordreSaisi }) {
        if (etat.pointsPhone.some(pp => lettrePointPhone(pp) === lettre)) refuser(`Le point phone « ${lettre} » existe déjà (ajouté sur un autre poste ?).`);
        const maxOrdre = etat.pointsPhone.reduce((max, pp) => {
            const o = typeof pp === 'object' && pp.ordre !== undefined ? parseFloat(pp.ordre) : 0;
            return Math.max(max, isNaN(o) ? 0 : o);
        }, 0);
        const ordreVal = (ordreSaisi || '').trim() !== '' ? parseFloat(ordreSaisi) : maxOrdre + 1;
        const pointPhone = {
            lettre, nom, typePP, sousTerre: typePP === 'souterre', estEntree: typePP === 'entree' || typePP === 'sortie',
            ordre: isNaN(ordreVal) ? maxOrdre + 1 : ordreVal,
        };
        return { ...etat, pointsPhone: [...etat.pointsPhone, pointPhone] };
    },

    'POINTS_PHONE/SUPPRIMER'(etat, { lettre }) {
        return { ...etat, pointsPhone: etat.pointsPhone.filter(pp => lettrePointPhone(pp) !== lettre),
            topos: positionsTopos(etat, (p) => { const r = { ...p }; delete r[lettre]; return r; }) };
    },

    // Modifie un point phone ; les lignes de main courante qui le citaient sont mises à jour
    'POINTS_PHONE/MODIFIER'(etat, { ancienneLettre, lettre, nom, typePP }) {
        const position = etat.pointsPhone.findIndex(pp => lettrePointPhone(pp) === ancienneLettre);
        if (position < 0) refuser(`Le point phone « ${ancienneLettre} » n'existe plus (supprimé sur un autre poste ?).`);
        if (lettre !== ancienneLettre && etat.pointsPhone.some(pp => lettrePointPhone(pp) === lettre)) refuser(`Le point phone « ${lettre} » existe déjà.`);
        const ancien = etat.pointsPhone[position];
        const ancienAffichage = typeof ancien === 'object' ? `${ancien.lettre} - ${ancien.nom}` : ancien;
        const nouveau = {
            lettre, nom, typePP, sousTerre: typePP === 'souterre', estEntree: typePP === 'entree' || typePP === 'sortie',
            ordre: typeof ancien === 'object' && ancien.ordre !== undefined ? ancien.ordre : position,
            ...(typeof ancien === 'object' && ancien.demonte ? { demonte: ancien.demonte } : {}),
        };
        const nouvelAffichage = `${lettre} - ${nom}`;
        return {
            ...etat,
            pointsPhone: etat.pointsPhone.map((pp, i) => i === position ? nouveau : pp),
            events: etat.events.map(ev => (ev.pointPhone === ancienAffichage || ev.pointPhone === ancienneLettre)
                ? { ...ev, pointPhone: nouvelAffichage } : ev),
            // Sur les topos, le point phone garde sa place sous sa nouvelle lettre
            topos: lettre === ancienneLettre ? etat.topos : positionsTopos(etat, (p) => {
                if (!p[ancienneLettre]) return p;
                const r = { ...p, [lettre]: p[ancienneLettre] }; delete r[ancienneLettre]; return r;
            }),
        };
    },

    // Point phone démonté (l'équipe coupe les transmissions) ou remis en service (demande du 04/12/2026) :
    // il n'est pas supprimé — il reste dans l'historique et sur les topos (trajets, parcours de la civière)
    // a.demonte : true (démonté) ou false (remis en service) ; a.equipe : équipe qui le fait (facultatif)
    // a.idEvenement absent : la ligne de main courante est déjà écrite par le formulaire
    'POINTS_PHONE/DEMONTER'(etat, a) {
        const { lettre, demonte, equipe, horodatage } = a;
        if (lettre === 'PC') refuser('Le point phone du PC ne se démonte pas.');
        const position = etat.pointsPhone.findIndex(pp => lettrePointPhone(pp) === lettre);
        if (position < 0) refuser(`Le point phone « ${lettre} » n'existe plus (supprimé sur un autre poste ?).`);
        const ancien = etat.pointsPhone[position];
        const objet = typeof ancien === 'object' ? ancien : { lettre, nom: '', typePP: '', sousTerre: false, estEntree: false, ordre: position };
        if (!!objet.demonte === !!demonte) return etat;   // déjà dans cet état (autre poste)
        const nouveau = { ...objet };
        if (demonte) nouveau.demonte = { heure: horodatage || '', equipe: String(equipe || '') };
        else delete nouveau.demonte;
        const etat2 = { ...etat, pointsPhone: etat.pointsPhone.map((pp, i) => i === position ? nouveau : pp) };
        if (!a.idEvenement) return etat2;
        return { ...etat2, events: [...etat2.events, evenementSysteme(etat2, a, {
            categorie: 'communication', pointPhone: `${lettre} - ${objet.nom || ''}`, equipe: String(equipe || ''),
            evenement: texteDemontage(objet, demonte, equipe) })] };
    },

    'POINTS_PHONE/CHANGER_ORDRE'(etat, { lettre, ordre }) {
        return { ...etat, pointsPhone: etat.pointsPhone.map(pp => (typeof pp === 'object' && pp.lettre === lettre) ? { ...pp, ordre } : pp) };
    },

    // Ne garde que le point phone du PC
    'POINTS_PHONE/VIDER'(etat) {
        return { ...etat, pointsPhone: [POINT_PHONE_PC], topos: positionsTopos(etat, (p) => (p.PC ? { PC: p.PC } : {})) };
    },

    // ===== Topographies (onglet 🗺️ Topo) =====

    // Topo ajoutée : l'image est déjà enregistrée par le serveur (moteur.ajouterTopo)
    'TOPOS/AJOUTER'(etat, { topo }) {
        if (!topo || !/^[a-f0-9]{16,40}$/.test(String(topo.id)) || !/^[a-f0-9]{16,40}\.(png|jpg)$/.test(String(topo.fichier))) refuser('Topo invalide');
        if (!(topo.largeur > 0) || !(topo.hauteur > 0)) refuser('Topo invalide : dimensions inconnues');
        if ((etat.topos || []).some(t => t.id === topo.id)) return etat;
        const nom = String(topo.nom || '').trim() || 'Topo';
        return { ...etat, topos: [...(etat.topos || []), { id: topo.id, nom, fichier: topo.fichier, largeur: topo.largeur, hauteur: topo.hauteur, positions: {} }] };
    },

    'TOPOS/RENOMMER'(etat, { id, nom }) {
        const nouveau = String(nom || '').trim();
        if (!nouveau) refuser('Nom de topo vide');
        if (!(etat.topos || []).some(t => t.id === id)) refuser('Cette topo n’existe plus (supprimée sur un autre poste ?).');
        return { ...etat, topos: etat.topos.map(t => t.id === id ? { ...t, nom: nouveau } : t) };
    },

    // Les repères de la topo retirée qui sont aussi placés sur une autre topo y passent
    'TOPOS/SUPPRIMER'(etat, { id }) {
        const retiree = (etat.topos || []).find(t => t.id === id);
        const restantes = (etat.topos || []).filter(t => t.id !== id).map(t => ({ ...t,
            reperes: t.reperes ? t.reperes.map(r => { if (!r.places || !r.places[id]) return r; const places = { ...r.places }; delete places[id]; return { ...r, places }; }) : t.reperes }));
        ((retiree && retiree.reperes) || []).forEach(r => {
            const dest = restantes.find(t => r.places && r.places[t.id]);
            if (!dest) return;
            const places = { ...r.places };
            const p = places[dest.id];
            delete places[dest.id]; delete places[id];
            const { places: _, ...reste } = r;
            dest.reperes = [...(dest.reperes || []), { ...reste, x: p.x, y: p.y, ...(Object.keys(places).length ? { places } : {}) }];
        });
        return { ...etat, topos: restantes };
    },

    // Place (x, y entre 0 et 1) ou retire (x null) un point phone sur une topo
    'TOPOS/PLACER_POINT_PHONE'(etat, { id, lettre, x, y }) {
        if (!(etat.topos || []).some(t => t.id === id)) refuser('Cette topo n’existe plus (supprimée sur un autre poste ?).');
        if (!etat.pointsPhone.some(pp => lettrePointPhone(pp) === lettre)) refuser(`Le point phone « ${lettre} » n'existe plus (supprimé sur un autre poste ?).`);
        const retirer = x === null || x === undefined;
        if (!retirer && !(x >= 0 && x <= 1 && y >= 0 && y <= 1)) refuser('Position hors de la topo');
        return { ...etat, topos: etat.topos.map(t => {
            if (t.id !== id) return t;
            const positions = { ...(t.positions || {}) };
            if (retirer) delete positions[lettre]; else positions[lettre] = { x: Math.round(x * 10000) / 10000, y: Math.round(y * 10000) / 10000 };
            return { ...t, positions };
        }) };
    },

    // Repères d'une topo (point chaud, tente, victime…, demande du 03/12/2026). repere : { id, type, nom, x, y } ;
    // heure : heure de pose. Le repère appartient à la topo où il est posé (x, y) ; comme un point phone, il peut
    // aussi être placé sur les autres topos (demande du 09/12/2026) : places : { idTopo: { x, y } }.
    'TOPOS/AJOUTER_REPERE'(etat, a) {
        const { id, repere, heure } = a;
        if (!(etat.topos || []).some(t => t.id === id)) refuser('Cette topo n’existe plus (supprimée sur un autre poste ?).');
        if (!repere || !repere.id || !TYPES_REPERES.includes(repere.type)) refuser('Repère invalide');
        if (!(repere.x >= 0 && repere.x <= 1 && repere.y >= 0 && repere.y <= 1)) refuser('Position hors de la topo');
        const nouveau = { id: String(repere.id), type: repere.type, nom: String(repere.nom || '').trim().slice(0, 80),
            x: Math.round(repere.x * 10000) / 10000, y: Math.round(repere.y * 10000) / 10000, heure: heure || '' };
        if (repere.type === 'perso') Object.assign(nouveau, typePersoRepere(repere));
        if (repere.type === 'ventilation') nouveau.angle = angleRepere(repere.angle || 0);
        if (repere.type === 'civiere') {
            nouveau.equipe = String(repere.equipe || '');
            nouveau.avecVictime = !!repere.avecVictime;
            nouveau.porteurs = nouveau.equipe || nouveau.avecVictime ? [{ equipe: nouveau.equipe, depuis: heure || '', avecVictime: nouveau.avecVictime }] : [];
        }
        if ((etat.topos.find(t => t.id === id).reperes || []).some(r => r.id === nouveau.id)) return etat;
        // Civière : une ligne de main courante (si l'action en apporte l'identifiant)
        const ligne = nouveau.type === 'civiere' && a.idEvenement ? [evenementSysteme(etat, a, { categorie: 'secours', evenement: texteCiviere(nouveau, null) })] : [];
        return { ...etat, events: ligne.length ? [...etat.events, ...ligne] : etat.events,
            topos: etat.topos.map(t => t.id !== id ? t : { ...t, reperes: [...(t.reperes || []), nouveau] }) };
    },

    // Modifie un repère : nom, type et/ou position (déplacement à la souris) ; ce qui n'est pas donné ne change pas
    // Civière : champs.equipe ('' = posée) ou champs.avecVictime (victime installée ou retirée) ajoute une ligne
    // à l'historique, à l'heure donnée
    // a.idEvenement absent (ligne déjà écrite par la main courante) : pas de ligne supplémentaire
    'TOPOS/MODIFIER_REPERE'(etat, a) {
        const { id, idRepere, champs = {}, heure } = a;
        const topo = (etat.topos || []).find(t => t.id === id);
        if (!topo) refuser('Cette topo n’existe plus (supprimée sur un autre poste ?).');
        if (!(topo.reperes || []).some(r => r.id === idRepere)) refuser('Ce repère n’existe plus (supprimé sur un autre poste ?).');
        if (champs.type !== undefined && !TYPES_REPERES.includes(champs.type)) refuser('Type de repère invalide');
        // Retiré de sa propre topo (champs.surTopo = id, x null) : il passe sur une autre topo où il est placé
        if (champs.surTopo === id && (champs.x === null || champs.x === undefined)) {
            const r = topo.reperes.find(x => x.id === idRepere);
            const dest = Object.keys(r.places || {}).find(k => k !== id && etat.topos.some(t => t.id === k));
            if (!dest) refuser('Ce repère n’est placé que sur cette topo : « Retirer » dans sa fenêtre le supprime.');
            const { places, ...reste } = r;
            const autres = { ...places };
            delete autres[dest];
            const deplace = { ...reste, x: places[dest].x, y: places[dest].y, ...(Object.keys(autres).length ? { places: autres } : {}) };
            return { ...etat, topos: etat.topos.map(t => t.id === id ? { ...t, reperes: t.reperes.filter(x => x.id !== idRepere) }
                : t.id === dest ? { ...t, reperes: [...(t.reperes || []), deplace] } : t) };
        }
        // Place sur une autre topo (champs.surTopo) : x, y entre 0 et 1, ou x null (retiré de cette topo)
        const surTopo = champs.surTopo !== undefined && champs.surTopo !== id ? String(champs.surTopo) : null;
        if (surTopo && !etat.topos.some(t => t.id === surTopo)) refuser('Cette topo n’existe plus (supprimée sur un autre poste ?).');
        const retirerPlace = !!surTopo && (champs.x === null || champs.x === undefined);
        const bouge = !retirerPlace && (champs.x !== undefined || champs.y !== undefined);
        if (bouge && !(champs.x >= 0 && champs.x <= 1 && champs.y >= 0 && champs.y <= 1)) refuser('Position hors de la topo');
        if (champs.angle !== undefined && !isFinite(Number(champs.angle))) refuser('Sens du courant d’air invalide');
        const perso = champs.type === 'perso' ? typePersoRepere(champs) : null;
        if (champs.avecVictime !== undefined && typeof champs.avecVictime !== 'boolean') refuser('Chargement de la civière invalide');
        const porteurs = (r) => {
            const equipe = champs.equipe === undefined ? (r.equipe || '') : String(champs.equipe || '');
            const avecVictime = champs.avecVictime === undefined ? !!r.avecVictime : champs.avecVictime;
            if (equipe === (r.equipe || '') && avecVictime === !!r.avecVictime) return {};
            return { equipe, avecVictime, porteurs: [...(r.porteurs || []), { equipe, depuis: heure || '', avecVictime }] };
        };
        const ancien = topo.reperes.find(r => r.id === idRepere);
        const etat2 = { ...etat, topos: etat.topos.map(t => t.id !== id ? t : { ...t, reperes: t.reperes.map(r => r.id !== idRepere ? r : {
            ...r,
            ...(champs.type !== undefined ? { type: champs.type } : {}),
            ...(perso || {}),
            ...(champs.nom !== undefined ? { nom: String(champs.nom || '').trim().slice(0, 80) } : {}),
            ...(bouge && !surTopo ? { x: Math.round(champs.x * 10000) / 10000, y: Math.round(champs.y * 10000) / 10000 } : {}),
            // Civière posée par son équipe au point phone champs.lettrePose : elle y est aussi sur les autres topos
            // où ce point phone est placé (et n'apparaît plus sur les autres)
            ...(bouge && !surTopo && champs.lettrePose ? { places: etat.topos.reduce((places, t) => {
                const p = t.id !== id && (t.positions || {})[champs.lettrePose];
                if (p) places[t.id] = { x: p.x, y: p.y };
                return places;
            }, {}) } : {}),
            ...(surTopo ? { places: (() => {
                const places = { ...(r.places || {}) };
                if (retirerPlace) delete places[surTopo]; else places[surTopo] = { x: Math.round(champs.x * 10000) / 10000, y: Math.round(champs.y * 10000) / 10000 };
                return places;
            })() } : {}),
            ...(champs.angle !== undefined ? { angle: angleRepere(champs.angle) } : {}),
            ...porteurs(r),
        }) }) };
        const nouveau = etat2.topos.find(t => t.id === id).reperes.find(r => r.id === idRepere);
        const texte = ancien.type === 'civiere' && a.idEvenement ? texteCiviere(nouveau, ancien, a.lieu ? String(a.lieu).slice(0, 80) : '') : '';
        return texte ? { ...etat2, events: [...etat2.events, evenementSysteme(etat2, a, { categorie: 'secours', evenement: texte })] } : etat2;
    },

    'TOPOS/SUPPRIMER_REPERE'(etat, { id, idRepere }) {
        return { ...etat, topos: (etat.topos || []).map(t => t.id !== id ? t : { ...t, reperes: (t.reperes || []).filter(r => r.id !== idRepere) }) };
    },

    // ===== Secrétaires =====

    'SECRETAIRES/AJOUTER'(etat, { nom }) {
        if (etat.secretaires.includes(nom)) return etat;
        return { ...etat, secretaires: [...etat.secretaires, nom].sort() };
    },

    'SECRETAIRES/SUPPRIMER'(etat, { nom }) {
        return { ...etat, secretaires: etat.secretaires.filter(s => s !== nom) };
    },

    // ===== Main courante =====

    // Ancien distributeur de numéros (lot 0, remplacé au lot 2 par NUMERO_AUTO) : conservé pour
    // relire les journaux écrits avant le lot 2
    'MC/RESERVER_NUMEROS'(etat, { jusqua }) {
        return jusqua > etat.nextEventNumber ? { ...etat, nextEventNumber: jusqua } : etat;
    },


    // Ligne saisie (ou créée par un écran) : construite entièrement par l'appelant
    // Une ligne déjà présente (même id) n'est pas ajoutée une seconde fois : une ligne envoyée par
    // SSF Plongée peut arriver deux fois après une coupure du réseau.
    'MC/AJOUTER'(etat, { evenement }) {
        if (evenement && evenement.id && etat.events.some(e => e && e.id === evenement.id)) return etat;
        return { ...etat, events: [...etat.events, evenement] };
    },

    // Ligne recopiée d'une main courante papier : date/heure du papier, rangée à sa place
    'MC/RECOPIER'(etat, { evenement }) {
        return rangerRecopie({ ...etat, events: [...etat.events, evenement] });
    },

    // Plusieurs lignes d'un coup (ex. fenêtre de repos : une ligne par groupe de sauveteurs)
    'MC/AJOUTER_PLUSIEURS'(etat, { evenements }) {
        return { ...etat, events: [...etat.events, ...evenements] };
    },

    // Correction d'une ligne (décision 9) : les valeurs d'avant sont gardées dans « corrections »
    // avec l'auteur et l'heure ; rien n'est jamais effacé. par / horodatage : qui corrige, et quand.
    'MC/MODIFIER'(etat, { id, champs, par, horodatage, dejaRange }) {
        // Heure d'une ligne recopiée du papier corrigée : la main courante est rangée à nouveau
        if (etat.mcRecopie && champs.isoTimestamp && !dejaRange) {
            return rangerRecopie(ACTIONS_DONNEES['MC/MODIFIER'](etat, { id, champs, par, horodatage, dejaRange: true }));
        }
        return { ...etat, events: etat.events.map(e => {
            if (e.id !== id) return e;
            // Absent, vide, nul ou « non » : même valeur (un champ vide du formulaire n'est pas une correction)
            const norm = (v) => (v === undefined || v === null || v === '' || v === false) ? null : JSON.stringify(v);
            const modifies = Object.keys(champs).filter(c => norm(champs[c]) !== norm(e[c]));
            if (modifies.length === 0) return e;
            const avant = {};
            modifies.forEach(c => { avant[c] = e[c] === undefined ? null : e[c]; });
            const correction = { le: horodatage || null, par: par || '', avant };
            return { ...e, ...champs, corrections: [...(e.corrections || []), correction] };
        }) };
    },

    // Insertion juste après (ou avant) une ligne existante
    'MC/INSERER'(etat, { evenement, idReference, avant }) {
        const events = [...etat.events];
        const i = events.findIndex(e => e.id === idReference);
        events.splice(avant ? i : i + 1, 0, evenement);
        return { ...etat, events };
    },

    // Rappel marqué comme réalisé + ligne de validation (construite par l'appelant). Si deux postes
    // valident le même rappel, seule la première validation compte (décision 8).
    'MC/VALIDER_RAPPEL'(etat, { id, evenementValidation }) {
        const rappel = etat.events.find(e => e.id === id);
        if (!rappel || rappel.fait) return etat;
        return { ...etat, events: [...etat.events.map(e => e.id === id ? { ...e, fait: true } : e), evenementValidation] };
    },

    'MC/REPORTER_RAPPEL'(etat, { id, dateRappel, heureRappel }) {
        return { ...etat, events: etat.events.map(e => e.id !== id ? e : { ...e, dateRappel, heureRappel }) };
    },

    // Passage d'une équipe à un point phone : membres présents ajoutés au texte de la ligne
    'MC/AJOUTER_PRESENTS_POINT_PHONE'(etat, { id, mention }) {
        return { ...etat, events: etat.events.map(e => e.id !== id ? e : { ...e, evenement: e.evenement + '\nPrésents au point phone : ' + mention }) };
    },

    // Import d'une main courante secondaire : fusion triée par date/heure affichée, puis
    // prochain numéro au-delà des numéros importés ; les lignes déjà présentes sont écartées
    'MC/IMPORTER_SECONDAIRE'(etat, { evenements }) {
        evenements = separerDejaImportes(etat.events, evenements).nouveaux;
        const fusion = [...etat.events, ...evenements]
            .sort((a, b) => dateHeureAffichee(a.dateHeure) - dateHeureAffichee(b.dateHeure));
        const maxNum = Math.max(0, ...evenements.map(e => {
            const m = e.numero && e.numero.match(/\d+/);
            return m ? parseInt(m[0], 10) + 1 : 0;
        }));
        return { ...etat, events: idsUniques(fusion), nextEventNumber: Math.max(etat.nextEventNumber, maxNum) };
    },

    // Import d'événements (« Importer Événements ») : fusion strictement chronologique ; à
    // égalité, les lignes locales avant les importées ; les lignes déjà présentes sont écartées
    'MC/IMPORTER_EVENEMENTS'(etat, { evenements }) {
        evenements = separerDejaImportes(etat.events, evenements).nouveaux;
        const fusion = [...etat.events, ...evenements].sort((a, b) => {
            const ta = horodatageEvenement(a), tb = horodatageEvenement(b);
            if (ta !== tb) return ta - tb;
            if (a.importedFrom && !b.importedFrom) return 1;
            if (!a.importedFrom && b.importedFrom) return -1;
            return 0;
        });
        return { ...etat, events: idsUniques(fusion) };
    },

    // ===== Planning depuis la main courante =====

    // Activité affectée aux membres d'une équipe (fenêtre « Mise à jour planning » après une
    // ligne de progression) + ligne de main courante (construite par l'appelant ; absente quand
    // l'activité ne change pas, demande du 04/12/2026)
    'PLANNING/AFFECTER_DEPUIS_MC'(etat, { evenement, ids, activite, slot }) {
        const planning = { ...etat.planning };
        ids.forEach(id => { if (planning[id]) planning[id] = affecterCreneau(planning[id], slot, activite); });
        return { ...etat, planning, events: evenement ? [...etat.events, evenement] : etat.events };
    },

    // ===== Planning (grille) =====

    // Activité posée sur des cases de la grille (une ligne est créée si besoin) ; ligne de
    // main courante facultative (construite par l'appelant)
    'PLANNING/AFFECTER'(etat, { cellules, activite, evenement }) {
        const totalSlots = getTotalSlots(etat.totalDays, etat.startHour);
        const planning = { ...etat.planning };
        cellules.forEach(({ id, slot }) => {
            const r = planning[id] ? [...planning[id]] : Array(totalSlots).fill('nondef');
            r[slot] = activite;
            planning[id] = r;
        });
        return { ...etat, planning, events: evenement ? [...etat.events, evenement] : etat.events };
    },

    // Poignée de recopie : chaque case reçoit le contenu (avant recopie) de sa case source
    'PLANNING/RECOPIER'(etat, { copies }) {
        const planning = { ...etat.planning };
        copies.forEach(({ id, slot, idSource, slotSource }) => {
            const source = etat.planning[idSource];
            if (!source || !planning[id]) return;
            const r = [...planning[id]];
            r[slot] = source[slotSource] || 'nondef';
            planning[id] = r;
        });
        return { ...etat, planning };
    },

    // Comble des créneaux vides avec une activité (recopie manuelle ou automatique du planning) ;
    // une case remplie entre-temps n'est pas écrasée
    'PLANNING/COMBLER_CRENEAUX'(etat, { remplissages }) {
        const planning = { ...etat.planning };
        remplissages.forEach(({ id, activite, slotDebut, slotFin }) => {
            if (!planning[id]) return;
            const r = [...planning[id]];
            for (let s = slotDebut; s <= slotFin; s++) { if (creneauVide(r[s])) r[s] = activite; }
            planning[id] = r;
        });
        return { ...etat, planning };
    },

    'PLANNING/REGLER_DEBUT'(etat, { startHour }) {
        return { ...etat, startHour };
    },

    'PLANNING/REGLER_DUREE'(etat, { totalDays }) {
        return { ...etat, totalDays };
    },

    // ===== Équipes =====
    // Les lignes de main courante (evenement / evenements) sont construites par l'appelant ;
    // null = pas de ligne (ex. certaines opérations en main courante secondaire).

    // Création : les membres quittent leur ancienne équipe ; numéro mémorisé ; activité
    // « Engagé » (ou « Gestion » si la mission contient « gestion ») au créneau actuel
    'EQUIPES/CREER'(etat, { equipe, horodatage, evenements }) {
        if (etat.teams.some(t => t.id === equipe.id)) refuser(`L'équipe « ${equipe.name} » existe déjà (créée sur un autre poste ?) : choisissez un autre numéro.`);
        if (etat.usedTeamNumbers.some(u => u.numero === equipe.id)) refuser(`Le numéro de « ${equipe.name} » a déjà été utilisé : choisissez un autre numéro.`);
        const teams = dissoudreEquipesVidees(etat.teams, etat.teams
            .map(t => t.members.some(id => equipe.members.includes(id)) ? { ...t, members: t.members.filter(id => !equipe.members.includes(id)) } : t), horodatage)
            .concat([equipe]);
        const activite = equipe.mission.toLowerCase().includes('gestion') ? 'gestion' : 'engage';
        return {
            ...etat, teams,
            usedTeamNumbers: [...etat.usedTeamNumbers, { numero: equipe.id, mission: equipe.mission }],
            planning: affecterAuCreneauActuel(etat, equipe.members, horodatage, activite),
            events: [...etat.events, ...evenements],
        };
    },

    'EQUIPES/MODIFIER'(etat, { id, champs, horodatage, ancienneMission, evenement }) {
        const teams = etat.teams.map(t => t.id !== id ? t : {
            ...t, ...champs,
            history: [...(t.history || []), {
                timestamp: horodatage, action: 'modification_mission',
                details: { ancienne_mission: ancienneMission, nouvelle_mission: champs.mission },
            }],
        });
        return { ...etat, teams, events: evenement ? [...etat.events, evenement] : etat.events };
    },

    // Fin de mission : l'équipe est marquée dissoute (conservée), ses membres « Disponible »
    'EQUIPES/DISSOUDRE'(etat, { id, horodatage, evenement }) {
        const equipe = etat.teams.find(t => t.id === id);
        if (!equipe) return etat;
        const teams = etat.teams.map(t => t.id !== id ? t : equipeDissoute(t, horodatage));
        return {
            ...etat, teams,
            planning: affecterAuCreneauActuel(etat, equipe.members, horodatage, 'disponible'),
            events: evenement ? [...etat.events, evenement] : etat.events,
        };
    },

    // Annule une fin de mission : l'équipe redevient active, ses membres « Engagé »
    'EQUIPES/REACTIVER'(etat, { id, horodatage, evenement }) {
        const equipe = etat.teams.find(t => t.id === id);
        if (!equipe) return etat;
        const teams = etat.teams.map(t => t.id !== id ? t : {
            ...t, status: 'active', dissolvedAt: null,
            history: [...(t.history || []), { timestamp: horodatage, action: 'reactivation', details: {} }],
        });
        // (pas de limite de fin de planning ici, comme avant)
        const slot = indexCreneau(etat, horodatage);
        const planning = { ...etat.planning };
        if (slot >= 0) equipe.members.forEach(m => { if (planning[m]) { const r = [...planning[m]]; r[slot] = 'engage'; planning[m] = r; } });
        return { ...etat, teams, planning, events: [...etat.events, evenement] };
    },

    // Ajout de membres : ils quittent leur ancienne équipe ; « Engagé » (ou « Gestion ») au créneau actuel
    'EQUIPES/AJOUTER_MEMBRES'(etat, { id, membres, horodatage, evenement, evenementsDissolution = [] }) {
        const equipe = etat.teams.find(t => t.id === id);
        if (!equipe || equipe.status === 'dissolved') refuser("Cette équipe n'existe plus ou a terminé sa mission (modifiée sur un autre poste ?).");
        const teams = etat.teams.map(t => {
            if (t.id === id) {
                return {
                    ...t, members: [...t.members, ...membres],
                    history: [...(t.history || []), { timestamp: horodatage, action: 'ajout_membres', details: { membres: nomsSauveteurs(etat, membres) } }],
                };
            }
            return t.members.some(m => membres.includes(m)) ? { ...t, members: t.members.filter(m => !membres.includes(m)) } : t;
        });
        const activite = equipe && equipe.mission.toLowerCase().includes('gestion') ? 'gestion' : 'engage';
        return {
            ...etat, teams: dissoudreEquipesVidees(etat.teams, teams, horodatage),
            planning: affecterAuCreneauActuel(etat, membres, horodatage, activite),
            events: [...etat.events, evenement, ...evenementsDissolution],
        };
    },

    // Membre libéré vers le PC : « Disponible » au créneau actuel. Le dernier membre libéré
    // termine la mission comme « Fin de mission » : l'équipe est dissoute (conservée avec son
    // dernier membre et son historique, réactivable) au lieu de disparaître
    'EQUIPES/LIBERER_MEMBRE'(etat, { idEquipe, idMembre, horodatage, evenement, evenementDissolution }) {
        const nom = nomsSauveteurs(etat, [idMembre])[0];
        const teams = etat.teams.map(t => {
            if (t.id !== idEquipe) return t;
            if (t.status !== 'dissolved' && t.members.length === 1 && t.members[0] === idMembre) return equipeDissoute(t, horodatage);
            return {
                ...t, members: t.members.filter(m => m !== idMembre),
                history: [...(t.history || []), { timestamp: horodatage, action: 'retrait_membre', details: { membre: nom, destination: 'PC' } }],
            };
        });
        return {
            ...etat, teams,
            planning: affecterAuCreneauActuel(etat, [idMembre], horodatage, 'disponible'),
            events: [...etat.events, ...[evenement, evenementDissolution].filter(Boolean)],
        };
    },

    // Membre déplacé d'une équipe à une autre ; une équipe vidée est dissoute (conservée avec
    // son historique) au lieu de disparaître
    'EQUIPES/DEPLACER_MEMBRE'(etat, { idOrigine, idDestination, idMembre, horodatage, evenement, evenementDissolution }) {
        const nom = nomsSauveteurs(etat, [idMembre])[0];
        const origine = etat.teams.find(t => t.id === idOrigine);
        const destination = etat.teams.find(t => t.id === idDestination);
        if (!origine || !destination) refuser("L'équipe d'origine ou de destination n'existe plus (modifiée sur un autre poste ?).");
        const teams = etat.teams.map(t => {
            if (t.id === idOrigine) return {
                ...t, members: t.members.filter(m => m !== idMembre),
                history: [...(t.history || []), { timestamp: horodatage, action: 'retrait_membre', details: { membre: nom, destination: destination.name } }],
            };
            if (t.id === idDestination) return {
                ...t, members: [...t.members, idMembre],
                history: [...(t.history || []), { timestamp: horodatage, action: 'ajout_membres', details: { membres: [nom], origine: origine.name } }],
            };
            return t;
        });
        return { ...etat, teams: dissoudreEquipesVidees(etat.teams, teams, horodatage), events: [...etat.events, ...[evenement, evenementDissolution].filter(Boolean)] };
    },

    // Nouvel ordre des membres (le premier est le chef). changementChef : un membre a été
    // glissé en première position (seul cas enregistré dans l'historique, comme avant)
    'EQUIPES/REORDONNER_MEMBRES'(etat, { id, membres, changementChef, horodatage, evenement }) {
        const teams = etat.teams.map(t => {
            if (t.id !== id) return t;
            const equipe = { ...t, members: membres };
            if (changementChef) {
                equipe.history = [...(t.history || []), {
                    timestamp: horodatage, action: 'changement_chef',
                    details: { ancien_chef: nomsSauveteurs(etat, [t.members[0]])[0], nouveau_chef: nomsSauveteurs(etat, [membres[0]])[0] },
                }];
            }
            return equipe;
        });
        return { ...etat, teams, events: evenement ? [...etat.events, evenement] : etat.events };
    },

    // Scission : les membres détachés forment la nouvelle équipe
    'EQUIPES/SCINDER'(etat, { idSource, nouvelleEquipe, evenements }) {
        if (!etat.teams.some(t => t.id === idSource)) refuser("L'équipe à scinder n'existe plus (modifiée sur un autre poste ?).");
        if (etat.teams.some(t => t.id === nouvelleEquipe.id || t.name === nouvelleEquipe.name)) refuser(`« ${nouvelleEquipe.name} » existe déjà (créée sur un autre poste ?).`);
        const teams = etat.teams
            .map(t => t.id !== idSource ? t : {
                ...t, members: t.members.filter(m => !nouvelleEquipe.members.includes(m)),
                history: [...(t.history || []), {
                    timestamp: nouvelleEquipe.createdAt, action: 'scission',
                    details: { nouvelle_equipe: nouvelleEquipe.name, membres: nouvelleEquipe.history?.[0]?.details?.membres || [] },
                }],
            });
        // Tous les membres détachés (autre poste) : l'équipe d'origine est dissoute
        const teams2 = dissoudreEquipesVidees(etat.teams, teams, nouvelleEquipe.createdAt).concat([nouvelleEquipe]);
        return { ...etat, teams: teams2, events: [...etat.events, ...evenements] };
    },

    // ===== Recherche en cavité labyrinthique (SSF 035) =====

    // Nouvelle ligne (départ d'une équipe en recherche) : numéro suivant attribué ici
    'RECHERCHES/AJOUTER'(etat, { ligne }) {
        if (!ligne || !ligne.id || !ligne.equipe) refuser('Ligne de recherche incomplète');
        const recherches = etat.recherches || [];
        if (recherches.some(l => l.id === ligne.id)) return etat;
        if (ligne.precedente && !recherches.some(l => l.id === ligne.precedente)) refuser('La zone reprise n’existe plus dans le tableau (supprimée sur un autre poste ?).');
        const numero = recherches.reduce((m, l) => Math.max(m, l.numero || 0), 0) + 1;
        return { ...etat, recherches: [...recherches, {
            type: 'rapide', zone: '', consignes: '', chef: '', retour: null, resultat: null, observations: '', fil: null, precedente: null,
            ...ligne, numero,
        }] };
    },

    // Retour, résultat, observations, correction d'une ligne (le numéro ne change pas)
    'RECHERCHES/MODIFIER'(etat, { id, champs }) {
        const recherches = etat.recherches || [];
        if (!recherches.some(l => l.id === id)) refuser('Cette ligne de recherche n’existe plus (supprimée sur un autre poste ?).');
        const { numero, id: _id, ...autorises } = champs || {};
        if (autorises.precedente === id) refuser('Une ligne ne peut pas reprendre sa propre zone.');
        return { ...etat, recherches: recherches.map(l => l.id === id ? { ...l, ...autorises } : l) };
    },

    // Suppression d'une ligne saisie par erreur (poste principal) : les lignes qui reprenaient sa zone n'ont plus de précédente
    'RECHERCHES/SUPPRIMER'(etat, { id }) {
        const recherches = etat.recherches || [];
        if (!recherches.some(l => l.id === id)) return etat;
        return { ...etat, recherches: recherches.filter(l => l.id !== id).map(l => l.precedente === id ? { ...l, precedente: null } : l) };
    },

    // ===== Dossier =====

    // Chargement d'un dossier (ouverture, réouverture, import complet, restauration d'une
    // sauvegarde) : les données fournies remplacent celles en cours, les autres sont gardées
    'DOSSIER/CHARGER'(etat, { valeurs }) {
        const nouveau = { ...etat };
        Object.keys(valeurs).forEach(cle => {
            if (!CLES_DONNEES.includes(cle)) throw new Error(`Donnée inconnue : ${cle}`);
            nouveau[cle] = valeurs[cle];
        });
        return nouveau;
    },

    // Remise à zéro (maintenance, remise à blanc) : valeurs vides fournies par l'appelant
    'DOSSIER/REINITIALISER'(etat, { valeurs }) {
        return ACTIONS_DONNEES['DOSSIER/CHARGER'](etat, { valeurs });
    },

    // ===== Secours =====

    'SECOURS/DEFINIR_INFOS'(etat, { missionInfo }) {
        // Le réglage du partage avec les partenaires n'est pas dans la fenêtre des infos : il est gardé
        const partage = etat.missionInfo && etat.missionInfo.partagePartenaires;
        return { ...etat, missionInfo: (partage && missionInfo && !missionInfo.partagePartenaires) ? { ...missionInfo, partagePartenaires: partage } : missionInfo };
    },

    // Catégories de la main courante transmises aux partenaires (PC pompiers…)
    // et partage de l'onglet Topo (topo : true / false) ; ce qui n'est pas donné ne change pas
    'SECOURS/REGLER_PARTAGE'(etat, { categories, topo }) {
        if ((categories === undefined && topo === undefined) || (categories !== undefined && !Array.isArray(categories))
            || (topo !== undefined && typeof topo !== 'boolean')) refuser('Réglage du partage invalide');
        const partage = { categories: categories !== undefined ? [...categories] : [...categoriesPartagees(etat)] };
        if (topo !== undefined ? topo : topoPartagee(etat)) partage.topo = true;
        return { ...etat, missionInfo: { ...(etat.missionInfo || {}), partagePartenaires: partage } };
    },

    // Mode de la main courante (principale / secondaire et son identifiant)
    'SECOURS/CONFIGURER_MC'(etat, { mode, identifiant, recopie }) {
        return { ...etat, mcMode: mode, mcIdentifiant: identifiant, mcConfigured: true, mcRecopie: recopie || null };
    },

    'SECOURS/CLOTURER'(etat, { horodatageCloture, evenement }) {
        return {
            ...etat,
            clotureInfo: { dateHeure: dateHeureFr(horodatageCloture), isoTimestamp: horodatageCloture },
            events: [...etat.events, evenement],
        };
    },

    'SECOURS/ROUVRIR'(etat) {
        return { ...etat, clotureInfo: null };
    },

    // Attribue un n° permanent aux sauveteurs actifs qui n'en ont pas (anciens dossiers)
    'SAUVETEURS/NUMEROTER_MANQUANTS'(etat) {
        const sansNumero = etat.activeSauveteurIds.filter(id => !etat.sauveteurPermanentNumbers[id]);
        if (sansNumero.length === 0) return etat;
        const sauveteurPermanentNumbers = { ...etat.sauveteurPermanentNumbers };
        let n = etat.nextPermanentNumber;
        sansNumero.forEach(id => { sauveteurPermanentNumbers[id] = n++; });
        return { ...etat, sauveteurPermanentNumbers, nextPermanentNumber: n };
    },

};

// Version utilisée par l'écran d'un poste : une action renvoyée par le serveur a déjà été acceptée
// et s'applique sans erreur ; par sécurité, une erreur imprévue laisse l'écran intact.
// Secours clôturé : plus aucune saisie, sauf « Réouvrir » et ce qui n'est pas une saisie (chargement,
// remise à zéro de maintenance, réglage de la main courante à l'ouverture, réglage du partage,
// numérotation automatique). Vérifié par le serveur à chaque action reçue (moteur.appliquer) et par
// le poste avant l'envoi ; pas dans reducteurDonnees, qui sert aussi à relire les anciens journaux.
const ACTIONS_APRES_CLOTURE = ['SECOURS/ROUVRIR', 'DOSSIER/CHARGER', 'DOSSIER/REINITIALISER', 'SECOURS/CONFIGURER_MC',
    'SECOURS/REGLER_PARTAGE', 'SAUVETEURS/NUMEROTER_MANQUANTS'];
const MESSAGE_SECOURS_CLOTURE = 'Secours clôturé : plus aucune saisie possible. Cliquez sur « Réouvrir » (en haut, à côté de « 🔒 CLÔTURÉ ») pour modifier.';
const actionBloqueeParCloture = (etat, action) => !!(etat && etat.clotureInfo) && !!action && !ACTIONS_APRES_CLOTURE.includes(action.type);

// Heure à laquelle les durées sont calculées : l'heure de clôture une fois le secours clôturé
// (les calculs s'arrêtent), sinon l'heure actuelle
const heureDeCalcul = (clotureInfo) => {
    const t = clotureInfo && clotureInfo.isoTimestamp ? new Date(clotureInfo.isoTimestamp) : null;
    return t && !isNaN(t) ? t : new Date();
};

const reducteurDonneesPoste = (etat, action) => {
    try { return reducteurDonnees(etat, action); }
    catch (e) { console.error('[donnees] action non appliquée sur ce poste :', action && action.type, e.message); return etat; }
};

const reducteurDonnees = (etat, action) => {
    const traiter = ACTIONS_DONNEES[action.type];
    if (!traiter) throw new Error(`Action inconnue : ${action.type}`);
    // Numéros des nouvelles lignes de main courante attribués ici (voir NUMERO_AUTO)
    return numeroterLignes(traiter(etat, action));
};

// ============================================
// PRÉPARATION DES ACTIONS (côté poste)
// ============================================
// Fonctions appelées par les écrans : elles ajoutent à l'action ce qui ne peut pas être
// calculé par la fonction pure (heure, identifiant) puis l'envoient au serveur.
// En réseau, c'est ici que l'action partira vers le serveur.
const creerActionsDonnees = (dispatch) => {
    // Une ligne de main courante : heure et identifiant (le numéro est attribué à l'application de l'action)
    const ligneMC = () => ({ horodatage: new Date().toISOString(), idEvenement: nouvelId() });
    return {
        // Sauveteurs
        ajouterSauveteurListe: (sauveteur) => dispatch({ type: 'SAUVETEURS/LISTE_AJOUTER', sauveteur }),
        modifierSauveteurListe: (id, champs) => dispatch({ type: 'SAUVETEURS/LISTE_MODIFIER', id, ...champs }),
        supprimerSauveteurListe: (id) => dispatch({ type: 'SAUVETEURS/LISTE_SUPPRIMER', id }),
        supprimerSauveteursInactifs: () => dispatch({ type: 'SAUVETEURS/LISTE_SUPPRIMER_INACTIFS' }),
        importerSauveteursListe: (sauveteurs) => dispatch({ type: 'SAUVETEURS/LISTE_IMPORTER', sauveteurs }),
        remplacerSauveteursListe: (sauveteurs) => dispatch({ type: 'SAUVETEURS/LISTE_REMPLACER', sauveteurs }),
        arriveeSauveteurs: (ids, activites = {}) => dispatch({ type: 'SAUVETEURS/ARRIVEE', ids, activites, ...ligneMC() }),
        departSauveteurs: (ids) => dispatch({ type: 'SAUVETEURS/DEPART', ids, ...ligneMC() }),
        numeroterSauveteursManquants: () => dispatch({ type: 'SAUVETEURS/NUMEROTER_MANQUANTS' }),
        // Points phones
        ajouterPointPhone: (lettre, nom, typePP, ordreSaisi) => dispatch({ type: 'POINTS_PHONE/AJOUTER', lettre, nom, typePP, ordreSaisi }),
        supprimerPointPhone: (lettre) => dispatch({ type: 'POINTS_PHONE/SUPPRIMER', lettre }),
        modifierPointPhone: (ancienneLettre, lettre, nom, typePP) => dispatch({ type: 'POINTS_PHONE/MODIFIER', ancienneLettre, lettre, nom, typePP }),
        // options.sansLigneMC : la ligne de main courante est écrite par le formulaire de la main courante
        demonterPointPhone: (lettre, demonte, equipe, options = {}) => {
            const lm = ligneMC();
            return dispatch({ type: 'POINTS_PHONE/DEMONTER', lettre, demonte: !!demonte, equipe: equipe || '', ...(options.sansLigneMC ? { horodatage: lm.horodatage } : lm) });
        },
        changerOrdrePointPhone: (lettre, ordre) => dispatch({ type: 'POINTS_PHONE/CHANGER_ORDRE', lettre, ordre }),
        viderPointsPhone: () => dispatch({ type: 'POINTS_PHONE/VIDER' }),
        // Topographies (l'ajout passe par le serveur, qui enregistre l'image : voir Topo.jsx)
        renommerTopo: (id, nom) => dispatch({ type: 'TOPOS/RENOMMER', id, nom }),
        supprimerTopo: (id) => dispatch({ type: 'TOPOS/SUPPRIMER', id }),
        placerPointPhoneTopo: (id, lettre, x, y) => dispatch({ type: 'TOPOS/PLACER_POINT_PHONE', id, lettre, x, y }),
        // options.sansLigneMC : la ligne de main courante est déjà écrite par l'écran (civière créée depuis la main courante)
        ajouterRepereTopo: (id, type, nom, x, y, plus = {}, options = {}) => {
            const lm = ligneMC();
            return dispatch({ type: 'TOPOS/AJOUTER_REPERE', id, repere: { ...plus, id: nouvelId(), type, nom, x, y }, heure: lm.horodatage, ...(options.sansLigneMC ? {} : lm) });
        },
        // options.sansLigneMC : la ligne de main courante est déjà écrite par l'écran (formulaire de la main courante)
        modifierRepereTopo: (id, idRepere, champs, options = {}) => {
            const lm = ligneMC();
            return dispatch({ type: 'TOPOS/MODIFIER_REPERE', id, idRepere, champs, heure: lm.horodatage, ...(options.sansLigneMC ? {} : lm), ...(options.lieu ? { lieu: options.lieu } : {}) });
        },
        supprimerRepereTopo: (id, idRepere) => dispatch({ type: 'TOPOS/SUPPRIMER_REPERE', id, idRepere }),
        // Main courante (lignes construites par les écrans : identifiant, numéro et heure compris)
        ajouterLigneMC: (evenement) => dispatch({ type: 'MC/AJOUTER', evenement }),
        recopierLigneMC: (evenement) => dispatch({ type: 'MC/RECOPIER', evenement }),
        ajouterLignesMC: (evenements) => dispatch({ type: 'MC/AJOUTER_PLUSIEURS', evenements }),
        modifierLigneMC: (id, champs, par) => dispatch({ type: 'MC/MODIFIER', id, champs, par, horodatage: new Date().toISOString() }),
        insererLigneMC: (evenement, idReference, avant) => dispatch({ type: 'MC/INSERER', evenement, idReference, avant }),
        validerRappel: (id, evenementValidation) => dispatch({ type: 'MC/VALIDER_RAPPEL', id, evenementValidation }),
        reporterRappel: (id, dateRappel, heureRappel) => dispatch({ type: 'MC/REPORTER_RAPPEL', id, dateRappel, heureRappel }),
        ajouterPresentsPointPhone: (id, mention) => dispatch({ type: 'MC/AJOUTER_PRESENTS_POINT_PHONE', id, mention }),
        importerMCSecondaire: (evenements) => dispatch({ type: 'MC/IMPORTER_SECONDAIRE', evenements }),
        importerEvenements: (evenements) => dispatch({ type: 'MC/IMPORTER_EVENEMENTS', evenements }),
        affecterPlanningDepuisMC: (evenement, ids, activite, slot) => dispatch({ type: 'PLANNING/AFFECTER_DEPUIS_MC', evenement, ids, activite, slot }),
        // Planning
        affecterPlanning: (cellules, activite, evenement) => dispatch({ type: 'PLANNING/AFFECTER', cellules, activite, evenement }),
        recopierPlanning: (copies) => dispatch({ type: 'PLANNING/RECOPIER', copies }),
        comblerCreneaux: (remplissages) => dispatch({ type: 'PLANNING/COMBLER_CRENEAUX', remplissages }),
        reglerDebutPlanning: (startHour) => dispatch({ type: 'PLANNING/REGLER_DEBUT', startHour }),
        reglerDureePlanning: (totalDays) => dispatch({ type: 'PLANNING/REGLER_DUREE', totalDays }),
        // Équipes (lignes de main courante construites par l'écran des équipes)
        creerEquipe: (equipe, horodatage, evenements) => dispatch({ type: 'EQUIPES/CREER', equipe, horodatage, evenements }),
        modifierEquipe: (id, champs, ancienneMission, evenement) => dispatch({ type: 'EQUIPES/MODIFIER', id, champs, ancienneMission, horodatage: new Date().toISOString(), evenement }),
        dissoudreEquipe: (id, horodatage, evenement) => dispatch({ type: 'EQUIPES/DISSOUDRE', id, horodatage, evenement }),
        reactiverEquipe: (id, horodatage, evenement) => dispatch({ type: 'EQUIPES/REACTIVER', id, horodatage, evenement }),
        ajouterMembresEquipe: (id, membres, horodatage, evenement, evenementsDissolution = []) => dispatch({ type: 'EQUIPES/AJOUTER_MEMBRES', id, membres, horodatage, evenement, evenementsDissolution }),
        libererMembre: (idEquipe, idMembre, horodatage, evenement, evenementDissolution = null) => dispatch({ type: 'EQUIPES/LIBERER_MEMBRE', idEquipe, idMembre, horodatage, evenement, evenementDissolution }),
        deplacerMembre: (idOrigine, idDestination, idMembre, horodatage, evenement, evenementDissolution = null) => dispatch({ type: 'EQUIPES/DEPLACER_MEMBRE', idOrigine, idDestination, idMembre, horodatage, evenement, evenementDissolution }),
        reordonnerMembres: (id, membres, changementChef, horodatage, evenement) => dispatch({ type: 'EQUIPES/REORDONNER_MEMBRES', id, membres, changementChef, horodatage, evenement }),
        scinderEquipe: (idSource, nouvelleEquipe, evenements) => dispatch({ type: 'EQUIPES/SCINDER', idSource, nouvelleEquipe, evenements }),
        // Recherche en cavité labyrinthique (tableau SSF 035)
        ajouterRecherche: (ligne) => dispatch({ type: 'RECHERCHES/AJOUTER', ligne: { ...ligne, id: ligne.id || nouvelId() } }),
        modifierRecherche: (id, champs) => dispatch({ type: 'RECHERCHES/MODIFIER', id, champs }),
        supprimerRecherche: (id) => dispatch({ type: 'RECHERCHES/SUPPRIMER', id }),
        // Dossier (les lignes de main courante chargées reçoivent des identifiants uniques)
        chargerDossier: (valeurs) => dispatch({ type: 'DOSSIER/CHARGER', valeurs: valeurs.events ? { ...valeurs, events: garantirIdsUniques(valeurs.events) } : valeurs }),
        reinitialiserDossier: (valeurs) => dispatch({ type: 'DOSSIER/REINITIALISER', valeurs }),
        // Secours
        definirInfosSecours: (missionInfo) => dispatch({ type: 'SECOURS/DEFINIR_INFOS', missionInfo }),
        reglerPartagePartenaires: (categories) => dispatch({ type: 'SECOURS/REGLER_PARTAGE', categories }),
        reglerPartageTopo: (topo) => dispatch({ type: 'SECOURS/REGLER_PARTAGE', topo: !!topo }),
        configurerMC: (mode, identifiant, recopie = null) => dispatch({ type: 'SECOURS/CONFIGURER_MC', mode, identifiant, recopie }),
        cloturerSecours: (horodatageCloture, evenement) => dispatch({ type: 'SECOURS/CLOTURER', horodatageCloture, evenement }),
        rouvrirSecours: () => dispatch({ type: 'SECOURS/ROUVRIR' }),
        // Secrétaires
        ajouterSecretaire: (nom) => dispatch({ type: 'SECRETAIRES/AJOUTER', nom }),
        supprimerSecretaire: (nom) => dispatch({ type: 'SECRETAIRES/SUPPRIMER', nom }),
    };
};
