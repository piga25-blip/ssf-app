// ============================================
// VÉRIFICATION : onglet Topo partagé avec les partenaires (demande du 03/12/2026)
// ============================================
// Les postes partenaires ont deux onglets, « 📋 Main courante abrégée » et « 🗺️ Topo », l'onglet Topo
// seulement si le poste principal l'a coché dans la fenêtre « 🤝 Extrait pour un partenaire ».
// 1. Non partagé (réglage par défaut) : pas d'onglets chez le partenaire, rien de la topo transmis.
// 2. Partagé : onglet Topo, image, points phone placés, équipes à leur dernier point phone.
// 3. Fenêtre d'une équipe : mission et nombre de membres, jamais les noms des sauveteurs ;
//    pour un appel, point phone et heure seulement, jamais le texte du message (même transmis).
// 4. Au niveau du réseau : équipes sans membres, appels sans le texte des lignes non transmises.
// 5. Décoché : l'onglet Topo disparaît, retour à la main courante abrégée.
// Capture : tests/sortie/partage-topo.png
// Utilisation : node tests/verif-partage-topo.js

const path = require('path');
const fs = require('fs');
const os = require('os');
const WebSocket = require('ws');
const { _electron: electron } = require('playwright-core');
const { ecrireSecours, fenetrePrincipale } = require('./outils-fichiers');
const { chargerDonneesJS } = require('../serveur/moteur');

const RACINE = path.join(__dirname, '..');
const NAVIGATEUR = path.join(__dirname, 'aides', 'navigateur');
const ID = 'EXERCICE - Gouffre Topo - 03-12-2026';
const IMAGE = path.join(RACINE, 'assets', 'SSF civière.png');
const FICHIER = '0123456789abcdef0123.png';

