// ============================================
// ZOOM DE LA FENÊTRE DU POSTE PRINCIPAL
// ============================================
// Ctrl + « + » (touche du clavier principal ou du pavé numérique) : agrandir ;
// Ctrl + « - » : réduire ; Ctrl + 0 : taille normale ; Ctrl + roulette de la souris : agrandir ou
// réduire. Sur Mac, Cmd remplace Ctrl. Fonctionne aussi en plein écran.
// Le menu caché d'Electron ne reconnaît pas « Ctrl + » sur un clavier français, et la roulette
// n'y fait rien par défaut : d'où ce module.

const PAS = 0.5;                  // un cran : environ 10 % de plus ou de moins
const MIN = -3, MAX = 3;          // de 58 % à 173 % environ

// Action demandée par une touche (événement « before-input-event » d'Electron) :
// 'agrandir', 'reduire', 'normal' ou null
const actionZoom = (input) => {
    if (!input || input.type !== 'keyDown' || input.alt) return null;
    if (!(input.control || input.meta)) return null;
    const { key, code } = input;
    if (key === '+' || key === '=' || code === 'NumpadAdd') return 'agrandir';
    if (key === '-' || code === 'NumpadSubtract') return 'reduire';
    if (key === '0' || code === 'Digit0' || code === 'Numpad0') return 'normal';
    return null;
};

// Nouveau niveau de zoom (0 = taille normale) après une action, borné
const niveauApres = (niveau, action) => {
    if (action === 'normal') return 0;
    const n = niveau + (action === 'agrandir' ? PAS : action === 'reduire' ? -PAS : 0);
    return Math.min(MAX, Math.max(MIN, Math.round(n / PAS) * PAS));
};

const installerZoom = (fenetre) => {
    const contenu = fenetre.webContents;
    const appliquer = (action) => contenu.setZoomLevel(niveauApres(contenu.getZoomLevel(), action));
    contenu.on('before-input-event', (evenement, input) => {
        const action = actionZoom(input);
        if (!action) return;
        evenement.preventDefault();
        appliquer(action);
    });
    // Ctrl + roulette. Electron signale parfois deux fois le même cran (à la même milliseconde) :
    // le second est ignoré
    let dernierCran = 0;
    contenu.on('zoom-changed', (evenement, sens) => {
        const maintenant = Date.now();
        if (maintenant - dernierCran < 20) return;
        dernierCran = maintenant;
        appliquer(sens === 'in' ? 'agrandir' : 'reduire');
    });
};

module.exports = { installerZoom, actionZoom, niveauApres };
