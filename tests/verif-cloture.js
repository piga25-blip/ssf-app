// ============================================
// VÉRIFICATION : secours clôturé = plus de saisie, calculs arrêtés à la clôture
// ============================================
// Demande du 02/12/2026 : en rouvrant un exercice clôturé, le tableau de bord affichait une équipe
// « en mission depuis » plusieurs centaines d'heures (durée calculée jusqu'à l'heure actuelle).
// A. Serveur : après la clôture, toute saisie est refusée (sauf « Réouvrir » et les réglages) ;
//    après « Réouvrir », la saisie reprend.
// B. Application : dossier clôturé rouvert → bandeau, durée de l'équipe arrêtée à la clôture (7h00),
//    saisie refusée avec message (texte conservé, rien d'enregistré), puis « Réouvrir » → saisie possible.
// Utilisation : node tests/verif-cloture.js

const path = require('path');
const fs = require('fs');
const os = require('os');
const { _electron: electron } = require('playwright-core');
const { attendreEcriture, lireSecours, ecrireSecours, fenetrePrincipale } = require('./outils-fichiers');
const { chargerDonneesJS, creerMoteur } = require('../serveur/moteur');

const RACINE = path.join(__dirname, '..');
const ID = 'EXERCICE - Gouffre Clos - 01-11-2026';
const CLOTURE = '2026-11-01T18:00:00.000Z';
const ilYa = (h) => new Date(new Date(CLOTURE).getTime() - h * 3600000).toISOString();
const ligne = (id, texte, iso) => ({ id, isoTimestamp: iso, secretaire: 'Test', dateHeure: new Date(iso).toLocaleString('fr-FR'),
    messageImportant: false, categorie: 'autre', evenement: texte, numero: '#AUTO', fait: false });

