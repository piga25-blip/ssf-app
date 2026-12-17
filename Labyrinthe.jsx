// ============================================
// ONGLET 🧭 RECHERCHE LABYRINTHE (méthode SSF 034, tableau SSF 035)
// ============================================
// Visible seulement si la case « Recherche en cavité labyrinthique » est cochée dans les infos du
// secours. Les lignes se remplissent au départ et au retour des équipes (formulaire de la main
// courante, cases 🚀 Départ PC et 🏠 Retour PC) ; elles se corrigent ou s'ajoutent ici.
// Calculs (équipes suivantes, double vérification, ligne traitée, aides) : donnees.js.

const echapperLaby = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const heureLaby = (iso) => { const d = iso ? new Date(iso) : null; return d && !isNaN(d) ? d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : ''; };
const dureeLaby = (ms) => { const m = Math.max(0, Math.round(ms / 60000)); return Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0'); };
// Heure « hh:mm » saisie → ISO, le jour de la référence (ou aujourd'hui)
const isoDepuisHeure = (hhmm, reference) => {
    if (!hhmm) return null;
    const [h, m] = hhmm.split(':').map(Number);
    const d = reference ? new Date(reference) : new Date();
    if (isNaN(d)) return null;
    d.setHours(h, m, 0, 0);
    return d.toISOString();
};
// Nom du chef d'une équipe (premier membre)
const chefDeLEquipe = (teams, masterSauveteursList, nomEquipe) => {
    const t = (teams || []).find(x => x.name === nomEquipe && x.status !== 'dissolved') || (teams || []).find(x => x.name === nomEquipe);
    const s = t && t.members && t.members.length ? (masterSauveteursList || []).find(x => x.id === t.members[0]) : null;
    return s ? s.name : '';
};
// Membres (ids) d'une équipe à son départ, gardés avec la ligne de recherche
const membresDeLEquipe = (teams, nomEquipe) => [...membresRecherche({ equipe: nomEquipe }, teams)];
const nomsSauveteursLaby = (ids, masterSauveteursList) => ids.map(id => ((masterSauveteursList || []).find(s => s.id === id) || {}).name).filter(Boolean).join(', ');
// Libellé court d'une ligne (choix de la zone reprise)
const libelleLigneLaby = (l) => `n° ${l.numero} — ${l.equipe}${l.zone ? ' — ' + l.zone : ''}${l.resultat ? ' (' + RESULTATS_RECHERCHE[l.resultat].libelle.toLowerCase() + ')' : l.retour ? '' : ' (en cours)'}`;

const STYLE_BOUTON_LABY = { border: 'none', borderRadius: 8, padding: '7px 12px', fontWeight: 700, fontSize: 13, color: 'white', cursor: 'pointer', whiteSpace: 'nowrap' };

// Pastille du résultat
const PastilleResultat = ({ resultat, enCours }) => {
    const r = RESULTATS_RECHERCHE[resultat];
    if (r) return <span style={{ background: r.couleur, color: 'white', borderRadius: 6, padding: '3px 8px', fontWeight: 700, whiteSpace: 'nowrap', display: 'inline-block' }}>{r.pastille} {r.libelle}</span>;
    return <span style={{ background: '#e5e7eb', color: '#374151', borderRadius: 6, padding: '3px 8px', fontWeight: 700, whiteSpace: 'nowrap', display: 'inline-block' }}>{enCours ? '⏳ En cours' : '— Non indiqué'}</span>;
};

// Choix du résultat (trois gros boutons) : formulaire de la main courante et correction d'une ligne
const ChoixResultatRecherche = ({ valeur, setValeur }) => (
    <div style={{ display: 'flex', gap: 10 }}>
        {Object.entries(RESULTATS_RECHERCHE).map(([cle, r]) => (
            <button key={cle} type="button" data-resultat-recherche={cle} onClick={() => setValeur(valeur === cle ? null : cle)}
                style={{ flex: 1, borderRadius: 10, padding: '10px 8px', fontWeight: 800, fontSize: 14, color: 'white', cursor: 'pointer', background: r.couleur,
                    opacity: !valeur || valeur === cle ? 1 : 0.4, border: valeur === cle ? '3px solid #111827' : '3px solid transparent' }}>
                {r.pastille} {r.libelle}
            </button>
        ))}
    </div>
);

// Mission de recherche au départ d'une équipe (formulaire de la main courante) : type, zone, zone reprise
const MissionRechercheMC = ({ valeur, setValeur, recherches, phase, equipe, teams, masterSauveteursList }) => {
    const tableau = tableauRecherches(recherches);
    // Vérification d'une zone par des sauveteurs qui l'ont déjà fouillée : prévenir avant le départ
    const reprise = (TYPES_RECHERCHE[valeur.type] || {}).verifie ? tableau.find(l => l.id === valeur.precedente) : null;
    const dejaPasses = reprise ? verificateursDejaPasses({ equipe }, reprise, teams) : [];
    // Toutes les lignes, la plus récente en tête (un départ latéral peut partir de l'axe encore en cours de pose)
    const reprises = [...tableau].reverse();
    const champ = { padding: '6px 8px', border: '1px solid #c4b5fd', borderRadius: 6, fontSize: 13, background: 'white', width: '100%' };
    return (
        <div data-mission-recherche style={{ background: '#f5f3ff', border: '1px solid #c4b5fd', borderRadius: 10, padding: '10px 12px', marginTop: 6 }}>
            <div style={{ fontWeight: 800, color: '#4c1d95', fontSize: 13, marginBottom: 6 }}>🧭 Mission de recherche (tableau SSF 035) — phase {phase} : {PHASES_LABYRINTHE[phase] || ''}</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.4fr 1.4fr', gap: 8 }}>
                <label style={{ fontSize: 11, fontWeight: 700 }}>Type
                    <select data-type-recherche value={valeur.type} onChange={(e) => setValeur({ ...valeur, type: e.target.value })} style={champ}>
                        <option value="">— Pas une recherche —</option>
                        {Object.entries(TYPES_RECHERCHE).map(([k, t]) => <option key={k} value={k}>{t.libelle} ({t.ra})</option>)}
                    </select>
                </label>
                <label style={{ fontSize: 11, fontWeight: 700 }}>Zone (départ latéral, galerie…)
                    <input data-zone-recherche value={valeur.zone} onChange={(e) => setValeur({ ...valeur, zone: e.target.value })} style={champ} placeholder="Ex. départ latéral n° 3" />
                </label>
                <label style={{ fontSize: 11, fontWeight: 700 }}>Reprend la zone de
                    <select data-precedente-recherche value={valeur.precedente} onChange={(e) => {
                        const p = tableau.find(l => l.id === e.target.value);
                        setValeur({ ...valeur, precedente: e.target.value, zone: valeur.zone || (p ? p.zone : '') });
                    }} style={champ}>
                        <option value="">— Nouvelle zone —</option>
                        {reprises.map(l => <option key={l.id} value={l.id}>{libelleLigneLaby(l)}</option>)}
                    </select>
                </label>
            </div>
            {dejaPasses.length > 0 && <div data-alerte-verificateur style={{ marginTop: 6, fontSize: 12, color: '#991b1b', fontWeight: 700 }}>
                ⚠️ {nomsSauveteursLaby(dejaPasses, masterSauveteursList)} {dejaPasses.length > 1 ? 'ont' : 'a'} déjà fouillé cette zone (ligne n° {reprise.numero}) : la méthode demande d'autres personnes pour la vérifier.</div>}
        </div>
    );
};

// Résultat au retour d'une équipe (formulaire de la main courante) ; déjà rempli s'il a été annoncé avant le retour
const ResultatRechercheMC = ({ ligne, valeur, setValeur }) => (
    <div data-resultat-recherche-mc style={{ background: '#f5f3ff', border: '1px solid #c4b5fd', borderRadius: 10, padding: '10px 12px', marginTop: 6 }}>
        <div style={{ fontWeight: 800, color: '#4c1d95', fontSize: 13 }}>🧭 Résultat de la recherche — {ligne.equipe}</div>
        <div style={{ fontSize: 12, color: '#4b5563', margin: '2px 0 8px' }}>
            Ligne n° {ligne.numero} : <b>{(TYPES_RECHERCHE[ligne.type] || TYPES_RECHERCHE.rapide).libelle.toLowerCase()}</b>{ligne.zone ? ` · zone « ${ligne.zone} »` : ''} · partie à {heureLaby(ligne.depart)} ({dureeLaby(Date.now() - (Date.parse(ligne.depart) || Date.now()))})
        </div>
        <ChoixResultatRecherche valeur={valeur.resultat} setValeur={(r) => setValeur({ ...valeur, resultat: r })} />
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 150px', gap: 8, marginTop: 8 }}>
            <label style={{ fontSize: 11, fontWeight: 700 }}>Observations de l'équipe
                <input data-observations-recherche value={valeur.observations} onChange={(e) => setValeur({ ...valeur, observations: e.target.value })}
                    style={{ padding: '6px 8px', border: '1px solid #c4b5fd', borderRadius: 6, fontSize: 13, width: '100%' }} placeholder="Terminus, départs non vus, n° de la dernière étiquette…" />
            </label>
            <label style={{ fontSize: 11, fontWeight: 700 }}>Fil posé, en m (facultatif)
                <input data-fil-recherche type="number" min="0" value={valeur.fil} onChange={(e) => setValeur({ ...valeur, fil: e.target.value })}
                    style={{ padding: '6px 8px', border: '1px solid #c4b5fd', borderRadius: 6, fontSize: 13, width: '100%' }} />
            </label>
        </div>
        {valeur.resultat === 'nonTerminee' && <div style={{ marginTop: 6, fontSize: 12, color: '#991b1b', fontWeight: 700 }}>⚠️ La zone restera « à réengager » dans le tableau SSF 035 jusqu'au départ d'une équipe qui la reprend.</div>}
        {valeur.resultat === 'victime' && <div style={{ marginTop: 6, fontSize: 12, color: '#166534', fontWeight: 700 }}>🟢 La ligne de main courante sera marquée importante.</div>}
        {!valeur.resultat && <div style={{ marginTop: 6, fontSize: 12, color: '#6b7280' }}>Sans résultat choisi, la ligne sera marquée « non indiqué » (à corriger dans l’onglet Recherche labyrinthe).</div>}
    </div>
);

// Fenêtre d'ajout ou de correction d'une ligne du tableau
const FormulaireLigneRecherche = ({ ligne, recherches, teams, masterSauveteursList, onEnregistrer, onSupprimer, onFermer }) => {
    const [v, setV] = React.useState({
        equipe: ligne ? ligne.equipe : '', chef: ligne ? ligne.chef : '', type: ligne ? ligne.type : 'rapide', zone: ligne ? ligne.zone : '',
        consignes: ligne ? ligne.consignes : '', precedente: ligne && ligne.precedente ? ligne.precedente : '',
        depart: heureLaby(ligne ? ligne.depart : new Date().toISOString()), retour: heureLaby(ligne && ligne.retour),
        resultat: ligne ? ligne.resultat : null, observations: ligne ? ligne.observations : '', fil: ligne && ligne.fil != null ? String(ligne.fil) : '',
    });
    const autres = tableauRecherches(recherches).filter(l => !ligne || l.id !== ligne.id);
    const equipes = [...new Set((teams || []).filter(t => t.status !== 'dissolved').map(t => t.name).concat(ligne ? [ligne.equipe] : []))].sort((a, b) => a.localeCompare(b, 'fr', { numeric: true }));
    const champ = { padding: '7px 9px', border: '1px solid #d1d5db', borderRadius: 7, fontSize: 14, width: '100%', background: 'white' };
    const lbl = { fontSize: 12, fontWeight: 700, color: '#374151', display: 'block' };
    const enregistrer = () => {
        if (!v.equipe.trim()) { alert('⚠️ Indiquez l’équipe.'); return; }
        if (!v.depart) { alert('⚠️ Indiquez l’heure de départ.'); return; }
        const depart = isoDepuisHeure(v.depart, ligne && ligne.depart);
        let retour = v.retour ? isoDepuisHeure(v.retour, depart) : null;
        if (retour && Date.parse(retour) < Date.parse(depart)) retour = new Date(Date.parse(retour) + 86400000).toISOString(); // retour après minuit
        onEnregistrer({
            equipe: v.equipe.trim(), chef: v.chef.trim(), type: v.type, zone: v.zone.trim(), consignes: v.consignes.trim(),
            precedente: v.precedente || null, depart, retour, resultat: v.resultat || null,
            ...(!ligne || ligne.equipe !== v.equipe.trim() ? { membres: membresDeLEquipe(teams, v.equipe.trim()) } : {}),
            observations: v.observations.trim(), fil: Number(v.fil) > 0 ? Number(v.fil) : null,
        });
    };
    return (
        <div className="fixed inset-0 flex items-center justify-center z-[200] p-4" style={{ backgroundColor: 'rgba(15,23,42,0.6)' }}>
            <div data-formulaire-recherche style={{ background: 'white', borderRadius: 12, width: 760, maxWidth: '96vw', maxHeight: '94vh', overflowY: 'auto', boxShadow: '0 20px 50px rgba(0,0,0,.35)' }}>
                <div style={{ background: '#4c1d95', color: 'white', padding: '12px 18px', fontSize: 17, fontWeight: 800 }}>
                    🧭 {ligne ? `Ligne n° ${ligne.numero} du tableau SSF 035` : 'Nouvelle ligne du tableau SSF 035'}
                </div>
                <div style={{ padding: '14px 18px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                    <label style={lbl}>Équipe
                        <input list="laby-equipes" value={v.equipe} onChange={(e) => setV({ ...v, equipe: e.target.value, chef: v.chef || chefDeLEquipe(teams, masterSauveteursList, e.target.value) })} style={champ} />
                        <datalist id="laby-equipes">{equipes.map(n => <option key={n} value={n} />)}</datalist>
                    </label>
                    <label style={lbl}>Chef d'équipe<input value={v.chef} onChange={(e) => setV({ ...v, chef: e.target.value })} style={champ} /></label>
                    <label style={lbl}>Type de recherche
                        <select value={v.type} onChange={(e) => setV({ ...v, type: e.target.value })} style={champ}>
                            {Object.entries(TYPES_RECHERCHE).map(([k, t]) => <option key={k} value={k}>{t.libelle} ({t.ra})</option>)}
                        </select>
                    </label>
                    <label style={lbl}>Reprend la zone de (équipe précédente)
                        <select value={v.precedente} onChange={(e) => setV({ ...v, precedente: e.target.value })} style={champ}>
                            <option value="">— Nouvelle zone —</option>
                            {autres.map(l => <option key={l.id} value={l.id}>{libelleLigneLaby(l)}</option>)}
                        </select>
                    </label>
                    <label style={lbl}>Zone<input data-zone-ligne value={v.zone} onChange={(e) => setV({ ...v, zone: e.target.value })} style={champ} /></label>
                    <div style={{ display: 'flex', gap: 10 }}>
                        <label style={{ ...lbl, flex: 1 }}>Départ<input type="time" value={v.depart} onChange={(e) => setV({ ...v, depart: e.target.value })} style={champ} /></label>
                        <label style={{ ...lbl, flex: 1 }}>Retour<input type="time" value={v.retour} onChange={(e) => setV({ ...v, retour: e.target.value })} style={champ} /></label>
                    </div>
                    <label style={{ ...lbl, gridColumn: '1 / 3' }}>Consignes données à l'équipe
                        <textarea rows={2} value={v.consignes} onChange={(e) => setV({ ...v, consignes: e.target.value })} style={{ ...champ, resize: 'vertical' }} />
                    </label>
                    <div style={{ gridColumn: '1 / 3' }}>
                        <span style={lbl}>Résultat {!v.retour && <span style={{ fontWeight: 400, color: '#6b7280' }}>(annoncé par téléphone : laissez l'heure de retour vide, l'équipe est encore sous terre)</span>}</span>
                        <div style={{ marginTop: 4 }}>
                            <ChoixResultatRecherche valeur={v.resultat} setValeur={(r) => setV({ ...v, resultat: r })} />
                        </div>
                    </div>
                    <label style={lbl}>Observations de l'équipe<input value={v.observations} onChange={(e) => setV({ ...v, observations: e.target.value })} style={champ} /></label>
                    <label style={lbl}>Fil posé, en m (facultatif)<input type="number" min="0" value={v.fil} onChange={(e) => setV({ ...v, fil: e.target.value })} style={champ} /></label>
                </div>
                <div style={{ padding: '10px 18px', background: '#f9fafb', borderTop: '1px solid #e5e7eb', display: 'flex', gap: 10, alignItems: 'center' }}>
                    {ligne && onSupprimer && <button type="button" onClick={onSupprimer} style={{ ...STYLE_BOUTON_LABY, background: '#b91c1c' }}>🗑️ Supprimer la ligne</button>}
                    <span style={{ flex: 1 }} />
                    <button type="button" onClick={onFermer} style={{ ...STYLE_BOUTON_LABY, background: '#9ca3af' }}>Annuler</button>
                    <button type="button" data-enregistrer-recherche onClick={enregistrer} style={{ ...STYLE_BOUTON_LABY, background: '#16a34a' }}>✓ Enregistrer</button>
                </div>
            </div>
        </div>
    );
};

// Impression du tableau SSF 035 (mêmes colonnes et couleurs que l'imprimé)
const imprimerSSF035 = (missionInfo, recherches) => {
    const t = tableauRecherches(recherches);
    const phase = (missionInfo && missionInfo.labyrinthe && missionInfo.labyrinthe.phase) || 1;
    const lignes = t.map(l => {
        const r = RESULTATS_RECHERCHE[l.resultat];
        return '<tr>' +
            '<td class="c b">' + l.numero + '<br><span class="eq">' + echapperLaby(l.equipe) + '</span></td>' +
            '<td>' + echapperLaby(l.chef) + '</td>' +
            '<td class="c b">' + l.ra + '</td>' +
            '<td>' + echapperLaby((TYPES_RECHERCHE[l.type] || {}).libelle || '') + (l.zone ? ' — ' + echapperLaby(l.zone) : '') + (l.consignes ? '<br>' + echapperLaby(l.consignes) : '') + '</td>' +
            '<td class="nw">Départ : <b>' + heureLaby(l.depart) + '</b><br>Retour : <b>' + (heureLaby(l.retour) || '') + '</b></td>' +
            '<td class="c" style="' + (r ? 'background:' + r.couleur + ';color:white;font-weight:bold' : '') + '">' + (r ? r.libelle : '') + '</td>' +
            '<td>' + echapperLaby(l.observations) + (l.fil ? '<br>Fil : ' + l.fil + ' m' : '') + '</td>' +
            '<td class="c">' + (l.precedenteLigne ? echapperLaby(l.precedenteLigne.equipe) + ' (n° ' + l.precedenteLigne.numero + ')' : '') + '</td>' +
            '<td class="c">' + l.suivantes.map(x => echapperLaby(x.equipe) + ' (n° ' + x.numero + ')').join('<br>') + '</td>' +
            '<td class="c">' + (l.doubleVerification ? '✔' : '') + '</td>' +
            '<td class="c" style="' + (l.traitee ? 'background:#16a34a;color:white;font-weight:bold' : '') + '">' + (l.traitee ? 'Traitée' : '') + '</td>' +
            '</tr>';
    }).join('');
    const html = '<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>SSF 035 - Gestion des équipes de recherche</title><style>' +
        '@page{size:A4 landscape;margin:10mm}body{font-family:Arial,sans-serif;font-size:11px;margin:12px}' +
        'h1{font-size:17px;margin:0}table{border-collapse:collapse;width:100%;margin-top:8px}th,td{border:1px solid #444;padding:4px;vertical-align:middle}' +
        'th{background:#1e3a8a;color:white;font-size:10.5px}.c{text-align:center}.b{font-weight:bold;font-size:13px}.eq{font-size:9.5px;font-weight:normal}.nw{white-space:nowrap}' +
        '.leg{font-size:10px;margin-top:6px}.bar{text-align:center;margin:10px}.bar button{padding:8px 20px;font-size:14px;margin:0 6px}@media print{.bar{display:none}}' +
        '</style></head><body><div class="bar"><button onclick="window.print()">🖨️ Imprimer</button><button onclick="window.close()">Fermer</button></div>' +
        '<h1>Gestion des équipes de recherche — Réf. SSF 035</h1>' +
        '<div>' + echapperLaby((missionInfo && missionInfo.nomCavite) || '') + (missionInfo && missionInfo.commune ? ' (' + echapperLaby(missionInfo.commune) + ')' : '') +
        ' · Phase ' + phase + ' : ' + echapperLaby(PHASES_LABYRINTHE[phase] || '') + ' · Imprimé le ' + new Date().toLocaleString('fr-FR') + '</div>' +
        '<table><thead><tr><th>N°<br>(équipe)</th><th>Chef d\'équipe</th><th>R / A</th><th>Consignes données à l\'équipe</th><th>Horaires</th><th>Résultat de l\'équipe (1)</th><th>Observations de l\'équipe</th><th>Équipe précédente</th><th>Équipe suivante sur la zone</th><th>Double vérification zone faite</th><th>Ligne traitée (2)</th></tr></thead>' +
        '<tbody>' + (lignes || '<tr><td colspan="11" class="c">Aucune équipe de recherche engagée.</td></tr>') + '</tbody></table>' +
        '<div class="leg">R : rapide · A : approfondie. (1) Bleu : rien trouvé · Rouge : non terminée · Vert : victime localisée · Pas de couleur : recherche en cours ou non terminée. ' +
        '(2) Vert : ligne traitée (recherche aboutie, rien trouvé ou victime localisée, éventuellement par les équipes suivantes).</div>' +
        '<div class="leg">Application SSF Unifiée V' + APP_VERSION + '</div></body></html>';
    const w = window.open('', '_blank');
    if (w) { w.document.write(html); w.document.close(); }
};

// Impression des étiquettes (SSF 036 à 039) avec le numéro d'équipe : 20 par équipe
const imprimerEtiquettes = (equipe, approfondie) => {
    const couleur = approfondie ? '#fde047' : '#ffffff';
    const titre = approfondie ? 'Recherche approfondie' : 'Recherche rapide';
    const etiq = (haut, bas) => '<div class="e"><div class="n">' + echapperLaby(equipe) + '</div><div class="t">' + haut + '</div><div class="s">' + bas + '</div></div>';
    const departs = Array.from({ length: 10 }, () => etiq(titre, 'non terminée ☐ &nbsp; rien trouvé ☐')).join('');
    const fins = Array.from({ length: 10 }, () => etiq('FIN de FIL', titre)).join('');
    const html = '<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>Étiquettes ' + echapperLaby(equipe) + '</title><style>' +
        '@page{size:A4;margin:8mm}body{font-family:Arial,sans-serif;margin:8px}h2{font-size:14px;margin:6px 0}' +
        '.g{display:grid;grid-template-columns:repeat(5,1fr);gap:4mm}.e{border:1.5px solid #333;border-radius:3mm;background:' + couleur + ';padding:3mm;text-align:center;height:30mm;display:flex;flex-direction:column;justify-content:center;-webkit-print-color-adjust:exact;print-color-adjust:exact}' +
        '.n{font-size:16px;font-weight:bold}.t{font-size:11px;font-weight:bold;margin-top:2mm}.s{font-size:9.5px;margin-top:1mm}' +
        '.bar{text-align:center;margin:8px}.bar button{padding:8px 20px;font-size:14px;margin:0 6px}@media print{.bar{display:none}}' +
        '</style></head><body><div class="bar"><button onclick="window.print()">🖨️ Imprimer</button><button onclick="window.close()">Fermer</button></div>' +
        '<h2>Marquage de départ — ' + titre + ' (SSF ' + (approfondie ? '037' : '036') + ')</h2><div class="g">' + departs + '</div>' +
        '<h2>Fin de fil — ' + titre + ' (SSF ' + (approfondie ? '039' : '038') + ')</h2><div class="g">' + fins + '</div>' +
        '<p style="font-size:10px">À découper et fixer sur le fil avec un trombone. ' + (approfondie ? 'Étiquettes jaunes : recherche approfondie.' : 'Étiquettes blanches : recherche rapide.') + '</p></body></html>';
    const w = window.open('', '_blank');
    if (w) { w.document.write(html); w.document.close(); }
};

const RechercheLabyrintheTab = ({ recherches, missionInfo, teams, masterSauveteursList, actions, estPrincipal, peutSaisir, clotureInfo }) => {
    const [maintenant, setMaintenant] = React.useState(() => heureDeCalcul(clotureInfo));
    React.useEffect(() => {
        setMaintenant(heureDeCalcul(clotureInfo));
        if (clotureInfo) return;
        const id = setInterval(() => setMaintenant(new Date()), 30000);
        return () => clearInterval(id);
    }, [clotureInfo]);
    const [edition, setEdition] = React.useState(null); // null, 'nouvelle' ou une ligne
    const [equipeEtiquettes, setEquipeEtiquettes] = React.useState('');
    const laby = (missionInfo && missionInfo.labyrinthe) || {};
    const phase = laby.phase || 1;
    const aides = aidesRecherche(recherches, maintenant.getTime(), teams);
    const t = aides.tableau;
    const modifiable = peutSaisir && !clotureInfo;
    const changerPhase = (p) => actions.definirInfosSecours({ ...missionInfo, labyrinthe: { ...laby, actif: true, phase: p } });
    const equipesActives = (teams || []).filter(x => x.status !== 'dissolved').map(x => x.name).sort((a, b) => a.localeCompare(b, 'fr', { numeric: true }));
    const cellule = { border: '1px solid #d1d5db', padding: '6px', verticalAlign: 'middle', fontSize: 12.5 };
    const entete = { background: '#1e3a8a', color: 'white', padding: '7px 6px', fontWeight: 700, border: '1px solid #1e3a8a', textAlign: 'center', fontSize: 12 };
    const aide = (couleur, fond) => ({ borderLeft: '5px solid ' + couleur, background: fond, borderRadius: 8, padding: '8px 11px', fontSize: 13, marginBottom: 8 });
    const pourcentFil = laby.filDisponible ? Math.min(100, Math.round(aides.fil / laby.filDisponible * 100)) : null;

    return (
        <div data-onglet-labyrinthe style={{ padding: '14px 18px', display: 'flex', gap: 16, alignItems: 'flex-start' }}>
            <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
                    <div style={{ fontSize: 19, fontWeight: 800, marginRight: 'auto' }}>Gestion des équipes de recherche <span style={{ fontWeight: 400, color: '#6b7280', fontSize: 14 }}>(SSF 035)</span></div>
                    {estPrincipal && !clotureInfo ? (
                        <select data-phase-labyrinthe value={phase} onChange={(e) => changerPhase(parseInt(e.target.value))} title="Phase en cours de la méthode SSF 034"
                            style={{ ...STYLE_BOUTON_LABY, background: '#7c3aed' }}>
                            {Object.entries(PHASES_LABYRINTHE).map(([n, l]) => <option key={n} value={n} style={{ color: 'black', background: 'white' }}>🧭 Phase {n} — {l}</option>)}
                        </select>
                    ) : <span style={{ ...STYLE_BOUTON_LABY, background: '#7c3aed', cursor: 'default' }}>🧭 Phase {phase} — {PHASES_LABYRINTHE[phase]}</span>}
                    {modifiable && <button type="button" data-ajouter-recherche onClick={() => setEdition('nouvelle')} style={{ ...STYLE_BOUTON_LABY, background: '#2563eb' }}>➕ Ajouter une ligne</button>}
                    <button type="button" data-imprimer-035 onClick={() => imprimerSSF035(missionInfo, recherches)} style={{ ...STYLE_BOUTON_LABY, background: '#0f766e' }}>🖨️ Imprimer la SSF 035</button>
                    <span style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}>
                        <select value={equipeEtiquettes} onChange={(e) => setEquipeEtiquettes(e.target.value)} title="Équipe dont imprimer les étiquettes"
                            style={{ padding: '6px', border: '1px solid #d97706', borderRadius: 8, fontSize: 13 }}>
                            <option value="">Équipe…</option>
                            {equipesActives.map(n => <option key={n} value={n}>{n}</option>)}
                        </select>
                        <button type="button" disabled={!equipeEtiquettes} onClick={() => imprimerEtiquettes(equipeEtiquettes, phase >= 3)}
                            title={phase >= 3 ? 'Étiquettes jaunes SSF 037 et 039 (recherche approfondie)' : 'Étiquettes blanches SSF 036 et 038 (recherche rapide)'}
                            style={{ ...STYLE_BOUTON_LABY, background: equipeEtiquettes ? '#b45309' : '#d6d3d1' }}>🏷️ Étiquettes {phase >= 3 ? '037 / 039' : '036 / 038'}</button>
                    </span>
                </div>
                <div style={{ overflowX: 'auto' }}>
                <table style={{ borderCollapse: 'collapse', width: '100%' }}>
                    <thead><tr>
                        <th style={entete}>N°</th><th style={entete}>Équipe / chef</th><th style={entete}>R / A</th><th style={{ ...entete, width: '22%' }}>Consignes données à l'équipe</th>
                        <th style={entete}>Horaires</th><th style={entete}>Résultat</th><th style={{ ...entete, width: '18%' }}>Observations de l'équipe</th>
                        <th style={entete}>Éq. précédente</th><th style={entete}>Éq. suivante sur la zone</th><th style={entete}>Double vérif.</th><th style={entete}>Ligne traitée</th>
                        {modifiable && <th style={entete}></th>}
                    </tr></thead>
                    <tbody>
                        {t.length === 0 && (
                            <tr><td colSpan={modifiable ? 12 : 11} style={{ ...cellule, textAlign: 'center', color: '#6b7280', padding: 18 }}>
                                Aucune équipe de recherche engagée. Les lignes se remplissent au départ des équipes (main courante, « 🚀 Départ PC », mission de recherche).
                            </td></tr>
                        )}
                        {t.map(l => {
                            const aReengager = aides.aReengager.some(x => x.id === l.id);
                            return (
                                <tr key={l.id} data-ligne-recherche={l.numero} style={{ background: l.resultat === 'nonTerminee' && aReengager ? '#fef2f2' : 'white' }}>
                                    <td style={{ ...cellule, textAlign: 'center', fontWeight: 800, fontSize: 14 }}>{l.numero}</td>
                                    <td style={{ ...cellule, fontWeight: 600 }}>{l.equipe}<div style={{ fontWeight: 400, color: '#4b5563' }}>{l.chef}</div></td>
                                    <td style={{ ...cellule, textAlign: 'center' }}><span style={{ fontWeight: 800, borderRadius: 5, padding: '2px 7px', background: l.ra === 'A' ? '#fde047' : '#f3f4f6', border: '1px solid ' + (l.ra === 'A' ? '#ca8a04' : '#9ca3af') }}>{l.ra}</span></td>
                                    <td style={cellule}><b>{(TYPES_RECHERCHE[l.type] || {}).libelle}</b>{l.zone ? ' — ' + l.zone : ''}{l.consignes ? <div style={{ color: '#4b5563', whiteSpace: 'pre-wrap' }}>{l.consignes}</div> : null}</td>
                                    <td style={{ ...cellule, whiteSpace: 'nowrap' }}>Départ : <b>{heureLaby(l.depart)}</b><br />Retour : <b>{heureLaby(l.retour) || '—'}</b>
                                        {l.enCours && l.depart && <div style={{ fontSize: 11, color: maintenant - Date.parse(l.depart) > 3600000 ? '#b91c1c' : '#6b7280' }}>depuis {dureeLaby(maintenant - Date.parse(l.depart))}</div>}</td>
                                    <td style={{ ...cellule, textAlign: 'center' }}><PastilleResultat resultat={l.resultat} enCours={l.enCours} /></td>
                                    <td style={cellule}>{l.observations}{l.fil ? <div style={{ color: '#6b7280' }}>🧵 {l.fil} m</div> : null}</td>
                                    <td style={{ ...cellule, textAlign: 'center' }}>{l.precedenteLigne ? `${l.precedenteLigne.equipe} (n° ${l.precedenteLigne.numero})` : '—'}</td>
                                    <td style={{ ...cellule, textAlign: 'center', ...(aReengager ? { color: '#b91c1c', fontWeight: 800 } : {}) }}>
                                        {aReengager ? 'à réengager' : l.suivantes.map(x => `${x.equipe} (n° ${x.numero})`).join(', ')}</td>
                                    <td style={{ ...cellule, textAlign: 'center', fontSize: 15 }}>{l.doubleVerification ? '✅' : '☐'}</td>
                                    <td style={{ ...cellule, textAlign: 'center', ...(l.traitee ? { background: '#16a34a', color: 'white', fontWeight: 800 } : {}) }}>{l.traitee ? '✓ traitée' : ''}</td>
                                    {modifiable && <td style={{ ...cellule, textAlign: 'center' }}><button type="button" title="Corriger cette ligne" onClick={() => setEdition(l)} style={{ border: 'none', background: 'none', cursor: 'pointer', fontSize: 15 }}>✏️</button></td>}
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
                </div>
                <div style={{ fontSize: 12, color: '#4b5563', marginTop: 8 }}>
                    R : recherche rapide (étiquettes blanches) · A : recherche approfondie (étiquettes jaunes) · Résultat : 🔵 rien trouvé · 🔴 non terminée · 🟢 victime localisée.
                    Ligne traitée en vert quand la recherche a abouti, éventuellement par les équipes suivantes sur la zone.
                </div>
            </div>

            <div data-aides-labyrinthe style={{ width: 320, flexShrink: 0 }}>
                <div style={{ fontWeight: 800, fontSize: 15, marginBottom: 8 }}>💡 Aides au PC</div>
                {aides.aReengager.length > 0 && (
                    <div style={aide('#dc2626', '#fef2f2')}><b>{aides.aReengager.length} zone{aides.aReengager.length > 1 ? 's' : ''} à réengager</b>
                        {aides.aReengager.map(l => <div key={l.id}>{l.zone || 'Zone sans nom'} ({l.equipe}, non terminée{l.retour ? ' à ' + heureLaby(l.retour) : ', équipe encore sous terre'})</div>)}</div>
                )}
                {aides.prochainDepart && (
                    <div style={aide('#f59e0b', '#fffbeb')}><b>Espacement de 5 min</b><br />Prochain départ possible à {heureLaby(new Date(aides.prochainDepart).toISOString())} (dernier départ à {heureLaby(new Date(aides.dernierDepart).toISOString())}).</div>
                )}
                {aides.memeVerificateur.map(l => (
                    <div key={l.id} style={aide('#7c3aed', '#f5f3ff')}><b>Double vérification</b><br />{l.dejaPasses.length > 0
                        ? `${nomsSauveteursLaby(l.dejaPasses, masterSauveteursList)} (${l.equipe}) : zone déjà fouillée par ${l.dejaPasses.length > 1 ? 'ces sauveteurs' : 'ce sauveteur'} (ligne n° ${l.precedenteLigne.numero}). La méthode demande d'autres personnes.`
                        : `${l.equipe} vérifie une zone qu'elle a elle-même fouillée (ligne n° ${l.precedenteLigne.numero}) : la méthode demande une autre équipe.`}</div>
                ))}
                {aides.longues.length > 0 && (
                    <div style={aide('#2563eb', '#eff6ff')}><b>Équipes en recherche depuis plus d'1 h</b><br />{aides.longues.map(l => `${l.equipe} (${dureeLaby(maintenant - Date.parse(l.depart))})`).join(' · ')}</div>
                )}
                {aides.bilan.victime > 0 && (
                    <div style={aide('#16a34a', '#f0fdf4')}><b>🟢 Victime localisée</b><br />{t.filter(l => l.resultat === 'victime').map(l => `${l.equipe}${l.zone ? ' — ' + l.zone : ''} (${l.retour ? heureLaby(l.retour) : 'équipe encore sous terre'})`).join(' · ')}</div>
                )}
                {aides.aReengager.length === 0 && !aides.prochainDepart && aides.memeVerificateur.length === 0 && aides.longues.length === 0 && aides.bilan.victime === 0 && (
                    <div style={{ fontSize: 13, color: '#6b7280', marginBottom: 8 }}>Rien à signaler.</div>
                )}
                <div style={{ marginTop: 10, background: '#f9fafb', border: '1px solid #e5e7eb', borderRadius: 8, padding: '10px 12px', fontSize: 13 }}>
                    <b>Bilan — phase {phase} : {PHASES_LABYRINTHE[phase]}</b><br />
                    {aides.bilan.engagees} équipe{aides.bilan.engagees > 1 ? 's' : ''} engagée{aides.bilan.engagees > 1 ? 's' : ''} · {aides.bilan.rien} rien trouvé · {aides.bilan.nonTerminee} non terminée{aides.bilan.nonTerminee > 1 ? 's' : ''} · {aides.bilan.enCours} en cours{aides.bilan.victime ? ` · ${aides.bilan.victime} victime localisée` : ''}
                    <div style={{ marginTop: 6 }}>🧵 Fil posé : <b>{aides.fil.toLocaleString('fr-FR')} m</b>{laby.filDisponible ? ` sur ${Number(laby.filDisponible).toLocaleString('fr-FR')} m` : ''}</div>
                    {pourcentFil !== null && <div style={{ height: 8, background: '#e5e7eb', borderRadius: 4, marginTop: 4 }}><div style={{ width: pourcentFil + '%', height: 8, background: pourcentFil > 85 ? '#dc2626' : '#7c3aed', borderRadius: 4 }} /></div>}
                </div>
            </div>

            {edition && (
                <FormulaireLigneRecherche
                    ligne={edition === 'nouvelle' ? null : edition}
                    recherches={recherches}
                    teams={teams}
                    masterSauveteursList={masterSauveteursList}
                    onFermer={() => setEdition(null)}
                    onSupprimer={estPrincipal && edition !== 'nouvelle' ? () => {
                        if (!window.confirm(`Supprimer la ligne n° ${edition.numero} (${edition.equipe}) du tableau SSF 035 ?`)) return;
                        actions.supprimerRecherche(edition.id); setEdition(null);
                    } : null}
                    onEnregistrer={(champs) => {
                        const r = edition === 'nouvelle' ? actions.ajouterRecherche(champs) : actions.modifierRecherche(edition.id, champs);
                        if (r !== false) setEdition(null);
                    }}
                />
            )}
        </div>
    );
};
