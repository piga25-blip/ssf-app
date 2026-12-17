// ============================================
// COPIE DU SECOURS À IMPRIMER OU À ENVOYER (demande du 09/12/2026)
// ============================================
// Un seul document HTML, autonome (images des topos incluses) : il s'imprime, ou s'enregistre dans un
// fichier .html que l'on envoie (mail, WhatsApp…) depuis le PC ou depuis un smartphone. Le destinataire
// l'ouvre sur n'importe quel appareil, sans rien installer ni Internet.
// Deux sortes de copie :
// - partenaire (pompiers, gendarmerie…) : extrait partenaire (extraitPartenaire, donnees.js), topos sans
//   les noms des sauveteurs ni la précision donnée à la victime ;
// - CRON (conseillers techniques nationaux du SSF) : document INTERNE (extraitCRON, donnees.js) : main
//   courante entière ou catégories choisies, équipes avec leurs membres, effectifs, demande de renforts.
// Script simple (sans Babel) : chargé par index.html et partenaire.html, après extrait-partenaire.js.
// Les couleurs et icônes des topos viennent de Topo.jsx (lues au moment de fabriquer la copie).

// Demande de renforts à la CRON : liste à cocher, avec les quantités
var RENFORTS_CRON = [
    { id: 'ct', nom: 'Conseiller technique' },
    { id: 'gestion', nom: 'Gestionnaire (PC)' },
    { id: 'ce_evacuation', nom: "Chef d'équipe évacuation" },
    { id: 'eq_evacuation', nom: 'Équipier évacuation' },
    { id: 'asv', nom: 'Assistance victime (ASV)' },
    { id: 'medecin', nom: 'Médecin' },
    { id: 'infirmier', nom: 'Infirmier' },
    { id: 'plongeur', nom: 'Plongeur' },
    { id: 'desobstruction', nom: 'Désobstruction (artificier)' },
    { id: 'transmission', nom: 'Transmissions' },
    { id: 'pompage', nom: 'Pompage' },
    { id: 'releve', nom: 'Équipe de relève' },
    { id: 'materiel', nom: 'Matériel (préciser)' }
];

var STYLE_COPIE = ''
    + 'h2.section{color:#1e3a8a;font-size:17px;border-bottom:2px solid #1e3a8a;padding-bottom:3px;margin:22px 0 8px}'
    + '.interne{background:#fef2f2;border:2px solid #b91c1c;color:#b91c1c;font-weight:bold;padding:6px 10px;border-radius:6px;margin-top:8px;text-align:center}'
    + 'table.liste{width:100%;border-collapse:collapse;font-size:12px;margin-bottom:6px}'
    + 'table.liste th{background:#f3f4f6;text-align:left;border:1px solid #999;padding:4px 6px}'
    + 'table.liste td{border:1px solid #999;padding:4px 6px;vertical-align:top}'
    + '.chiffres{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:8px}'
    + '.chiffre{border:1px solid #999;border-radius:6px;padding:4px 10px;font-size:13px}'
    + '.chiffre b{font-size:17px}'
    + '.renforts{border:3px solid #b91c1c;border-radius:8px;padding:8px 12px;background:#fff7ed}'
    + '.topo-cadre{position:relative;width:100%;margin:0 auto;border:1px solid #999}'
    + '.topo-cadre img{width:100%;display:block}'
    + '.m{position:absolute;transform:translate(-50%,-50%);font-family:Arial,sans-serif;white-space:nowrap}'
    + '.pp{width:24px;height:24px;border-radius:50%;color:#fff;font-weight:900;font-size:12px;border:2px solid #fff;display:flex;align-items:center;justify-content:center}'
    + '.rp{width:22px;height:22px;border-radius:6px;background:#fff;font-size:13px;display:flex;align-items:center;justify-content:center}'
    + '.eqs{position:absolute;left:16px;top:0;transform:translateY(-50%);display:flex;flex-direction:column;gap:1px}'
    + '.eq{color:#fff;font-weight:bold;font-size:10px;padding:1px 5px;border-radius:9px;border:2px solid}'
    + '.etq{position:absolute;left:50%;top:13px;transform:translateX(-50%);color:#fff;font-weight:bold;font-size:9px;padding:0 4px;border-radius:3px}'
    + '.legende{font-size:11px;color:#333;margin-top:4px;display:flex;flex-wrap:wrap;gap:4px 12px}'
    + '*{-webkit-print-color-adjust:exact;print-color-adjust:exact}'
    + '.page-topo{break-before:page}'
    + '.paysage{page:paysage}'
    + '@page paysage{size:A4 landscape;margin:1cm}';

