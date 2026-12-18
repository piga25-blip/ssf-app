// ============================================
// EXTRAIT DE LA MAIN COURANTE POUR LES PARTENAIRES (PC pompiers…)
// ============================================
// Mise en forme commune à la page des postes partenaires (partenaire.html, en direct par le réseau)
// et au document « Extrait pour un partenaire » imprimé depuis la main courante.
// L'extrait lui-même (lignes transmises et champs autorisés) est calculé par extraitPartenaire()
// dans donnees.js : ce fichier ne fait que l'afficher.
// Script simple (sans Babel) : chargé par index.html et par partenaire.html.

// Catégories de la main courante (liste unique, utilisée aussi par l'application)
var CATEGORIES_MC = [
    { id: 'secours', nom: '🚑 Secours', couleur: 'red' },
    { id: 'logistique', nom: '📦 Logistique', couleur: 'blue' },
    { id: 'communication', nom: '💬 Communication', couleur: 'green' },
    { id: 'equipe', nom: '👔 Équipe', couleur: 'purple' },
    { id: 'progression', nom: '📍 Progression', couleur: 'indigo' },
    { id: 'intendance', nom: '🍽️ Intendance', couleur: 'orange' },
    { id: 'incident', nom: '⚠️ Incident', couleur: 'yellow' },
    { id: 'administratif', nom: '📋 Administratif', couleur: 'gray' },
    { id: 'personnel', nom: '👤 Personnel', couleur: 'cyan' },
    // Lignes envoyées par le programme SSF Plongée (équipes PL n, gaz, charges, incidents plongée)
    { id: 'plongee', nom: '🤿 Plongée', couleur: 'cyan' },
    { id: 'autre', nom: '🎯 Autre', couleur: 'pink' }
];

var nomCategorieMC = function (id) {
    var c = CATEGORIES_MC.find(function (x) { return x.id === id; });
    return c ? c.nom : (id || '');
};

var echapperHTML = function (t) {
    return String(t === undefined || t === null ? '' : t)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
};

// Titre du secours : « Exercice — Gouffre de la Combe Noire (Chemaudin) »
var titreSecoursExtrait = function (extrait) {
    if (!extrait) return '';
    var type = extrait.typeSecours === 'exercice' ? 'Exercice' : 'Secours';
    return type + (extrait.nomCavite ? ' — ' + extrait.nomCavite : '') + (extrait.commune ? ' (' + extrait.commune + ')' : '');
};

// Tableau des lignes transmises, la plus récente en haut
var tableExtraitPartenaire = function (extrait) {
    var lignes = (extrait && extrait.lignes ? extrait.lignes.slice() : []).reverse();
    if (lignes.length === 0) return '<p class="extrait-vide">Aucune ligne transmise pour le moment.</p>';
    var html = '<table class="extrait"><thead><tr><th>N°</th><th>Date et heure</th><th>Catégorie</th><th>Message</th><th>Point phone</th><th>Équipe</th></tr></thead><tbody>';
    lignes.forEach(function (l) {
        html += '<tr' + (l.important ? ' class="important"' : '') + '>'
            + '<td class="num">' + echapperHTML(l.numero) + '</td>'
            + '<td class="date">' + echapperHTML(l.dateHeure) + '</td>'
            + '<td>' + echapperHTML(nomCategorieMC(l.categorie)) + '</td>'
            + '<td class="msg">' + (l.important ? '<strong>⚠️ </strong>' : '') + echapperHTML(l.evenement).replace(/\n/g, '<br>') + '</td>'
            + '<td>' + echapperHTML(l.pointPhone) + '</td>'
            + '<td>' + echapperHTML(l.equipe) + '</td>'
            + '</tr>';
    });
    return html + '</tbody></table>';
};

var STYLE_EXTRAIT_PARTENAIRE = ''
    + 'body{font-family:Arial,sans-serif;margin:20px;color:#000}'
    + '.entete{border-bottom:3px solid #b91c1c;padding-bottom:12px;margin-bottom:16px}'
    + '.entete h1{margin:0;color:#b91c1c;font-size:22px}'
    + '.entete .secours{font-size:18px;font-weight:bold;margin-top:6px}'
    + '.entete .infos{color:#444;font-size:13px;margin-top:6px}'
    + 'table.extrait{width:100%;border-collapse:collapse;font-size:13px}'
    + 'table.extrait th{background:#f3f4f6;text-align:left;border:1px solid #999;padding:6px}'
    + 'table.extrait td{border:1px solid #999;padding:6px;vertical-align:top}'
    + 'table.extrait td.num,table.extrait td.date{white-space:nowrap}'
    + 'table.extrait tr.important td{background:#fef2f2}'
    + '.extrait-vide{color:#666;font-style:italic}'
    + '.pied{margin-top:16px;color:#666;font-size:11px}'
    + '@media print{@page{margin:1cm}.ne-pas-imprimer{display:none}}';