(async () => {
    const controles = [];
    const controler = (libelle, ok) => { controles.push(ok); console.log(`${ok ? '✅' : '❌'} ${libelle}`); };
    const { etatInitialDonnees } = chargerDonneesJS(RACINE);
    const dossiers = [0, 1].map(i => fs.mkdtempSync(path.join(os.tmpdir(), `ssf-partage-topo-${i}-`)));
    const apps = [];
    let wsBrut = null;
    try {
        // Secours avec une topo (image copiée dans <données>/topos), points phone placés, deux équipes
        const png = fs.readFileSync(IMAGE);
        fs.mkdirSync(path.join(dossiers[0], 'topos'), { recursive: true });
        fs.writeFileSync(path.join(dossiers[0], 'topos', FICHIER), png);
        const ilYa = (min) => new Date(Date.now() - min * 60000).toISOString();
        let n = 0;
        const ligne = (equipe, pp, min, texte, categorie) => ({ id: 'e' + (++n), numero: String(n).padStart(3, '0'), isoTimestamp: ilYa(min),
            dateHeure: new Date(Date.now() - min * 60000).toLocaleString('fr-FR'), secretaire: 'Sylvie Secretaire', categorie, evenement: texte, pointPhone: pp, equipe, fait: false });
        const equipe = (num, membres, mission) => ({ id: 'T' + num, name: 'Équipe ' + num, mission, ordreMission: '', typeMission: 'Reconnaissance', lieu: 'souterre',
            members: membres, createdAt: ilYa(200), status: 'active', dissolvedAt: null, history: [] });
        ecrireSecours(dossiers[0], ID, {
            ...etatInitialDonnees(8),
            missionInfo: { typeSecours: 'exercice', nomCavite: 'Gouffre Topo', commune: 'Pompierville', delaiAlerteOccupation: 360 },
            mcConfigured: true, mcMode: 'principale', mcIdentifiant: '',
            masterSauveteursList: [{ id: 's1', name: 'SECRETNOM Alice' }, { id: 's2', name: 'CACHE Bruno' }, { id: 's3', name: 'DISCRET Chloé' }],
            activeSauveteurIds: ['s1', 's2', 's3'], sauveteurPermanentNumbers: { s1: 1, s2: 2, s3: 3 }, nextPermanentNumber: 4,
            pointsPhone: [
                { lettre: 'PC', nom: 'Poste de Commandement', sousTerre: false, typePP: 'surface', ordre: 0 },
                { lettre: 'E', nom: 'Porche', typePP: 'entree', sousTerre: false, estEntree: true, ordre: 1 },
                { lettre: 'A', nom: 'Salle du Lac', typePP: 'souterre', sousTerre: true, estEntree: false, ordre: 2 },
            ],
            topos: [{ id: 'topo1', nom: 'Plan du gouffre', fichier: FICHIER, largeur: png.readUInt32BE(16), hauteur: png.readUInt32BE(20),
                positions: { E: { x: 0.2, y: 0.3 }, A: { x: 0.7, y: 0.6 } } }],
            teams: [equipe(1, ['s1', 's2'], 'Reconnaissance jusqu\'au siphon'), equipe(2, ['s3'], 'Équipement du puits')],
            usedTeamNumbers: [1, 2],
            events: [
                ligne('Équipe 1', 'E - Porche', 90, 'Equipe 1 entre sous terre', 'progression'),
                ligne('Équipe 1', 'A - Salle du Lac', 30, 'Equipe 1 a la salle du lac', 'progression'),
                ligne('Équipe 2', 'A - Salle du Lac', 20, 'Texte prive de l equipe 2', 'intendance'),
            ],
            nextEventNumber: 4,
        });

        // ===== Poste principal : dossier rouvert, mode réseau
        const app = await electron.launch({ args: [RACINE], cwd: RACINE, env: { ...process.env, SSF_TEST_USER_DATA: dossiers[0], SSF_PORT: '0' } });
        apps.push(app);
        const p = await fenetrePrincipale(app);
        await app.context().addInitScript(() => { window.alert = () => {}; window.confirm = () => true; });
        await p.evaluate(() => localStorage.setItem('ssf_current_secretaire', 'Sylvie Secretaire'));
        await p.reload();
        await p.waitForFunction(() => document.querySelector('#root')?.children.length > 0, null, { timeout: 60000 });
        await p.waitForTimeout(1500);
        const b = (page, t) => page.locator('button:visible', { hasText: t });
        await p.getByText('Gouffre Topo', { exact: false }).first().click();
        await b(p, 'Rouvrir ce dossier').last().click();
        await p.waitForTimeout(1500);
        const mc = p.getByText('PC de Terrain', { exact: false });
        if (await mc.count()) { await mc.last().click(); await b(p, 'Confirmer et Démarrer').last().click(); await p.waitForTimeout(1000); }
        await b(p, '🌐 Mode réseau').click();
        await b(p, 'Activer le mode réseau').click();
        await p.waitForTimeout(1500);
        const adresse = await p.locator('span.font-mono.text-xl').first().innerText();
        const codeP = await p.locator('span.font-mono.text-2xl').nth(1).innerText();
        await b(p, /^Fermer$/).last().click();

        // ===== Poste partenaire et connexion brute (contenu exact des messages)
        const nav = await electron.launch({ args: [NAVIGATEUR], env: { ...process.env, SSF_TEST_USER_DATA: dossiers[1], SSF_URL: `${adresse}/partenaire.html?code=${codeP}` } });
        apps.push(nav);
        const part = await nav.firstWindow();
        await part.setViewportSize({ width: 1400, height: 1000 }).catch(() => {});
        const recus = [];
        wsBrut = new WebSocket(`${adresse.replace('http', 'ws')}/canal?poste=test-brut&code=${codeP}`);
        wsBrut.on('message', (m) => { try { recus.push(JSON.parse(m)); } catch (e) { /* rien */ } });
        await new Promise((r, j) => { wsBrut.on('open', r); wsBrut.on('error', j); });
        await part.waitForTimeout(2500);
        const texte = (page) => page.evaluate(() => document.body.innerText);
        const dernierExtrait = () => ([...recus].reverse().find(m => m.type === 'extrait') || {}).extrait || {};

        // 1. Non partagé
        controler('1. Topo non partagée par défaut : pas d\'onglets chez le partenaire, rien de la topo transmis',
            !(await part.locator('#onglets').isVisible()) && (await texte(part)).includes('Equipe 1 a la salle du lac') && dernierExtrait().topo === null);

        // 2. Partage coché dans « 🤝 Extrait pour un partenaire »
        await b(p, '🤝 Extrait pour un partenaire').click();
        await p.waitForTimeout(500);
        await p.locator('label.partage-topo input[type="checkbox"]').check();
        await part.waitForTimeout(1500);
        controler('2. Topo partagée : onglets « Main courante abrégée » et « Topo » chez le partenaire',
            await part.locator('#onglet-mc', { hasText: 'Main courante abrégée' }).isVisible() && await part.locator('#onglet-topo', { hasText: 'Topo' }).isVisible());
        await part.locator('#onglet-topo').click();
        await part.waitForFunction(() => { const i = document.querySelector('[data-image-topo]'); return i && i.complete && i.naturalWidth > 0; }, null, { timeout: 15000 });
        await part.waitForTimeout(800);
        let t = await texte(part);
        controler('2. Onglet Topo : image, points phone E et A placés, document de la main courante masqué',
            (await part.locator('[data-pp-topo="E"]').count()) === 1 && (await part.locator('[data-pp-topo="A"]').count()) === 1
            && !(await part.locator('#document').isVisible()) && t.includes('Plan du gouffre'));
        controler('2. Équipes 1 et 2 au point A (dernier appel), aucun bouton de modification',
            (await part.locator('[data-pp-topo="A"] + div button').count()) === 2 && !t.includes('Ajouter une topo') && (await part.locator('[data-placer-topo]').count()) === 0);

        // 3. Fenêtre d'une équipe et d'un point phone
        await part.locator('[data-pp-topo="A"] + div button', { hasText: 'É1' }).click();
        await part.waitForTimeout(400);
        t = await part.locator('.fenetre-topo').innerText();
        controler('3. Fenêtre de l\'équipe 1 : mission et « Membres : 2 », sans les noms', t.includes('Reconnaissance jusqu\'au siphon') && t.includes('Membres : 2')
            && !/SECRETNOM|CACHE|Alice/.test(t));
        await part.locator('[data-pp-topo="A"]').click();
        await part.waitForTimeout(400);
        t = await texte(part);
        controler('3. Fenêtre du point A : appels des équipes 1 et 2 (« 📞 appel »), sans le texte des messages, même transmis',
            t.includes('Équipe 2 — 📞 appel') && t.includes('Équipe 1 — 📞 appel') && !t.includes('Texte prive') && !t.includes('Equipe 1 a la salle du lac')
            && !/SECRETNOM|CACHE|DISCRET|Sylvie/.test(t));

        fs.mkdirSync(path.join(__dirname, 'sortie'), { recursive: true });
        await part.screenshot({ path: path.join(__dirname, 'sortie', 'partage-topo.png') });

        // 4. Réseau
        const topo = dernierExtrait().topo || {};
        const equipes = topo.equipes || [];
        controler('4. Transmis : équipes sans membres, appels sans aucun texte de message, ni secrétaire',
            equipes.length === 2 && equipes.every(e => !e.members && typeof e.nbMembres === 'number')
            && !JSON.stringify(topo).match(/SECRETNOM|CACHE|DISCRET|Sylvie|Texte prive|salle du lac|entre sous terre/) && (topo.appels || []).length === 3
            && topo.appels.every(a => a.evenement === ''));

        // 5. Décoché
        await p.locator('label.partage-topo input[type="checkbox"]').uncheck();
        await part.waitForTimeout(1500);
        controler('5. Partage décoché : onglets retirés, retour à la main courante abrégée',
            !(await part.locator('#onglets').isVisible()) && await part.locator('#document').isVisible() && !(await part.locator('[data-image-topo]').count()));
    } finally {
        if (wsBrut) wsBrut.close();
        for (const x of apps.reverse()) await x.close().catch(() => {});
        dossiers.forEach(d => fs.rmSync(d, { recursive: true, force: true }));
    }
    const ok = controles.length > 0 && controles.every(Boolean);
    console.log(ok ? '\n✅ Partage de la topo avec les partenaires conforme.' : '\n❌ Partage de la topo non conforme.');
    process.exitCode = ok ? 0 : 1;
})().catch(e => { console.error('❌', e); process.exit(1); });