var echapperCopie = function (t) { return typeof echapperHTML === 'function' ? echapperHTML(t) : String(t || ''); };
var heureCopie = function (iso) {
    var d = iso ? new Date(iso) : null;
    return d && !isNaN(d) ? d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '';
};
var dureeCopie = function (minutes) {
    var m = Math.max(0, Math.round(minutes));
    return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0');
};

// ===== Une topo dessinée (image et marqueurs), sans programme : elle s'imprime telle quelle =====
// t : topo ({ id, nom, largeur, hauteur, positions, reperes }) ; donnees : { topos, pointsPhone, equipes, appels } ;
// image : adresse ou image incluse (data:) ; maintenant : heure de la copie (ms)
var dessinTopoCopie = function (t, donnees, image, maintenant) {
    var typesPP = typeof TOPO_TYPES_PP !== 'undefined' ? TOPO_TYPES_PP : {};
    var positions = t.positions || {};
    var pos = function (p) { return 'left:' + (p.x * 100).toFixed(2) + '%;top:' + (p.y * 100).toFixed(2) + '%'; };
    var html = '', legendePP = {}, legendeReperes = {};
    // Équipes à leur dernier point phone
    var derniers = {};
    (donnees.appels || []).forEach(function (a) {
        var ts = Date.parse(a.isoTimestamp) || 0;
        if (!derniers[a.equipe] || ts >= derniers[a.equipe].ts) derniers[a.equipe] = { lettre: a.pointPhone, ts: ts };
    });
    var equipes = (donnees.equipes || []).map(function (e, i) { return { nom: e.name, couleur: typeof topoCouleurEquipe === 'function' ? topoCouleurEquipe(e.name, i) : '#2563eb', dernier: derniers[e.name] || null }; });
    // Points phone placés sur cette topo, avec les équipes à côté
    (donnees.pointsPhone || []).forEach(function (pp) {
        var p = positions[pp.lettre];
        if (!p) return;
        var type = typeof topoTypePP === 'function' ? topoTypePP(pp) : 'autre';
        var couleur = pp.demonte ? '#9ca3af' : (typesPP[type] || { couleur: '#6b7280' }).couleur;
        legendePP[type] = true;
        var ici = equipes.filter(function (e) { return e.dernier && e.dernier.lettre === pp.lettre; }).sort(function (a, b) { return b.dernier.ts - a.dernier.ts; });
        html += '<div class="m" style="' + pos(p) + ';z-index:3">'
            + '<div class="pp" style="background:' + couleur + ';box-shadow:0 0 0 2px ' + couleur + (pp.demonte ? ';text-decoration:line-through' : '') + '">' + echapperCopie(pp.lettre) + '</div>'
            + (ici.length ? '<div class="eqs">' + ici.map(function (e) {
                var min = (maintenant - e.dernier.ts) / 60000;
                var etat = typeof topoEtatAppel === 'function' ? topoEtatAppel(min) : { couleur: '#16a34a' };
                return '<span class="eq" style="background:' + e.couleur + ';border-color:' + etat.couleur + '">' + echapperCopie(e.nom) + ' · ' + heureCopie(new Date(e.dernier.ts).toISOString()) + '</span>';
            }).join('') + '</div>' : '')
            + '</div>';
    });
    // Repères : ceux posés sur cette topo, et ceux des autres topos placés aussi sur celle-ci
    var reperes = [];
    (donnees.topos || []).forEach(function (autre) {
        (autre.reperes || []).forEach(function (r) {
            if (autre.id === t.id) reperes.push({ r: r, p: { x: r.x, y: r.y } });
            else if (r.places && r.places[t.id]) reperes.push({ r: r, p: r.places[t.id] });
        });
    });
    var victimeEnCiviere = reperes.some(function (x) { return x.r.type === 'civiere' && x.r.avecVictime; });
    reperes.forEach(function (x) {
        var r = x.r, p = x.p, decale = false;
        if (r.type === 'victime' && victimeEnCiviere) return;
        // Civière portée : au dernier point phone de son équipe, s'il est placé sur cette topo
        if (r.type === 'civiere' && r.equipe) {
            var d = derniers[r.equipe];
            if (d && positions[d.lettre]) { p = positions[d.lettre]; decale = true; }
        }
        var ty = typeof topoTypeRepere === 'function' ? topoTypeRepere(r) : { couleur: '#6b7280', icone: '📌', libelle: 'Repère' };
        legendeReperes[ty.icone + ' ' + ty.libelle.split(' (')[0]] = true;
        var etiquette = r.type === 'civiere' ? (r.avecVictime ? '🆘 ' : 'vide · ') + (r.equipe || 'posée') : (r.type === 'victime' || r.nom) ? (r.nom || ty.libelle) : '';
        html += '<div class="m" style="' + pos(p) + (decale ? ';margin-left:-26px;margin-top:20px' : '') + ';z-index:' + (r.type === 'victime' ? 5 : 4) + '">'
            + '<div class="rp" style="border:3px solid ' + ty.couleur + (r.type === 'victime' ? ';border-radius:50%' : '') + '">' + ty.icone + '</div>'
            + (etiquette ? '<span class="etq" style="background:' + ty.couleur + '">' + echapperCopie(etiquette.length > 28 ? etiquette.slice(0, 27) + '…' : etiquette) + '</span>' : '')
            + '</div>';
    });
    var paysage = t.largeur > t.hauteur;
    // Taille à l'impression : la topo entière sur une page (hauteur utile ≈ 17 cm en paysage, 24 cm en portrait)
    var largeurMax = ((paysage ? 17 : 24) * t.largeur / t.hauteur).toFixed(1);
    var legende = Object.keys(legendePP).map(function (k) { return (typesPP[k] ? '<span>📞 <b style="color:' + typesPP[k].couleur + '">●</b> ' + typesPP[k].libelle + '</span>' : ''); }).join('')
        + Object.keys(legendeReperes).map(function (k) { return '<span>' + echapperCopie(k) + '</span>'; }).join('')
        + (typeof TOPO_ETATS_APPEL !== 'undefined' ? TOPO_ETATS_APPEL.map(function (e) { return '<span><b style="color:' + e.couleur + '">▭</b> ' + e.libelle + '</span>'; }).join('') : '');
    return '<div class="page-topo' + (paysage ? ' paysage' : '') + '"><h2 class="section">🗺️ Topo : ' + echapperCopie(t.nom) + '</h2>'
        + '<div class="topo-cadre" style="max-width:min(' + t.largeur + 'px,' + largeurMax + 'cm)"><img src="' + image + '" alt="">' + html + '</div>'
        + '<div class="legende"><b>Légende :</b>' + legende + '</div></div>';
};