// Document complet à imprimer (ou enregistrer en PDF) : destinataire et heure de l'extrait
// Recherche en cavité labyrinthique (SSF 034 / 035, 17/12/2026) : résumé (partenaire, sans noms) ou
// tableau complet (copie CRON, interne). r : extrait.recherche (resumeRecherche, donnees.js).
var ETATS_ZONE_RECHERCHE = {
    rien: { libelle: 'Rien trouvé', couleur: '#2563eb' },
    nonTerminee: { libelle: 'Non terminée', couleur: '#dc2626' },
    victime: { libelle: 'Victime localisée', couleur: '#16a34a' },
    enCours: { libelle: 'En cours', couleur: '#6b7280' },
    nonIndique: { libelle: 'Non indiqué', couleur: '#9ca3af' }
};
var htmlRechercheLabyrinthe = function (r, interne) {
    if (!r) return '';
    var h = function (iso) { var d = iso ? new Date(iso) : null; return d && !isNaN(d) ? d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : ''; };
    var pastille = function (etat) { var e = ETATS_ZONE_RECHERCHE[etat] || ETATS_ZONE_RECHERCHE.enCours; return '<span style="background:' + e.couleur + ';color:#fff;border-radius:4px;padding:1px 6px;font-weight:bold;white-space:nowrap;-webkit-print-color-adjust:exact;print-color-adjust:exact">' + e.libelle + '</span>'; };
    var b = r.bilan || {};
    var victimes = (r.zones || []).filter(function (z) { return z.etat === 'victime'; });
    var html = '<h2 class="section" style="color:#4c1d95;font-size:17px;border-bottom:2px solid #4c1d95;padding-bottom:3px;margin:18px 0 8px">🧭 Recherche en cavité labyrinthique — phase ' + r.phase + ' : ' + echapperHTML(r.phaseLibelle) + '</h2>'
        + (victimes.length ? '<div style="background:#dcfce7;border:2px solid #16a34a;color:#166534;font-weight:bold;padding:6px 10px;border-radius:6px;margin-bottom:6px">🟢 Victime localisée : '
            + victimes.map(function (z) { return echapperHTML(z.zone || 'zone n° ' + z.numero) + (z.retour ? ' (annoncée à ' + h(z.retour) + ')' : ''); }).join(' ; ') + '</div>' : '')
        + '<div style="font-size:13px;margin-bottom:6px">' + (b.engagees || 0) + ' équipe(s) de recherche engagée(s) · <b>' + (b.rien || 0) + '</b> zone(s) contrôlée(s) sans résultat · <b>'
        + (b.nonTerminee || 0) + '</b> non terminée(s) · <b>' + (b.enCours || 0) + '</b> en cours'
        + (r.aReengager && r.aReengager.length ? ' · <b style="color:#b91c1c">' + r.aReengager.length + ' zone(s) à réengager</b>' : '')
        + (interne && r.fil ? ' · fil posé : ' + r.fil.toLocaleString('fr-FR') + ' m' + (r.filDisponible ? ' sur ' + Number(r.filDisponible).toLocaleString('fr-FR') + ' m' : '') : '') + '</div>';
    if (!(r.zones || []).length) return html + '<p class="extrait-vide">Aucune équipe de recherche engagée pour le moment.</p>';
    var th = 'style="background:#f3f4f6;text-align:left;border:1px solid #999;padding:4px 6px"', td = 'style="border:1px solid #999;padding:4px 6px;vertical-align:top"';
    if (!interne) {
        return html + '<table style="width:100%;border-collapse:collapse;font-size:12px"><thead><tr><th ' + th + '>N°</th><th ' + th + '>Zone</th><th ' + th + '>Type</th><th ' + th + '>Équipe</th><th ' + th + '>Départ</th><th ' + th + '>Retour</th><th ' + th + '>État</th></tr></thead><tbody>'
            + r.zones.map(function (z) { return '<tr><td ' + td + '>' + z.numero + '</td><td ' + td + '>' + echapperHTML(z.zone) + '</td><td ' + td + '>' + echapperHTML(z.type) + '</td><td ' + td + '>' + echapperHTML(z.equipe) + '</td><td ' + td + '>' + h(z.depart) + '</td><td ' + td + '>' + h(z.retour) + '</td><td ' + td + '>' + pastille(z.etat) + '</td></tr>'; }).join('')
            + '</tbody></table>';
    }
    return html + '<table style="width:100%;border-collapse:collapse;font-size:11.5px"><thead><tr><th ' + th + '>N°</th><th ' + th + '>Équipe / chef</th><th ' + th + '>R/A</th><th ' + th + '>Consignes</th><th ' + th + '>Horaires</th><th ' + th + '>Résultat</th><th ' + th + '>Observations</th><th ' + th + '>Préc.</th><th ' + th + '>Suiv.</th><th ' + th + '>Double vérif.</th><th ' + th + '>Ligne traitée</th></tr></thead><tbody>'
        + r.zones.map(function (z) {
            return '<tr><td ' + td + '><b>' + z.numero + '</b></td><td ' + td + '>' + echapperHTML(z.equipe) + '<br>' + echapperHTML(z.chef) + '</td><td ' + td + '>' + z.ra + '</td>'
                + '<td ' + td + '>' + echapperHTML(z.type) + (z.zone ? ' — ' + echapperHTML(z.zone) : '') + (z.consignes ? '<br>' + echapperHTML(z.consignes) : '') + '</td>'
                + '<td ' + td + '>' + h(z.depart) + ' → ' + (h(z.retour) || '…') + '</td><td ' + td + '>' + pastille(z.etat) + '</td>'
                + '<td ' + td + '>' + echapperHTML(z.observations) + (z.fil ? '<br>Fil : ' + z.fil + ' m' : '') + '</td>'
                + '<td ' + td + '>' + (z.precedente || '') + '</td><td ' + td + '>' + (z.suivantes || []).join(', ') + '</td>'
                + '<td ' + td + '>' + (z.doubleVerification ? '✔' : '') + '</td><td ' + td + '>' + (z.traitee ? '<b style="color:#16a34a">Traitée</b>' : '') + '</td></tr>';
        }).join('') + '</tbody></table>';
};

