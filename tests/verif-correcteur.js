// ============================================
// VÉRIFICATION : correcteur orthographique du poste principal
// ============================================
// 1. Menu du clic droit (sans Electron) : suggestions, « Aucune suggestion », ajout au dictionnaire,
//    couper / copier / coller ; aucun menu hors d'un champ de saisie.
// 2. Dans l'application : correcteur en français (Windows), et un clic droit sur un mot mal écrit
//    du champ « Événement » de la main courante propose la bonne correction. Le menu n'est pas
//    affiché pour de vrai : son contenu est relevé à sa construction.
//
// Utilisation (depuis C:\Projets\SSF) : node tests/verif-correcteur.js

const path = require('path');
const fs = require('fs');
const os = require('os');
const { _electron: electron } = require('playwright-core');
const { fenetrePrincipale } = require('./outils-fichiers');
const { modeleMenu } = require('../serveur/correcteur');

const RACINE = path.join(__dirname, '..');
const controles = [];
const controler = (libelle, ok) => { controles.push(ok); console.log(`${ok ? '✅' : '❌'} ${libelle}`); };
const libelles = (m) => m.map(i => i.type === 'separator' ? '—' : i.label);

// ── 1. Menu, sans Electron ──────────────────────────────────────────────
const appels = [];
const actions = { remplacer: (m) => appels.push('remplacer ' + m), ajouterAuDictionnaire: (m) => appels.push('ajouter ' + m) };
const drapeaux = { canCut: true, canCopy: true, canPaste: true, canSelectAll: true };

controler('Hors d\'un champ de saisie : pas de menu', modeleMenu({ isEditable: false, misspelledWord: 'arivée' }, actions) === null);

let m = modeleMenu({ isEditable: true, misspelledWord: 'arivée', dictionarySuggestions: ['arrivée', 'arrivé', 'arrivées', 'arisée', 'arrive', 'arriva', 'arrivent'], editFlags: drapeaux }, actions);
controler(`Mot souligné : ${libelles(m).join(' | ')}`, libelles(m).join('|') === 'arrivée|arrivé|arrivées|arisée|arrive|arriva|—|Ajouter « arivée » au dictionnaire|—|Couper|Copier|Coller|—|Tout sélectionner');
m[0].click(); m[7].click();
controler(`Clics : ${appels.join(', ')}`, appels.join(',') === 'remplacer arrivée,ajouter arivée');

m = modeleMenu({ isEditable: true, misspelledWord: 'xqzt', dictionarySuggestions: [], editFlags: drapeaux }, actions);
controler('Sans suggestion : « Aucune suggestion » grisé', m[0].label === 'Aucune suggestion' && m[0].enabled === false);

m = modeleMenu({ isEditable: true, misspelledWord: '', editFlags: { canCopy: false, canPaste: true } }, actions);
controler(`Mot correct : seulement l'édition (${libelles(m).join(' | ')})`, libelles(m)[0] === 'Couper' && m.find(i => i.label === 'Copier').enabled === false && m.find(i => i.label === 'Coller').enabled === true);