// ===== Images des topos, réduites (fichier léger pour une liaison téléphonique) =====
// Renvoie { idTopo: 'data:image/jpeg;base64,…' } ; une image illisible garde son adresse
var preparerImagesTopos = function (topos) {
    var resultat = {};
    return Promise.all((topos || []).map(function (t) {
        return new Promise(function (ok) {
            var img = new Image();
            img.onload = function () {
                try {
                    var echelle = Math.min(1, 1800 / Math.max(img.naturalWidth, img.naturalHeight));
                    var c = document.createElement('canvas');
                    c.width = Math.round(img.naturalWidth * echelle); c.height = Math.round(img.naturalHeight * echelle);
                    var g = c.getContext('2d');
                    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
                    g.drawImage(img, 0, 0, c.width, c.height);
                    resultat[t.id] = c.toDataURL('image/jpeg', 0.8);
                } catch (e) { resultat[t.id] = '/topos/' + t.fichier; }
                ok();
            };
            img.onerror = function () { resultat[t.id] = '/topos/' + t.fichier; ok(); };
            img.src = '/topos/' + t.fichier;
        });
    })).then(function () { return resultat; });
};

// ===== Sections du document =====
var tableLignesCopie = function (lignes, avecSecretaire) {
    lignes = (lignes || []).slice().reverse();
    if (!lignes.length) return '<p class="extrait-vide">Aucune ligne.</p>';
    return '<table class="extrait"><thead><tr><th>N°</th><th>Date et heure</th><th>Catégorie</th><th>Message</th><th>Point phone</th><th>Équipe</th>'
        + (avecSecretaire ? '<th>Secrétaire</th>' : '') + '</tr></thead><tbody>'
        + lignes.map(function (l) {
            return '<tr' + (l.important ? ' class="important"' : '') + '><td class="num">' + echapperCopie(l.numero) + '</td><td class="date">' + echapperCopie(l.dateHeure) + '</td>'
                + '<td>' + echapperCopie(typeof nomCategorieMC === 'function' ? nomCategorieMC(l.categorie) : l.categorie) + '</td>'
                + '<td class="msg">' + (l.important ? '<strong>⚠️ </strong>' : '') + echapperCopie(l.evenement).replace(/\n/g, '<br>') + '</td>'
                + '<td>' + echapperCopie(l.pointPhone) + '</td><td>' + echapperCopie(l.equipe) + '</td>'
                + (avecSecretaire ? '<td>' + echapperCopie(l.secretaire) + '</td>' : '') + '</tr>';
        }).join('') + '</tbody></table>';
};

