// ============================================
// VÉRIFICATION : partage de la main courante avec les partenaires (PC pompiers…)
// ============================================
// 1. Mode réseau : code partenaire à 6 chiffres, différent du code de session, avec son code QR.
// 2. Lignes saisies : catégorie transmise, catégorie non transmise, exception 🔒, exception 📤 ;
//    repères 🔒 / 📤 dans le tableau.
// 3. Poste partenaire (adresse du code QR « Partenaire ») : seules les lignes transmises, sans le
//    secrétaire ; affiché « 🤝 Partenaire » sur le poste principal.
// 4. Au niveau du réseau : le poste partenaire ne reçoit jamais l'état ni les actions du secours,
//    et toute demande (action, liste des secours) est refusée.
// 5. En direct : une nouvelle ligne transmise apparaît chez le partenaire ; décocher une catégorie
//    la retire.
// 6. Code partenaire saisi sur la page de l'application : redirection vers l'extrait.
// 7. Document « Extrait pour un partenaire » : mêmes lignes, destinataire indiqué.
// 8. Code de session sur la page partenaire (dans l'adresse ou gardé par l'appareil) : refusé, code partenaire demandé.
// Utilisation : node tests/verif-partage-partenaires.js

const path = require('path');
const fs = require('fs');
const os = require('os');
const WebSocket = require('ws');
const { _electron: electron } = require('playwright-core');
const { fenetrePrincipale } = require('./outils-fichiers');

const RACINE = path.join(__dirname, '..');
const NAVIGATEUR = path.join(__dirname, 'aides', 'navigateur');

