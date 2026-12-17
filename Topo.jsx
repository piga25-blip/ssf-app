// ============================================
// ONGLET 🗺️ TOPO : équipes sous terre sur la topographie (demande du 02/12/2026)
// ============================================
// - Une ou plusieurs topos par secours (plan, coupe…), images PNG ou JPG envoyées au serveur
//   (message « ajouterTopo »), affichées aussi sur les tablettes (consultation seule).
// - Le poste principal place les points phone sur chaque topo (clic sur l'image).
// - Chaque équipe est située au dernier point phone d'où elle a appelé (lignes de main courante
//   avec une équipe et un point phone), comme l'onglet Progression ; plusieurs équipes au même
//   point sont empilées à côté du point phone (au-delà de 3 : une seule pastille « N équipes »).
// - Clic sur une équipe ou un point phone : petite fenêtre d'explication ; trajet de l'équipe.
// - Deux topos côte à côte (plan et coupe), chacune avec son zoom : équipes et trajet sur les deux.
// - Repères (victime, civière, point chaud…) : posés sur une topo, placés aussi sur les autres si besoin ;
//   comme les points phone, ils se placent sur chaque topo (boutons du panneau Repères).
// Les durées s'arrêtent à l'heure de clôture (heureDeCalcul, donnees.js).
// - Aussi affiché sur les postes partenaires (partenaire.html) si le poste principal partage l'onglet
//   Topo : équipes sans les noms des sauveteurs (nbMembres), consultation seule.

const TOPO_COULEURS_EQUIPES = ['#2563eb', '#dc2626', '#059669', '#d97706', '#7c3aed', '#db2777', '#0891b2', '#65a30d',
    '#ea580c', '#4f46e5', '#0d9488', '#be123c', '#0284c7', '#a16207', '#9333ea'];

// Types de point phone : couleur et libellé (mêmes types que la gestion des points phone)
const TOPO_TYPES_PP = {
    PC: { couleur: '#111827', libelle: 'Poste de commandement' },
    entree: { couleur: '#1d4ed8', libelle: 'Entrée de la cavité' },
    sortie: { couleur: '#7c3aed', libelle: 'Sortie de la cavité' },
    souterre: { couleur: '#92400e', libelle: 'Sous terre' },
    surface: { couleur: '#15803d', libelle: 'Surface' },
    horssite: { couleur: '#4b5563', libelle: 'Hors site' },
    autre: { couleur: '#6b7280', libelle: 'Point phone' },
};

// Repères posés sur une topo (demande du 03/12/2026) : mêmes types que TYPES_REPERES (donnees.js).
// Émojis Emoji 0.6 (visibles sur toutes les versions de Windows).
const TOPO_TYPES_REPERES = {
    victime: { couleur: '#dc2626', icone: '🆘', libelle: 'Victime' },
    civiere: { couleur: '#7f1d1d', icone: '🛏️', libelle: 'Civière' },
    pointchaud: { couleur: '#ea580c', icone: '🔥', libelle: 'Point chaud' },
    tente: { couleur: '#0f766e', icone: '⛺', libelle: 'Tente, bivouac' },
    materiel: { couleur: '#2563eb', icone: '📦', libelle: 'Dépôt de matériel' },
    desobstruction: { couleur: '#78350f', icone: '⛏️', libelle: 'Désobstruction' },
    plongee: { couleur: '#0369a1', icone: '🌊', libelle: 'Plongée (siphon)' },
    ventilation: { couleur: '#0e7490', icone: '💨', libelle: "Ventilation (courant d'air)" },
    danger: { couleur: '#ca8a04', icone: '⚠️', libelle: 'Danger (crue, éboulement…)' },
    autre: { couleur: '#6b7280', icone: '📌', libelle: 'Autre repère' },
};
// Type personnalisé (ajouté par le gestionnaire) : le repère porte son icône et son libellé
const TOPO_COULEUR_PERSO = '#4b5563';
// Civière : verte quand elle est vide, rouge avec la victime (demande du 03/12/2026)
const TOPO_CIVIERE_VIDE = '#15803d', TOPO_CIVIERE_VICTIME = '#dc2626';
const topoTypeRepere = (r) => (r && r.type === 'perso')
    ? { couleur: TOPO_COULEUR_PERSO, icone: r.icone || '📌', libelle: r.libelle || 'Repère' }
    : (r && r.type === 'civiere')
        ? { ...TOPO_TYPES_REPERES.civiere, couleur: r.avecVictime ? TOPO_CIVIERE_VICTIME : TOPO_CIVIERE_VIDE, libelle: r.avecVictime ? 'Civière avec la victime' : 'Civière vide' }
        : TOPO_TYPES_REPERES[r && r.type] || TOPO_TYPES_REPERES.autre;
// Icônes proposées pour un nouveau type (Emoji 11 au plus : visibles sur toutes les versions de Windows)
const TOPO_ICONES_PERSO = ['📡', '☎️', '🔦', '💡', '🔋', '🧗', '⚓', '🔗', '🕳️', '💧', '🌡️', '🦇', '🧰', '🧯', '🎒', '🧭',
    '🧪', '🧱', '🚧', '⛔', '🛑', '🔒', '⛑️', '🏥', '🍲', '☕', '🚾', '⏳', '🔊', '📷', '🚩', '📍', '⭐', '🔴', '🔵'];
// Valeur de la liste déroulante : type prédéfini, « perso:<n° dans la liste> » ou « __nouveau »
const topoCleType = (r, typesPerso) => r.type !== 'perso' ? r.type
    : 'perso:' + Math.max(0, typesPerso.findIndex(t => t.icone === r.icone && t.libelle === r.libelle));
const topoChampsType = (cle, typesPerso) => {
    if (!String(cle).startsWith('perso:')) return { type: cle };
    const t = typesPerso[Number(String(cle).slice(6))] || {};
    return { type: 'perso', icone: t.icone, libelle: t.libelle };
};
const topoNomRepere = (r) => (r && r.nom) || topoTypeRepere(r).libelle;
// ===== Civière confiée à une équipe depuis la main courante ou la création d'équipe =====
// Civières du secours, toutes topos confondues
const civieresDuSecours = (topos) => (topos || []).flatMap(t => (t.reperes || []).filter(r => r.type === 'civiere').map(r => ({ idTopo: t.id, topo: t, r })));
const libelleCiviere = (c) => `${c.r.nom || 'Civière'} — ${c.r.equipe ? 'portée par ' + c.r.equipe : 'posée'}${c.r.avecVictime ? ', avec la victime' : ', vide'}`;
const TEXTES_CHOIX_CIVIERE = { prend: 'Prend la civière', victime: 'Victime installée dans la civière', pose: 'Pose la civière' };
// Le texte parle de la civière ou du transport de la victime : les champs de la civière s'affichent
// (titre et ordre de mission d'une équipe, texte d'une ligne de main courante — demande du 04/12/2026)
const MOTS_CIVIERE = ['civiere', 'brancard', 'victime', 'blesse', 'evac', 'asv', 'portage'];
const sansAccents = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const parleDeCiviere = (texte) => { const t = sansAccents(texte); return MOTS_CIVIERE.some(m => t.includes(m)); };
const TYPES_MISSION_CIVIERE = ['ASV', 'Brancardage'];
// Nouvelle civière (id '__nouvelle' dans le choix) : placée sur la première topo, au point phone donné,
// sinon au premier point phone placé, sinon au centre
const ID_NOUVELLE_CIVIERE = '__nouvelle';
const creerCiviere = (actions, topos, equipe, avecVictime, lettre, options = {}) => {
    const topo = (topos || [])[0];
    if (!topo) return false;
    const positions = topo.positions || {};
    const pos = (lettre && positions[lettre]) || Object.values(positions).find(p => p && p.x >= 0) || { x: 0.5, y: 0.5 };
    return actions.ajouterRepereTopo(topo.id, 'civiere', '', pos.x, pos.y, { equipe: equipe || '', avecVictime: !!avecVictime }, options);
};
// Équipes qui passent en Brancardage sans la victime dans leur civière (alerte du 04/12/2026) :
// texte de l'alerte, ou '' (pas d'alerte quand aucune civière n'est suivie sur la topo)
const alerteBrancardageSansVictime = (civieres, nomsEquipes) => {
    if (!(civieres || []).length) return '';
    const pbs = [...new Set((nomsEquipes || []).filter(Boolean))].map(eq => {
        const c = civiereDeLEquipe(civieres, eq, Date.now() + 1000);
        return !c ? `${eq} ne porte pas de civière` : !c.avecVictime ? `la civière portée par ${eq} est vide` : null;
    }).filter(Boolean);
    return pbs.length ? `⚠️ Brancardage sans la victime : ${pbs.join(' ; ')}.` : '';
};
// choix : 'prend' | 'victime' | 'pose' ; lettre : point phone où la civière est posée (sa place sur la topo)
// c absent (nouvelle civière) : elle est créée sur la première topo (topos dans options)
const appliquerChoixCiviere = (actions, c, choix, equipe, lettre, options = {}) => {
    const champs = choix === 'prend' ? { equipe } : choix === 'victime' ? { equipe, avecVictime: true } : choix === 'pose' ? { equipe: '' } : null;
    if (!champs) return;
    if (!c) { if (options.topos) creerCiviere(actions, options.topos, champs.equipe, champs.avecVictime, lettre, options); return; }
    const pos = choix === 'pose' && lettre && (c.topo.positions || {})[lettre];
    if (pos) { champs.x = pos.x; champs.y = pos.y; champs.lettrePose = lettre; }
    actions.modifierRepereTopo(c.idTopo, c.r.id, champs, options);
};
// Point phone « B – Galerie des Bocons » pour la ligne de main courante d'une civière posée
const lieuPointPhone = (pointsPhone, lettre) => {
    if (!lettre) return '';
    const pp = (pointsPhone || []).find(p => (typeof p === 'object' && p ? p.lettre : String(p).split(' - ')[0].trim()) === lettre);
    const nom = pp && typeof pp === 'object' ? pp.nom : '';
    return `point phone ${lettre}${nom ? ' – ' + nom : ''}`;
};
// Civière portée par une équipe à une heure donnée (ms) : { r } ou null (historique des porteurs)
const civiereDeLEquipe = (civieres, equipe, ts) => {
    if (!equipe) return null;
    for (const c of civieres) {
        const r = c.r || c;
        const avant = (r.porteurs || []).filter(p => (Date.parse(p.depuis) || 0) <= ts);
        const der = avant[avant.length - 1];
        if (der && der.equipe === equipe) return { r, avecVictime: !!der.avecVictime };
    }
    return null;
};
// Dernière activité connue d'un sauveteur au créneau slot (la case, sinon la dernière remplie avant)
const activiteAuCreneau = (ligne, slot) => {
    if (!ligne) return null;
    for (let s = Math.min(slot, ligne.length - 1); s >= 0; s--) { const v = ligne[s]; if (v && v !== 'nondef' && v !== 'effacer') return v; }
    return null;
};
// Victime dans la civière : l'équipe qui la porte passe en « Brancardage » au quart d'heure actuel
// (ligne de main courante seulement si l'activité change)
const passerEnBrancardage = (actions, equipe, planning, startHour, totalDays) => {
    if (!equipe || !(equipe.members || []).length || typeof indexCreneau !== 'function') return;
    const maintenant = new Date().toISOString();
    const slot = indexCreneau({ startHour }, maintenant);
    if (slot < 0 || slot >= getTotalSlots(totalDays, startHour)) return;
    const ids = equipe.members.filter(id => (planning || {})[id]);
    if (!ids.length || ids.every(id => activiteAuCreneau(planning[id], slot) === 'brancardage')) return;
    actions.affecterPlanningDepuisMC({ id: nouvelId(), isoTimestamp: maintenant, secretaire: 'Système', dateHeure: new Date(maintenant).toLocaleString('fr-FR'),
        messageImportant: false, categorie: 'planning', evenement: `📋 Planning — Activité "Brancardage" affectée à : Toute l'équipe (${equipe.name})`,
        numero: NUMERO_AUTO, equipe: equipe.name, fait: false }, ids, 'brancardage', slot);
};