var sectionRenforts = function (renforts) {
    var choisis = RENFORTS_CRON.filter(function (r) { return renforts.quantites && renforts.quantites[r.id] > 0; });
    if (!choisis.length && !renforts.commentaire) return '';
    return '<h2 class="section">🆘 Demande de renforts</h2><div class="renforts">'
        + (choisis.length ? '<table class="liste"><thead><tr><th>Besoin</th><th style="width:80px">Nombre</th></tr></thead><tbody>'
            + choisis.map(function (r) { return '<tr><td><b>' + echapperCopie(r.nom) + '</b></td><td><b>' + renforts.quantites[r.id] + '</b></td></tr>'; }).join('')
            + '</tbody></table>' : '')
        + (renforts.delai ? '<p><b>Délai souhaité :</b> ' + echapperCopie(renforts.delai) + '</p>' : '')
        + (renforts.commentaire ? '<p><b>Précisions :</b> ' + echapperCopie(renforts.commentaire).replace(/\n/g, '<br>') + '</p>' : '')
        + '</div>';
};

var sectionEffectifs = function (copie) {
    var s = copie.sauveteurs || [];
    var compter = function (cle) {
        var n = {};
        s.forEach(function (x) { var k = x[cle] || 'non renseigné'; n[k] = (n[k] || 0) + 1; });
        return Object.keys(n).sort().map(function (k) { return '<span class="chiffre">' + echapperCopie(cle === 'ssf' && k !== 'non renseigné' ? 'SSF ' + k : k) + ' : <b>' + n[k] + '</b></span>'; }).join('');
    };
    return '<h2 class="section">👥 Effectifs</h2>'
        + '<div class="chiffres"><span class="chiffre">Sauveteurs sur site : <b>' + s.length + '</b></span>'
        + '<span class="chiffre">Équipes en cours : <b>' + (copie.equipes || []).length + '</b></span>'
        + '<span class="chiffre">En équipe : <b>' + s.filter(function (x) { return x.equipe; }).length + '</b></span></div>'
        + '<p style="font-size:12px;margin:4px 0"><b>Activité du moment (planning) :</b></p><div class="chiffres">' + compter('activite') + '</div>'
        + '<p style="font-size:12px;margin:4px 0"><b>Par département :</b></p><div class="chiffres">' + compter('ssf') + '</div>'
        + (s.length ? '<table class="liste"><thead><tr><th>Sauveteur</th><th>SSF</th><th>Fonctions</th><th>Activité du moment</th><th>Équipe</th></tr></thead><tbody>'
            + s.map(function (x) { return '<tr><td>' + echapperCopie(x.nom) + '</td><td>' + echapperCopie(x.ssf) + '</td><td>' + echapperCopie(x.fonctions) + '</td><td>' + echapperCopie(x.activite) + '</td><td>' + echapperCopie(x.equipe) + '</td></tr>'; }).join('')
            + '</tbody></table>' : '');
};