var htmlExtraitPartenaire = function (extrait, options) {
    options = options || {};
    var destinataire = options.destinataire || '';
    var heure = options.heure || new Date().toLocaleString('fr-FR');
    var categories = (extrait && extrait.categories ? extrait.categories : []).map(nomCategorieMC).join(', ');
    return '<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Extrait de la main courante SSF</title>'
        + '<style>' + STYLE_EXTRAIT_PARTENAIRE + '</style></head><body>'
        + (options.boutonImprimer ? '<div class="ne-pas-imprimer" style="text-align:right;margin-bottom:10px"><button onclick="window.print()" style="background:#b91c1c;color:#fff;padding:10px 20px;border:none;border-radius:5px;font-size:14px;font-weight:bold;cursor:pointer">🖨️ Imprimer</button></div>' : '')
        + '<div class="entete"><h1>Extrait de la main courante SSF</h1>'
        + '<div class="secours">' + echapperHTML(titreSecoursExtrait(extrait)) + '</div>'
        + '<div class="infos">Transmis à : <strong>' + (destinataire ? echapperHTML(destinataire) : '______________________') + '</strong>'
        + ' — Extrait du ' + echapperHTML(heure)
        + (extrait && extrait.cloture ? ' — Secours clôturé le ' + echapperHTML(extrait.cloture) : '') + '</div>'
        + '<div class="infos">Catégories transmises : ' + echapperHTML(categories || 'aucune') + ' (et lignes marquées « à transmettre »)</div>'
        + '<div class="infos">' + ((extrait && extrait.lignes) ? extrait.lignes.length : 0) + ' ligne(s) transmise(s). Les numéros sont ceux de la main courante du PC SSF : '
        + 'les lignes non transmises n\'apparaissent pas.</div></div>'
        + htmlRechercheLabyrinthe(extrait && extrait.recherche, false)
        + tableExtraitPartenaire(extrait)
        + '<div class="pied">Document établi par le PC SSF à partir de sa main courante.</div>'
        + '</body></html>';
};
