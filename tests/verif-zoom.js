// ============================================
// VÉRIFICATION : zoom de la fenêtre du poste principal
// ============================================
// 1. Sans Electron : touches reconnues (Ctrl +, Ctrl =, pavé numérique, Ctrl -, Ctrl 0, Cmd sur Mac)
//    et bornes du zoom.
// 2. Dans l'application : Ctrl + et Ctrl + roulette agrandissent, Ctrl - réduit, Ctrl 0 remet à
//    la taille normale.
//
// Utilisation (depuis C:\Projets\SSF) : node tests/verif-zoom.js

const path = require('path');
const fs = require('fs');
const os = require('os');
const { _electron: electron } = require('playwright-core');
const { fenetrePrincipale } = require('./outils-fichiers');
const { actionZoom, niveauApres } = require('../serveur/zoom');

const RACINE = path.join(__dirname, '..');
const controles = [];
const controler = (libelle, ok) => { controles.push(ok); console.log(`${ok ? '✅' : '❌'} ${libelle}`); };
const touche = (key, code, mod = { control: true }) => actionZoom({ type: 'keyDown', key, code, ...mod });

// ── 1. Sans Electron ────────────────────────────────────────────────────
controler('Ctrl + (clavier français, Maj+=) : agrandir', touche('+', 'Equal') === 'agrandir');
controler('Ctrl = : agrandir', touche('=', 'Equal') === 'agrandir');
controler('Ctrl + du pavé numérique : agrandir', touche('+', 'NumpadAdd') === 'agrandir');
controler('Ctrl - (clavier français, touche 6) : réduire', touche('-', 'Digit6') === 'reduire');
controler('Ctrl - du pavé numérique : réduire', touche('-', 'NumpadSubtract') === 'reduire');
controler('Ctrl 0 (touche à) : taille normale', touche('à', 'Digit0') === 'normal');
controler('Cmd + sur Mac : agrandir', touche('+', 'Equal', { meta: true }) === 'agrandir');
controler('« + » sans Ctrl : rien', touche('+', 'NumpadAdd', {}) === null);
controler('Ctrl ) : rien', touche(')', 'Minus') === null);
controler('Touche relâchée : rien', actionZoom({ type: 'keyUp', key: '+', control: true }) === null);
controler('Bornes : pas au-delà de 3 ni en deçà de -3', niveauApres(3, 'agrandir') === 3 && niveauApres(-3, 'reduire') === -3 && niveauApres(1.5, 'normal') === 0);

// ── 2. Dans l'application ───────────────────────────────────────────────
(async () => {
    const donnees = fs.mkdtempSync(path.join(os.tmpdir(), 'ssf-zoom-'));
    const app = await electron.launch({ args: [RACINE], cwd: RACINE, env: { ...process.env, SSF_TEST_USER_DATA: donnees, SSF_PORT: '0' } });
    try {
        const p = await fenetrePrincipale(app);
        await p.waitForLoadState('domcontentloaded');
        const niveau = () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].webContents.getZoomLevel());
        const envoyer = (evenements) => app.evaluate(({ BrowserWindow }, evs) => {
            const c = BrowserWindow.getAllWindows()[0].webContents;
            evs.forEach(e => c.sendInputEvent(e));
        }, evenements);
        const pause = () => new Promise(r => setTimeout(r, 400));
        const clavier = (keyCode) => [
            { type: 'keyDown', keyCode, modifiers: ['control'] },
            { type: 'keyUp', keyCode, modifiers: ['control'] },
        ];

        controler(`Au lancement : taille normale (${await niveau()})`, (await niveau()) === 0);
        await envoyer(clavier('Plus')); await pause();
        const n1 = await niveau();
        controler(`Ctrl + : agrandi (${n1})`, n1 === 0.5);
        await envoyer(clavier('-')); await envoyer(clavier('-')); await pause();
        const n2 = await niveau();
        controler(`Ctrl - deux fois : réduit (${n2})`, n2 === -0.5);
        await envoyer(clavier('0')); await pause();
        controler(`Ctrl 0 : taille normale (${await niveau()})`, (await niveau()) === 0);
        await envoyer([{ type: 'mouseWheel', x: 300, y: 300, deltaX: 0, deltaY: 120, wheelTicksY: 1, canScroll: true, modifiers: ['control'] }]); await pause();
        const n3 = await niveau();
        controler(`Ctrl + roulette, un cran vers le haut : agrandi d'un pas (${n3})`, n3 === 0.5);
        await envoyer([{ type: 'mouseWheel', x: 300, y: 300, deltaX: 0, deltaY: -120, wheelTicksY: -1, canScroll: true, modifiers: ['control'] }]); await pause();
        await envoyer([{ type: 'mouseWheel', x: 300, y: 300, deltaX: 0, deltaY: -120, wheelTicksY: -1, canScroll: true, modifiers: ['control'] }]); await pause();
        const n4 = await niveau();
        controler(`Ctrl + roulette, deux crans vers le bas : réduit (${n4})`, n4 === -0.5);
    } catch (e) {
        controler('Erreur : ' + e.message, false);
    } finally {
        await app.close().catch(() => {});
        try { fs.rmSync(donnees, { recursive: true, force: true }); } catch (e) { /* verrouillé */ }
    }
    const echecs = controles.filter(ok => !ok).length;
    console.log(echecs ? `\n❌ Zoom : ${echecs} échec(s).` : '\n✅ Zoom conforme.');
    process.exit(echecs ? 1 : 0);
})();