// Choix de la civière : ce que fait l'équipe, et laquelle s'il y en a plusieurs.
// valeur : { choix, id } ; choixPossibles : liste des choix proposés
// peutCreer : « ➕ Nouvelle civière » proposée (seule possibilité quand aucune n'est encore sur la topo)
const ChoixCiviere = ({ civieres, equipe, valeur, setValeur, choixPossibles = ['prend', 'victime', 'pose'], className = '', peutCreer = false }) => {
    if (!civieres.length && !peutCreer) return null;
    const idParDefaut = (civieres.find(c => equipe && c.r.equipe === equipe) || civieres[0] || { r: { id: ID_NOUVELLE_CIVIERE } }).r.id;
    const id = civieres.some(c => c.r.id === valeur.id) || (peutCreer && valeur.id === ID_NOUVELLE_CIVIERE) ? valeur.id : idParDefaut;
    if (!civieres.length) choixPossibles = choixPossibles.filter(k => k !== 'pose');
    const choix = id === ID_NOUVELLE_CIVIERE ? choixPossibles.filter(k => k !== 'pose') : choixPossibles;
    return (
        <div data-choix-civiere className={className} style={{ display: 'flex', gap: 4 }}>
            <select data-action-civiere value={valeur.choix || ''} onChange={(ev) => setValeur({ choix: ev.target.value, id })}
                className="w-full px-2 py-2 border rounded text-sm" style={{ background: valeur.choix ? '#fef2f2' : undefined, fontWeight: valeur.choix ? 700 : 400 }}>
                <option value="">🛏️ Civière : —</option>
                {choix.map(k => <option key={k} value={k}>🛏️ {TEXTES_CHOIX_CIVIERE[k]}</option>)}
            </select>
            {(civieres.length > 1 || peutCreer) && (
                <select data-quelle-civiere value={id} onChange={(ev) => setValeur({ ...valeur, id: ev.target.value, choix: ev.target.value === ID_NOUVELLE_CIVIERE && valeur.choix === 'pose' ? '' : valeur.choix })} className="px-2 py-2 border rounded text-sm" style={{ maxWidth: 170 }}>
                    {civieres.map(c => <option key={c.r.id} value={c.r.id}>{libelleCiviere(c)}</option>)}
                    {peutCreer && <option value={ID_NOUVELLE_CIVIERE}>➕ Nouvelle civière</option>}
                </select>
            )}
        </div>
    );
};

// Flèche du courant d'air (angle en degrés : 0 = vers la droite, 90 = vers le bas)
const TopoFlecheAir = ({ angle = 0, taille = 18, couleur = '#0e7490' }) => (
    <svg width={taille} height={taille} viewBox="0 0 20 20" style={{ transform: `rotate(${angle}deg)`, display: 'block' }}>
        <path d="M 2 10 L 14 10 M 9 4 L 16 10 L 9 16" stroke={couleur} strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
);
// Liste déroulante des types de repères, avec « ➕ Nouveau type… » (icône + nom, gardé pour les secours suivants)
const TopoChoixType = ({ valeur, choisir, typesPerso, ajouterTypePerso, champ }) => {
    const [nouveau, setNouveau] = useState(null);   // { icone, libelle }
    if (nouveau) {
        const valider = () => {
            if (!nouveau.libelle.trim() || nouveau.erreur) return;
            choisir(ajouterTypePerso(nouveau.icone, nouveau.libelle.trim()));
            setNouveau(null);
        };
        return (
            <div data-nouveau-type style={{ border: '1px dashed #9ca3af', borderRadius: 8, padding: 6, marginBottom: 6 }}>
                <p style={{ fontWeight: 700, fontSize: 12, marginBottom: 4 }}>Nouveau type de repère</p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 2, marginBottom: 6 }}>
                    {TOPO_ICONES_PERSO.map(ic => (
                        <button key={ic} data-icone-perso={ic} onClick={() => setNouveau({ ...nouveau, icone: ic, colle: '', erreur: null })}
                            style={{ width: 27, height: 27, fontSize: 15, borderRadius: 5, padding: 0, cursor: 'pointer',
                                border: `2px solid ${nouveau.icone === ic ? '#1e3a8a' : 'transparent'}`, background: nouveau.icone === ic ? '#dbeafe' : '#f3f4f6' }}>{ic}</button>
                    ))}
                </div>
                {/* Ou une icône collée (panneau Windows + . ou Emojipedia), vérifiée : Emoji 11 au plus */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                    <span style={{ fontSize: 12, whiteSpace: 'nowrap' }}>ou collez une icône :</span>
                    <input data-icone-collee value={nouveau.colle} placeholder="Windows + ." title="Icône prise dans le panneau Windows + . (touche Windows et point) ou sur emojipedia.org"
                        onChange={(ev) => {
                            const colle = ev.target.value;
                            if (!colle.trim()) { setNouveau({ ...nouveau, colle, erreur: null }); return; }
                            const v = typeof verifierIconeWindows === 'function' ? verifierIconeWindows(colle) : { ok: true, icone: colle.trim() };
                            setNouveau({ ...nouveau, colle, icone: v.ok ? v.icone : nouveau.icone, erreur: v.ok ? null : v.raison });
                        }}
                        style={{ ...champ, width: 70, fontSize: 16, textAlign: 'center', borderColor: nouveau.erreur ? '#dc2626' : '#d1d5db' }} />
                </div>
                {nouveau.erreur && <p data-erreur-icone style={{ color: '#b91c1c', fontWeight: 700, fontSize: 12, marginBottom: 4 }}>⛔ {nouveau.erreur}</p>}
                <input value={nouveau.libelle} placeholder="Nom du type (ex. : Relais radio)" onChange={(ev) => setNouveau({ ...nouveau, libelle: ev.target.value })}
                    onKeyDown={(ev) => { if (ev.key === 'Enter') valider(); if (ev.key === 'Escape') setNouveau(null); }} style={{ ...champ, width: '100%', marginBottom: 6 }} />
                <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                    <button onClick={() => setNouveau(null)} style={topoStyleBouton({ fontSize: 12 })}>Annuler</button>
                    <button onClick={valider} disabled={!nouveau.libelle.trim() || !!nouveau.erreur} style={topoStyleBouton({ fontSize: 12, background: '#1e3a8a', color: 'white', borderColor: '#1e3a8a', opacity: nouveau.libelle.trim() && !nouveau.erreur ? 1 : 0.5 })}>
                        {nouveau.icone} Ajouter à la liste</button>
                </div>
            </div>
        );
    }
    return (
        <select data-type-repere value={valeur} onChange={(ev) => ev.target.value === '__nouveau' ? setNouveau({ icone: TOPO_ICONES_PERSO[0], libelle: '', colle: '', erreur: null }) : choisir(ev.target.value)}
            title="Type de repère" style={{ ...champ, width: '100%', marginBottom: 6 }}>
            {Object.keys(TOPO_TYPES_REPERES).map(t => <option key={t} value={t}>{TOPO_TYPES_REPERES[t].icone} {TOPO_TYPES_REPERES[t].libelle}</option>)}
            {typesPerso.map((t, i) => <option key={'p' + i} value={'perso:' + i}>{t.icone} {t.libelle}</option>)}
            <option value="__nouveau">➕ Nouveau type…</option>
        </select>
    );
};

