// ============================================
// VÉRIFICATION : copie du secours à imprimer ou à envoyer (demande du 09/12/2026)
// ============================================
// 1. « 🤝 Extrait pour un partenaire » : main courante abrégée et topos cochées, imprimées (fenêtre) ou
//    enregistrées dans un fichier .html autonome (image de la topo incluse) ; jamais les noms des
//    sauveteurs, ni la précision donnée à la victime, ni les lignes non transmises.
// 2. « 🧭 Copie pour la CRON » : document interne SSF (mention), demande de renforts cochée avec les
//    quantités, effectifs (département, fonctions), équipes avec leurs membres, toute la main courante,
//    topos avec les noms ; repère placé sur les deux topos dessiné sur les deux.
// 3. Poste partenaire (code partenaire) : mêmes choix (main courante, topos partagées), fichier sans les
//    noms ; aucun bouton « Copie pour la CRON ».
// Captures : tests/sortie/copie-partenaire.html, copie-cron.html
// Utilisation : node tests/verif-copie-secours.js

const path = require('path');
const fs = require('fs');
const os = require('os');
const { _electron: electron } = require('playwright-core');
const { ecrireSecours, fenetrePrincipale } = require('./outils-fichiers');
const { chargerDonneesJS } = require('../serveur/moteur');

const RACINE = path.join(__dirname, '..');
const NAVIGATEUR = path.join(__dirname, 'aides', 'navigateur');
const ID = 'EXERCICE - Gouffre Copie - 09-12-2026';
const IMAGE = path.join(RACINE, 'assets', 'SSF civière.png');
const FICHIERS = ['0123456789abcdef0123.png', 'fedcba98765432100123.png'];

// Les fichiers « téléchargés » sont gardés dans la page (window.__copies) au lieu d'être enregistrés
const capturerTelechargements = () => {
    window.__copies = [];
    HTMLAnchorElement.prototype.click = function () {
        if (!this.download) return;
        fetch(this.href).then(r => r.text()).then(t => window.__copies.push({ nom: this.download, html: t }));
    };
};
const attendreCopie = async (page, n) => {
    await page.waitForFunction((k) => (window.__copies || []).length >= k, n, { timeout: 20000 });
    return page.evaluate((k) => window.__copies[k - 1], n);
};

