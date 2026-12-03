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

// ============================================
// UNE TOPO : image, zoom, points phone, équipes, fenêtre d'explication, trajet
// ============================================
let VueTopo = ({ topo, topos, choisirTopo, pps, ppDe, equipes, minutesDepuis, events, trajet, setTrajet,
    placement, placer, modifiable, actions, apresRetrait }) => {
    const [echelle, setEchelle] = useState(null);           // null : topo entière
    const [popup, setPopup] = useState(null);               // { type: 'equipe' | 'pp', cle }
    const [creation, setCreation] = useState(null);         // nouveau point phone (double-clic) : { x, y, lettre, nom, type }
    const [renommage, setRenommage] = useState(null);       // nom en cours de saisie
    const [tailleZone, setTailleZone] = useState({ l: 900, h: 600 });
    const zoneRef = React.useRef(null);
    const glisse = React.useRef(null);
    const enPlacement = !!placement && placement.idTopo === topo.id;

    useEffect(() => { setEchelle(null); setPopup(null); setRenommage(null); setCreation(null); }, [topo.id]);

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
        } else if (!ev.target.closest('[data-marqueur-topo]')) setPopup(null);
    };

    // ===== Nouveau point phone par double-clic sur la topo (poste principal) =====
    const LETTRES = Array.from({ length: 26 }, (_, i) => String.fromCharCode(65 + i));
    const lettresPrises = pps.map(p => p.lettre);
    const doubleClic = (ev) => {
        if (!modifiable || placement || ev.target.closest('[data-marqueur-topo]')) return;
        const r = ev.currentTarget.querySelector('[data-image-topo]').getBoundingClientRect();
        const x = (ev.clientX - r.left) / r.width, y = (ev.clientY - r.top) / r.height;
        if (x < 0 || x > 1 || y < 0 || y > 1) return;
        setPopup(null);
        setCreation({ x, y, lettre: LETTRES.find(l => !lettresPrises.includes(l)) || '', nom: '', type: 'souterre', erreur: null });
    };
    const creer = () => {
        const c = creation;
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
        const p = enPx(creation), type = TOPO_TYPES_PP[creation.type];
        const gauche = (p.x + 300 > Math.max(W, tailleZone.l)) ? Math.max(0, p.x - 290) : p.x + 24;
        const champ = { border: '1px solid #d1d5db', borderRadius: 6, padding: '3px 6px', fontSize: 13 };
        return (
            <>
                <div style={{ position: 'absolute', left: p.x - 14, top: p.y - 14, width: 28, height: 28, borderRadius: '50%', background: type.couleur, opacity: 0.6,
                    border: '3px dashed white', boxShadow: `0 0 0 2px ${type.couleur}`, zIndex: 40, pointerEvents: 'none', color: 'white', fontWeight: 900,
                    display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{creation.lettre}</div>
                <div data-marqueur-topo className="fiche-creation-pp" onMouseDown={(ev) => ev.stopPropagation()} onMouseUp={(ev) => ev.stopPropagation()} onDoubleClick={(ev) => ev.stopPropagation()}
                    style={{ position: 'absolute', left: gauche, top: Math.max(0, p.y + 20), zIndex: 50, width: 270, background: 'white', borderRadius: 10,
                        boxShadow: '0 8px 24px rgba(0,0,0,.35)', borderTop: `6px solid ${type.couleur}`, padding: '10px 12px', fontSize: 13, cursor: 'auto' }}>
                    <button onClick={() => setCreation(null)} title="Annuler" style={{ float: 'right', fontSize: 18, lineHeight: '18px', color: '#6b7280', cursor: 'pointer' }}>×</button>
                    <p style={{ fontWeight: 800, marginBottom: 6 }}>📞 Nouveau point phone ici</p>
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
                    {creation.erreur && <p style={{ color: '#b91c1c', fontWeight: 700, marginBottom: 6 }}>{creation.erreur}</p>}
                    <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                        <button onClick={() => setCreation(null)} style={topoStyleBouton({ fontSize: 12 })}>Annuler</button>
                        <button onClick={creer} style={topoStyleBouton({ fontSize: 12, background: '#15803d', color: 'white', borderColor: '#15803d' })}>✓ Créer et placer</button>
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
                <span style={{ fontSize: 13 }}>👥</span>{topoNomCourt(eq.nom)}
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
        return (
            <div key={'pp-' + lettre} style={{ position: 'absolute', left: x, top: y, zIndex: actif ? 30 : 10 }}>
                <button data-marqueur-topo data-pp-topo={lettre} onClick={(ev) => { ev.stopPropagation(); ouvrir('pp', lettre); }}
                    title={`Point phone ${lettre}${pp.nom ? ' – ' + pp.nom : ''} (${type.libelle})`}
                    style={{ position: 'absolute', left: -17, top: -17, width: 34, height: 34, borderRadius: '50%', background: type.couleur, color: 'white',
                        border: '3px solid white', boxShadow: `0 0 0 2px ${type.couleur}, 0 2px 5px rgba(0,0,0,.5)`, fontWeight: 900,
                        fontSize: lettre.length > 2 ? 10 : 14, cursor: 'pointer', padding: 0 }}>
                    {lettre}
                    <span style={{ position: 'absolute', right: -9, top: -9, fontSize: 12, background: 'white', borderRadius: '50%', width: 18, height: 18,
                        lineHeight: '18px', textAlign: 'center', boxShadow: '0 1px 2px rgba(0,0,0,.4)' }}>📞</span>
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

    // ===== Fenêtre d'explication, sous le point phone (à droite s'il y a la place, sinon à gauche) =====
    const fenetre = () => {
        if (!popup) return null;
        const equipe = popup.type === 'equipe' ? equipes.find(eq => eq.nom === popup.cle) : null;
        if (popup.type === 'equipe' && !equipe) return null;
        const lettre = popup.type === 'pp' ? popup.cle : (equipe.dernier || {}).lettre;
        const pos = lettre && positions[lettre];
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
                            <p><strong>📞 Dernier appel :</strong> {eq.dernier.lettre}{pp.nom ? ' – ' + pp.nom : ''} à {topoHeure(eq.dernier.ts)}</p>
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
                <p style={{ fontWeight: 800, fontSize: 15 }}>📞 Point phone {pp.lettre}{pp.nom ? ' – ' + pp.nom : ''}</p>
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
        const eq = trajet && equipes.find(x => x.nom === trajet);
        if (!eq) return null;
        const pts = eq.etapes.filter(et => positions[et.lettre]).map(et => ({ ...enPx(positions[et.lettre]), heure: topoHeure(et.debut) }));
        if (pts.length === 0) return null;
        const idFleche = 'fleche-trajet-' + topo.id;
        return (
            <svg width={W} height={H} style={{ position: 'absolute', left: 0, top: 0, pointerEvents: 'none', zIndex: 5 }}>
                <defs>
                    <marker id={idFleche} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
                        <path d="M 0 0 L 10 5 L 0 10 z" fill={eq.couleur} />
                    </marker>
                </defs>
                {pts.slice(1).map((p, i) => {
                    const a = pts[i], dx = p.x - a.x, dy = p.y - a.y, l = Math.hypot(dx, dy) || 1, r = 20;
                    return <line key={i} x1={a.x + dx / l * r} y1={a.y + dy / l * r} x2={p.x - dx / l * r} y2={p.y - dy / l * r}
                        stroke={eq.couleur} strokeWidth="4" strokeDasharray="8 5" markerEnd={`url(#${idFleche})`} opacity="0.9" />;
                })}
                {pts.map((p, i) => (
                    <g key={'h' + i}>
                        <rect x={p.x - 52} y={p.y - 10} width="32" height="16" rx="4" fill="white" stroke={eq.couleur} strokeWidth="1.5" />
                        <text x={p.x - 36} y={p.y + 2} textAnchor="middle" fontSize="10" fontWeight="700" fill={eq.couleur}>{p.heure}</text>
                    </g>
                ))}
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
                title={modifiable && !placement ? 'Double-clic : nouveau point phone à cet endroit' : undefined}
                style={{ position: 'relative', height: '70vh', overflow: 'auto', background: '#e5e7eb', borderRadius: 10,
                    border: enPlacement ? '3px solid #f59e0b' : '2px solid #9ca3af', cursor: enPlacement ? 'crosshair' : 'grab', userSelect: 'none' }}>
                <div style={{ position: 'relative', width: W, height: H }}>
                    <img data-image-topo src={`/topos/${topo.fichier}`} alt={topo.nom} draggable={false}
                        style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, background: 'white' }} />
                    {dessinTrajet()}
                    {Object.keys(positions).map(marqueurPP)}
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
let TopoTab = ({ topos = [], pointsPhone = [], events = [], teams = [], masterSauveteursList = [], actions, connexion, estPrincipal, clotureInfo }) => {
    const [idGauche, setIdGauche] = useState(null);
    const [idDroite, setIdDroite] = useState(null);
    const [coteACote, setCoteACote] = useState(() => storageGet('ssf_topo_cote_a_cote', 'false') === 'true');
    const [placement, setPlacement] = useState(null);       // { lettre, idTopo } : point phone à placer
    const [trajet, setTrajet] = useState(null);             // équipe dont le trajet est affiché (sur toutes les vues)
    const [message, setMessage] = useState(null);
    const [envoiEnCours, setEnvoiEnCours] = useState(false);
    const [, setTic] = useState(0);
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
        const echap = (ev) => { if (ev.key === 'Escape') setPlacement(null); };
        window.addEventListener('keydown', echap);
        return () => window.removeEventListener('keydown', echap);
    }, []);

    const afficher = (texte) => { setMessage(texte); setTimeout(() => setMessage(null), 6000); };

    // ===== Points phone et équipes =====
    const pps = React.useMemo(() => (pointsPhone || []).filter(pp => topoLettre(pp)).map(pp => ({
        lettre: topoLettre(pp), nom: typeof pp === 'object' ? (pp.nom || '') : '', type: topoTypePP(pp),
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
    const dejaPlace = toposDePlacement && (toposDePlacement.positions || {})[placement.lettre];
    const vue = (topo, choisir) => (
        <VueTopo key={topo.id} topo={topo} topos={topos} choisirTopo={choisir} pps={pps} ppDe={ppDe} equipes={equipes} minutesDepuis={minutesDepuis}
            events={events} trajet={trajet} setTrajet={setTrajet} modifiable={modifiable} actions={actions}
            placement={placement} placer={(x, y) => { actions.placerPointPhoneTopo(topo.id, placement.lettre, x, y); setPlacement(null); }}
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
                        {placement && toposDePlacement && (
                            <div style={{ marginBottom: 6, padding: '6px 10px', borderRadius: 6, background: '#fef3c7', border: '2px solid #f59e0b', fontWeight: 700 }}>
                                📍 Cliquez sur la topo « {toposDePlacement.nom} » à l'emplacement du point phone <strong>{placement.lettre}</strong> (Échap pour annuler).
                                {dejaPlace && <button onClick={() => { actions.placerPointPhoneTopo(placement.idTopo, placement.lettre, null, null); setPlacement(null); }}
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
                                        <strong style={{ color: eq.couleur }}>{eq.nom}</strong>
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
                            {modifiable && <p style={{ marginTop: 4, fontSize: 11, color: '#6b7280' }}><strong>Double-clic sur la topo</strong> : nouveau point phone à cet endroit. 📍 : placer sur la topo (puis clic sur l'image) ; ✔ : placé (clic pour déplacer ou retirer).</p>}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
TopoTab = React.memo(TopoTab);