// Choix du sens du courant d'air : 8 directions autour d'un 💨
const TopoChoixSens = ({ angle, choisir }) => {
    const cases = [225, 270, 315, 180, null, 0, 135, 90, 45];
    return (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 28px)', gap: 3, justifyContent: 'center', margin: '4px 0 6px' }} title="Sens du courant d'air">
            {cases.map((a, i) => a === null
                ? <span key={i} style={{ textAlign: 'center', lineHeight: '28px' }}>💨</span>
                : <button key={i} data-sens-air={a} onClick={() => choisir(a)}
                    style={{ width: 28, height: 28, borderRadius: 6, border: `2px solid ${angle === a ? '#0e7490' : '#d1d5db'}`, background: angle === a ? '#cffafe' : 'white',
                        display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', padding: 0 }}>
                    <TopoFlecheAir angle={a} taille={16} />
                </button>)}
        </div>
    );
};

// Ancienneté du dernier appel d'une équipe : moins d'1 h, de 1 à 2 h, plus de 2 h
const TOPO_ETATS_APPEL = [
    { max: 60, couleur: '#16a34a', libelle: "dernier appel il y a moins d'1 h" },
    { max: 120, couleur: '#f59e0b', libelle: 'dernier appel il y a 1 à 2 h' },
    { max: Infinity, couleur: '#dc2626', libelle: 'dernier appel il y a plus de 2 h' },
];

const topoLettre = (pp) => typeof pp === 'object' && pp ? pp.lettre : (pp ? String(pp).split(' - ')[0].trim() : null);
const topoTypePP = (pp) => {
    if (topoLettre(pp) === 'PC') return 'PC';
    if (typeof pp !== 'object' || !pp) return 'autre';
    const t = pp.typePP || (pp.sousTerre ? 'souterre' : pp.estEntree ? 'entree' : '');
    return TOPO_TYPES_PP[t] ? t : 'autre';
};
const topoHorodatage = (e) => Date.parse(e && e.isoTimestamp) || 0;
const topoHeure = (ms) => ms ? new Date(ms).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '';
const topoDuree = (minutes) => {
    if (minutes < 1) return "à l'instant";
    const total = Math.round(minutes);
    if (total < 60) return `${total} min`;
    return `${Math.floor(total / 60)} h ${String(total % 60).padStart(2, '0')}`;
};
const topoEtatAppel = (minutes) => TOPO_ETATS_APPEL.find(e => minutes < e.max);
// « Équipe 2A » → « É2A » (pastille courte)
const topoNomCourt = (nom) => String(nom || '').replace(/^Équipe\s*/i, 'É');
const topoCouleurEquipe = (nom, index) => {
    const m = String(nom || '').match(/(\d+)/);
    const n = m ? parseInt(m[1], 10) - 1 : index;
    return TOPO_COULEURS_EQUIPES[((n % TOPO_COULEURS_EQUIPES.length) + TOPO_COULEURS_EQUIPES.length) % TOPO_COULEURS_EQUIPES.length];
};

// Nom de topo raccourci (boutons du panneau des points phone)
const topoNomBouton = (nom) => (String(nom || '').length > 11 ? String(nom).slice(0, 10) + '…' : String(nom || ''));
const topoStyleBouton = (style = {}) => ({ padding: '5px 10px', borderRadius: 6, fontWeight: 700, fontSize: 13, cursor: 'pointer', border: '1px solid #d1d5db', background: 'white', ...style });

// Zones de recherche en labyrinthe (SSF 035) : couleur du trait selon le résultat (donnees.js : RESULTATS_RECHERCHE)
const topoCouleurZoneRecherche = (z) => z.resultat && RESULTATS_RECHERCHE[z.resultat] ? RESULTATS_RECHERCHE[z.resultat].couleur : (z.retour ? '#9ca3af' : '#6b7280');
const topoLibelleZoneRecherche = (z) => z.resultat && RESULTATS_RECHERCHE[z.resultat] ? RESULTATS_RECHERCHE[z.resultat].libelle : (z.retour ? 'résultat non indiqué' : 'recherche en cours');

// ============================================
// UNE TOPO : image, zoom, points phone, équipes, fenêtre d'explication, trajet
// ============================================
let VueTopo = ({ topo, topos, choisirTopo, pps, ppDe, equipes, minutesDepuis, events, trajet, setTrajet,
    placement, placer, modifiable, actions, apresRetrait, civieres = [], typesPerso = [], ajouterTypePerso, brancardage,
    zonesRecherche = [], trace = null, ajouterPointTrace }) => {
    const [echelle, setEchelle] = useState(null);           // null : topo entière
    const [popup, setPopup] = useState(null);               // { type: 'equipe' | 'pp', cle }
    const [creation, setCreation] = useState(null);         // double-clic : { x, y, nature: 'pp' | 'repere', lettre, nom, type, typeRepere, nomRepere }
    const [modifRepere, setModifRepere] = useState(null);   // repère en cours de modification : { id, nom, type }
    const [deplace, setDeplace] = useState(null);           // repère glissé à la souris : { id, x, y }
    const glisseRepere = React.useRef(null);
    const [renommage, setRenommage] = useState(null);       // nom en cours de saisie
    const [tailleZone, setTailleZone] = useState({ l: 900, h: 600 });
    const zoneRef = React.useRef(null);
    const glisse = React.useRef(null);
    const enPlacement = !!placement && placement.idTopo === topo.id;
    // Tracé d'une zone de recherche (labyrinthe) en cours : chaque clic ajoute un point sur cette topo
    const enTrace = !!trace && (!trace.idTopo || trace.idTopo === topo.id);
    // Pendant un tracé ou un placement, les pastilles laissent passer les clics (sinon elles ouvrent leur fiche)
    const clicsSurLaTopo = enTrace || enPlacement;
    useEffect(() => { if (clicsSurLaTopo) { setPopup(null); setCreation(null); } }, [clicsSurLaTopo]);

    useEffect(() => { setEchelle(null); setPopup(null); setRenommage(null); setCreation(null); setModifRepere(null); }, [topo.id]);

    // Place disponible (suivie quand la fenêtre change de taille) : la topo s'affiche en entier
    useEffect(() => {
        const zone = zoneRef.current;
        if (!zone) return;
        const mesurer = () => setTailleZone({ l: Math.max(150, zone.clientWidth - 20), h: Math.max(150, zone.clientHeight - 20) });
        mesurer();
        if (!window.ResizeObserver) return;
        const obs = new ResizeObserver(mesurer);
        obs.observe(zone);
        return () => obs.disconnect();
    }, []);
    const e = echelle || Math.min(1.5, tailleZone.l / topo.largeur, tailleZone.h / topo.hauteur);
    const W = topo.largeur * e, H = topo.hauteur * e;
    const enPx = (pos) => ({ x: pos.x * W, y: pos.y * H });
    const positions = topo.positions || {};
    // Repères de toutes les topos (idTopo : celle où ils ont été posés), comme les points phone
    const reperes = React.useMemo(() => (topos && topos.length ? topos : [topo])
        .flatMap(t => (t.reperes || []).map(r => ({ ...r, idTopo: t.id }))), [topos, topo]);
    // Les civières (de toutes les topos) sont dessinées à part : portées, elles suivent leur équipe
    // La victime installée dans une civière n'est plus dessinée à part : la civière rouge la montre
    const victimeEnCiviere = civieres.some(c => c.avecVictime);
    const reperesFixes = reperes.filter(r => r.type !== 'civiere' && !(victimeEnCiviere && r.type === 'victime'));
    const repereDe = (id) => civieres.find(r => r.id === id) || reperes.find(r => r.id === id);

    // ===== Zoom (boutons, molette autour du curseur) et déplacement (glisser) =====
    const zoomer = (facteur, cx, cy) => {
        const zone = zoneRef.current;
        if (!zone) return;
        const nouvelle = Math.min(4, Math.max(0.1, e * facteur));
        const px = cx === undefined ? zone.clientWidth / 2 : cx, py = cy === undefined ? zone.clientHeight / 2 : cy;
        const ix = (zone.scrollLeft + px) / e, iy = (zone.scrollTop + py) / e;
        setEchelle(nouvelle);
        requestAnimationFrame(() => { zone.scrollLeft = ix * nouvelle - px; zone.scrollTop = iy * nouvelle - py; });
    };
    useEffect(() => {
        const zone = zoneRef.current;
        if (!zone) return;
        const molette = (ev) => {
            ev.preventDefault();
            const r = zone.getBoundingClientRect();
            zoomer(ev.deltaY < 0 ? 1.2 : 1 / 1.2, ev.clientX - r.left, ev.clientY - r.top);
        };
        zone.addEventListener('wheel', molette, { passive: false });
        return () => zone.removeEventListener('wheel', molette);
    });
    useEffect(() => {
        const echap = (ev) => { if (ev.key === 'Escape') { setPopup(null); setCreation(null); } };
        window.addEventListener('keydown', echap);
        return () => window.removeEventListener('keydown', echap);
    }, []);
    const appui = (ev) => {
        if (ev.button !== 0) return;
        const zone = zoneRef.current;
        glisse.current = { x: ev.clientX, y: ev.clientY, sl: zone.scrollLeft, st: zone.scrollTop, bouge: false };
    };
    const deplacement = (ev) => {
        const g = glisse.current;
        if (!g) return;
        const dx = ev.clientX - g.x, dy = ev.clientY - g.y;
        if (Math.abs(dx) + Math.abs(dy) > 4) g.bouge = true;
        if (g.bouge) { zoneRef.current.scrollLeft = g.sl - dx; zoneRef.current.scrollTop = g.st - dy; }
    };
    const relache = (ev) => {
        const g = glisse.current;
        glisse.current = null;
        if (!g || g.bouge) return;
        // Clic simple : placement du point phone choisi sur CETTE topo, sinon fermeture de la fenêtre
        if (enPlacement) {
            const r = ev.currentTarget.querySelector('[data-image-topo]').getBoundingClientRect();
            const x = (ev.clientX - r.left) / r.width, y = (ev.clientY - r.top) / r.height;
            if (x >= 0 && x <= 1 && y >= 0 && y <= 1) placer(x, y);
        } else if (enTrace) {
            const r = ev.currentTarget.querySelector('[data-image-topo]').getBoundingClientRect();
            const x = (ev.clientX - r.left) / r.width, y = (ev.clientY - r.top) / r.height;
            if (x >= 0 && x <= 1 && y >= 0 && y <= 1) ajouterPointTrace(topo.id, x, y);
        } else if (!ev.target.closest('[data-marqueur-topo]')) setPopup(null);
    };

    // ===== Nouveau point phone par double-clic sur la topo (poste principal) =====
    const LETTRES = Array.from({ length: 26 }, (_, i) => String.fromCharCode(65 + i));
    const lettresPrises = pps.map(p => p.lettre);
    const doubleClic = (ev) => {
        if (!modifiable || placement || trace || ev.target.closest('[data-marqueur-topo]')) return;
        const r = ev.currentTarget.querySelector('[data-image-topo]').getBoundingClientRect();
        const x = (ev.clientX - r.left) / r.width, y = (ev.clientY - r.top) / r.height;
        if (x < 0 || x > 1 || y < 0 || y > 1) return;
        setPopup(null);
        setCreation({ x, y, nature: 'pp', lettre: LETTRES.find(l => !lettresPrises.includes(l)) || '', nom: '', type: 'souterre', typeRepere: 'victime', nomRepere: '', angle: 0, equipe: '', erreur: null });
    };
    const creer = () => {
        const c = creation;
        if (c.nature === 'repere') {
            const { type, ...perso } = topoChampsType(c.typeRepere, typesPerso);
            const plus = type === 'ventilation' ? { angle: c.angle } : type === 'civiere' ? { equipe: c.equipe } : perso;
            if (actions.ajouterRepereTopo(topo.id, type, c.nomRepere.trim(), c.x, c.y, plus) === false) return;
            setCreation(null);
            return;
        }
        if (!c.lettre) { setCreation({ ...c, erreur: 'Choisissez une lettre.' }); return; }
        if (lettresPrises.includes(c.lettre)) { setCreation({ ...c, erreur: `Le point phone ${c.lettre} existe déjà.` }); return; }
        if (!c.nom.trim()) { setCreation({ ...c, erreur: 'Donnez un nom au point phone (ex. : Base du P40).' }); return; }
        // Création puis placement (le serveur applique les deux actions dans cet ordre)
        if (actions.ajouterPointPhone(c.lettre, c.nom.trim(), c.type, '') === false) return;
        actions.placerPointPhoneTopo(topo.id, c.lettre, c.x, c.y);
        setCreation(null);
    };
    const ficheCreation = () => {
        if (!creation) return null;
        const p = enPx(creation), estRepere = creation.nature === 'repere';
        const typeR = topoTypeRepere(topoChampsType(creation.typeRepere, typesPerso));
        const type = estRepere ? { couleur: typeR.couleur } : TOPO_TYPES_PP[creation.type];
        const gauche = (p.x + 300 > Math.max(W, tailleZone.l)) ? Math.max(0, p.x - 290) : p.x + 24;
        const champ = { border: '1px solid #d1d5db', borderRadius: 6, padding: '3px 6px', fontSize: 13 };
        return (
            <>
                <div style={{ position: 'absolute', left: p.x - 14, top: p.y - 14, width: 28, height: 28, borderRadius: '50%', background: type.couleur, opacity: 0.6,
                    border: '3px dashed white', boxShadow: `0 0 0 2px ${type.couleur}`, zIndex: 40, pointerEvents: 'none', color: 'white', fontWeight: 900,
                    display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{estRepere ? typeR.icone : creation.lettre}</div>
                <div data-marqueur-topo className="fiche-creation-pp" onMouseDown={(ev) => ev.stopPropagation()} onMouseUp={(ev) => ev.stopPropagation()} onDoubleClick={(ev) => ev.stopPropagation()}
                    style={{ position: 'absolute', left: gauche, top: Math.max(0, p.y + 20), zIndex: 50, width: 270, background: 'white', borderRadius: 10,
                        boxShadow: '0 8px 24px rgba(0,0,0,.35)', borderTop: `6px solid ${type.couleur}`, padding: '10px 12px', fontSize: 13, cursor: 'auto' }}>
                    <button onClick={() => setCreation(null)} title="Annuler" style={{ float: 'right', fontSize: 18, lineHeight: '18px', color: '#6b7280', cursor: 'pointer' }}>×</button>
                    <div style={{ display: 'flex', gap: 4, marginBottom: 8, marginRight: 22 }}>
                        {[['pp', '📞 Point phone'], ['repere', '📌 Repère']].map(([n, l]) => (
                            <button key={n} onClick={() => setCreation({ ...creation, nature: n, erreur: null })}
                                style={topoStyleBouton({ fontSize: 12, padding: '3px 8px', flex: 1, ...(creation.nature === n ? { background: '#1e3a8a', color: 'white', borderColor: '#1e3a8a' } : {}) })}>{l}</button>
                        ))}
                    </div>
                    {estRepere ? (
                        <>
                            <TopoChoixType valeur={creation.typeRepere} choisir={(v) => setCreation(c => ({ ...c, typeRepere: v }))} typesPerso={typesPerso} ajouterTypePerso={ajouterTypePerso} champ={champ} />
                            <input value={creation.nomRepere} autoFocus placeholder={creation.typeRepere === 'victime' ? 'Précision (facultatif, ex. : au pied du P40)' : 'Nom (facultatif, ex. : Point chaud n° 1)'}
                                onChange={(ev) => setCreation({ ...creation, nomRepere: ev.target.value })}
                                onKeyDown={(ev) => { if (ev.key === 'Enter') creer(); }} style={{ ...champ, width: '100%', marginBottom: 6 }} />
                            {creation.typeRepere === 'victime' && <p style={{ fontSize: 11, color: '#6b7280', marginBottom: 6 }}>Les partenaires voient « Victime », sans cette précision.</p>}
                            {creation.typeRepere === 'ventilation' && <TopoChoixSens angle={creation.angle} choisir={(a) => setCreation({ ...creation, angle: a })} />}
                            {creation.typeRepere === 'civiere' && (
                                <select value={creation.equipe} onChange={(ev) => setCreation({ ...creation, equipe: ev.target.value })} title="Équipe qui porte la civière" style={{ ...champ, width: '100%', marginBottom: 6 }}>
                                    <option value="">Posée ici (aucune équipe)</option>
                                    {equipes.map(eq => <option key={eq.nom} value={eq.nom}>Portée par {eq.nom}</option>)}
                                </select>
                            )}
                        </>
                    ) : (<>
                    <div style={{ display: 'flex', gap: 6, marginBottom: 6 }}>
                        <select value={creation.lettre} onChange={(ev) => setCreation({ ...creation, lettre: ev.target.value, erreur: null })} title="Lettre" style={{ ...champ, fontWeight: 800 }}>
                            {LETTRES.map(l => <option key={l} value={l} disabled={lettresPrises.includes(l)}>{lettresPrises.includes(l) ? `${l} (prise)` : l}</option>)}
                        </select>
                        <input value={creation.nom} autoFocus placeholder="Nom (ex. : Base du P40)" onChange={(ev) => setCreation({ ...creation, nom: ev.target.value, erreur: null })}
                            onKeyDown={(ev) => { if (ev.key === 'Enter') creer(); }} style={{ ...champ, flex: 1, minWidth: 0 }} />
                    </div>
                    <select value={creation.type} onChange={(ev) => setCreation({ ...creation, type: ev.target.value })} title="Type de lieu" style={{ ...champ, width: '100%', marginBottom: 6 }}>
                        {['souterre', 'entree', 'sortie', 'surface', 'horssite'].map(t => <option key={t} value={t}>{TOPO_TYPES_PP[t].libelle}</option>)}
                    </select>
                    </>)}
                    {creation.erreur && <p style={{ color: '#b91c1c', fontWeight: 700, marginBottom: 6 }}>{creation.erreur}</p>}
                    <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                        <button onClick={() => setCreation(null)} style={topoStyleBouton({ fontSize: 12 })}>Annuler</button>
                        <button onClick={creer} style={topoStyleBouton({ fontSize: 12, background: '#15803d', color: 'white', borderColor: '#15803d' })}>{estRepere ? '✓ Poser le repère' : '✓ Créer et placer'}</button>
                    </div>
                </div>
            </>
        );
    };

    // ===== Marqueurs =====
    const equipesAuPoint = (lettre) => equipes.filter(eq => eq.dernier && eq.dernier.lettre === lettre).sort((a, b) => b.dernier.ts - a.dernier.ts);
    const ouvrir = (type, cle) => setPopup(p => (p && p.type === type && p.cle === cle) ? null : { type, cle });

    const pastilleEquipe = (eq) => {
        const min = minutesDepuis(eq);
        const etat = topoEtatAppel(min);
        return (
            <button key={eq.nom} data-marqueur-topo onClick={(ev) => { ev.stopPropagation(); ouvrir('equipe', eq.nom); }}
                title={`${eq.nom} — ${etat.libelle} (${topoDuree(min)})`}
                style={{ display: 'flex', alignItems: 'center', gap: 4, background: eq.couleur, color: 'white', fontWeight: 800, fontSize: 12,
                    padding: '2px 7px 2px 5px', borderRadius: 999, border: `3px solid ${etat.couleur}`, boxShadow: '0 1px 3px rgba(0,0,0,.45)',
                    whiteSpace: 'nowrap', cursor: 'pointer', lineHeight: '16px' }}>
                <span style={{ fontSize: 13 }}>👥</span>{topoNomCourt(eq.nom)}{civieres.some(c => c.equipe === eq.nom) && <span title="Porte la civière">🛏️</span>}
                <span style={{ fontWeight: 600, fontSize: 10, background: 'rgba(0,0,0,.25)', borderRadius: 999, padding: '0 5px' }}>{topoDuree(min)}</span>
            </button>
        );
    };

    const marqueurPP = (lettre) => {
        const { x, y } = enPx(positions[lettre]);
        const pp = ppDe(lettre);
        const type = TOPO_TYPES_PP[pp.type];
        const presentes = equipesAuPoint(lettre);
        const actif = popup && popup.type === 'pp' && popup.cle === lettre;
        const couleurPP = pp.demonte ? '#9ca3af' : type.couleur;
        return (
            <div key={'pp-' + lettre} style={{ position: 'absolute', left: x, top: y, zIndex: actif ? 30 : 10 }}>
                <button data-marqueur-topo data-pp-topo={lettre} data-pp-demonte-topo={pp.demonte ? lettre : undefined} onClick={(ev) => { ev.stopPropagation(); ouvrir('pp', lettre); }}
                    title={`Point phone ${lettre}${pp.nom ? ' – ' + pp.nom : ''} (${type.libelle})${pp.demonte ? ' — démonté' + (pp.demonte.heure ? ' à ' + topoHeure(Date.parse(pp.demonte.heure)) : '') : ''}`}
                    style={{ position: 'absolute', left: -17, top: -17, width: 34, height: 34, borderRadius: '50%', background: couleurPP, color: 'white',
                        border: '3px solid white', boxShadow: `0 0 0 2px ${couleurPP}, 0 2px 5px rgba(0,0,0,.5)`, fontWeight: 900,
                        fontSize: lettre.length > 2 ? 10 : 14, cursor: 'pointer', padding: 0, opacity: pp.demonte ? 0.8 : 1,
                        textDecoration: pp.demonte ? 'line-through' : 'none' }}>
                    {lettre}
                    <span style={{ position: 'absolute', right: -9, top: -9, fontSize: 12, background: 'white', borderRadius: '50%', width: 18, height: 18,
                        lineHeight: '18px', textAlign: 'center', boxShadow: '0 1px 2px rgba(0,0,0,.4)' }}>{pp.demonte ? '📵' : '📞'}</span>
                </button>
                {presentes.length > 0 && (
                    <div style={{ position: 'absolute', left: 22, top: 0, transform: 'translateY(-50%)', display: 'flex', flexDirection: 'column', gap: 2 }}>
                        {presentes.length <= 3 ? presentes.map(pastilleEquipe) : (
                            <button data-marqueur-topo onClick={(ev) => { ev.stopPropagation(); ouvrir('pp', lettre); }}
                                title={presentes.map(p => p.nom).join(', ')}
                                style={{ display: 'flex', alignItems: 'center', gap: 4, background: '#111827', color: 'white', fontWeight: 800, fontSize: 12,
                                    padding: '3px 8px', borderRadius: 999, border: `3px solid ${topoEtatAppel(Math.max(...presentes.map(minutesDepuis))).couleur}`,
                                    boxShadow: '0 1px 3px rgba(0,0,0,.45)', whiteSpace: 'nowrap', cursor: 'pointer' }}>
                                👥 {presentes.length} équipes
                                <span style={{ display: 'flex', gap: 2 }}>{presentes.map(p => <span key={p.nom} style={{ width: 9, height: 9, borderRadius: '50%', background: p.couleur, border: '1px solid white' }} />)}</span>
                            </button>
                        )}
                    </div>
                )}
            </div>
        );
    };

    // ===== Repères : clic = fenêtre ; poste principal : glisser pour déplacer =====
    const appuiRepere = (ev, r) => {
        if (ev.button !== 0) return;
        ev.stopPropagation();
        glisseRepere.current = { id: r.id, idTopo: r.idTopo || topo.id, x0: ev.clientX, y0: ev.clientY, bouge: false };
    };
    const actionsRef = React.useRef(actions);
    actionsRef.current = actions;
    useEffect(() => {
        const bouger = (ev) => {
            const g = glisseRepere.current;
            if (!g || !modifiable || g.fixe) return;
            if (!g.bouge && Math.abs(ev.clientX - g.x0) + Math.abs(ev.clientY - g.y0) <= 4) return;
            const img = zoneRef.current && zoneRef.current.querySelector('[data-image-topo]');
            if (!img) return;
            const r = img.getBoundingClientRect();
            g.bouge = true;
            g.x = Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width));
            g.y = Math.min(1, Math.max(0, (ev.clientY - r.top) / r.height));
            setDeplace({ id: g.id, x: g.x, y: g.y });
        };
        const lacher = () => {
            const g = glisseRepere.current;
            glisseRepere.current = null;
            if (!g) return;
            // Repère d'une autre topo : sa place sur celle-ci (sa place sur sa propre topo ne change pas)
            if (g.bouge) actionsRef.current.modifierRepereTopo(g.idTopo, g.id, g.idTopo === topo.id ? { x: g.x, y: g.y } : { x: g.x, y: g.y, surTopo: topo.id });
            else setPopup(p => (p && p.type === 'repere' && p.cle === g.id) ? null : { type: 'repere', cle: g.id });
        };
        window.addEventListener('mousemove', bouger);
        window.addEventListener('mouseup', lacher);
        return () => { window.removeEventListener('mousemove', bouger); window.removeEventListener('mouseup', lacher); };
    }, [modifiable, topo.id]);
    // La position glissée reste affichée jusqu'au retour du serveur
    useEffect(() => { setDeplace(null); }, [reperes]);

    // Place d'un repère sur cette topo : la sienne s'il y a été posé, sinon celle où il a été placé
    // (places, comme un point phone), sinon null (pas placé sur cette topo)
    const posFixe = (r) => {
        if ((r.idTopo || topo.id) === topo.id) return { x: r.x, y: r.y };
        const p = r.places && r.places[topo.id];
        return p ? { x: p.x, y: p.y } : null;
    };
    // Civière : portée, elle est au dernier point phone de son équipe (s'il est placé sur cette topo) ;
    // posée (ou équipe sans point phone placé), à sa place, comme les autres repères.
    const posCiviere = (r) => {
        const eq = r.equipe && equipes.find(x => x.nom === r.equipe);
        if (eq && eq.dernier && positions[eq.dernier.lettre]) return { ...positions[eq.dernier.lettre], portee: true };
        const p = posFixe(r);
        return p && { ...p, portee: false };
    };
    const posRepere = (r) => r.type === 'civiere' ? posCiviere(r) : posFixe(r);
    const marqueursFixes = () => reperesFixes.map(r => {
        const pos = posFixe(r);
        return pos ? marqueurRepere(r, pos) : null;
    });
    const marqueurCiviere = (r) => {
        const pos = posCiviere(r);
        if (!pos) return null;
        return marqueurRepere(r, pos);
    };
    const marqueurRepere = (r, posCalc) => {
        const glisse = deplace && deplace.id === r.id;
        const pos = posCalc || r;
        let { x, y } = enPx(glisse ? deplace : pos);
        if (pos.portee && !glisse) { x -= 34; y += 20; }   // à côté du point phone, sous la lettre
        const t = topoTypeRepere(r), victime = r.type === 'victime';
        const actif = popup && popup.type === 'repere' && popup.cle === r.id;
        const taille = victime ? 36 : 30;
        const etiquette = r.type === 'civiere' ? `${r.avecVictime ? '🆘 ' : 'vide · '}${r.nom ? r.nom + ' · ' : ''}${r.equipe ? topoNomCourt(r.equipe) : 'posée'}`
            : victime || r.nom ? topoNomRepere(r) : '';
        const glissable = modifiable && !(r.type === 'civiere' && pos.portee);
        return (
            <div key={'r-' + r.id} style={{ position: 'absolute', left: x, top: y, zIndex: actif || glisse ? 35 : victime ? 14 : 12 }}>
                {r.type === 'ventilation' && (
                    <div style={{ position: 'absolute', left: 0, top: 0, width: 0, height: 0, transform: `rotate(${r.angle || 0}deg)`, pointerEvents: 'none' }}>
                        <svg width="70" height="24" viewBox="0 0 70 24" style={{ position: 'absolute', left: 10, top: -12 }}>
                            <path d="M 4 12 L 60 12 M 48 3 L 64 12 L 48 21" stroke={t.couleur} strokeWidth="5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                    </div>
                )}
                <button data-marqueur-topo data-repere-topo={r.id} onMouseDown={(ev) => (glissable ? appuiRepere(ev, r) : (ev.stopPropagation(), glisseRepere.current = { id: r.id, x0: ev.clientX, y0: ev.clientY, bouge: false, fixe: true }))} onClick={(ev) => ev.stopPropagation()}
                    title={`${t.libelle}${r.nom ? ' – ' + r.nom : ''}${r.type === 'civiere' && r.equipe ? ' – portée par ' + r.equipe : ''}${glissable ? ' (glisser pour déplacer)' : ''}`}
                    style={{ position: 'absolute', left: -taille / 2, top: -taille / 2, width: taille, height: taille, borderRadius: victime ? '50%' : 8,
                        background: 'white', border: `${victime ? 4 : 3}px solid ${t.couleur}`, padding: 0, fontSize: victime ? 18 : 15, lineHeight: 1,
                        boxShadow: victime ? `0 0 0 5px ${t.couleur}55, 0 2px 6px rgba(0,0,0,.5)` : '0 2px 5px rgba(0,0,0,.45)',
                        cursor: glissable ? 'move' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    {t.icone}
                </button>
                {etiquette && (
                    <span style={{ position: 'absolute', left: 0, top: taille / 2 + 3, transform: 'translateX(-50%)', whiteSpace: 'nowrap', pointerEvents: 'none',
                        background: t.couleur, color: 'white', fontWeight: 800, fontSize: 10, padding: '1px 5px', borderRadius: 4, boxShadow: '0 1px 2px rgba(0,0,0,.4)' }}>
                        {etiquette.length > 24 ? etiquette.slice(0, 23) + '…' : etiquette}
                    </span>
                )}
            </div>
        );
    };
    // Point phone le plus proche d'un repère sur cette topo (distance à l'écran)
    const ppProche = (r) => {
        let meilleur = null;
        Object.keys(positions).forEach(l => {
            const d = Math.hypot((positions[l].x - r.x) * W, (positions[l].y - r.y) * H);
            if (!meilleur || d < meilleur.d) meilleur = { lettre: l, d };
        });
        return meilleur && ppDe(meilleur.lettre);
    };

    // ===== Fenêtre d'explication, sous le point phone (à droite s'il y a la place, sinon à gauche) =====
    const fenetre = () => {
        if (!popup) return null;
        const equipe = popup.type === 'equipe' ? equipes.find(eq => eq.nom === popup.cle) : null;
        if (popup.type === 'equipe' && !equipe) return null;
        const repere = popup.type === 'repere' ? repereDe(popup.cle) : null;
        if (popup.type === 'repere' && !repere) return null;
        const lettre = popup.type === 'pp' ? popup.cle : equipe ? (equipe.dernier || {}).lettre : null;
        const pos = repere ? posRepere(repere) : (lettre && positions[lettre]);
        const px = pos ? enPx(pos) : null;
        const style = px
            ? { position: 'absolute', left: (px.x + 330 > Math.max(W, tailleZone.l)) ? Math.max(0, px.x - 320) : px.x + 30, top: Math.max(0, px.y + 30) }
            : { position: 'absolute', left: 10, top: 10 };
        const cadre = (couleur, contenu) => (
            <div data-marqueur-topo className="fenetre-topo" onMouseDown={(ev) => ev.stopPropagation()} onMouseUp={(ev) => ev.stopPropagation()}
                style={{ ...style, zIndex: 50, width: 290, background: 'white', borderRadius: 10, boxShadow: '0 8px 24px rgba(0,0,0,.35)',
                    borderTop: `6px solid ${couleur}`, padding: '10px 12px', fontSize: 13, color: '#111827', cursor: 'auto' }}>
                <button onClick={() => setPopup(null)} title="Fermer" style={{ float: 'right', fontSize: 18, lineHeight: '18px', color: '#6b7280', cursor: 'pointer' }}>×</button>
                {contenu}
            </div>
        );
        if (repere) {
            const r = repere, t = topoTypeRepere(r), idTopoR = r.idTopo || topo.id;
            const posR = posRepere(r), proche = posR && ppProche(posR);
            const champ = { border: '1px solid #d1d5db', borderRadius: 6, padding: '3px 6px', fontSize: 13 };
            const enModif = modifRepere && modifRepere.id === r.id;
            const enregistrer = () => {
                actions.modifierRepereTopo(idTopoR, r.id, { ...topoChampsType(modifRepere.type, typesPerso), nom: modifRepere.nom, ...(modifRepere.type === 'ventilation' ? { angle: modifRepere.angle } : {}) });
                setModifRepere(null);
            };
            // Civière : changement d'équipe ; posée, elle reste où elle est (sur sa topo)
            const changerPorteur = (equipeChoisie) => {
                const champs = { equipe: equipeChoisie };
                // Posée : à quel point phone (pour la main courante) ; elle y reste, sur sa propre topo
                const lettrePose = !equipeChoisie && posR && posR.portee ? (equipes.find(x => x.nom === r.equipe) || {}).dernier : null;
                const topoR = (topos || []).find(t => t.id === idTopoR) || topo;
                const posPose = lettrePose && (topoR.positions || {})[lettrePose.lettre];
                if (posPose) { champs.x = posPose.x; champs.y = posPose.y; champs.lettrePose = lettrePose.lettre; }
                actions.modifierRepereTopo(idTopoR, r.id, champs, lettrePose ? { lieu: lieuPointPhone(pps.map(p => ({ lettre: p.lettre, nom: p.nom })), lettrePose.lettre) } : {});
                if (equipeChoisie && r.avecVictime && brancardage) brancardage(equipeChoisie);
            };
            const cleParcours = 'civiere:' + r.id;
            return cadre(t.couleur, (
                <div>
                    <p style={{ fontWeight: 800, fontSize: 15 }}>{t.icone} {topoNomRepere(r)}</p>
                    {r.nom && <p style={{ color: t.couleur, fontWeight: 700 }}>{t.libelle}</p>}
                    {r.heure && <p style={{ marginTop: 4 }}><strong>Posé à :</strong> {topoHeure(Date.parse(r.heure))}</p>}
                    {proche && <p><strong>{r.type === 'civiere' && posR.portee ? 'Au point phone' : 'Point phone le plus proche'} :</strong> {proche.lettre}{proche.nom ? ' – ' + proche.nom : ''}</p>}
                    {r.type === 'ventilation' && <p style={{ display: 'flex', alignItems: 'center', gap: 6 }}><strong>Courant d'air :</strong> <TopoFlecheAir angle={r.angle || 0} /></p>}
                    {/* Victime : l'installer dans une civière en un clic (la civière devient rouge, la victime la suit) */}
                    {r.type === 'victime' && modifiable && civieres.length > 0 && !victimeEnCiviere && (
                        <div data-victime-vers-civiere style={{ marginTop: 6, display: 'flex', flexDirection: 'column', gap: 4 }}>
                            {civieres.map(cv => (
                                <button key={cv.id} onClick={() => { actions.modifierRepereTopo(cv.idTopo || topo.id, cv.id, { avecVictime: true }); if (cv.equipe && brancardage) brancardage(cv.equipe); setPopup(null); }}
                                    style={{ padding: '4px 8px', borderRadius: 6, fontWeight: 700, cursor: 'pointer', color: 'white', background: TOPO_CIVIERE_VICTIME, border: `2px solid ${TOPO_CIVIERE_VICTIME}` }}>
                                    🛏️ Installer dans {cv.nom ? `« ${cv.nom} »` : 'la civière'}{cv.equipe ? ` (portée par ${cv.equipe})` : ' (posée)'}
                                </button>
                            ))}
                        </div>
                    )}
                    {r.type === 'civiere' && (
                        <div style={{ marginTop: 6, padding: '6px 8px', borderRadius: 6, background: '#fef2f2', borderLeft: `4px solid ${t.couleur}` }}>
                            {modifiable ? (
                                <select data-porteur-civiere value={r.equipe || ''} onChange={(ev) => changerPorteur(ev.target.value)} style={{ ...champ, width: '100%', fontWeight: 700 }}>
                                    <option value="">Posée (aucune équipe)</option>
                                    {equipes.map(eq => <option key={eq.nom} value={eq.nom}>Portée par {eq.nom}</option>)}
                                    {r.equipe && !equipes.some(eq => eq.nom === r.equipe) && <option value={r.equipe}>Portée par {r.equipe}</option>}
                                </select>
                            ) : <p style={{ fontWeight: 700 }}>{r.equipe ? `Portée par ${r.equipe}` : 'Posée'}</p>}
                            {modifiable ? (
                                <button data-victime-civiere onClick={() => { actions.modifierRepereTopo(idTopoR, r.id, { avecVictime: !r.avecVictime }); if (!r.avecVictime && r.equipe && brancardage) brancardage(r.equipe); }}
                                    style={{ marginTop: 6, width: '100%', padding: '4px 8px', borderRadius: 6, fontWeight: 700, cursor: 'pointer',
                                        color: r.avecVictime ? TOPO_CIVIERE_VIDE : 'white', background: r.avecVictime ? 'white' : TOPO_CIVIERE_VICTIME,
                                        border: `2px solid ${r.avecVictime ? TOPO_CIVIERE_VIDE : TOPO_CIVIERE_VICTIME}` }}>
                                    {r.avecVictime ? '↩ Retirer la victime (civière vide)' : '🆘 Victime installée dans la civière'}
                                </button>
                            ) : <p style={{ fontWeight: 700, color: t.couleur }}>{r.avecVictime ? '🆘 Avec la victime' : 'Civière vide'}</p>}
                            {(r.porteurs || []).length > 0 && (
                                <div data-porteurs-civiere style={{ marginTop: 4, fontSize: 12 }}>
                                    {r.porteurs.map((pt, i) => {
                                        const avant = i > 0 ? r.porteurs[i - 1] : null;
                                        const victimeChange = avant && !!avant.avecVictime !== !!pt.avecVictime && (avant.equipe || '') === (pt.equipe || '');
                                        const texte = victimeChange ? (pt.avecVictime ? '🆘 victime installée' : 'victime retirée')
                                            : `${pt.equipe ? `prise par ${pt.equipe}` : 'posée'}${pt.avecVictime ? ' (avec la victime)' : (i === 0 ? ' (vide)' : '')}`;
                                        return <p key={i} style={{ color: pt.avecVictime ? TOPO_CIVIERE_VICTIME : undefined }}>{topoHeure(Date.parse(pt.depuis))} : {texte}</p>;
                                    })}
                                </div>
                            )}
                            {r.etapes && r.etapes.length > 0 && (
                                <button onClick={() => setTrajet(trajet === cleParcours ? null : cleParcours)}
                                    style={{ marginTop: 6, width: '100%', padding: '4px 8px', borderRadius: 6, fontWeight: 700, color: 'white', background: t.couleur, cursor: 'pointer' }}>
                                    🧭 {trajet === cleParcours ? 'Masquer le parcours' : `Parcours de la civière (${r.etapes.length} point${r.etapes.length > 1 ? 's' : ''})`}
                                </button>
                            )}
                            {trajet === cleParcours && (
                                <ol style={{ marginTop: 4, paddingLeft: 18, listStyle: 'decimal', fontSize: 12 }}>
                                    {r.etapes.map((et, i) => <li key={i} style={{ color: et.avecVictime ? TOPO_CIVIERE_VICTIME : TOPO_CIVIERE_VIDE }}><strong>{et.lettre}</strong>{ppDe(et.lettre).nom ? ' – ' + ppDe(et.lettre).nom : ''} : {topoHeure(et.debut)} ({topoNomCourt(et.equipe)}{et.avecVictime ? ', avec la victime' : ', vide'})</li>)}
                                </ol>
                            )}
                        </div>
                    )}
                    {modifiable && (enModif ? (
                        <div style={{ marginTop: 8 }}>
                            {modifRepere.type === 'ventilation' && <TopoChoixSens angle={modifRepere.angle} choisir={(a) => setModifRepere({ ...modifRepere, angle: a })} />}
                            <TopoChoixType valeur={modifRepere.type} choisir={(v) => setModifRepere(m => ({ ...m, type: v }))} typesPerso={typesPerso} ajouterTypePerso={ajouterTypePerso} champ={champ} />
                            <input value={modifRepere.nom} autoFocus placeholder="Nom ou précision (facultatif)" onChange={(ev) => setModifRepere({ ...modifRepere, nom: ev.target.value })}
                                onKeyDown={(ev) => { if (ev.key === 'Enter') enregistrer(); if (ev.key === 'Escape') setModifRepere(null); }} style={{ ...champ, width: '100%', marginBottom: 6 }} />
                            <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                                <button onClick={() => setModifRepere(null)} style={topoStyleBouton({ fontSize: 12 })}>Annuler</button>
                                <button onClick={enregistrer} style={topoStyleBouton({ fontSize: 12, background: '#15803d', color: 'white', borderColor: '#15803d' })}>✓ Enregistrer</button>
                            </div>
                        </div>
                    ) : (
                        <>
                            <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                                <button onClick={() => setModifRepere({ id: r.id, nom: r.nom || '', type: topoCleType(r, typesPerso), angle: r.angle || 0 })} style={topoStyleBouton({ fontSize: 12, flex: 1 })}>✏️ Modifier</button>
                                <button onClick={() => { if (window.confirm(`Retirer le repère « ${topoNomRepere(r)} » ${(topos || []).length > 1 ? 'de toutes les topos' : 'de la topo'} ?`)) { actions.supprimerRepereTopo(idTopoR, r.id); setPopup(null); } }}
                                    style={topoStyleBouton({ fontSize: 12, flex: 1, borderColor: '#fca5a5' })}>🗑️ Retirer</button>
                            </div>
                            <p style={{ marginTop: 6, fontSize: 11, color: '#6b7280' }}>{r.type === 'civiere' && r.equipe ? 'Portée, la civière suit son équipe (dernier point phone).'
                                : 'Pour le déplacer : glissez le repère sur la topo.'}</p>
                        </>
                    ))}
                </div>
            ));
        }
        if (equipe) {
            const eq = equipe, min = minutesDepuis(eq), etat = eq.dernier ? topoEtatAppel(min) : null;
            const pp = eq.dernier ? ppDe(eq.dernier.lettre) : null;
            return cadre(eq.couleur, (
                <div>
                    <p style={{ fontWeight: 800, fontSize: 15, color: eq.couleur }}>👥 {eq.nom}</p>
                    {eq.equipe.mission && <p><strong>Mission :</strong> {eq.equipe.mission}{eq.equipe.typeMission ? ` (${eq.equipe.typeMission})` : ''}</p>}
                    {eq.chef && <p><strong>Chef :</strong> {eq.chef}</p>}
                    {eq.membres.length > 0 || eq.nbMembres === 0
                        ? <p><strong>Membres ({eq.membres.length}) :</strong> {eq.membres.join(', ') || '—'}</p>
                        : <p><strong>Membres :</strong> {eq.nbMembres}</p>}
                    {eq.dernier ? (
                        <div style={{ marginTop: 6, padding: '6px 8px', borderRadius: 6, background: '#f3f4f6', borderLeft: `4px solid ${etat.couleur}` }}>
                            <p><strong>📞 Dernier appel :</strong> {eq.dernier.lettre}{pp.nom ? ' – ' + pp.nom : ''} à {topoHeure(eq.dernier.ts)}{pp.demonte ? <span style={{ color: '#b91c1c', fontWeight: 700 }}> (📵 point phone démonté)</span> : null}</p>
                            <p style={{ color: etat.couleur, fontWeight: 700 }}>il y a {topoDuree(min)}</p>
                            {eq.dernier.texte && <p style={{ marginTop: 3, color: '#374151' }}>« {eq.dernier.texte.length > 160 ? eq.dernier.texte.slice(0, 160) + '…' : eq.dernier.texte} »</p>}
                        </div>
                    ) : <p style={{ marginTop: 6, color: '#6b7280' }}>Aucun appel depuis un point phone.</p>}
                    {eq.etapes.length > 0 && (
                        <button onClick={() => setTrajet(trajet === eq.nom ? null : eq.nom)}
                            style={{ marginTop: 8, width: '100%', padding: '5px 8px', borderRadius: 6, fontWeight: 700, color: 'white', background: eq.couleur, cursor: 'pointer' }}>
                            🧭 {trajet === eq.nom ? 'Masquer le trajet' : `Afficher le trajet (${eq.etapes.length} point${eq.etapes.length > 1 ? 's' : ''})`}
                        </button>
                    )}
                    {trajet === eq.nom && (
                        <ol style={{ marginTop: 6, paddingLeft: 18, listStyle: 'decimal', fontSize: 12 }}>
                            {eq.etapes.map((et, i) => <li key={i}><strong>{et.lettre}</strong>{ppDe(et.lettre).nom ? ' – ' + ppDe(et.lettre).nom : ''} : {topoHeure(et.debut)}{et.fin !== et.debut ? ` → ${topoHeure(et.fin)}` : ''}{!positions[et.lettre] ? ' (pas placé sur cette topo)' : ''}</li>)}
                        </ol>
                    )}
                </div>
            ));
        }
        const pp = ppDe(popup.cle), type = TOPO_TYPES_PP[pp.type];
        const presentes = equipesAuPoint(pp.lettre);
        const derniers = events.filter(ev => topoLettre(ev.pointPhone) === pp.lettre).sort((a, b) => topoHorodatage(b) - topoHorodatage(a)).slice(0, 3);
        return cadre(type.couleur, (
            <div>
                <p style={{ fontWeight: 800, fontSize: 15 }}>{pp.demonte ? '📵' : '📞'} Point phone {pp.lettre}{pp.nom ? ' – ' + pp.nom : ''}</p>
                {pp.demonte && <p data-pp-demonte-fenetre style={{ color: '#b91c1c', fontWeight: 700 }}>Démonté{pp.demonte.heure ? ' à ' + topoHeure(Date.parse(pp.demonte.heure)) : ''}{pp.demonte.equipe ? ' par ' + pp.demonte.equipe : ''} : transmissions coupées</p>}
                <p style={{ color: type.couleur, fontWeight: 700 }}>{type.libelle}</p>
                <p style={{ marginTop: 6, fontWeight: 700 }}>{presentes.length ? `Équipe${presentes.length > 1 ? 's' : ''} à ce point (${presentes.length}) :` : 'Aucune équipe à ce point.'}</p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 3, marginTop: 3 }}>
                    {presentes.map(eq => (
                        <button key={eq.nom} onClick={() => ouvrir('equipe', eq.nom)} style={{ textAlign: 'left', cursor: 'pointer', padding: '3px 6px', borderRadius: 6,
                            borderLeft: `6px solid ${eq.couleur}`, background: '#f9fafb' }}>
                            <strong style={{ color: eq.couleur }}>{eq.nom}</strong> — appel à {topoHeure(eq.dernier.ts)} <span style={{ color: topoEtatAppel(minutesDepuis(eq)).couleur, fontWeight: 700 }}>(il y a {topoDuree(minutesDepuis(eq))})</span>
                        </button>
                    ))}
                </div>
                {derniers.length > 0 && (
                    <div style={{ marginTop: 8 }}>
                        <p style={{ fontWeight: 700 }}>Derniers messages :</p>
                        {derniers.map(ev => <p key={ev.id} style={{ fontSize: 12, color: '#374151' }}>{topoHeure(topoHorodatage(ev))}{ev.equipe ? ` · ${ev.equipe}` : ''} — {(ev.evenement || '📞 appel').slice(0, 90)}{(ev.evenement || '').length > 90 ? '…' : ''}</p>)}
                    </div>
                )}
            </div>
        ));
    };

    // ===== Trajet : flèches d'un point phone à l'autre (ceux placés sur cette topo), heure d'arrivée =====
    const dessinTrajet = () => {
        const civ = trajet && String(trajet).startsWith('civiere:') ? civieres.find(c => 'civiere:' + c.id === trajet) : null;
        // Civière : chaque tronçon prend la couleur de la civière à son arrivée (verte vide, rouge avec la victime)
        const eq = civ ? { couleur: TOPO_CIVIERE_VIDE, etapes: civ.etapes || [] } : trajet && equipes.find(x => x.nom === trajet);
        if (!eq) return null;
        const pts = eq.etapes.filter(et => positions[et.lettre]).map(et => ({ ...enPx(positions[et.lettre]), heure: topoHeure(et.debut),
            couleur: civ ? (et.avecVictime ? TOPO_CIVIERE_VICTIME : TOPO_CIVIERE_VIDE) : eq.couleur }));
        if (pts.length === 0) return null;
        const idFleche = (c) => 'fleche-trajet-' + topo.id + '-' + c.slice(1);
        const couleurs = [...new Set(pts.map(p => p.couleur))];
        return (
            <svg width={W} height={H} style={{ position: 'absolute', left: 0, top: 0, pointerEvents: 'none', zIndex: 5 }}>
                <defs>
                    {couleurs.map(c => (
                        <marker key={c} id={idFleche(c)} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
                            <path d="M 0 0 L 10 5 L 0 10 z" fill={c} />
                        </marker>
                    ))}
                </defs>
                {pts.slice(1).map((p, i) => {
                    const a = pts[i], dx = p.x - a.x, dy = p.y - a.y, l = Math.hypot(dx, dy) || 1, r = 20;
                    return <line key={i} data-troncon-couleur={p.couleur} x1={a.x + dx / l * r} y1={a.y + dy / l * r} x2={p.x - dx / l * r} y2={p.y - dy / l * r}
                        stroke={p.couleur} strokeWidth="4" strokeDasharray="8 5" markerEnd={`url(#${idFleche(p.couleur)})`} opacity="0.9" />;
                })}
                {pts.map((p, i) => (
                    <g key={'h' + i}>
                        <rect x={p.x - 52} y={p.y - 10} width="32" height="16" rx="4" fill="white" stroke={p.couleur} strokeWidth="1.5" />
                        <text x={p.x - 36} y={p.y + 2} textAnchor="middle" fontSize="10" fontWeight="700" fill={p.couleur}>{p.heure}</text>
                    </g>
                ))}
            </svg>
        );
    };

    // ===== Zones de recherche (labyrinthe) : trait le long des galeries, couleur du résultat =====
    const dessinZonesRecherche = () => {
        const tracees = zonesRecherche.filter(z => z.traces && Array.isArray(z.traces[topo.id]) && z.traces[topo.id].length > 0);
        const enCours = trace && trace.idTopo === topo.id && trace.points.length > 0 ? trace.points : null;
        if (tracees.length === 0 && !enCours) return null;
        const chemin = (pts) => pts.map(p => `${(p.x * W).toFixed(1)},${(p.y * H).toFixed(1)}`).join(' ');
        return (
            <svg width={W} height={H} style={{ position: 'absolute', left: 0, top: 0, pointerEvents: 'none', zIndex: 4 }}>
                {tracees.map(z => {
                    const pts = z.traces[topo.id], c = topoCouleurZoneRecherche(z), p0 = pts[0];
                    return (
                        <g key={z.id} data-zone-recherche-topo={z.numero} data-couleur={c}>
                            {pts.length > 1 && <polyline points={chemin(pts)} fill="none" stroke="white" strokeWidth="10" strokeLinejoin="round" strokeLinecap="round" opacity="0.8" />}
                            {pts.length > 1 && <polyline points={chemin(pts)} fill="none" stroke={c} strokeWidth="6" strokeLinejoin="round" strokeLinecap="round" opacity="0.9" />}
                            <circle cx={p0.x * W} cy={p0.y * H} r="11" fill={c} stroke="white" strokeWidth="2" />
                            <text x={p0.x * W} y={p0.y * H + 4} textAnchor="middle" fontSize="11" fontWeight="800" fill="white">{z.numero}</text>
                            <title>{`Zone n° ${z.numero}${z.zone ? ' – ' + z.zone : ''} (${z.equipe}) : ${topoLibelleZoneRecherche(z)}`}</title>
                        </g>
                    );
                })}
                {enCours && (
                    <g data-trace-en-cours>
                        {enCours.length > 1 && <polyline points={chemin(enCours)} fill="none" stroke="#7c3aed" strokeWidth="5" strokeDasharray="10 6" strokeLinejoin="round" strokeLinecap="round" />}
                        {enCours.map((p, i) => <circle key={i} cx={p.x * W} cy={p.y * H} r="5" fill="#7c3aed" stroke="white" strokeWidth="1.5" />)}
                    </g>
                )}
            </svg>
        );
    };

    const renommer = () => { if (renommage && renommage.trim()) actions.renommerTopo(topo.id, renommage.trim()); setRenommage(null); };

    return (
        <div data-vue-topo={topo.id} style={{ flex: 1, minWidth: 0 }}>
            {/* En-tête de la vue : choix de la topo, zoom, renommer / retirer */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 6, flexWrap: 'wrap' }}>
                {renommage !== null ? (
                    <>
                        <input value={renommage} onChange={(ev) => setRenommage(ev.target.value)} autoFocus
                            onKeyDown={(ev) => { if (ev.key === 'Enter') renommer(); if (ev.key === 'Escape') setRenommage(null); }}
                            style={{ flex: 1, minWidth: 80, border: '1px solid #d1d5db', borderRadius: 6, padding: '3px 6px', fontWeight: 700 }} />
                        <button onClick={renommer} style={topoStyleBouton({ fontSize: 12 })}>✓</button>
                    </>
                ) : choisirTopo && topos.length > 1 ? (
                    <select value={topo.id} onChange={(ev) => choisirTopo(ev.target.value)} title="Topo affichée de ce côté"
                        style={{ fontWeight: 800, color: '#1e3a8a', border: '1px solid #93c5fd', borderRadius: 6, padding: '3px 6px', minWidth: 0, maxWidth: '100%' }}>
                        {topos.map(t => <option key={t.id} value={t.id}>{t.nom}</option>)}
                    </select>
                ) : <strong style={{ color: '#1e3a8a' }}>{topo.nom}</strong>}
                {modifiable && renommage === null && (
                    <>
                        <button onClick={() => setRenommage(topo.nom)} title="Renommer cette topo" style={topoStyleBouton({ fontSize: 12, padding: '2px 7px' })}>✏️</button>
                        <button onClick={() => { if (window.confirm(`Retirer la topo « ${topo.nom} » de ce secours ?\n\nLes positions des points phone sur cette topo seront perdues.`)) { actions.supprimerTopo(topo.id); if (apresRetrait) apresRetrait(topo.id); } }}
                            title="Retirer cette topo du secours" style={topoStyleBouton({ fontSize: 12, padding: '2px 7px', borderColor: '#fca5a5' })}>🗑️</button>
                    </>
                )}
                <span style={{ marginLeft: 'auto', display: 'flex', gap: 4 }}>
                    <button onClick={() => zoomer(1 / 1.25)} title="Dézoomer (ou molette)" style={topoStyleBouton({ padding: '2px 8px' })}>➖</button>
                    <button onClick={() => zoomer(1.25)} title="Zoomer (ou molette)" style={topoStyleBouton({ padding: '2px 8px' })}>➕</button>
                    <button onClick={() => setEchelle(null)} title="Voir toute la topo" style={topoStyleBouton({ padding: '2px 8px' })}>⛶</button>
                </span>
            </div>
            <div ref={zoneRef} onMouseDown={appui} onMouseMove={deplacement} onMouseUp={relache} onDoubleClick={doubleClic} onMouseLeave={() => { glisse.current = null; }}
                title={modifiable && !placement ? 'Double-clic : nouveau point phone ou repère à cet endroit' : undefined}
                style={{ position: 'relative', height: '70vh', overflow: 'auto', background: '#e5e7eb', borderRadius: 10,
                    border: enPlacement ? '3px solid #f59e0b' : enTrace ? '3px solid #7c3aed' : '2px solid #9ca3af', cursor: enPlacement || enTrace ? 'crosshair' : 'grab', userSelect: 'none' }}>
                <div style={{ position: 'relative', width: W, height: H }}>
                    <img data-image-topo src={`/topos/${topo.fichier}`} alt={topo.nom} draggable={false}
                        style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, background: 'white' }} />
                    {dessinZonesRecherche()}
                    {dessinTrajet()}
                    <div data-pastilles-topo style={{ pointerEvents: clicsSurLaTopo ? 'none' : 'auto' }}>
                        {marqueursFixes()}
                        {civieres.map(marqueurCiviere)}
                        {Object.keys(positions).map(marqueurPP)}
                    </div>
                    {fenetre()}
                    {ficheCreation()}
                </div>
            </div>
        </div>
    );
};

