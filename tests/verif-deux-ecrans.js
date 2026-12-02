// ============================================
// VÉRIFICATION : deux écrans (seconde fenêtre du poste principal)
// ============================================
// Demande du 02/12/2026 : un onglet (ex. la topo) sur un écran, le reste de l'application sur l'autre.
// 1. « 🖥️ Sur l'autre écran » ouvre une seconde fenêtre sur l'onglet affiché (Topo)
// 2. Elle suit le secours de la fenêtre principale, sans question de démarrage ni changement de secours
// 3. Une ligne saisie dans la seconde fenêtre apparaît dans la fenêtre principale
// 4. Un autre secours ouvert dans la fenêtre principale : la seconde fenêtre le suit
// 5. Un second clic n'ouvre pas de troisième fenêtre ; fermer la fenêtre principale ferme la seconde
// Utilisation : node tests/verif-deux-ecrans.js

const path = require('path');
const fs = require('fs');
const os = require('os');
const { _electron: electron } = require('playwright-core');
const { attendreEcriture, lireSecours, ecrireSecours, fenetrePrincipale } = require('./outils-fichiers');
const { chargerDonneesJS } = require('../serveur/moteur');

const RACINE = path.join(__dirname, '..');

(async () => {
    const controles = [];
    const controler = (libelle, ok) => { controles.push(ok); console.log(`${ok ? '✅' : '❌'} ${libelle}`); };
    const { etatInitialDonnees } = chargerDonneesJS(RACINE);
    const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'ssf-ecrans-'));
    let app = null;
    try {
        const secours = (nom) => ({ ...etatInitialDonnees(8), missionInfo: { typeSecours: 'exercice', nomCavite: nom, commune: 'Ici', delaiAlerteOccupation: 360 },
            mcConfigured: true, mcMode: 'principale', mcIdentifiant: '' });
        ecrireSecours(dossier, 'EXERCICE - Gouffre Un - 02-12-2026', secours('Gouffre Un'));
        ecrireSecours(dossier, 'EXERCICE - Gouffre Deux - 02-12-2026', secours('Gouffre Deux'));
        app = await electron.launch({ args: [RACINE], cwd: RACINE, env: { ...process.env, SSF_TEST_USER_DATA: dossier, SSF_PORT: '0' } });
        const p = await fenetrePrincipale(app);
        await app.context().addInitScript(() => { window.alert = () => {}; window.confirm = () => true; });
        await p.evaluate(() => localStorage.setItem('ssf_current_secretaire', 'Secretaire Test'));
        await p.reload();
        await p.waitForFunction(() => document.querySelector('#root')?.children.length > 0, null, { timeout: 60000 });
        await p.waitForTimeout(1500);
        const b = (page, t) => page.locator('button:visible', { hasText: t });
        const rouvrir = async (nom) => {
            await p.getByText(nom, { exact: false }).first().click();
            await b(p, 'Rouvrir ce dossier').last().click();
            await p.waitForTimeout(1500);
            const mc = p.getByText('PC de Terrain', { exact: false });
            if (await mc.count()) { await mc.last().click(); await b(p, 'Confirmer et Démarrer').last().click(); await p.waitForTimeout(1000); }
        };
        await rouvrir('Gouffre Un');
        await b(p, '🗺️ Topo').first().click();
        await p.waitForTimeout(500);

        // 1. Seconde fenêtre sur l'onglet Topo
        const attente = app.waitForEvent('window', { timeout: 30000 });
        await b(p, "Sur l'autre écran").click();
        const p2 = await attente;
        await p2.waitForFunction(() => document.querySelector('#root')?.children.length > 0, null, { timeout: 60000 });
        await p2.waitForTimeout(2500);
        const t2 = await p2.evaluate(() => document.body.innerText);
        controler('1. Seconde fenêtre ouverte sur l\'onglet Topo (« 🖥️ 2e écran »)', /fenetre=2/.test(p2.url()) && t2.includes('Topographie') && t2.includes('2e écran'));

        // 2. Même secours, pas de question de démarrage, secours de la fenêtre principale inchangé
        controler('2. La seconde fenêtre affiche le secours de la fenêtre principale, sans question de démarrage',
            t2.includes('EXERCICE - Gouffre Un - 02-12-2026') && !t2.includes('Créer le dossier et continuer') && !t2.includes('Rouvrir un dossier'));
        const t1 = await p.evaluate(() => document.body.innerText);
        controler('2. La fenêtre principale garde son secours', t1.includes('Actuel: EXERCICE - Gouffre Un - 02-12-2026') || t1.includes('EXERCICE - Gouffre Un - 02-12-2026'));

        // 3. Saisie dans la seconde fenêtre
        await b(p2, 'Main Courante').first().click();
        await p2.waitForTimeout(800);
        await p2.locator('textarea[placeholder="Description..."]').fill('Ligne saisie sur le 2e écran');
        await p2.locator('button:visible', { hasText: /^✓ ENREGISTRER$/ }).click();
        await attendreEcriture(1500);
        await b(p, 'Main Courante').first().click();
        await p.waitForTimeout(800);
        const s = lireSecours(dossier)['EXERCICE - Gouffre Un - 02-12-2026'];
        controler('3. Ligne saisie sur le 2e écran : enregistrée et affichée dans la fenêtre principale',
            s.events.some(e => e.evenement === 'Ligne saisie sur le 2e écran') && (await p.evaluate(() => document.body.innerText)).includes('Ligne saisie sur le 2e écran'));

        // 4. Autre secours dans la fenêtre principale : la seconde fenêtre suit
        // (la fenêtre principale est rechargée : la fenêtre de démarrage propose de rouvrir un dossier)
        await p.reload();
        await p.waitForFunction(() => document.querySelector('#root')?.children.length > 0, null, { timeout: 60000 });
        await p.waitForTimeout(1500);
        await rouvrir('Gouffre Deux');
        await p2.waitForTimeout(1500);
        const t2b = await p2.evaluate(() => document.body.innerText);
        controler('4. Autre secours ouvert dans la fenêtre principale : la seconde fenêtre le suit', t2b.includes('EXERCICE - Gouffre Deux - 02-12-2026') && !t2b.includes('Ligne saisie sur le 2e écran'));

        // 5. Pas de troisième fenêtre ; fermeture
        await b(p, "Sur l'autre écran").click();
        await p.waitForTimeout(1500);
        const nb = app.windows().filter(w => w.url().startsWith('http')).length;
        controler(`5. Second clic : toujours ${nb} fenêtres`, nb === 2);
        await app.evaluate(({ BrowserWindow }) => { const w = BrowserWindow.getAllWindows().find(x => !/fenetre=2/.test(x.webContents.getURL())); if (w) w.close(); });
        await new Promise(r => setTimeout(r, 2000));
        controler('5. Fermer la fenêtre principale ferme la seconde', app.windows().filter(w => !w.isClosed()).length === 0);
    } finally {
        if (app) await app.close().catch(() => {});
        fs.rmSync(dossier, { recursive: true, force: true });
    }
    const ok = controles.length > 0 && controles.every(Boolean);
    console.log(ok ? '\n✅ Deux écrans conformes.' : '\n❌ Deux écrans non conformes.');
    process.exitCode = ok ? 0 : 1;
})().catch(e => { console.error('❌', e); process.exit(1); });
