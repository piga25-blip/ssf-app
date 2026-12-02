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
// Les durées s'arrêtent à l'heure de clôture (heureDeCalcul, donnees.js).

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
    if (minutes < 60) return `${Math.round(minutes)} min`;
    const h = Math.floor(minutes / 60), m = Math.round(minutes % 60);
    return `${h} h ${String(m).padStart(2, '0')}`;
};
const topoEtatAppel = (minutes) => TOPO_ETATS_APPEL.find(e => minutes < e.max);
// « Équipe 2A » → « É2A » (pastille courte)
const topoNomCourt = (nom) => String(nom || '').replace(/^Équipe\s*/i, 'É');
const topoCouleurEquipe = (nom, index) => {
    const m = String(nom || '').match(/(\d+)/);
    const n = m ? parseInt(m[1], 10) - 1 : index;
    return TOPO_COULEURS_EQUIPES[((n % TOPO_COULEURS_EQUIPES.length) + TOPO_COULEURS_EQUIPES.length) % TOPO_COULEURS_EQUIPES.length];
};

let TopoTab = ({ topos = [], pointsPhone = [], events = [], teams = [], masterSauveteursList = [], actions, connexion, estPrincipal, clotureInfo }) => {
    const [idTopo, setIdTopo] = useState(null);
    const topo = topos.find(t => t.id === idTopo) || topos[0] || null;
    const [echelle, setEchelle] = useState(null);           // null : ajustée à la largeur
    const [placement, setPlacement] = useState(null);       // lettre du point phone à placer
    const [popup, setPopup] = useState(null);               // { type: 'equipe' | 'pp', cle }
    const [trajet, setTrajet] = useState(null);             // nom de l'équipe dont le trajet est affiché
    const [message, setMessage] = useState(null);
    const [envoiEnCours, setEnvoiEnCours] = useState(false);
    const [renommage, setRenommage] = useState(null);       // nom en cours de saisie
    const [, setTic] = useState(0);
    const zoneRef = React.useRef(null);
    const glisse = React.useRef(null);
    const fichierRef = React.useRef(null);
    const attenteNouvelle = React.useRef(null);             // nombre de topos avant l'envoi
    const modifiable = !!estPrincipal && !clotureInfo;

    // Les durées avancent toutes seules (arrêtées à la clôture)
    useEffect(() => {
        if (clotureInfo) return;
        const t = setInterval(() => setTic(x => x + 1), 30000);
        return () => clearInterval(t);
    }, [clotureInfo]);
    const maintenant = heureDeCalcul(clotureInfo).getTime();

    // Nouvelle topo reçue : elle devient la topo affichée
    useEffect(() => {
        if (attenteNouvelle.current !== null && topos.length > attenteNouvelle.current) {
            setIdTopo(topos[topos.length - 1].id); attenteNouvelle.current = null; setEnvoiEnCours(false); setEchelle(null);
        }
    }, [topos.length]);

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
        const membres = (t.members || []).map(id => (masterSauveteursList.find(s => s.id === id) || {}).name || id);
        return { nom: t.name, equipe: t, couleur: topoCouleurEquipe(t.name, i), membres, chef: membres[0] || '', dernier: appels[appels.length - 1] || null, etapes };
    }), [teams, events, masterSauveteursList]);
    const equipeDe = (nom) => equipes.find(e => e.nom === nom);
    const minutesDepuis = (eq) => eq.dernier ? Math.max(0, (maintenant - eq.dernier.ts) / 60000) : null;

    const positions = (topo && topo.positions) || {};
    const equipesAuPoint = (lettre) => equipes.filter(e => e.dernier && e.dernier.lettre === lettre)
        .sort((a, b) => (b.dernier.ts - a.dernier.ts));
    const sansAppel = equipes.filter(e => !e.dernier);
    const horsTopo = equipes.filter(e => e.dernier && !positions[e.dernier.lettre]);

    // ===== Zoom et déplacement =====
    // Place disponible (mesurée, suivie quand la fenêtre change de taille) : « Ajuster » montre la topo entière
    const [tailleZone, setTailleZone] = useState({ l: 900, h: 600 });
    useEffect(() => {
        const zone = zoneRef.current;
        if (!zone) return;
        const mesurer = () => setTailleZone({ l: Math.max(200, zone.clientWidth - 20), h: Math.max(200, zone.clientHeight - 20) });
        mesurer();
        if (!window.ResizeObserver) return;
        const obs = new ResizeObserver(mesurer);
        obs.observe(zone);
        return () => obs.disconnect();
    }, [!!topo]);
    const echelleAjustee = topo ? Math.min(1.5, tailleZone.l / topo.largeur, tailleZone.h / topo.hauteur) : 1;
    const e = echelle || echelleAjustee;
    const zoomer = (facteur, cx, cy) => {
        const zone = zoneRef.current;
        if (!zone || !topo) return;
        const nouvelle = Math.min(4, Math.max(0.1, e * facteur));
        const px = cx === undefined ? zone.clientWidth / 2 : cx, py = cy === undefined ? zone.clientHeight / 2 : cy;
        const ix = (zone.scrollLeft + px) / e, iy = (zone.scrollTop + py) / e;   // point de l'image sous le curseur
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
        const echap = (ev) => { if (ev.key === 'Escape') { setPlacement(null); setPopup(null); } };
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
        if (!g || g.bouge || !topo) return;
        // Clic simple sur l'image : placement du point phone choisi, sinon fermeture de la fenêtre
        if (placement) {
            const r = ev.currentTarget.querySelector('[data-image-topo]').getBoundingClientRect();
            const x = (ev.clientX - r.left) / r.width, y = (ev.clientY - r.top) / r.height;
            if (x < 0 || x > 1 || y < 0 || y > 1) return;
            actions.placerPointPhoneTopo(topo.id, placement, x, y);
            setPlacement(null);
        } else if (!ev.target.closest('[data-marqueur-topo]')) setPopup(null);
    };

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

    // ===== Affichage =====
    const ouvrir = (type, cle) => setPopup(p => (p && p.type === type && p.cle === cle) ? null : { type, cle });
    const W = topo ? topo.largeur * e : 0, H = topo ? topo.hauteur * e : 0;
    const enPx = (pos) => ({ x: pos.x * W, y: pos.y * H });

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
        const pos = positions[lettre];
        if (!pos) return null;
        const { x, y } = enPx(pos);
        const pp = ppDe(lettre);
        const type = TOPO_TYPES_PP[pp.type];
        const presentes = equipesAuPoint(lettre);
        const actif = popup && popup.type === 'pp' && popup.cle === lettre;
        return (
            <div key={'pp-' + lettre} style={{ position: 'absolute', left: x, top: y, zIndex: actif ? 30 : 10 }}>
                <button data-marqueur-topo onClick={(ev) => { ev.stopPropagation(); ouvrir('pp', lettre); }}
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

    // Fenêtre d'explication, à côté du marqueur (point phone de l'équipe)
    const fenetre = () => {
        if (!popup || !topo) return null;
        const lettre = popup.type === 'pp' ? popup.cle : ((equipeDe(popup.cle) || {}).dernier || {}).lettre;
        const pos = lettre && positions[lettre];
        // À droite du point s'il y a la place (largeur de la zone d'affichage), sinon à gauche
        const px = pos ? enPx(pos) : null;
        const style = px
            ? { position: 'absolute', left: (px.x + 330 > Math.max(W, tailleZone.l)) ? Math.max(0, px.x - 320) : px.x + 30, top: Math.max(0, px.y + 30) } // sous les pastilles des équipes
            : { position: 'absolute', left: 10, top: 10 };
        const fermer = <button onClick={() => setPopup(null)} title="Fermer" style={{ float: 'right', fontSize: 18, lineHeight: '18px', color: '#6b7280', cursor: 'pointer' }}>×</button>;
        const cadre = (couleur, contenu) => (
            <div data-marqueur-topo className="fenetre-topo" onMouseDown={(ev) => ev.stopPropagation()} onMouseUp={(ev) => ev.stopPropagation()}
                style={{ ...style, zIndex: 50, width: 290, background: 'white', borderRadius: 10, boxShadow: '0 8px 24px rgba(0,0,0,.35)',
                    borderTop: `6px solid ${couleur}`, padding: '10px 12px', fontSize: 13, color: '#111827', cursor: 'auto' }}>
                {fermer}{contenu}
            </div>
        );
        if (popup.type === 'equipe') {
            const eq = equipeDe(popup.cle);
            if (!eq) return null;
            const min = minutesDepuis(eq), etat = eq.dernier ? topoEtatAppel(min) : null;
            const pp = eq.dernier ? ppDe(eq.dernier.lettre) : null;
            return cadre(eq.couleur, (
                <div>
                    <p style={{ fontWeight: 800, fontSize: 15, color: eq.couleur }}>👥 {eq.nom}</p>
                    {eq.equipe.mission && <p><strong>Mission :</strong> {eq.equipe.mission}{eq.equipe.typeMission ? ` (${eq.equipe.typeMission})` : ''}</p>}
                    {eq.chef && <p><strong>Chef :</strong> {eq.chef}</p>}
                    <p><strong>Membres ({eq.membres.length}) :</strong> {eq.membres.join(', ') || '—'}</p>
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
                        {derniers.map(ev => <p key={ev.id} style={{ fontSize: 12, color: '#374151' }}>{topoHeure(topoHorodatage(ev))}{ev.equipe ? ` · ${ev.equipe}` : ''} — {(ev.evenement || '').slice(0, 90)}{(ev.evenement || '').length > 90 ? '…' : ''}</p>)}
                    </div>
                )}
            </div>
        ));
    };

    // Trajet : flèches d'un point phone à l'autre, avec l'heure d'arrivée
    const dessinTrajet = () => {
        const eq = trajet && equipeDe(trajet);
        if (!eq) return null;
        const pts = eq.etapes.filter(et => positions[et.lettre]).map(et => ({ ...enPx(positions[et.lettre]), heure: topoHeure(et.debut) }));
        if (pts.length === 0) return null;
        return (
            <svg width={W} height={H} style={{ position: 'absolute', left: 0, top: 0, pointerEvents: 'none', zIndex: 5 }}>
                <defs>
                    <marker id="fleche-trajet" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
                        <path d="M 0 0 L 10 5 L 0 10 z" fill={eq.couleur} />
                    </marker>
                </defs>
                {pts.slice(1).map((p, i) => {
                    const a = pts[i], dx = p.x - a.x, dy = p.y - a.y, l = Math.hypot(dx, dy) || 1, r = 20;
                    return <line key={i} x1={a.x + dx / l * r} y1={a.y + dy / l * r} x2={p.x - dx / l * r} y2={p.y - dy / l * r}
                        stroke={eq.couleur} strokeWidth="4" strokeDasharray="8 5" markerEnd="url(#fleche-trajet)" opacity="0.9" />;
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

    const bouton = (style = {}) => ({ padding: '5px 10px', borderRadius: 6, fontWeight: 700, fontSize: 13, cursor: 'pointer', border: '1px solid #d1d5db', background: 'white', ...style });

    return (
        <div className="zone-topo">
            {/* Barre : choix de la topo, ajout, zoom */}
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                <span style={{ fontWeight: 800, fontSize: 18, color: '#1e3a8a', marginRight: 6 }}>🗺️ Topographie</span>
                {topos.map(t => (
                    <button key={t.id} onClick={() => { setIdTopo(t.id); setEchelle(null); setPopup(null); setPlacement(null); setRenommage(null); }}
                        style={bouton(topo && t.id === topo.id ? { background: '#1e3a8a', color: 'white', borderColor: '#1e3a8a' } : {})}>{t.nom}</button>
                ))}
                {modifiable && (
                    <>
                        <button onClick={() => fichierRef.current && fichierRef.current.click()} disabled={envoiEnCours}
                            style={bouton({ background: '#15803d', color: 'white', borderColor: '#15803d', opacity: envoiEnCours ? 0.6 : 1 })}>
                            {envoiEnCours ? '⏳ Envoi de la topo…' : '➕ Ajouter une topo (PNG, JPG)'}
                        </button>
                        <input ref={fichierRef} type="file" accept="image/png,image/jpeg" onChange={choisirFichier} style={{ display: 'none' }} />
                    </>
                )}
                {topo && (
                    <span style={{ marginLeft: 'auto', display: 'flex', gap: 4 }}>
                        <button onClick={() => zoomer(1 / 1.25)} title="Dézoomer (ou molette)" style={bouton()}>➖</button>
                        <button onClick={() => zoomer(1.25)} title="Zoomer (ou molette)" style={bouton()}>➕</button>
                        <button onClick={() => setEchelle(null)} title="Voir toute la topo" style={bouton()}>⛶ Topo entière</button>
                    </span>
                )}
            </div>
            {message && <p style={{ marginBottom: 8, fontWeight: 700, color: message.startsWith('⛔') ? '#b91c1c' : '#15803d' }}>{message}</p>}
            {clotureInfo && estPrincipal && topos.length > 0 && <p style={{ marginBottom: 8, fontSize: 13, color: '#374151' }}>🔒 Secours clôturé : topo en consultation seule, positions arrêtées à l'heure de clôture.</p>}

            {!topo ? (
                <div style={{ padding: 40, textAlign: 'center', background: '#f9fafb', borderRadius: 10, border: '2px dashed #d1d5db', color: '#4b5563' }}>
                    <p style={{ fontSize: 40 }}>🗺️</p>
                    <p style={{ fontWeight: 700, fontSize: 16 }}>Aucune topo pour ce secours.</p>
                    <p style={{ marginTop: 6 }}>{modifiable
                        ? 'Ajoutez le plan ou la coupe de la cavité (image PNG ou JPG), puis placez-y les points phone : les équipes s’afficheront au dernier point phone d’où elles ont appelé.'
                        : 'Le poste principal peut ajouter le plan ou la coupe de la cavité.'}</p>
                </div>
            ) : (
                <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                    {/* Topo */}
                    <div style={{ flex: 1, minWidth: 0 }}>
                        {placement && (
                            <div style={{ marginBottom: 6, padding: '6px 10px', borderRadius: 6, background: '#fef3c7', border: '2px solid #f59e0b', fontWeight: 700 }}>
                                📍 Cliquez sur la topo à l'emplacement du point phone <strong>{placement}</strong> (Échap pour annuler).
                                <button onClick={() => setPlacement(null)} style={bouton({ marginLeft: 10, fontSize: 12, padding: '2px 8px' })}>Annuler</button>
                            </div>
                        )}
                        <div ref={zoneRef} onMouseDown={appui} onMouseMove={deplacement} onMouseUp={relache} onMouseLeave={() => { glisse.current = null; }}
                            style={{ position: 'relative', height: '70vh', overflow: 'auto', background: '#e5e7eb', borderRadius: 10, border: '2px solid #9ca3af',
                                cursor: placement ? 'crosshair' : 'grab', userSelect: 'none' }}>
                            <div style={{ position: 'relative', width: W, height: H }}>
                                <img data-image-topo src={`/topos/${topo.fichier}`} alt={topo.nom} draggable={false}
                                    style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, background: 'white' }} />
                                {dessinTrajet()}
                                {Object.keys(positions).map(marqueurPP)}
                                {fenetre()}
                            </div>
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
                                    <button key={eq.nom} onClick={() => ouvrir('equipe', eq.nom)} style={{ display: 'block', width: '100%', textAlign: 'left', cursor: 'pointer',
                                        padding: '4px 6px', marginBottom: 3, borderRadius: 6, borderLeft: `6px solid ${eq.couleur}`, background: '#f9fafb' }}>
                                        <strong style={{ color: eq.couleur }}>{eq.nom}</strong>
                                        {eq.dernier
                                            ? <span> · 📞 {eq.dernier.lettre} · <span style={{ color: topoEtatAppel(min).couleur, fontWeight: 700 }}>{topoDuree(min)}</span>{!positions[eq.dernier.lettre] ? <em style={{ color: '#b45309' }}> (point phone pas placé)</em> : null}</span>
                                            : <em style={{ color: '#6b7280' }}> · pas encore d'appel</em>}
                                    </button>
                                );
                            })}
                            {(sansAppel.length > 0 || horsTopo.length > 0) && (
                                <p style={{ marginTop: 4, fontSize: 11, color: '#6b7280' }}>Une équipe apparaît sur la topo dès qu'une ligne de main courante indique son équipe et un point phone placé.</p>
                            )}
                        </div>
                        <div style={{ background: 'white', borderRadius: 10, border: '1px solid #e5e7eb', padding: 10 }}>
                            <p style={{ fontWeight: 800, marginBottom: 6 }}>📞 Points phone sur « {topo.nom} »</p>
                            {pps.map(pp => {
                                const place = !!positions[pp.lettre];
                                return (
                                    <div key={pp.lettre} style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                                        <span style={{ width: 24, height: 24, borderRadius: '50%', background: TOPO_TYPES_PP[pp.type].couleur, color: 'white', fontWeight: 900,
                                            fontSize: pp.lettre.length > 2 ? 8 : 11, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, opacity: place ? 1 : 0.45 }}>{pp.lettre}</span>
                                        <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: place ? '#111827' : '#9ca3af' }} title={pp.nom}>
                                            {pp.nom || TOPO_TYPES_PP[pp.type].libelle}
                                        </span>
                                        {modifiable && (
                                            <>
                                                <button onClick={() => setPlacement(placement === pp.lettre ? null : pp.lettre)} title={place ? 'Déplacer sur la topo' : 'Placer sur la topo'}
                                                    style={bouton({ fontSize: 11, padding: '1px 6px', background: placement === pp.lettre ? '#f59e0b' : 'white' })}>📍 {place ? 'Déplacer' : 'Placer'}</button>
                                                {place && <button onClick={() => actions.placerPointPhoneTopo(topo.id, pp.lettre, null, null)} title="Retirer de la topo"
                                                    style={bouton({ fontSize: 11, padding: '1px 6px' })}>✖</button>}
                                            </>
                                        )}
                                    </div>
                                );
                            })}
                            {modifiable && <p style={{ marginTop: 4, fontSize: 11, color: '#6b7280' }}>« 📍 Placer », puis clic sur la topo. Les points phone se créent dans « Gestion des points phone ».</p>}
                        </div>
                        {modifiable && (
                            <div style={{ background: 'white', borderRadius: 10, border: '1px solid #e5e7eb', padding: 10 }}>
                                <p style={{ fontWeight: 800, marginBottom: 6 }}>⚙️ Cette topo</p>
                                {renommage === null ? (
                                    <div style={{ display: 'flex', gap: 6 }}>
                                        <button onClick={() => setRenommage(topo.nom)} style={bouton({ fontSize: 12 })}>✏️ Renommer</button>
                                        <button onClick={() => { if (window.confirm(`Retirer la topo « ${topo.nom} » de ce secours ?\n\nLes positions des points phone sur cette topo seront perdues.`)) { actions.supprimerTopo(topo.id); setIdTopo(null); } }}
                                            style={bouton({ fontSize: 12, color: '#b91c1c', borderColor: '#fca5a5' })}>🗑️ Retirer</button>
                                    </div>
                                ) : (
                                    <div style={{ display: 'flex', gap: 6 }}>
                                        <input value={renommage} onChange={(ev) => setRenommage(ev.target.value)} autoFocus
                                            onKeyDown={(ev) => { if (ev.key === 'Enter' && renommage.trim()) { actions.renommerTopo(topo.id, renommage.trim()); setRenommage(null); } if (ev.key === 'Escape') setRenommage(null); }}
                                            style={{ flex: 1, minWidth: 0, border: '1px solid #d1d5db', borderRadius: 6, padding: '2px 6px' }} />
                                        <button onClick={() => { if (renommage.trim()) { actions.renommerTopo(topo.id, renommage.trim()); setRenommage(null); } }} style={bouton({ fontSize: 12 })}>✓</button>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};
TopoTab = React.memo(TopoTab);
