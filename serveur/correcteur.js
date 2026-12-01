// ============================================
// CORRECTEUR ORTHOGRAPHIQUE DU POSTE PRINCIPAL
// ============================================
// Les fautes sont soulignées en rouge dans les champs de saisie (main courante, équipes…), avec
// le correcteur du système : Windows ou macOS, en français, sans Internet. Un clic droit dans un
// champ ouvre un menu : suggestions pour le mot souligné, « Ajouter au dictionnaire », puis
// Couper / Copier / Coller / Tout sélectionner. Hors des champs de saisie, aucun menu (le clic
// droit du planning garde son propre comportement).
// Les autres postes (tablettes, navigateurs) utilisent le correcteur de leur navigateur.

const MAX_SUGGESTIONS = 6;

// Modèle du menu pour un clic droit (paramètres de l'événement « context-menu » d'Electron) ;
// null hors d'un champ de saisie. actions : { remplacer(mot), ajouterAuDictionnaire(mot) }
const modeleMenu = (p, actions) => {
    if (!p || !p.isEditable) return null;
    const modele = [];
    if (p.misspelledWord) {
        const suggestions = (p.dictionarySuggestions || []).slice(0, MAX_SUGGESTIONS);
        if (suggestions.length) {
            suggestions.forEach(s => modele.push({ label: s, click: () => actions.remplacer(s) }));
        } else {
            modele.push({ label: 'Aucune suggestion', enabled: false });
        }
        modele.push({ type: 'separator' });
        modele.push({ label: `Ajouter « ${p.misspelledWord} » au dictionnaire`, click: () => actions.ajouterAuDictionnaire(p.misspelledWord) });
        modele.push({ type: 'separator' });
    }
    const f = p.editFlags || {};
    modele.push({ label: 'Couper', role: 'cut', enabled: !!f.canCut });
    modele.push({ label: 'Copier', role: 'copy', enabled: !!f.canCopy });
    modele.push({ label: 'Coller', role: 'paste', enabled: !!f.canPaste });
    modele.push({ type: 'separator' });
    modele.push({ label: 'Tout sélectionner', role: 'selectAll', enabled: !!f.canSelectAll });
    return modele;
};

// Branche le correcteur sur la fenêtre du poste principal. electron : { Menu } (passé par main.js)
const installerCorrecteur = (fenetre, { Menu }) => {
    const contenu = fenetre.webContents;
    const session = contenu.session;
    // macOS : le correcteur du système reconnaît seul la langue (réglage sans effet, donc évité)
    if (process.platform !== 'darwin') {
        try { session.setSpellCheckerLanguages(['fr']); } catch (e) { /* langue indisponible : correcteur par défaut */ }
    }
    contenu.on('context-menu', (evenement, p) => {
        const modele = modeleMenu(p, {
            remplacer: (mot) => contenu.replaceMisspelling(mot),
            ajouterAuDictionnaire: (mot) => session.addWordToSpellCheckerDictionary(mot),
        });
        if (modele) Menu.buildFromTemplate(modele).popup({ window: fenetre });
    });
};

module.exports = { installerCorrecteur, modeleMenu };
