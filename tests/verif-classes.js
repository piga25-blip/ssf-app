// ============================================
// VÉRIFICATION : classes Tailwind utilisées = présentes dans la feuille de style intégrée
// ============================================
// La feuille Tailwind d'index.html est figée (pas de reconstruction) : une classe absente ne fait
// rien. Défaut relevé le 02/12/2026 : bouton « 🤝 Extrait pour un partenaire » blanc sur blanc
// (bg-red-700 absente). Ce contrôle liste toute classe utilisée dans les écrans et introuvable
// dans les styles d'index.html.
// Utilisation : node tests/verif-classes.js

const fs = require('fs');
const path = require('path');
const RACINE = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(RACINE, 'index.html'), 'utf8');
const styles = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map(m => m[1]).join('\n');
const fichiers = ['index.html', ...fs.readdirSync(RACINE).filter(f => f.endsWith('.jsx'))];
// Classes propres à l'application (repères pour les tests, l'impression…), sans style Tailwind
const PROPRES = /^(no-print|print-only|tab-button|active|modal-overlay|zone-synthese|section-synthese|section-detail|liste-activite-synthese|alerte-recopie-synthese|zone-topo|fenetre-topo|fiche-creation-pp|partage-topo|pastille-activite|impression-.*|group|peer)$/;
// Classes déjà sans style au 02/12/2026 (marges, survols, arrondis…), laissées telles quelles pour ne
// pas changer l'apparence des écrans filmés ; à traiter avec la version qui suivra la revue des films.
// Toute AUTRE classe sans style fait échouer ce contrôle.
const CONNUES = new Set(('bg-emerald-100 bg-opacity-40 border-gray-400 cell-id-fix col-id-fix disabled:opacity-50 font-black h-3 h-3.5 '
    + 'header-time hover:bg-amber-600 hover:bg-gray-500 hover:bg-orange-600 hover:bg-red-50 hover:bg-teal-100 hover:border-blue-200 '
    + 'hover:border-red-500 hover:opacity-90 hover:text-gray-600 hover:text-teal-800 hover:underline max-h-32 max-h-64 max-w-sm max-w-xs '
    + 'mb-0.5 ml-6 mr-1 opacity-60 p-5 pl-2 pl-5 px-5 py-24 resize-y rounded-2xl rounded-b-lg rounded-sm shadow-md shadow-sm sort-icon '
    + 'space-y-5 statut-col-calc team-cell team-indicator text-base tracking-wide tracking-wider underline w-16 w-3 w-3.5 '
    + 'whitespace-pre-wrap z-[200]').split(' '));
const ANTISLASH = String.fromCharCode(92);
// Nom de classe tel qu'écrit dans la feuille (« hover:bg-red-800 » → « hover\:bg-red-800 »)
const dansFeuille = (t) => t.replace(/[:\/\[\]\.%()#,'!]/g, c => ANTISLASH + c);
const presente = (t) => {
    const nom = '.' + dansFeuille(t);
    let i = styles.indexOf(nom);
    while (i >= 0) {
        const suivant = styles[i + nom.length];
        if (/[\s{:,>.\[)]/.test(suivant || '')) return true;
        i = styles.indexOf(nom, i + 1);
    }
    return false;
};
const manquantes = {};
for (const f of fichiers) {
    const texte = fs.readFileSync(path.join(RACINE, f), 'utf8');
    for (const m of texte.matchAll(/className=(?:"([^"]*)"|\{`([^`]*)`\}|\{'([^']*)'\}|\{"([^"]*)"\})/g)) {
        const brut = (m[1] || m[2] || m[3] || m[4] || '').replace(/\$\{[^}]*\}/g, ' ');
        for (const t of brut.split(/\s+/)) {
            if (!/^-?[a-z][a-z0-9:\-\/\.\[\]%#]*$/.test(t) || PROPRES.test(t) || CONNUES.has(t)) continue;
            if (!presente(t)) (manquantes[t] = manquantes[t] || new Set()).add(f);
        }
    }
}
const liste = Object.entries(manquantes);
liste.forEach(([t, ou]) => console.log(`❌ ${t}  (${[...ou].join(', ')})`));
console.log(liste.length ? `\n❌ ${liste.length} classe(s) sans style.` : '✅ Classes de style toutes présentes.');
process.exitCode = liste.length ? 1 : 0;
