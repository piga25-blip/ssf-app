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
const MAX_NOMS_PROCHES = 3;

// Comparaison sans casse ni accents (« Chloé » = « chloe »)
const simplifier = (m) => m.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// Nombre de lettres à changer, ajouter ou retirer pour passer d'un mot à l'autre (Levenshtein)
const distance = (a, b) => {
    let prec = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
        const cour = [i];
        for (let j = 1; j <= b.length; j++) cour[j] = Math.min(prec[j] + 1, cour[j - 1] + 1, prec[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        prec = cour;
    }
    return prec[b.length];
};

// Noms de sauveteurs proches d'un mot mal écrit (« dubos » → « Dubois ») : au plus 1 lettre
// d'écart jusqu'à 5 lettres, 2 au-delà ; les plus proches d'abord. Écrits comme le mot tapé :
// en majuscules s'il l'est (« DUBOS » → « DUBOIS »), sinon avec une majuscule (« Dubois »).
const nomsProches = (mot, motsConnus, max = MAX_NOMS_PROCHES) => {
    if (!mot || mot.length < 2) return [];
    const cible = simplifier(mot);
    const seuil = cible.length <= 5 ? 1 : 2;
    const enMajuscules = mot === mot.toUpperCase() && mot !== mot.toLowerCase();
    const groupes = new Map(); // forme simplifiée → { d, formes }
    for (const connu of motsConnus || []) {
        if (connu === mot) continue; // déjà bien écrit
        const cle = simplifier(connu);
        const d = distance(cible, cle); // 0 : seuls les accents ou les majuscules diffèrent (« chloe »)
        if (d > seuil) continue;
        if (!groupes.has(cle)) groupes.set(cle, { d, formes: [] });
        groupes.get(cle).formes.push(connu);
    }
    return [...groupes.values()]
        .sort((a, b) => a.d - b.d)
        .slice(0, max)
        .map(({ formes }) => {
            const majuscules = formes.find(f => f === f.toUpperCase());
            const autre = formes.find(f => f !== f.toUpperCase());
            if (enMajuscules) return majuscules || formes[0].toUpperCase();
            return autre || (formes[0].charAt(0) + formes[0].slice(1).toLowerCase());
        });
};

// Modèle du menu pour un clic droit (paramètres de l'événement « context-menu » d'Electron) ;
// null hors d'un champ de saisie. actions : { remplacer(mot), ajouterAuDictionnaire(mot) } ;
// noms : noms de sauveteurs proches du mot souligné, proposés avant les suggestions du système.
const modeleMenu = (p, actions, noms = []) => {
    if (!p || !p.isEditable) return null;
    const modele = [];
    if (p.misspelledWord) {
        const suggestions = [...new Set([...noms, ...(p.dictionarySuggestions || [])])].slice(0, MAX_SUGGESTIONS);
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

// Mots à ajouter au dictionnaire pour une liste de noms (« DUBOIS Chloé », « LE GALL Jean-Marc ») :
// chaque mot, et pour un mot en majuscules sa forme « Dubois » (texte saisi sans majuscules) ;
// un nom composé donne aussi ses parties (« Jean-Marc », « Jean », « Marc »). Sans doublon.
const motsDesNoms = (noms) => {
    const mots = new Set();
    const ajouter = (m) => {
        if (m.length < 2 || !/^\p{L}[\p{L}'’-]*$/u.test(m)) return;
        mots.add(m);
        if (m === m.toUpperCase() && m !== m.toLowerCase()) mots.add(m.charAt(0) + m.slice(1).toLowerCase());
    };
    for (const nom of noms || []) {
        for (const mot of String(nom || '').split(/[\s,;()/.]+/)) {
            const m = mot.replace(/^['’-]+|['’-]+$/g, '');
            if (!m) continue;
            ajouter(m);
            if (/[-'’]/.test(m)) m.split(/[-'’]/).forEach(ajouter);
        }
    }
    return [...mots];
};

// Branche le correcteur sur la fenêtre du poste principal. electron : { Menu } (passé par main.js)
// Renvoie { ajouterNoms(noms) } : les noms des sauveteurs entrent dans le dictionnaire (une fois
// chacun par lancement), pour ne plus être soulignés, et sont proposés au clic droit sur un mot
// mal écrit qui leur ressemble (le correcteur du système ne les propose pas lui-même).
const installerCorrecteur = (fenetre, { Menu }) => {
    const contenu = fenetre.webContents;
    const session = contenu.session;
    const dejaAjoutes = new Set();
    // macOS : le correcteur du système reconnaît seul la langue (réglage sans effet, donc évité)
    if (process.platform !== 'darwin') {
        try { session.setSpellCheckerLanguages(['fr']); } catch (e) { /* langue indisponible : correcteur par défaut */ }
    }
    contenu.on('context-menu', (evenement, p) => {
        const noms = p && p.misspelledWord ? nomsProches(p.misspelledWord, dejaAjoutes) : [];
        const modele = modeleMenu(p, {
            remplacer: (mot) => contenu.replaceMisspelling(mot),
            ajouterAuDictionnaire: (mot) => session.addWordToSpellCheckerDictionary(mot),
        }, noms);
        if (modele) Menu.buildFromTemplate(modele).popup({ window: fenetre });
    });
    return {
        ajouterNoms: (noms) => {
            for (const mot of motsDesNoms(noms)) {
                if (dejaAjoutes.has(mot)) continue;
                dejaAjoutes.add(mot);
                try { session.addWordToSpellCheckerDictionary(mot); } catch (e) { /* correcteur indisponible */ }
            }
        },
    };
};

module.exports = { installerCorrecteur, modeleMenu, motsDesNoms, nomsProches };