// ── 2. Dans l'application ───────────────────────────────────────────────
(async () => {
    const donnees = fs.mkdtempSync(path.join(os.tmpdir(), 'ssf-correcteur-'));
    const app = await electron.launch({ args: [RACINE], cwd: RACINE, env: { ...process.env, SSF_TEST_USER_DATA: donnees, SSF_PORT: '0' } });
    let p;
    try {
        p = await fenetrePrincipale(app);
        await app.context().addInitScript(() => { window.alert = () => {}; window.confirm = () => true; });
        await p.reload();
        await p.waitForFunction(() => document.querySelector('#root')?.children.length > 0, null, { timeout: 60000 });
        await p.waitForTimeout(1500);
        const b = (t) => p.locator('button:visible', { hasText: t });
        // Dossier d'exercice si la fenêtre de démarrage le demande
        if (await p.getByText('EXERCICE', { exact: true }).count()) {
            await p.getByText('EXERCICE', { exact: true }).click();
            await p.locator('input[placeholder="Ex: Gouffre de Padirac, Grotte de Clamouse..."]').fill('Correcteur');
            await p.locator('input[placeholder="Ex: Saint-Martin-de-Londres..."]').fill('Ici');
            await p.locator('select:visible').filter({ has: p.locator('option[value="0"]') }).last().selectOption('6');
            await b('Créer le dossier et continuer').click();
            await p.getByText('PC de Terrain', { exact: false }).last().click();
            await b('Confirmer et Démarrer').last().click();
            await p.waitForTimeout(1500);
            if (await p.locator('h2:visible', { hasText: 'Secrétaire de ce PC' }).count()) { await p.locator('input[placeholder="Ex: Martin DUPONT"]').fill('Testeur'); await b(/^✓ Enregistrer$/).click(); }
        }
        // Fenêtres du premier lancement : choix du mode, secrétaire
        for (let i = 0; i < 4; i++) {
            if (await p.getByText("Choisissez votre mode d'utilisation").count()) {
                await p.getByText('PC de Terrain', { exact: false }).last().click();
                await b('Confirmer et Démarrer').last().click();
                await p.waitForTimeout(1200);
            } else if (await p.locator('h2:visible', { hasText: 'Secrétaire de ce PC' }).count()) {
                await p.locator('input[placeholder="Ex: Martin DUPONT"]').fill('Testeur'); await b(/^✓ Enregistrer$/).click();
                await p.waitForTimeout(400);
            } else break;
        }

        if (process.platform !== 'darwin') {
            const langues = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().map(w => w.webContents.session.getSpellCheckerLanguages()).flat());
            controler(`Langue du correcteur : ${JSON.stringify(langues)}`, langues.includes('fr'));
        }

        // Le menu n'est pas affiché : son contenu est relevé à sa construction
        await app.evaluate(({ Menu }) => {
            global.__menus = [];
            Menu.buildFromTemplate = (modele) => { global.__menus.push(modele.map(i => i.type === 'separator' ? '—' : i.label)); return { popup() {} }; };
        });
        const champ = p.locator('textarea[placeholder="Description..."]:visible').first();
        await champ.fill('Civière arivée au point B.');
        await champ.click();
        await p.waitForTimeout(2500); // le temps que le correcteur souligne
        // Clic droit sur « arivée » (le 2e mot)
        const pos = await champ.evaluate((el) => {
            const r = el.getBoundingClientRect(), s = getComputedStyle(el);
            const c = document.createElement('canvas').getContext('2d'); c.font = s.font;
            const x = r.left + parseFloat(s.paddingLeft) + c.measureText('Civière ar').width;
            return { x, y: r.top + parseFloat(s.paddingTop) + parseFloat(s.lineHeight || s.fontSize) / 2 };
        });
        await p.mouse.click(pos.x, pos.y, { button: 'right' });
        await p.waitForTimeout(1500);
        const menus = await app.evaluate(() => global.__menus);
        const dernier = menus[menus.length - 1] || [];
        controler(`Clic droit sur « arivée » : ${dernier.join(' | ')}`, dernier[0] === 'arrivée' && dernier.includes('Ajouter « arivée » au dictionnaire') && dernier.includes('Coller'));

        // Hors d'un champ de saisie : aucun menu
        const avant = menus.length;
        await p.mouse.click(5, 5, { button: 'right' });
        await p.waitForTimeout(800);
        controler('Clic droit hors d\'un champ : aucun menu', (await app.evaluate(() => global.__menus.length)) === avant);
    } catch (e) {
        controler('Erreur : ' + e.message.split('\n')[0], false);
        // SSF_CAPTURE_ERREUR=chemin.png : capture de l'écran au moment de l'erreur
        if (process.env.SSF_CAPTURE_ERREUR && p) await p.screenshot({ path: process.env.SSF_CAPTURE_ERREUR }).catch(() => {});
    } finally {
        await app.close().catch(() => {});
        try { fs.rmSync(donnees, { recursive: true, force: true }); } catch (e) { /* verrouillé */ }
    }
    const ok = controles.every(Boolean);
    console.log(ok ? '\n✅ Correcteur orthographique conforme.' : '\n❌ Correcteur orthographique NON conforme.');
    process.exitCode = ok ? 0 : 1;
})();