(async () => {
    const dossiers = [0, 1, 2, 3].map(i => fs.mkdtempSync(path.join(os.tmpdir(), `ssf-partage-${i}-`)));
    const controles = [];
    const controler = (libelle, ok) => { controles.push(ok); console.log(`${ok ? '✅' : '❌'} ${libelle}`); };
    const apps = [];
    const texte = (page) => page.evaluate(() => document.body.innerText);
    const b = (page, t) => page.locator('button:visible', { hasText: t });
    const pret = (page) => page.waitForFunction(() => document.querySelector('#root')?.children.length > 0, null, { timeout: 60000 });
    const navigateur = async (dossier, url) => {
        const nav = await electron.launch({ args: [NAVIGATEUR], env: { ...process.env, SSF_TEST_USER_DATA: dossier, SSF_URL: url } });
        apps.push(nav);
        const w = await nav.firstWindow();
        await nav.context().addInitScript(() => { window.alert = () => {}; window.confirm = () => true; });
        return w;
    };
    let wsBrut = null;
    try {
        // ===== Poste principal
        const app = await electron.launch({ args: [RACINE], cwd: RACINE, env: { ...process.env, SSF_TEST_USER_DATA: dossiers[0], SSF_PORT: '0' } });
        apps.push(app);
        const p = await fenetrePrincipale(app);
        await app.context().addInitScript(() => { window.alert = () => {}; window.confirm = () => true; });
        await p.reload(); await pret(p); await p.waitForTimeout(1000);
        await p.getByText('EXERCICE', { exact: true }).click();
        await p.locator('input[placeholder="Ex: Gouffre de Padirac, Grotte de Clamouse..."]').fill('Gouffre Partage');
        await p.locator('input[placeholder="Ex: Saint-Martin-de-Londres..."]').fill('Pompierville');
        await p.locator('select:visible').filter({ has: p.locator('option[value="0"]') }).last().selectOption('6');
        await b(p, 'Créer le dossier et continuer').click();
        await p.getByText('PC de Terrain', { exact: false }).last().click();
        await b(p, 'Confirmer et Démarrer').last().click();
        await p.waitForTimeout(1500);
        await p.locator('input[placeholder="Ex: Martin DUPONT"]').fill('Sylvie Secretaire');
        await b(p, /^✓ Enregistrer$/).click();

        // ===== 2. Lignes de main courante
        const saisir = async (txt, categorie, transmission) => {
            await p.locator('textarea[placeholder="Description..."]').fill(txt);
            await p.locator('select:visible').filter({ has: p.locator('option[value="intendance"]') }).first().selectOption(categorie);
            if (transmission) await p.locator('select[title^="Transmission de cette ligne"]').selectOption(transmission);
            await p.locator('button:visible', { hasText: /^✓ ENREGISTRER$/ }).click();
            await p.waitForTimeout(800);
        };
        await saisir('Victime localisee au fond du P40', 'secours');
        await saisir('Repas chauds commandes pour midi', 'intendance');
        await saisir('Nom de la victime : Paul Confidentiel', 'secours', 'non');
        await saisir('Arrivee du medecin du SDIS', 'personnel', 'oui');
        let t = await texte(p);
        controler('2. Repères 🔒 non transmise et 📤 transmise dans le tableau', t.includes('🔒 non transmise') && t.includes('📤 transmise'));

        // ===== 1. Mode réseau et code partenaire
        await b(p, '🌐 Mode réseau').click();
        await b(p, 'Activer le mode réseau').click();
        await p.waitForTimeout(1500);
        const adresse = await p.locator('span.font-mono.text-xl').first().innerText();
        const code = await p.locator('span.font-mono.text-2xl').nth(0).innerText();
        const codeP = await p.locator('span.font-mono.text-2xl').nth(1).innerText();
        t = await texte(p);
        controler(`1. Code partenaire ${codeP} affiché, différent du code de session ${code}, avec son code QR`,
            /^\d{6}$/.test(codeP) && codeP !== code && t.includes('Code partenaire') && (await p.locator('img[alt^="Code QR partenaire"]').count()) > 0);

        // ===== 3. Poste partenaire par l'adresse du code QR « Partenaire »
        const part = await navigateur(dossiers[1], `${adresse}/partenaire.html?code=${codeP}`);
        await part.waitForTimeout(2500);
        t = await texte(part);
        controler('3. Partenaire : lignes transmises (catégorie et 📤) affichées',
            t.includes('Victime localisee au fond du P40') && t.includes('Arrivee du medecin du SDIS') && t.includes('Gouffre Partage'));
        controler('3. Partenaire : ni la catégorie non cochée, ni la ligne 🔒, ni le secrétaire',
            !t.includes('Repas chauds') && !t.includes('Paul Confidentiel') && !t.includes('Sylvie'));
        controler('3. Code retiré de l\'adresse de la page partenaire', !part.url().includes('code='));
        await p.waitForTimeout(500);
        t = await texte(p);
        controler('3. Poste principal : poste affiché « 🤝 Partenaire »', t.includes('🤝 Partenaire'));

        // ===== 4. Au niveau du réseau : rien d'autre que l'extrait
        const recus = [];
        wsBrut = new WebSocket(`${adresse.replace('http', 'ws')}/canal?poste=test-brut&code=${codeP}`);
        wsBrut.on('message', (m) => { try { recus.push(JSON.parse(m)); } catch (e) { /* rien */ } });
        await new Promise((r, j) => { wsBrut.on('open', r); wsBrut.on('error', j); });
        await p.waitForTimeout(800);
        wsBrut.send(JSON.stringify({ type: 'lister', ref: 1 }));
        wsBrut.send(JSON.stringify({ type: 'action', ref: 2, action: { type: 'MC/AJOUTER', evenement: { id: 'pirate', evenement: 'Ligne pirate', numero: '#AUTO', categorie: 'secours' } } }));
        await b(p, /^Fermer$/).last().click();
        // ===== 5. En direct : nouvelle ligne transmise
        await saisir('Equipe 2 arrivee au point C', 'progression');
        await part.waitForTimeout(1500);
        t = await texte(part);
        controler('5. Nouvelle ligne transmise reçue en direct par le partenaire', t.includes('Equipe 2 arrivee au point C'));
        const bienvenue = recus.find(m => m.type === 'bienvenue');
        const types = [...new Set(recus.map(m => m.type))];
        controler(`4. Messages reçus par un poste partenaire : ${types.join(', ')} — jamais l'état ni les actions`,
            bienvenue && bienvenue.role === 'partenaire' && !bienvenue.actif && !types.some(x => ['etat', 'action', 'dossiers', 'postes'].includes(x))
            && recus.some(m => m.type === 'extrait'));
        controler('4. Demandes du partenaire refusées (liste des secours, ajout de ligne)',
            recus.filter(m => m.type === 'refus').length === 2 && !JSON.stringify(recus).includes('"Ligne pirate"') && !(await texte(p)).includes('Ligne pirate'));
        const dernier = [...recus].reverse().find(m => m.type === 'extrait');
        const champs = dernier && dernier.extrait.lignes[0] ? Object.keys(dernier.extrait.lignes[0]).sort().join(',') : '';
        controler(`4. Champs transmis par ligne : ${champs}`, champs === 'categorie,dateHeure,equipe,evenement,id,important,isoTimestamp,numero,pointPhone');

        // Décocher « Secours » dans le réglage
        await b(p, '🤝 Extrait pour un partenaire').click();
        await p.waitForTimeout(500);
        await p.locator('label', { hasText: '🚑 Secours' }).locator('input[type="checkbox"]').uncheck();
        await part.waitForTimeout(1500);
        t = await texte(part);
        controler('5. Catégorie « Secours » décochée : ses lignes disparaissent chez le partenaire, les autres restent',
            !t.includes('Victime localisee') && t.includes('Arrivee du medecin du SDIS') && t.includes('Equipe 2 arrivee'));
        await p.locator('label', { hasText: '🚑 Secours' }).locator('input[type="checkbox"]').check();
        await p.waitForTimeout(800);

        // ===== 7. Document « Extrait pour un partenaire »
        await p.locator('input[placeholder="Transmis à : ex. PC pompiers"]').fill('PC pompiers SDIS 25');
        const [doc] = await Promise.all([app.waitForEvent('window'), b(p, /^🖨️ Imprimer$/).click()]);
        await doc.waitForFunction(() => document.body && document.body.innerText.includes('Extrait de la main courante SSF'), null, { timeout: 15000 }).catch(() => {});
        t = await doc.evaluate(() => document.body.innerText);
        controler('7. Document : titre, destinataire, lignes transmises seulement',
            t.includes('Extrait de la main courante SSF') && t.includes('PC pompiers SDIS 25') && t.includes('Victime localisee')
            && t.includes('Arrivee du medecin du SDIS') && !t.includes('Repas chauds') && !t.includes('Paul Confidentiel') && !t.includes('Sylvie'));
        await doc.close().catch(() => {});

        // ===== 6. Code partenaire saisi sur la page de l'application
        const autre = await navigateur(dossiers[2], `${adresse}/`);
        await pret(autre).catch(() => {});
        await autre.waitForTimeout(1500);
        await autre.locator('input[placeholder="000000"]').fill(codeP);
        await b(autre, 'Se connecter').click();
        await autre.waitForTimeout(3000);
        t = await texte(autre);
        controler('6. Code partenaire saisi sur la page de l\'application : page de l\'extrait, sans l\'application',
            autre.url().includes('partenaire.html') && t.includes('Victime localisee') && !t.includes('Paul Confidentiel') && !t.includes('Repas chauds'));

        // ===== 8. Code de session sur la page partenaire : refusé, jamais l'application complète
        const membre = await navigateur(dossiers[3], `${adresse}/partenaire.html?code=${code}`);
        await membre.waitForTimeout(3000);
        t = await texte(membre);
        controler('8. Code de session sur la page partenaire : refusé (code partenaire demandé), pas l\'application',
            membre.url().includes('partenaire.html') && t.includes('pas le code partenaire') && !t.includes('Repas chauds')
            && (await membre.locator('#root').count()) === 0);
        // Appareil qui a gardé le code de session (poste du réseau auparavant) : la page partenaire
        // tapée à la main ne s'en sert pas
        await membre.evaluate((c) => { localStorage.setItem('ssf_code_session', c); localStorage.removeItem('ssf_code_partenaire'); }, code);
        await membre.goto(`${adresse}/partenaire.html`);
        await membre.waitForTimeout(2500);
        t = await texte(membre);
        controler('8. Code de session gardé par l\'appareil : la page partenaire demande le code partenaire',
            membre.url().includes('partenaire.html') && (await membre.locator('#fenetre-code').isVisible()) && !t.includes('Repas chauds') && !t.includes('Victime localisee'));
        // Puis le code partenaire saisi : l'extrait
        await membre.locator('#saisie-code').fill(codeP);
        await membre.locator('#valider-code').click();
        await membre.waitForTimeout(2500);
        t = await texte(membre);
        controler('8. Code partenaire saisi ensuite : extrait seulement', t.includes('Victime localisee') && !t.includes('Repas chauds'));
    } finally {
        if (wsBrut) wsBrut.close();
        for (const x of apps.reverse()) await x.close().catch(() => {});
        dossiers.forEach(d => fs.rmSync(d, { recursive: true, force: true }));
    }
    const ok = controles.length > 0 && controles.every(Boolean);
    console.log(ok ? '\n✅ Partage avec les partenaires conforme.' : '\n❌ Partage avec les partenaires non conforme.');
    process.exitCode = ok ? 0 : 1;
})().catch(e => { console.error('❌', e); process.exit(1); });
