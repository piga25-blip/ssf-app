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
        + tableExtraitPartenaire(extrait)
        + '<div class="pied">Document établi par le PC SSF à partir de sa main courante.</div>'
        + '</body></html>';
};