(async () => {
    const controles = [];
    const controler = (libelle, ok) => { controles.push(ok); console.log(`${ok ? '✅' : '❌'} ${libelle}`); };
    const { etatInitialDonnees } = chargerDonneesJS(RACINE);
    const dossiers = [0, 1].map(i => fs.mkdtempSync(path.join(os.tmpdir(), `ssf-copie-${i}-`)));
    const apps = [];
    try {
        const png = fs.readFileSync(IMAGE);
        fs.mkdirSync(path.join(dossiers[0], 'topos'), { recursive: true });
        FICHIERS.forEach(f => fs.writeFileSync(path.join(dossiers[0], 'topos', f), png));
        const ilYa = (min) => new Date(Date.now() - min * 60000).toISOString();
        let n = 0;
        const ligne = (equipe, pp, min, texte, categorie, transmission) => ({ id: 'e' + (++n), numero: String(n).padStart(3, '0'), isoTimestamp: ilYa(min),
            dateHeure: new Date(Date.now() - min * 60000).toLocaleString('fr-FR'), secretaire: 'Sylvie Secretaire', categorie, evenement: texte, pointPhone: pp, equipe, fait: false,
            ...(transmission ? { transmission } : {}) });
        const equipe = (num, membres, mission) => ({ id: 'T' + num, name: 'Équipe ' + num, mission, ordreMission: '', typeMission: 'Reconnaissance', lieu: 'souterre',
            members: membres, createdAt: ilYa(200), status: 'active', dissolvedAt: null, history: [] });
        const L = png.readUInt32BE(16), H = png.readUInt32BE(20);
        ecrireSecours(dossiers[0], ID, {
            ...etatInitialDonnees(8),
            missionInfo: { typeSecours: 'exercice', nomCavite: 'Gouffre Copie', commune: 'Pompierville', delaiAlerteOccupation: 360 },
            mcConfigured: true, mcMode: 'principale', mcIdentifiant: '',
            masterSauveteursList: [{ id: 's1', name: 'SECRETNOM Alice', role: 'CE évacuation', SSF: '25' }, { id: 's2', name: 'CACHE Bruno', role: 'Plongeur', SSF: '39' },
                { id: 's3', name: 'DISCRET Chloé', role: 'Médecin', SSF: '25' }],
            activeSauveteurIds: ['s1', 's2', 's3'], sauveteurPermanentNumbers: { s1: 1, s2: 2, s3: 3 }, nextPermanentNumber: 4,
            pointsPhone: [
                { lettre: 'PC', nom: 'Poste de Commandement', sousTerre: false, typePP: 'surface', ordre: 0 },
                { lettre: 'E', nom: 'Porche', typePP: 'entree', sousTerre: false, estEntree: true, ordre: 1 },
                { lettre: 'A', nom: 'Salle du Lac', typePP: 'souterre', sousTerre: true, estEntree: false, ordre: 2 },
            ],
            topos: [
                { id: 'topo1', nom: 'Plan du gouffre', fichier: FICHIERS[0], largeur: L, hauteur: H, positions: { E: { x: 0.2, y: 0.3 }, A: { x: 0.7, y: 0.6 } },
                    reperes: [{ id: 'v1', type: 'victime', nom: 'Victime PRIVEE', x: 0.8, y: 0.7, heure: ilYa(60), places: { topo2: { x: 0.5, y: 0.9 } } },
                        { id: 'c1', type: 'pointchaud', nom: '', x: 0.4, y: 0.4, heure: ilYa(50) }] },
                { id: 'topo2', nom: 'Coupe du gouffre', fichier: FICHIERS[1], largeur: L, hauteur: H, positions: { A: { x: 0.6, y: 0.8 } }, reperes: [] },
            ],
            teams: [equipe(1, ['s1', 's2'], 'Reconnaissance jusqu\'au siphon'), equipe(2, ['s3'], 'Équipement du puits')],
            usedTeamNumbers: [1, 2],
            events: [
                ligne('Équipe 1', 'E', 90, 'Equipe 1 entre sous terre', 'progression'),
                ligne('Équipe 1', 'A', 30, 'Equipe 1 a la salle du lac', 'progression'),
                ligne('Équipe 2', 'A', 20, 'Texte prive intendance', 'intendance'),
                ligne('', '', 10, 'Ligne secours retenue', 'secours', 'non'),
            ],
            nextEventNumber: 5,
        });

        // ===== Poste principal
        const app = await electron.launch({ args: [RACINE], cwd: RACINE, env: { ...process.env, SSF_TEST_USER_DATA: dossiers[0], SSF_PORT: '0' } });
        apps.push(app);
        const p = await fenetrePrincipale(app);
        await app.context().addInitScript(() => { window.alert = () => {}; window.confirm = () => true; });
        await app.context().addInitScript(capturerTelechargements);
        await p.evaluate(() => localStorage.setItem('ssf_current_secretaire', 'Sylvie Secretaire'));
        await p.reload();
        await p.waitForFunction(() => document.querySelector('#root')?.children.length > 0, null, { timeout: 60000 });
        await p.waitForTimeout(1500);
        const b = (page, t) => page.locator('button:visible', { hasText: t });
        await p.getByText('Gouffre Copie', { exact: false }).first().click();
        await b(p, 'Rouvrir ce dossier').last().click();
        await p.waitForTimeout(1500);
        const mc = p.getByText('PC de Terrain', { exact: false });
        if (await mc.count()) { await mc.last().click(); await b(p, 'Confirmer et Démarrer').last().click(); await p.waitForTimeout(1000); }
        fs.mkdirSync(path.join(__dirname, 'sortie'), { recursive: true });

        // 1. Extrait partenaire : main courante et plan, fichier
        await b(p, '🤝 Extrait pour un partenaire').click();
        await p.waitForTimeout(500);
        await p.locator('[data-topo-document="topo1"]').check();
        await p.locator('[data-topo-document="topo2"]').check();
        await p.locator('[data-fichier-partenaire]').click();
        const fp = await attendreCopie(p, 1);
        fs.writeFileSync(path.join(__dirname, 'sortie', 'copie-partenaire.html'), fp.html);
        controler(`1. Fichier partenaire « ${fp.nom} » : main courante abrégée, deux topos avec leur image incluse`,
            /^Extrait_SSF_Gouffre_Copie_\d{4}-\d\d-\d\d_\d\dh\d\d\.html$/.test(fp.nom) && fp.html.includes('Equipe 1 a la salle du lac')
            && (fp.html.match(/data:image\/jpeg;base64,/g) || []).length === 2 && fp.html.includes('Plan du gouffre') && fp.html.includes('Coupe du gouffre'));
        controler('1. Fichier partenaire : ni noms des sauveteurs, ni précision sur la victime, ni lignes non transmises, pas de mention interne',
            !/SECRETNOM|CACHE|DISCRET|Victime PRIVEE|Texte prive|Ligne secours retenue|Document interne/.test(fp.html) && fp.html.includes('Équipe 1 · '));
        const ouverture = app.waitForEvent('window', { timeout: 15000 });
        await b(p, /^🖨️ Imprimer$/).click();
        const fen = await ouverture;
        await fen.waitForFunction(() => document.body && document.body.innerText.includes('Extrait de la main courante SSF'), null, { timeout: 15000 });
        controler('1. « Imprimer » : document ouvert dans une fenêtre, avec son bouton 🖨️', (await fen.locator('button', { hasText: 'Imprimer' }).count()) === 1);
        await fen.close();
        await p.locator('button[title="Fermer"]').first().click();

        // 2. Copie pour la CRON
        await b(p, '🧭 Copie pour la CRON').click();
        await p.waitForTimeout(500);
        await p.locator('[data-renfort="plongeur"]').check();
        await p.locator('[data-quantite-renfort="plongeur"]').fill('3');
        await p.locator('[data-renfort="medecin"]').check();
        await p.locator('[data-copie-cron] input[placeholder^="Délai"]').fill('avant 22 h');
        await p.locator('[data-fichier-cron]').click();
        const fc = await attendreCopie(p, 2);
        fs.writeFileSync(path.join(__dirname, 'sortie', 'copie-cron.html'), fc.html);
        controler(`2. Fichier CRON « ${fc.nom} » : mention « Document interne SSF – ne pas diffuser »`,
            /^Copie_CRON_Gouffre_Copie_.*\.html$/.test(fc.nom) && fc.html.includes('Document interne SSF – ne pas diffuser'));
        controler('2. Renforts : 3 plongeurs, 1 médecin, délai',
            /Plongeur<\/b><\/td><td><b>3</.test(fc.html) && /Médecin<\/b><\/td><td><b>1</.test(fc.html) && fc.html.includes('avant 22 h') && !fc.html.includes('Pompage'));
        controler('2. Effectifs et équipes : noms, départements, fonctions, chef et membres',
            fc.html.includes('Sauveteurs sur site : <b>3</b>') && fc.html.includes('SSF 25 : <b>2</b>') && fc.html.includes('Plongeur')
            && /<b>SECRETNOM Alice<\/b>, CACHE Bruno/.test(fc.html) && fc.html.includes('PP A – Salle du Lac'));
        controler('2. Toute la main courante (lignes retenues pour les partenaires comprises), avec le secrétaire',
            fc.html.includes('Texte prive intendance') && fc.html.includes('Ligne secours retenue') && fc.html.includes('Sylvie Secretaire'));
        const victimes = (fc.html.match(/Victime PRIVEE/g) || []).length;
        controler(`2. Topos : victime nommée, dessinée sur les deux topos (${victimes} fois)`, victimes === 2 && (fc.html.match(/data:image\/jpeg;base64,/g) || []).length === 2);
        await p.locator('[data-copie-cron] button[title="Fermer"]').click();

        // 3. Poste partenaire : topo partagée, fichier
        await b(p, '🤝 Extrait pour un partenaire').click();
        await p.waitForTimeout(500);
        await p.locator('label.partage-topo input[type="checkbox"]').check();
        await p.locator('button[title="Fermer"]').first().click();
        await b(p, '🌐 Mode réseau').click();
        await b(p, 'Activer le mode réseau').click();
        await p.waitForTimeout(1500);
        const adresse = await p.locator('span.font-mono.text-xl').first().innerText();
        const codeP = await p.locator('span.font-mono.text-2xl').nth(1).innerText();
        await b(p, /^Fermer$/).last().click();
        const nav = await electron.launch({ args: [NAVIGATEUR], env: { ...process.env, SSF_TEST_USER_DATA: dossiers[1], SSF_URL: `${adresse}/partenaire.html?code=${codeP}` } });
        apps.push(nav);
        await nav.context().addInitScript(capturerTelechargements);
        const part = await nav.firstWindow();
        await part.reload();
        await part.waitForSelector('[data-topo-document="topo2"]', { timeout: 20000 });
        await part.locator('[data-topo-document="topo2"]').check();
        await part.locator('#fichier').click();
        const fpp = await attendreCopie(part, 1);
        controler('3. Poste partenaire : fichier avec la main courante et la coupe choisie, sans les noms',
            fpp.html.includes('Equipe 1 a la salle du lac') && fpp.html.includes('Coupe du gouffre') && !fpp.html.includes('Plan du gouffre')
            && (fpp.html.match(/data:image\/jpeg;base64,/g) || []).length === 1 && !/SECRETNOM|CACHE|Victime PRIVEE|Texte prive/.test(fpp.html));
        controler('3. Poste partenaire : pas de « Copie pour la CRON »', !(await part.evaluate(() => document.body.innerText)).includes('CRON'));
    } finally {
        for (const x of apps.reverse()) await x.close().catch(() => {});
        dossiers.forEach(d => fs.rmSync(d, { recursive: true, force: true }));
    }
    const ok = controles.length > 0 && controles.every(Boolean);
    console.log(ok ? '\n✅ Copie du secours (partenaire et CRON) conforme.' : '\n❌ Copie du secours non conforme.');
    process.exitCode = ok ? 0 : 1;
})().catch(e => { console.error('❌', e); process.exit(1); });