var sectionEquipes = function (copie, maintenant) {
    var eqs = copie.equipes || [];
    return '<h2 class="section">🧗 Équipes en cours (' + eqs.length + ')</h2>'
        + (eqs.length ? '<table class="liste"><thead><tr><th>Équipe</th><th>Mission</th><th>Membres (chef en premier)</th><th>Dernier appel</th></tr></thead><tbody>'
            + eqs.map(function (e) {
                var d = e.dernierAppel, ts = d ? Date.parse(d.isoTimestamp) : 0;
                return '<tr><td><b>' + echapperCopie(e.nom) + '</b></td><td>' + echapperCopie(e.mission) + (e.typeMission ? ' (' + echapperCopie(e.typeMission) + ')' : '') + '</td>'
                    + '<td>' + e.membres.map(function (m, i) { return i === 0 ? '<b>' + echapperCopie(m) + '</b>' : echapperCopie(m); }).join(', ') + '</td>'
                    + '<td>' + (d ? 'PP ' + echapperCopie(d.lettre + (d.nom ? ' – ' + d.nom : '')) + ' à ' + heureCopie(d.isoTimestamp) + (ts ? ' (il y a ' + dureeCopie((maintenant - ts) / 60000) + ')' : '') : 'pas encore d’appel') + '</td></tr>';
            }).join('') + '</tbody></table>' : '<p class="extrait-vide">Aucune équipe en cours.</p>');
};

// ===== Le document complet =====
// copie : extraitPartenaire (avec topo) ou extraitCRON ; options : { type: 'partenaire' | 'cron', destinataire,
// heure (texte), maintenant (ms), mc, topos: [ids], equipes, effectifs, recherche (tableau SSF 035), renforts: { quantites, delai, commentaire },
// images: { idTopo: adresse }, boutonImprimer }
var htmlCopieSecours = function (copie, options) {
    options = options || {};
    var cron = options.type === 'cron';
    var maintenant = options.maintenant || Date.now();
    var heure = options.heure || new Date(maintenant).toLocaleString('fr-FR');
    var topo = copie.topo || { topos: [] };
    var toposChoisies = (topo.topos || []).filter(function (t) { return (options.topos || []).indexOf(t.id) >= 0; });
    var titre = cron ? 'Copie pour la CRON' : 'Extrait de la main courante SSF';
    var debut = cron && copie.debut ? Date.parse(copie.debut) : 0;
    var finCalcul = copie.clotureIso ? Date.parse(copie.clotureIso) : maintenant;
    var corps = '<div class="entete"><h1>' + titre + '</h1>'
        + '<div class="secours">' + echapperCopie(typeof titreSecoursExtrait === 'function' ? titreSecoursExtrait(copie) : copie.nomCavite) + '</div>'
        + '<div class="infos">Transmis à : <strong>' + (options.destinataire ? echapperCopie(options.destinataire) : '______________________') + '</strong>'
        + ' — Situation à ' + echapperCopie(heure) + (copie.cloture ? ' — Secours clôturé le ' + echapperCopie(copie.cloture) : '') + '</div>'
        + (debut ? '<div class="infos">Première ligne de main courante : ' + new Date(debut).toLocaleString('fr-FR') + ' — durée : ' + dureeCopie((finCalcul - debut) / 60000) + '</div>' : '')
        + (cron ? '<div class="interne">🔒 Document interne SSF – ne pas diffuser</div>' : '')
        + '</div>';
    if (cron && options.renforts) corps += sectionRenforts(options.renforts);
    if (cron && options.effectifs) corps += sectionEffectifs(copie);
    if (cron && options.equipes) corps += sectionEquipes(copie, maintenant);
    // Recherche en labyrinthe : résumé sans noms (partenaire, toujours) ou tableau SSF 035 complet (CRON, case cochée)
    if (copie.recherche && typeof htmlRechercheLabyrinthe === 'function' && (cron ? options.recherche : options.recherche !== false)) corps += htmlRechercheLabyrinthe(copie.recherche, cron);
    if (options.mc) {
        var cats = (copie.categories || []).map(function (c) { return typeof nomCategorieMC === 'function' ? nomCategorieMC(c) : c; }).join(', ');
        corps += '<h2 class="section">📋 Main courante' + (cron ? '' : ' abrégée') + ' (' + (copie.lignes || []).length + ' ligne' + ((copie.lignes || []).length > 1 ? 's' : '') + ')</h2>'
            + '<div class="infos" style="font-size:12px;color:#444;margin-bottom:6px">' + (cron
                ? 'Catégories : ' + echapperCopie(cats || 'aucune') + '. La plus récente en haut.'
                : 'Catégories transmises : ' + echapperCopie(cats || 'aucune') + ' (et lignes marquées « à transmettre »). Les numéros sont ceux de la main courante du PC SSF : les lignes non transmises n’apparaissent pas.') + '</div>'
            + tableLignesCopie(copie.lignes, cron);
    }
    toposChoisies.forEach(function (t) { corps += dessinTopoCopie(t, topo, (options.images || {})[t.id] || ('/topos/' + t.fichier), maintenant); });
    corps += '<div class="pied">Document établi par le PC SSF (Application SSF Unifiée) le ' + echapperCopie(heure) + '. Copie de la situation à cette heure : elle ne se met pas à jour.</div>';
    return '<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">'
        + '<title>' + echapperCopie(titre + ' — ' + (copie.nomCavite || '')) + '</title>'
        + '<style>' + (typeof STYLE_EXTRAIT_PARTENAIRE !== 'undefined' ? STYLE_EXTRAIT_PARTENAIRE : '') + STYLE_COPIE + '</style></head><body>'
        + (options.boutonImprimer ? '<div class="ne-pas-imprimer" style="text-align:right;margin-bottom:10px"><button onclick="window.print()" style="background:#b91c1c;color:#fff;padding:10px 20px;border:none;border-radius:5px;font-size:14px;font-weight:bold;cursor:pointer">🖨️ Imprimer</button></div>' : '')
        + corps + '</body></html>';
};