// ============================================
// ONGLET : une topo, ou deux côte à côte ; panneau des équipes et des points phone
// ============================================
let TopoTab = ({ topos = [], pointsPhone = [], events = [], teams = [], masterSauveteursList = [], actions, connexion, estPrincipal, clotureInfo,
    planning, startHour, totalDays, recherches = null }) => {
    const [idGauche, setIdGauche] = useState(null);
    const [idDroite, setIdDroite] = useState(null);
    const [coteACote, setCoteACote] = useState(() => storageGet('ssf_topo_cote_a_cote', 'false') === 'true');
    const [placement, setPlacement] = useState(null);       // { lettre, idTopo } : point phone à placer
    // Recherche en labyrinthe (recherches non null : case cochée) : zones tracées le long des galeries ;
    // trace : { idLigne, idTopo, points } pendant le tracé d'une zone (poste principal ou de saisie)
    const [trace, setTrace] = useState(null);
    const [ligneATracer, setLigneATracer] = useState('');
    const zonesRecherche = recherches ? tableauRecherches(recherches) : [];
    const peutTracer = !!recherches && !clotureInfo && (!!estPrincipal || !!(connexion && connexion.role === 'saisie'));
    const ajouterPointTrace = (idTopo, x, y) => setTrace(t => t && (!t.idTopo || t.idTopo === idTopo) ? { ...t, idTopo, points: [...t.points, { x, y }] } : t);
    const terminerTrace = () => {
        const z = zonesRecherche.find(l => l.id === trace.idLigne);
        if (z && trace.idTopo && trace.points.length > 1) actions.modifierRecherche(z.id, { traces: { ...(z.traces || {}), [trace.idTopo]: trace.points } });
        setTrace(null);
    };
    const effacerTrace = (z) => {
        const traces = { ...(z.traces || {}) };
        topos.forEach(t => { delete traces[t.id]; });
        if (window.confirm(`Effacer le tracé de la zone n° ${z.numero}${z.zone ? ' (' + z.zone + ')' : ''} sur les topos ?`)) actions.modifierRecherche(z.id, { traces });
    };
    const [trajet, setTrajet] = useState(null);             // équipe dont le trajet est affiché (sur toutes les vues)
    const [message, setMessage] = useState(null);
    const [envoiEnCours, setEnvoiEnCours] = useState(false);
    const [, setTic] = useState(0);
    // Types de repères ajoutés par le gestionnaire : gardés sur ce PC pour les secours suivants
    const [typesPersoPC, setTypesPersoPC] = useState(() => { try { return JSON.parse(storageGet('ssf_types_reperes_perso', '[]')) || []; } catch (e) { return []; } });
    const fichierRef = React.useRef(null);
    const attenteNouvelle = React.useRef(null);             // nombre de topos avant l'envoi
    const modifiable = !!estPrincipal && !clotureInfo;
    useEffect(() => { storageSet('ssf_topo_cote_a_cote', coteACote ? 'true' : 'false'); }, [coteACote]);

    // Topos affichées : à gauche celle choisie ; à droite (côte à côte) une autre
    const gauche = topos.find(t => t.id === idGauche) || topos[0] || null;
    const droite = coteACote && topos.length > 1 ? (topos.find(t => t.id === idDroite && t.id !== (gauche && gauche.id)) || topos.find(t => t !== gauche)) : null;
    const affichees = [gauche, droite].filter(Boolean);

    // Les durées avancent toutes seules (arrêtées à la clôture)
    useEffect(() => {
        if (clotureInfo) return;
        const t = setInterval(() => setTic(x => x + 1), 30000);
        return () => clearInterval(t);
    }, [clotureInfo]);
    const maintenant = heureDeCalcul(clotureInfo).getTime();

    // Nouvelle topo reçue : elle s'affiche (à droite si l'affichage est côte à côte)
    useEffect(() => {
        if (attenteNouvelle.current !== null && topos.length > attenteNouvelle.current) {
            const nouvelle = topos[topos.length - 1].id;
            if (coteACote && topos.length > 1) setIdDroite(nouvelle); else setIdGauche(nouvelle);
            attenteNouvelle.current = null; setEnvoiEnCours(false);
        }
    }, [topos.length]);
    useEffect(() => {
        const echap = (ev) => { if (ev.key === 'Escape') { setPlacement(null); setTrace(null); } };
        window.addEventListener('keydown', echap);
        return () => window.removeEventListener('keydown', echap);
    }, []);

    const afficher = (texte) => { setMessage(texte); setTimeout(() => setMessage(null), 6000); };

    // ===== Points phone et équipes =====
    const pps = React.useMemo(() => (pointsPhone || []).filter(pp => topoLettre(pp)).map(pp => ({
        lettre: topoLettre(pp), nom: typeof pp === 'object' ? (pp.nom || '') : '', type: topoTypePP(pp),
        // Démonté (transmissions coupées) : { heure, equipe } — grisé et barré sur la topo
        demonte: typeof pp === 'object' && pp.demonte ? pp.demonte : null,
    })), [pointsPhone]);
    const ppDe = (lettre) => pps.find(p => p.lettre === lettre) || { lettre, nom: '', type: lettre === 'PC' ? 'PC' : 'autre' };

    // Pour chaque équipe active : ses appels depuis un point phone, dans l'ordre (trajet), et le dernier
    const equipes = React.useMemo(() => teams.filter(t => t.status !== 'dissolved').map((t, i) => {
        const appels = events.filter(e => e.equipe === t.name && topoLettre(e.pointPhone))
            .map(e => ({ lettre: topoLettre(e.pointPhone), ts: topoHorodatage(e), texte: e.evenement || '', numero: e.numero }))
            .sort((a, b) => a.ts - b.ts);
        const etapes = [];
        appels.forEach(a => {
            const der = etapes[etapes.length - 1];
            if (der && der.lettre === a.lettre) { der.fin = a.ts; der.nb++; } else etapes.push({ lettre: a.lettre, debut: a.ts, fin: a.ts, nb: 1 });
        });
        // Postes partenaires : nombre de membres seulement (nbMembres), jamais leurs noms
        const membres = (t.members || []).map(id => (masterSauveteursList.find(s => s.id === id) || {}).name || id);
        const nbMembres = t.members ? membres.length : (t.nbMembres || 0);
        return { nom: t.name, equipe: t, couleur: topoCouleurEquipe(t.name, i), membres, nbMembres, chef: membres[0] || '', dernier: appels[appels.length - 1] || null, etapes };
    }), [teams, events, masterSauveteursList]);
    const minutesDepuis = (eq) => eq.dernier ? Math.max(0, (maintenant - eq.dernier.ts) / 60000) : null;
    const placeSur = (lettre) => affichees.some(t => (t.positions || {})[lettre]);
    // Liste proposée : ceux de ce PC, plus ceux déjà posés dans ce secours (venus d'un autre PC)
    const typesPerso = React.useMemo(() => {
        const liste = [];
        const ajouter = (t) => { if (t && t.icone && t.libelle && !liste.some(x => x.icone === t.icone && x.libelle === t.libelle)) liste.push({ icone: t.icone, libelle: t.libelle }); };
        typesPersoPC.forEach(ajouter);
        topos.forEach(t => (t.reperes || []).filter(r => r.type === 'perso').forEach(ajouter));
        return liste;
    }, [typesPersoPC, topos]);
    const ajouterTypePerso = (icone, libelle) => {
        let i = typesPerso.findIndex(t => t.icone === icone && t.libelle === libelle);
        if (i < 0) {
            const pc = [...typesPersoPC, { icone, libelle }];
            setTypesPersoPC(pc);
            storageSet('ssf_types_reperes_perso', JSON.stringify(pc));
            i = pc.length - 1;   // la liste proposée commence par ceux de ce PC
        }
        return 'perso:' + i;
    };
    // Civières de toutes les topos, avec leur parcours : points phone de chaque équipe pendant qu'elle la portait
    const civieres = React.useMemo(() => topos.flatMap(t => (t.reperes || []).filter(r => r.type === 'civiere').map(r => {
        const porteurs = r.porteurs || [];
        const etapes = [];
        porteurs.forEach((pt, i) => {
            const eq = pt.equipe && equipes.find(x => x.nom === pt.equipe);
            if (!eq) return;
            const debut = Date.parse(pt.depuis) || 0, fin = i + 1 < porteurs.length ? (Date.parse(porteurs[i + 1].depuis) || Infinity) : Infinity;
            eq.etapes.forEach((et, j) => {
                const finEtape = j + 1 < eq.etapes.length ? eq.etapes[j + 1].debut : Infinity;   // l'équipe y est jusqu'à l'appel suivant
                if (finEtape <= debut || et.debut >= fin) return;
                const der = etapes[etapes.length - 1];
                if (der && der.lettre === et.lettre) return;
                etapes.push({ lettre: et.lettre, debut: Math.max(et.debut, debut), equipe: eq.nom, avecVictime: !!pt.avecVictime });
            });
        });
        return { ...r, idTopo: t.id, etapes };
    })), [topos, equipes]);
    // Repères de toutes les topos (chacun s'affiche sur toutes), la victime en tête
    const reperesAffiches = topos.flatMap(t => (t.reperes || []).map(r => ({ r, topo: t })))
        .sort((a, b) => (b.r.type === 'victime') - (a.r.type === 'victime'));

    // ===== Ajout d'une topo (poste principal) =====
    const choisirFichier = (ev) => {
        const f = ev.target.files && ev.target.files[0];
        ev.target.value = '';
        if (!f) return;
        if (!/^image\/(png|jpeg)$/.test(f.type)) { afficher('⛔ Seules les images PNG et JPG sont acceptées. Une topo en PDF doit d\'abord être enregistrée en image.'); return; }
        if (f.size > 12 * 1024 * 1024) { afficher(`⛔ Image trop lourde (${Math.round(f.size / 1048576)} Mo, 12 Mo au plus).`); return; }
        const lecteur = new FileReader();
        lecteur.onload = () => {
            const url = String(lecteur.result);
            const img = new Image();
            img.onload = () => {
                attenteNouvelle.current = topos.length;
                setEnvoiEnCours(true);
                setTimeout(() => { if (attenteNouvelle.current !== null) { attenteNouvelle.current = null; setEnvoiEnCours(false); } }, 20000);
                connexion.envoyer({ type: 'ajouterTopo', nom: f.name.replace(/\.[^.]+$/, ''), donnees: url.slice(url.indexOf(',') + 1),
                    largeur: img.naturalWidth, hauteur: img.naturalHeight });
            };
            img.onerror = () => afficher('⛔ Image illisible.');
            img.src = url;
        };
        lecteur.readAsDataURL(f);
    };

    const toposDePlacement = placement && topos.find(t => t.id === placement.idTopo);
    // Repère à placer (placement.idRepere) : posé sur sa propre topo, ou placé sur celle-ci (places)
    const repereAPlacer = placement && placement.idRepere ? reperesAffiches.find(x => x.r.id === placement.idRepere) : null;
    const repereSur = (x, idTopo) => x.topo.id === idTopo || !!(x.r.places && x.r.places[idTopo]);
    const dejaPlace = toposDePlacement && (repereAPlacer ? repereSur(repereAPlacer, placement.idTopo) : (toposDePlacement.positions || {})[placement.lettre]);
    const placer = (idTopo, x, y) => {
        if (placement.idRepere) {
            if (repereAPlacer) actions.modifierRepereTopo(repereAPlacer.topo.id, placement.idRepere, repereAPlacer.topo.id === idTopo ? { x, y } : { x, y, surTopo: idTopo });
        } else actions.placerPointPhoneTopo(idTopo, placement.lettre, x, y);
        setPlacement(null);
    };
    const retirerPlacement = () => {
        if (!repereAPlacer) actions.placerPointPhoneTopo(placement.idTopo, placement.lettre, null, null);
        else if (repereAPlacer.topo.id !== placement.idTopo || Object.keys(repereAPlacer.r.places || {}).some(k => k !== placement.idTopo && topos.some(t => t.id === k)))
            actions.modifierRepereTopo(repereAPlacer.topo.id, placement.idRepere, { surTopo: placement.idTopo, x: null, y: null });
        else if (window.confirm(`Le repère « ${topoNomRepere(repereAPlacer.r)} » n'est placé que sur cette topo : le supprimer ?`)) actions.supprimerRepereTopo(repereAPlacer.topo.id, placement.idRepere);
        else return;
        setPlacement(null);
    };
    const vue = (topo, choisir) => (
        <VueTopo key={topo.id} topo={topo} topos={topos} choisirTopo={choisir} pps={pps} ppDe={ppDe} equipes={equipes} minutesDepuis={minutesDepuis}
            events={events} trajet={trajet} setTrajet={setTrajet} modifiable={modifiable} actions={actions} civieres={civieres} typesPerso={typesPerso} ajouterTypePerso={ajouterTypePerso}
            brancardage={planning ? (nomEquipe) => passerEnBrancardage(actions, teams.find(t => t.name === nomEquipe && t.status !== 'dissolved'), planning, startHour, totalDays) : null}
            placement={placement} placer={(x, y) => placer(topo.id, x, y)}
            zonesRecherche={zonesRecherche} trace={trace} ajouterPointTrace={ajouterPointTrace}
            apresRetrait={() => setPlacement(null)} />
    );

    return (
        <div className="zone-topo">
            {/* Barre : choix de la topo (une seule affichée), côte à côte, ajout */}
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                <span style={{ fontWeight: 800, fontSize: 18, color: '#1e3a8a', marginRight: 6 }}>🗺️ Topographie</span>
                {!coteACote && topos.map(t => (
                    <button key={t.id} onClick={() => { setIdGauche(t.id); setPlacement(null); }}
                        style={topoStyleBouton(gauche && t.id === gauche.id ? { background: '#1e3a8a', color: 'white', borderColor: '#1e3a8a' } : {})}>{t.nom}</button>
                ))}
                {topos.length > 1 && (
                    <button onClick={() => { setCoteACote(!coteACote); setPlacement(null); }} title="Deux topos côte à côte (plan et coupe), chacune avec son zoom"
                        style={topoStyleBouton(coteACote ? { background: '#f59e0b', color: 'white', borderColor: '#d97706' } : {})}>
                        {coteACote ? '▭ Une seule topo' : '◫ Côte à côte'}
                    </button>
                )}
                {modifiable && (
                    <>
                        <button onClick={() => fichierRef.current && fichierRef.current.click()} disabled={envoiEnCours}
                            style={topoStyleBouton({ background: '#15803d', color: 'white', borderColor: '#15803d', opacity: envoiEnCours ? 0.6 : 1 })}>
                            {envoiEnCours ? '⏳ Envoi de la topo…' : '➕ Ajouter une topo (PNG, JPG)'}
                        </button>
                        <input ref={fichierRef} type="file" accept="image/png,image/jpeg" onChange={choisirFichier} style={{ display: 'none' }} />
                    </>
                )}
            </div>
            {message && <p style={{ marginBottom: 8, fontWeight: 700, color: message.startsWith('⛔') ? '#b91c1c' : '#15803d' }}>{message}</p>}
            {clotureInfo && estPrincipal && topos.length > 0 && <p style={{ marginBottom: 8, fontSize: 13, color: '#374151' }}>🔒 Secours clôturé : topo en consultation seule, positions arrêtées à l'heure de clôture.</p>}

            {!gauche ? (
                <div style={{ padding: 40, textAlign: 'center', background: '#f9fafb', borderRadius: 10, border: '2px dashed #d1d5db', color: '#4b5563' }}>
                    <p style={{ fontSize: 40 }}>🗺️</p>
                    <p style={{ fontWeight: 700, fontSize: 16 }}>Aucune topo pour ce secours.</p>
                    <p style={{ marginTop: 6 }}>{modifiable
                        ? 'Ajoutez le plan et la coupe de la cavité (images PNG ou JPG), puis placez-y les points phone : les équipes s’afficheront au dernier point phone d’où elles ont appelé.'
                        : 'Le poste principal peut ajouter le plan ou la coupe de la cavité.'}</p>
                </div>
            ) : (
                <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                        {/* Recherche en labyrinthe : tracer la zone fouillée par une équipe le long des galeries */}
                        {peutTracer && !placement && (
                            <div data-barre-trace style={{ marginBottom: 6, padding: '6px 10px', borderRadius: 6, background: '#f5f3ff', border: '2px solid ' + (trace ? '#7c3aed' : '#c4b5fd'), display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center', fontSize: 13 }}>
                                {!trace ? (
                                    <>
                                        <strong style={{ color: '#4c1d95' }}>🧭 Zones de recherche :</strong>
                                        <select data-ligne-a-tracer value={ligneATracer} onChange={(e) => setLigneATracer(e.target.value)} style={{ padding: '3px 6px', border: '1px solid #c4b5fd', borderRadius: 6, maxWidth: 380 }}>
                                            <option value="">— Choisir la zone (ligne du tableau SSF 035) —</option>
                                            {[...zonesRecherche].reverse().map(z => <option key={z.id} value={z.id}>n° {z.numero} — {z.equipe}{z.zone ? ' — ' + z.zone : ''}{z.traces && Object.keys(z.traces).some(k => topos.some(t => t.id === k) && (z.traces[k] || []).length) ? ' (tracée)' : ''}</option>)}
                                        </select>
                                        <button data-commencer-trace disabled={!ligneATracer} onClick={() => { setTrace({ idLigne: ligneATracer, idTopo: null, points: [] }); }}
                                            style={topoStyleBouton({ fontSize: 12, background: ligneATracer ? '#7c3aed' : '#e5e7eb', color: ligneATracer ? 'white' : '#6b7280', borderColor: '#7c3aed' })}>✏️ Tracer sur la topo</button>
                                        {(() => { const z = zonesRecherche.find(l => l.id === ligneATracer); return z && z.traces && Object.keys(z.traces).some(k => topos.some(t => t.id === k)) ? (
                                            <button data-effacer-trace onClick={() => effacerTrace(z)} style={topoStyleBouton({ fontSize: 12, color: '#b91c1c' })}>✖ Effacer le tracé</button>) : null; })()}
                                        {zonesRecherche.length === 0 && <span style={{ color: '#6b7280' }}>aucune équipe de recherche engagée</span>}
                                    </>
                                ) : (
                                    <>
                                        <strong style={{ color: '#4c1d95' }}>✏️ Cliquez le long de la galerie parcourue{trace.idTopo ? '' : ' (sur la topo de votre choix)'} : {trace.points.length} point{trace.points.length > 1 ? 's' : ''}</strong>
                                        <button onClick={() => setTrace({ ...trace, points: trace.points.slice(0, -1), idTopo: trace.points.length > 1 ? trace.idTopo : null })} disabled={!trace.points.length} style={topoStyleBouton({ fontSize: 12 })}>↶ Retirer le dernier point</button>
                                        <button data-terminer-trace onClick={terminerTrace} disabled={trace.points.length < 2} style={topoStyleBouton({ fontSize: 12, background: trace.points.length > 1 ? '#15803d' : '#e5e7eb', color: trace.points.length > 1 ? 'white' : '#6b7280', borderColor: '#15803d' })}>✓ Terminer</button>
                                        <button onClick={() => setTrace(null)} style={topoStyleBouton({ fontSize: 12 })}>Annuler</button>
                                    </>
                                )}
                            </div>
                        )}
                        {placement && toposDePlacement && (
                            <div style={{ marginBottom: 6, padding: '6px 10px', borderRadius: 6, background: '#fef3c7', border: '2px solid #f59e0b', fontWeight: 700 }}>
                                📍 Cliquez sur la topo « {toposDePlacement.nom} » à l'emplacement {repereAPlacer ? <>du repère <strong>{topoNomRepere(repereAPlacer.r)}</strong></> : <>du point phone <strong>{placement.lettre}</strong></>} (Échap pour annuler).
                                {dejaPlace && <button data-retirer-placement onClick={retirerPlacement}
                                    style={topoStyleBouton({ marginLeft: 10, fontSize: 12, padding: '2px 8px', color: '#b91c1c' })}>✖ Retirer de cette topo</button>}
                                <button onClick={() => setPlacement(null)} style={topoStyleBouton({ marginLeft: 6, fontSize: 12, padding: '2px 8px' })}>Annuler</button>
                            </div>
                        )}
                        <div style={{ display: 'flex', gap: 10 }}>
                            {vue(gauche, droite ? (id) => { if (droite && id === droite.id) setIdDroite(gauche.id); setIdGauche(id); } : null)}
                            {droite && vue(droite, (id) => { if (id === gauche.id) setIdGauche(droite.id); setIdDroite(id); })}
                        </div>
                        {/* Légende */}
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: 8, fontSize: 12, color: '#374151', alignItems: 'center' }}>
                            <strong>Légende :</strong>
                            {['entree', 'souterre', 'sortie', 'surface', 'PC'].map(t => (
                                <span key={t} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                                    <span style={{ width: 14, height: 14, borderRadius: '50%', background: TOPO_TYPES_PP[t].couleur, border: '2px solid white', boxShadow: `0 0 0 1px ${TOPO_TYPES_PP[t].couleur}` }} />
                                    📞 {TOPO_TYPES_PP[t].libelle}
                                </span>
                            ))}
                            <span>|</span>
                            {/* Repères : seulement les types posés */}
                            {reperesAffiches.map(({ r }) => topoTypeRepere(r)).filter((t, i, l) => l.findIndex(x => x.icone === t.icone && x.libelle === t.libelle) === i)
                                .map(t => <span key={t.icone + t.libelle}>{t.icone} {t.libelle.split(' (')[0]}</span>)}
                            {reperesAffiches.length > 0 && <span>|</span>}
                            {zonesRecherche.some(z => z.traces && Object.keys(z.traces).length) && (
                                <>
                                    <span>🧭 Zones :</span>
                                    {Object.entries(RESULTATS_RECHERCHE).map(([k, r]) => <span key={k} style={{ display: 'flex', alignItems: 'center', gap: 3 }}><span style={{ width: 18, height: 5, background: r.couleur, borderRadius: 3 }} />{r.libelle}</span>)}
                                    <span style={{ display: 'flex', alignItems: 'center', gap: 3 }}><span style={{ width: 18, height: 5, background: '#6b7280', borderRadius: 3 }} />En cours</span>
                                    <span>|</span>
                                </>
                            )}
                            {TOPO_ETATS_APPEL.map(et => (
                                <span key={et.couleur} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                                    <span style={{ width: 18, height: 12, borderRadius: 999, border: `3px solid ${et.couleur}` }} />👥 {et.libelle}
                                </span>
                            ))}
                        </div>
                    </div>

                    {/* Panneau : équipes, points phone */}
                    <div style={{ width: 270, flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 10, fontSize: 13 }}>
                        <div style={{ background: 'white', borderRadius: 10, border: '1px solid #e5e7eb', padding: 10 }}>
                            <p style={{ fontWeight: 800, marginBottom: 6 }}>👥 Équipes ({equipes.length})</p>
                            {equipes.length === 0 && <p style={{ color: '#6b7280' }}>Aucune équipe en cours.</p>}
                            {equipes.map(eq => {
                                const min = minutesDepuis(eq);
                                return (
                                    <div key={eq.nom} style={{ padding: '4px 6px', marginBottom: 3, borderRadius: 6, borderLeft: `6px solid ${eq.couleur}`, background: '#f9fafb' }}>
                                        <strong style={{ color: eq.couleur }}>{eq.nom}</strong>{civieres.some(c => c.equipe === eq.nom) && <span title="Porte la civière"> 🛏️</span>}
                                        {eq.dernier
                                            ? <span> · 📞 {eq.dernier.lettre} · <span style={{ color: topoEtatAppel(min).couleur, fontWeight: 700 }}>{topoDuree(min)}</span>{!placeSur(eq.dernier.lettre) ? <em style={{ color: '#b45309' }}> (point phone pas placé)</em> : null}</span>
                                            : <em style={{ color: '#6b7280' }}> · pas encore d'appel</em>}
                                        {eq.etapes.length > 0 && (
                                            <button onClick={() => setTrajet(trajet === eq.nom ? null : eq.nom)} title={trajet === eq.nom ? 'Masquer le trajet' : 'Afficher le trajet sur la topo'}
                                                style={{ float: 'right', cursor: 'pointer', fontSize: 12, opacity: trajet === eq.nom ? 1 : 0.55 }}>🧭</button>
                                        )}
                                    </div>
                                );
                            })}
                            {equipes.some(eq => !eq.dernier || !placeSur(eq.dernier.lettre)) && (
                                <p style={{ marginTop: 4, fontSize: 11, color: '#6b7280' }}>Une équipe apparaît sur la topo dès qu'une ligne de main courante indique son équipe et un point phone placé.</p>
                            )}
                        </div>
                        <div data-panneau-reperes style={{ background: 'white', borderRadius: 10, border: '1px solid #e5e7eb', padding: 10 }}>
                            <p style={{ fontWeight: 800, marginBottom: 6 }}>📌 Repères ({reperesAffiches.length})</p>
                            {reperesAffiches.length === 0 && <p style={{ color: '#6b7280' }}>{modifiable ? 'Aucun repère. Double-clic sur la topo, puis « 📌 Repère » : victime, point chaud, tente…' : 'Aucun repère.'}</p>}
                            {reperesAffiches.map(({ r, topo: t }) => {
                                const ty = topoTypeRepere(r);
                                return (
                                    <div key={t.id + r.id} style={{ display: 'flex', alignItems: 'center', gap: 5, marginBottom: 3, padding: '2px 6px', borderRadius: 6,
                                        borderLeft: `6px solid ${ty.couleur}`, background: r.type === 'victime' ? '#fef2f2' : '#f9fafb', fontWeight: r.type === 'victime' ? 800 : 400 }}>
                                        <span>{ty.icone}</span>
                                        <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={topoNomRepere(r)}>
                                            {topoNomRepere(r)}{r.type === 'civiere' ? (r.equipe ? ` · portée par ${r.equipe}` : ' · posée') : ''}{r.type === 'victime' && civieres.some(c => c.avecVictime) ? ' · dans la civière' : ''}
                                        </span>
                                        {modifiable ? affichees.map(ta => {
                                            const place = repereSur({ r, topo: t }, ta.id);
                                            const choisi = placement && placement.idRepere === r.id && placement.idTopo === ta.id;
                                            return (
                                                <button key={ta.id} data-placer-repere={ta.id} onClick={() => setPlacement(choisi ? null : { idRepere: r.id, idTopo: ta.id })}
                                                    title={`${place ? 'Déplacer ou retirer' : 'Placer'} sur « ${ta.nom} »`}
                                                    style={topoStyleBouton({ fontSize: 11, padding: '1px 5px', whiteSpace: 'nowrap', flexShrink: 0, fontWeight: 400,
                                                        background: choisi ? '#f59e0b' : place ? '#dcfce7' : 'white', borderColor: place ? '#86efac' : '#d1d5db' })}>
                                                    {affichees.length > 1 ? `${topoNomBouton(ta.nom)} ` : ''}{place ? '✔' : '📍'}
                                                </button>
                                            );
                                        }) : topos.length > 1 && <span title={`Posé sur la topo « ${t.nom} »`} style={{ fontSize: 11, color: '#6b7280', flexShrink: 0 }}>{topoNomBouton(t.nom)}</span>}
                                    </div>
                                );
                            })}
                            {modifiable && reperesAffiches.length > 0 && topos.length > 1 && <p style={{ marginTop: 4, fontSize: 11, color: '#6b7280' }}>Comme un point phone, un repère se place sur chaque topo : 📍 placer (puis clic sur l'image) ; ✔ : placé (clic pour déplacer ou retirer).</p>}
                        </div>
                        <div style={{ background: 'white', borderRadius: 10, border: '1px solid #e5e7eb', padding: 10 }}>
                            <p style={{ fontWeight: 800, marginBottom: 6 }}>📞 Points phone</p>
                            {pps.map(pp => (
                                <div key={pp.lettre} data-pp-ligne={pp.lettre} style={{ display: 'flex', alignItems: 'center', gap: 5, marginBottom: 4 }}>
                                    <span style={{ width: 24, height: 24, borderRadius: '50%', background: TOPO_TYPES_PP[pp.type].couleur, color: 'white', fontWeight: 900,
                                        fontSize: pp.lettre.length > 2 ? 8 : 11, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                                        opacity: placeSur(pp.lettre) ? 1 : 0.45 }}>{pp.lettre}</span>
                                    <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: placeSur(pp.lettre) ? '#111827' : '#9ca3af' }} title={pp.nom}>
                                        {pp.nom || TOPO_TYPES_PP[pp.type].libelle}
                                    </span>
                                    {modifiable && affichees.map(t => {
                                        const place = !!(t.positions || {})[pp.lettre];
                                        const choisi = placement && placement.lettre === pp.lettre && placement.idTopo === t.id;
                                        return (
                                            <button key={t.id} data-placer-topo={t.id} onClick={() => setPlacement(choisi ? null : { lettre: pp.lettre, idTopo: t.id })}
                                                title={`${place ? 'Déplacer ou retirer' : 'Placer'} sur « ${t.nom} »`}
                                                style={topoStyleBouton({ fontSize: 11, padding: '1px 5px', whiteSpace: 'nowrap', flexShrink: 0,
                                                    background: choisi ? '#f59e0b' : place ? '#dcfce7' : 'white', borderColor: place ? '#86efac' : '#d1d5db' })}>
                                                {affichees.length > 1 ? `${topoNomBouton(t.nom)} ` : ''}{place ? '✔' : '📍'}
                                            </button>
                                        );
                                    })}
                                </div>
                            ))}
                            {modifiable && <p style={{ marginTop: 4, fontSize: 11, color: '#6b7280' }}><strong>Double-clic sur la topo</strong> : nouveau point phone (ou repère) à cet endroit. 📍 : placer sur la topo (puis clic sur l'image) ; ✔ : placé (clic pour déplacer ou retirer).</p>}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
TopoTab = React.memo(TopoTab);