(async () => {
    const controles = [];
    const controler = (libelle, ok) => { controles.push(ok); console.log(`${ok ? '✅' : '❌'} ${libelle}`); };
    const { etatInitialDonnees } = chargerDonneesJS(RACINE);

    // ===== A. Serveur
    const dossierA = fs.mkdtempSync(path.join(os.tmpdir(), 'ssf-cloture-a-'));
    try {
        const m = creerMoteur({ racineApp: RACINE, racineDonnees: dossierA });
        m.ouvrir('A');
        m.appliquer({ type: 'MC/AJOUTER', evenement: ligne('a1', 'Avant clôture', ilYa(2)) });
        m.appliquer({ type: 'SECOURS/CLOTURER', horodatageCloture: CLOTURE, evenement: ligne('a2', 'CLÔTURE', CLOTURE) });
        let refus = null;
        try { m.appliquer({ type: 'MC/AJOUTER', evenement: ligne('a3', 'Après clôture', CLOTURE) }); } catch (e) { refus = e.message; }
        controler(`A. Saisie refusée après la clôture (« ${refus} »)`, /clôturé/.test(refus || '') && m.actif().donnees.events.length === 2);
        let refusEquipe = null;
        try { m.appliquer({ type: 'SAUVETEURS/LISTE_AJOUTER', sauveteur: { id: 'x', name: 'X' } }); } catch (e) { refusEquipe = e.message; }
        controler('A. Inscription d\'un sauveteur refusée après la clôture', /clôturé/.test(refusEquipe || ''));
        let reglages = true;
        try {
            m.appliquer({ type: 'SECOURS/REGLER_PARTAGE', categories: ['secours'] });
            m.appliquer({ type: 'SECOURS/CONFIGURER_MC', mode: 'principale', identifiant: '' });
        } catch (e) { reglages = false; }
        controler('A. Réglages (partage, main courante) encore possibles', reglages);
        m.appliquer({ type: 'SECOURS/ROUVRIR' });
        m.appliquer({ type: 'MC/AJOUTER', evenement: ligne('a4', 'Après réouverture', CLOTURE) });
        controler('A. Après « Réouvrir », la saisie reprend', !m.actif().donnees.clotureInfo && m.actif().donnees.events.length === 3);
        m.fermer();
    } finally { fs.rmSync(dossierA, { recursive: true, force: true }); }

    // ===== B. Application
    const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'ssf-cloture-b-'));
    let app = null;
    try {
        ecrireSecours(dossier, ID, {
            ...etatInitialDonnees(8),
            missionInfo: { typeSecours: 'exercice', nomCavite: 'Gouffre Clos', commune: 'Ici', delaiAlerteOccupation: 360 },
            mcConfigured: true, mcMode: 'principale', mcIdentifiant: '',
            clotureInfo: { dateHeure: new Date(CLOTURE).toLocaleString('fr-FR'), isoTimestamp: CLOTURE },
            masterSauveteursList: [{ id: 's1', name: 'MARTIN Alice' }],
            activeSauveteurIds: ['s1'], sauveteurPermanentNumbers: { s1: 1 }, nextPermanentNumber: 2,
            teams: [{ id: 'T1', name: 'Équipe 1', mission: 'Reconnaissance', ordreMission: '', typeMission: 'Reconnaissance', lieu: 'souterre',
                members: ['s1'], createdAt: ilYa(7), status: 'active', dissolvedAt: null, history: [] }],
            usedTeamNumbers: [1],
            events: [{ ...ligne('e1', 'Ligne du secours', ilYa(7)), numero: '001' }, { ...ligne('e2', '🔒 CLÔTURE DU SECOURS', CLOTURE), numero: '002' }],
            nextEventNumber: 3,
        });
        app = await electron.launch({ args: [RACINE], cwd: RACINE, env: { ...process.env, SSF_TEST_USER_DATA: dossier, SSF_PORT: '0' } });
        const p = await fenetrePrincipale(app);
        await app.context().addInitScript(() => { window.alert = () => {}; window.confirm = () => true; });
        await p.evaluate(() => localStorage.setItem('ssf_current_secretaire', 'Secretaire Test'));
        await p.reload();
        await p.waitForFunction(() => document.querySelector('#root')?.children.length > 0, null, { timeout: 60000 });
        await p.waitForTimeout(1500);
        const b = (t) => p.locator('button:visible', { hasText: t });
        const texte = () => p.evaluate(() => document.body.innerText);

        // Réouverture du dossier clôturé
        await p.getByText('Gouffre Clos', { exact: false }).first().click();
        await b('Rouvrir ce dossier').last().click();
        await p.waitForTimeout(1500);
        const mc = p.getByText('PC de Terrain', { exact: false });
        if (await mc.count()) { await mc.last().click(); await b('Confirmer et Démarrer').last().click(); await p.waitForTimeout(1000); }
        controler('B. Bandeau « Secours clôturé » affiché', (await texte()).includes('consultation seule, plus aucune saisie'));

        // Tableau de bord : durée de l'équipe arrêtée à la clôture
        await b('Tableau de bord').first().click();
        await p.waitForTimeout(1000);
        const tdb = await texte();
        const duree = (tdb.match(/Équipe 1 en mission depuis (\d+h\d\d)/) || [])[1];
        controler(`B. Tableau de bord : « Équipe 1 en mission depuis ${duree} » (attendu 7h00)`, duree === '7h00');

        // Main courante : saisie refusée, texte conservé
        await b('Main Courante').first().click();
        await p.waitForTimeout(800);
        const zone = p.locator('textarea[placeholder="Description..."]');
        await zone.fill('Saisie après clôture');
        await p.locator('button:visible', { hasText: /^✓ ENREGISTRER$/ }).click();
        await p.waitForTimeout(800);
        const apres = await texte();
        await attendreEcriture(800);
        let s = lireSecours(dossier)[ID];
        controler('B. Saisie refusée avec message, texte conservé, rien d\'enregistré',
            apres.includes('Secours clôturé : plus aucune saisie possible') && (await zone.inputValue()) === 'Saisie après clôture'
            && s.events.length === 2);

        // « Réouvrir » : la saisie reprend
        await b('Réouvrir').first().click();
        await p.waitForTimeout(800);
        await p.locator('button:visible', { hasText: /^✓ ENREGISTRER$/ }).click();
        await attendreEcriture(1500);
        s = lireSecours(dossier)[ID];
        controler('B. Après « Réouvrir », la ligne est enregistrée', !s.clotureInfo && s.events.some(e => e.evenement === 'Saisie après clôture'));
    } finally {
        if (app) await app.close().catch(() => {});
        fs.rmSync(dossier, { recursive: true, force: true });
    }
    const ok = controles.length > 0 && controles.every(Boolean);
    console.log(ok ? '\n✅ Clôture (saisie bloquée, calculs arrêtés) conforme.' : '\n❌ Clôture non conforme.');
    process.exitCode = ok ? 0 : 1;
})().catch(e => { console.error('❌', e); process.exit(1); });