// Nom du fichier : « Copie_CRON_Gouffre_de_la_Combe_Noire_2026-12-09_14h30.html »
var nomFichierCopie = function (copie, type) {
    var d = new Date();
    var date = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')
        + '_' + String(d.getHours()).padStart(2, '0') + 'h' + String(d.getMinutes()).padStart(2, '0');
    var cavite = String(copie.nomCavite || 'secours').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '');
    return (type === 'cron' ? 'Copie_CRON_' : 'Extrait_SSF_') + cavite + '_' + date + '.html';
};

// Fabrique la copie (images des topos choisies incluses), puis l'imprime ou l'enregistre dans un fichier.
// action : 'imprimer' (nouvelle fenêtre, bouton 🖨️) ou 'fichier' (téléchargement). Renvoie une promesse.
var produireCopieSecours = function (copie, options, action) {
    var fenetre = action === 'imprimer' ? window.open('', '_blank') : null;
    if (action === 'imprimer' && !fenetre) return Promise.reject(new Error('La fenêtre d’impression n’a pas pu s’ouvrir.'));
    if (fenetre) fenetre.document.write('<p style="font-family:Arial;padding:20px">Préparation du document…</p>');
    var topos = ((copie.topo || {}).topos || []).filter(function (t) { return (options.topos || []).indexOf(t.id) >= 0; });
    return preparerImagesTopos(topos).then(function (images) {
        var html = htmlCopieSecours(copie, Object.assign({}, options, { images: images, boutonImprimer: true }));
        if (fenetre) {
            fenetre.document.open(); fenetre.document.write(html); fenetre.document.close();
            return null;
        }
        var nom = nomFichierCopie(copie, options.type);
        var url = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
        var a = document.createElement('a');
        a.href = url; a.download = nom;
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
        setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
        return { nom: nom, taille: html.length };
    });
};
