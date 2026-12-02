// ============================================
// VÉRIFICATION : un nouveau secours / exercice part vide
// ============================================
// Défaut relevé le 02/12/2026 : au démarrage, l'application ouvre le dossier « secours-courant » ;
// s'il contenait des données (ex. un exercice importé), un nouvel exercice en recevait une copie.
// 1. « secours-courant » déjà rempli (3 lignes, 2 sauveteurs) avant le lancement.
// 2. Création d'un nouvel exercice → aucune ligne ni aucun sauveteur repris, infos du nouvel exercice.
// 3. Au lancement, « secours-courant » est rangé sous son nom avec toutes ses données (démarrage sur un dossier vide).
// Utilisation : node tests/verif-nouveau-dossier.js

const path = require('path');
const fs = require('fs');
const os = require('os');
const { _electron: electron } = require('playwright-core');
const { attendreEcriture, lireSecours, ecrireSecours, fenetrePrincipale } = require('./outils-fichiers');
const { chargerDonneesJS, creerMoteur } = require('../serveur/moteur');

const RACINE = path.join(__dirname, '..');

(async () => {
    const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'ssf-nouveau-'));
    const controles = [];
    const controler = (libelle, ok) => { controles.push(ok); console.log(`${ok ? '✅' : '❌'} ${libelle}`); };
    let app = null;
    try {
        const { etatInitialDonnees } = chargerDonneesJS(RACINE);

        // ===== 0. « secours-courant » qui ne contient que le réglage de la main courante : vidé, pas rangé
        const dossier0 = fs.mkdtempSync(path.join(os.tmpdir(), 'ssf-nouveau0-'));
        try {
            ecrireSecours(dossier0, 'secours-courant', { ...etatInitialDonnees(8), mcConfigured: true, mcMode: 'principale' });
            const moteur0 = creerMoteur({ racineApp: RACINE, racineDonnees: dossier0 });
            const range0 = moteur0.rangerDossierDemarrage('secours-courant');
            const restants = moteur0.lister().map(d => d.rescueId);
            moteur0.fermer();
            controler(`0. Rien de saisi : pas de dossier « Sans nom » (dossiers : ${restants.join(' | ') || 'aucun'})`, range0 === null && restants.length === 0);
        } finally { fs.rmSync(dossier0, { recursive: true, force: true }); }

        // ===== 1. « secours-courant » déjà rempli
        const ancien = {
            ...etatInitialDonnees(8),
            missionInfo: { typeSecours: 'exercice', nomCavite: 'Ancien Gouffre', commune: 'Avant', delaiAlerteOccupation: 360 },
            mcConfigured: true,
            masterSauveteursList: [{ id: 's1', name: 'Ancien Un' }, { id: 's2', name: 'Ancien Deux' }],
            events: [1, 2, 3].map(n => ({ id: 'e' + n, numero: '00' + n, isoTimestamp: '2026-11-21T12:0' + n + ':00Z', dateHeure: '21/11/2026', secretaire: 'X', categorie: 'autre', evenement: 'Ancienne ligne ' + n })),
            nextEventNumber: 4,
        };
        ecrireSecours(dossier, 'secours-courant', ancien);

        app = await electron.launch({ args: [RACINE], cwd: RACINE, env: { ...process.env, SSF_TEST_USER_DATA: dossier, SSF_PORT: '0' } });
        const p = await fenetrePrincipale(app);
        await app.context().addInitScript(() => { window.alert = () => {}; window.confirm = () => true; });
        // Secrétaire déjà enregistré sur ce poste (comme sur un poste déjà utilisé)
        await p.evaluate(() => localStorage.setItem('ssf_current_secretaire', 'Secretaire Neuve'));
        await p.reload();
        await p.waitForFunction(() => document.querySelector('#root')?.children.length > 0, null, { timeout: 60000 });
        await p.waitForTimeout(1500);
        const b = (t) => p.locator('button:visible', { hasText: t });
        const auDemarrage = await p.evaluate(() => document.body.innerText);
        controler('1. Démarrage sur un dossier vide (aucune ligne de l’ancien dossier affichée)', !auDemarrage.includes('Ancienne ligne'));

        // ===== 2. Nouvel exercice (des dossiers existent : la fenêtre s'ouvre sur « Rouvrir un dossier »)
        await b('➕ Nouveau dossier').click();
        await p.getByText('EXERCICE', { exact: true }).click();
        await p.locator('input[placeholder="Ex: Gouffre de Padirac, Grotte de Clamouse..."]').fill('Gouffre Neuf');
        await p.locator('input[placeholder="Ex: Saint-Martin-de-Londres..."]').fill('Ailleurs');
        await p.locator('select:visible').filter({ has: p.locator('option[value="0"]') }).last().selectOption('6');
        await b('Créer le dossier et continuer').click();
        await p.getByText('PC de Terrain', { exact: false }).last().click();
        await b('Confirmer et Démarrer').last().click();
        await p.waitForTimeout(1500);
        await p.locator('textarea[placeholder="Description..."]').fill('Premiere ligne du nouvel exercice');
        await p.locator('button:visible', { hasText: /^✓ ENREGISTRER$/ }).click();
        await attendreEcriture(1500);

        const tous = lireSecours(dossier);
        const cle = Object.keys(tous).find(k => /Gouffre Neuf/.test(k));
        const neuf = cle && tous[cle];
        const texte = await p.evaluate(() => document.body.innerText);
        controler('2. Nouvel exercice créé avec ses infos', !!neuf && neuf.missionInfo.nomCavite === 'Gouffre Neuf');
        controler(`2. Aucune donnée reprise : ${neuf ? neuf.events.length : '?'} ligne(s), ${neuf ? neuf.masterSauveteursList.length : '?'} sauveteur(s)`,
            !!neuf && neuf.events.length === 1 && neuf.events[0].evenement === 'Premiere ligne du nouvel exercice'
            && neuf.masterSauveteursList.length === 0 && !texte.includes('Ancienne ligne'));

        // ===== 3. Ancien contenu de « secours-courant » rangé sous son nom, intact
        const range = tous['EXERCICE - Ancien Gouffre - 21-11-2026'];
        controler(`3. Ancien dossier rangé sous son nom, intact (dossiers : ${Object.keys(tous).join(' | ')})`, !!range && range.events.length === 3
            && range.masterSauveteursList.length === 2 && range.missionInfo.nomCavite === 'Ancien Gouffre'
            && !(tous['secours-courant'] && (tous['secours-courant'].events || []).length));
    } finally {
        if (app) await app.close().catch(() => {});
        fs.rmSync(dossier, { recursive: true, force: true });
    }
    const ok = controles.length > 0 && controles.every(Boolean);
    console.log(ok ? '\n✅ Nouveau dossier vide conforme.' : '\n❌ Nouveau dossier non conforme.');
    process.exitCode = ok ? 0 : 1;
})().catch(e => { console.error('❌', e); process.exit(1); });
