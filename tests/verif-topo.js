// ============================================
// VÉRIFICATION : onglet 🗺️ Topo (équipes sous terre sur la topographie)
// ============================================
// Demande du 02/12/2026. Avec la topo de la Grotte du Château de la Roche (Topo/) :
// 1. Ajout de la topo (image envoyée au serveur, enregistrée, servie par /topos/…)
// 2. Placement des points phone E (entrée), A et B (sous terre) par clic sur l'image
// 3. Équipe 1 (E → A → B) affichée seule à B ; 4 équipes à A regroupées en « 4 équipes »
// 4. Fenêtres d'explication (équipe, point phone) et trajet de l'équipe 1
// 5. Fichier refusé (pas une image) et image enregistrée dans <données>/topos
// Capture : tests/sortie/topo.png
// Utilisation : node tests/verif-topo.js

const path = require('path');
const fs = require('fs');
const os = require('os');
const { _electron: electron } = require('playwright-core');
const { attendreEcriture, lireSecours, ecrireSecours, fenetrePrincipale } = require('./outils-fichiers');
const { chargerDonneesJS } = require('../serveur/moteur');

const RACINE = path.join(__dirname, '..');
const ID = 'EXERCICE - Chateau de la Roche - 02-12-2026';
const HEURE_DEBUT = Math.max(0, new Date().getHours() - 1);
const IMAGE = path.join(RACINE, 'Topo', 'Grotte du chateau de la roche.PNG');

(async () => {
    const controles = [];
    const controler = (libelle, ok) => { controles.push(ok); console.log(`${ok ? '✅' : '❌'} ${libelle}`); };
    const { etatInitialDonnees } = chargerDonneesJS(RACINE);
    const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'ssf-topo-'));
    let app = null;
    try {
        const ilYa = (min) => new Date(Date.now() - min * 60000).toISOString();
        let n = 0;
        const ligne = (equipe, pp, min, texte) => ({ id: 'e' + (++n), numero: String(n).padStart(3, '0'), isoTimestamp: ilYa(min), dateHeure: new Date(Date.now() - min * 60000).toLocaleString('fr-FR'),
            secretaire: 'Test', categorie: 'progression', evenement: texte, pointPhone: pp, equipe, fait: false });
        const equipe = (num, membres, mission) => ({ id: 'T' + num, name: 'Équipe ' + num, mission, ordreMission: '', typeMission: 'Reconnaissance', lieu: 'souterre',
            members: membres, createdAt: ilYa(200), status: 'active', dissolvedAt: null, history: [] });
        const sauveteurs = Array.from({ length: 12 }, (_, i) => ({ id: 's' + i, name: `SAUVETEUR${i} Prénom`, role: 'Équipier', SSF: '25' }));
        ecrireSecours(dossier, ID, {
            ...etatInitialDonnees(HEURE_DEBUT),
            // Planning : une ligne par sauveteur (le planning commence une heure avant le test)
            planning: Object.fromEntries(sauveteurs.map(s => [s.id, Array(etatInitialDonnees(HEURE_DEBUT).totalDays * 96 - HEURE_DEBUT * 4).fill('nondef')])),
            missionInfo: { typeSecours: 'exercice', nomCavite: 'Chateau de la Roche', commune: 'Chamesol', delaiAlerteOccupation: 360 },
            mcConfigured: true, mcMode: 'principale', mcIdentifiant: '',
            masterSauveteursList: sauveteurs, activeSauveteurIds: sauveteurs.map(s => s.id),
            sauveteurPermanentNumbers: Object.fromEntries(sauveteurs.map((s, i) => [s.id, i + 1])), nextPermanentNumber: 13,
            pointsPhone: [
                { lettre: 'PC', nom: 'Poste de Commandement', sousTerre: false, typePP: 'surface', ordre: 0 },
                { lettre: 'E', nom: 'Porche', typePP: 'entree', sousTerre: false, estEntree: true, ordre: 1 },
                { lettre: 'A', nom: 'Cloaca Maxima', typePP: 'souterre', sousTerre: true, estEntree: false, ordre: 2 },
                { lettre: 'B', nom: 'Galerie des Bocons', typePP: 'souterre', sousTerre: true, estEntree: false, ordre: 3 },
            ],
            teams: [equipe(1, ['s0', 's1'], 'Reconnaissance jusqu\'au siphon'), equipe(2, ['s2', 's3'], 'Équipement'), equipe(3, ['s4', 's5'], 'ASV'),
                equipe(4, ['s6', 's7'], 'Transmissions'), equipe(5, ['s8', 's9'], 'Évacuation'), equipe(6, ['s10', 's11'], 'Réserve')],
            usedTeamNumbers: [1, 2, 3, 4, 5, 6].map(n => ({ numero: 'T' + n, mission: '' })),
            events: [
                ligne('Équipe 1', 'E - Porche', 100, 'Équipe 1 entre sous terre'),
                ligne('Équipe 1', 'A - Cloaca Maxima', 60, 'Équipe 1 à la Cloaca Maxima'),
                ligne('Équipe 1', 'B - Galerie des Bocons', 20, 'Équipe 1 arrivée galerie des Bocons, RAS'),
                ligne('Équipe 2', 'A - Cloaca Maxima', 70, 'Équipe 2 équipe le passage'),
                ligne('Équipe 3', 'A - Cloaca Maxima', 150, 'Équipe 3 point chaud installé'),
                ligne('Équipe 4', 'A - Cloaca Maxima', 30, 'Équipe 4 ligne téléphone OK'),
                ligne('Équipe 5', 'A - Cloaca Maxima', 10, 'Équipe 5 en attente'),
            ],
            nextEventNumber: 8,
        });
        app = await electron.launch({ args: [RACINE], cwd: RACINE, env: { ...process.env, SSF_TEST_USER_DATA: dossier, SSF_PORT: '0' } });
        const p = await fenetrePrincipale(app);
        await app.context().addInitScript(() => { window.alert = () => {}; window.confirm = () => true; });
        await p.setViewportSize({ width: 1500, height: 1700 }).catch(() => {});
        await p.evaluate(() => localStorage.setItem('ssf_current_secretaire', 'Secretaire Test'));
        await p.reload();
        await p.waitForFunction(() => document.querySelector('#root')?.children.length > 0, null, { timeout: 60000 });
        await p.waitForTimeout(1500);
        const b = (t) => p.locator('button:visible', { hasText: t });
        await p.getByText('Chateau de la Roche', { exact: false }).first().click();
        await b('Rouvrir ce dossier').last().click();
        await p.waitForTimeout(1500);
        const mc = p.getByText('PC de Terrain', { exact: false });
        if (await mc.count()) { await mc.last().click(); await b('Confirmer et Démarrer').last().click(); await p.waitForTimeout(1000); }

        await b('🗺️ Topo').first().click();
        await p.waitForTimeout(800);
        controler('Onglet Topo : invitation à ajouter une topo', (await p.evaluate(() => document.body.innerText)).includes('Aucune topo pour ce secours'));

        // 5. Fichier refusé
        await p.locator('.zone-topo input[type="file"]').setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('pas une image') });
        await p.waitForTimeout(500);
        controler('Fichier qui n\'est pas une image refusé', (await p.evaluate(() => document.body.innerText)).includes('Seules les images PNG et JPG'));

        // 1. Ajout de la topo (sans la topo du dossier Topo/, non publiée : une topo dessinée pour le test)
        const image = fs.existsSync(IMAGE) ? IMAGE : {
            name: 'Grotte du chateau de la roche.png', mimeType: 'image/png',
            buffer: Buffer.from(await p.evaluate(() => {
                const c = document.createElement('canvas'); c.width = 606; c.height = 803;
                const g = c.getContext('2d'); g.fillStyle = 'white'; g.fillRect(0, 0, 606, 803);
                g.strokeStyle = '#444'; g.lineWidth = 6; g.beginPath(); g.moveTo(510, 700); g.lineTo(465, 500); g.lineTo(260, 255); g.lineTo(80, 60); g.stroke();
                return c.toDataURL('image/png').split(',')[1];
            }), 'base64'),
        };
        await p.locator('.zone-topo input[type="file"]').setInputFiles(image);
        await p.waitForSelector('[data-image-topo]', { timeout: 20000 });
        await p.waitForFunction(() => { const i = document.querySelector('[data-image-topo]'); return i && i.complete && i.naturalWidth > 0; }, null, { timeout: 20000 });
        await p.waitForTimeout(800); // taille de la zone mesurée, topo entière affichée
        await attendreEcriture(800);
        let s = lireSecours(dossier)[ID];
        const topo = s.topos && s.topos[0];
        const surDisque = topo && fs.existsSync(path.join(dossier, 'topos', topo.fichier));
        controler(`1. Topo ajoutée (« ${topo && topo.nom} », ${topo && topo.largeur}×${topo && topo.hauteur}), image enregistrée et servie`,
            !!topo && topo.nom === 'Grotte du chateau de la roche' && topo.largeur > 0 && surDisque);

        // 2. Placement des points phone (fractions de l'image : entrée en bas à droite, A au milieu, B galerie des Bocons)
        const placer = async (lettre, fx, fy, idTopo) => {
            await p.locator(`[data-pp-ligne="${lettre}"] [data-placer-topo${idTopo ? `="${idTopo}"` : ''}]`).first().click();
            const img = await p.locator(idTopo ? `[data-vue-topo="${idTopo}"] [data-image-topo]` : '[data-image-topo]').first().boundingBox();
            await p.mouse.click(img.x + img.width * fx, img.y + img.height * fy);
            await p.waitForTimeout(400);
        };
        await placer('E', 0.84, 0.87);
        await placer('A', 0.77, 0.62);
        await placer('B', 0.43, 0.32);
        await attendreEcriture(800);
        s = lireSecours(dossier)[ID];
        const pos = s.topos[0].positions;
        controler(`2. Points phone placés : ${Object.keys(pos).join(', ')}`, !!pos.E && !!pos.A && !!pos.B && Math.abs(pos.A.x - 0.77) < 0.02 && Math.abs(pos.A.y - 0.62) < 0.02);

        // 3. Équipes
        const texteTopo = await p.locator('.zone-topo').innerText();
        controler('3. Équipe 1 seule à B (pastille « É1 »)', (await p.locator('[data-marqueur-topo]', { hasText: 'É1' }).count()) >= 1);
        controler('3. Quatre équipes à A regroupées (« 4 équipes »)', texteTopo.includes('4 équipes') && (await p.locator('[data-marqueur-topo]', { hasText: 'É2' }).count()) === 0);
        controler('3. Équipe 6 sans appel signalée', /Équipe 6[\s\S]{0,10}pas encore d'appel/.test(texteTopo));

        // 4. Fenêtres d'explication et trajet
        await p.locator('[data-marqueur-topo]', { hasText: 'É1' }).first().click();
        await p.waitForTimeout(300);
        let fen = await p.locator('.fenetre-topo').innerText();
        controler('4. Fenêtre de l\'équipe 1 : mission, chef, dernier appel B', /Reconnaissance jusqu/.test(fen) && /SAUVETEUR0/.test(fen) && /Dernier appel : B – Galerie des Bocons/.test(fen));
        await p.locator('.fenetre-topo button', { hasText: 'Afficher le trajet' }).click();
        await p.waitForTimeout(300);
        const fleches = await p.locator('.zone-topo svg line').count();
        fen = await p.locator('.fenetre-topo').innerText();
        controler(`4. Trajet de l'équipe 1 : ${fleches} flèches (E → A → B)`, fleches === 2 && /E – Porche[\s\S]*A – Cloaca[\s\S]*B – Galerie/.test(fen));
        fs.mkdirSync(path.join(__dirname, 'sortie'), { recursive: true });
        await p.screenshot({ path: path.join(__dirname, 'sortie', 'topo-trajet.png') });
        await p.keyboard.press('Escape');
        await p.waitForTimeout(200);
        await p.locator('[data-marqueur-topo]', { hasText: '4 équipes' }).first().click();
        await p.waitForTimeout(300);
        fen = await p.locator('.fenetre-topo').innerText();
        controler('4. Fenêtre du point phone A : les 4 équipes', ['Équipe 2', 'Équipe 3', 'Équipe 4', 'Équipe 5'].every(t => fen.includes(t)) && /Cloaca Maxima/.test(fen));
        await p.screenshot({ path: path.join(__dirname, 'sortie', 'topo.png') });
        await p.keyboard.press('Escape');

        // 6. Deuxième topo (coupe) et affichage côte à côte
        const coupe = Buffer.from(await p.evaluate(() => {
            const c = document.createElement('canvas'); c.width = 900; c.height = 400;
            const g = c.getContext('2d'); g.fillStyle = 'white'; g.fillRect(0, 0, 900, 400);
            g.strokeStyle = '#444'; g.lineWidth = 8; g.beginPath(); g.moveTo(40, 60); g.lineTo(300, 200); g.lineTo(600, 220); g.lineTo(860, 320); g.stroke();
            g.fillStyle = '#111'; g.font = 'bold 28px sans-serif'; g.fillText('COUPE', 380, 50);
            return c.toDataURL('image/png').split(',')[1];
        }), 'base64');
        await p.locator('.zone-topo input[type="file"]').setInputFiles({ name: 'Coupe.png', mimeType: 'image/png', buffer: coupe });
        await p.waitForFunction(() => document.querySelectorAll('.zone-topo button').length && [...document.querySelectorAll('.zone-topo button')].some(b => b.textContent.includes('Côte à côte')), null, { timeout: 20000 });
        await b('Côte à côte').first().click();
        await p.waitForTimeout(1000);
        const vues = await p.locator('[data-vue-topo]').count();
        await attendreEcriture(500);
        s = lireSecours(dossier)[ID];
        const idCoupe = s.topos.find(t => t.nom === 'Coupe').id, idPlan = s.topos.find(t => t.nom !== 'Coupe').id;
        controler(`6. Côte à côte : ${vues} topos affichées (plan et coupe)`, vues === 2
            && (await p.locator(`[data-vue-topo="${idPlan}"] [data-image-topo]`).count()) === 1 && (await p.locator(`[data-vue-topo="${idCoupe}"] [data-image-topo]`).count()) === 1);
        await placer('A', 0.66, 0.55, idCoupe);
        await attendreEcriture(800);
        s = lireSecours(dossier)[ID];
        const surCoupe = s.topos.find(t => t.id === idCoupe).positions, surPlan = s.topos.find(t => t.id === idPlan).positions;
        controler('6. Point phone A placé sur la coupe, sa place sur le plan inchangée', !!surCoupe.A && !surCoupe.B && !!surPlan.A && Math.abs(surPlan.A.x - 0.77) < 0.02);
        controler('6. Les 4 équipes de A sur les deux topos à la fois',
            (await p.locator(`[data-vue-topo="${idPlan}"] [data-marqueur-topo]`, { hasText: '4 équipes' }).count()) === 1
            && (await p.locator(`[data-vue-topo="${idCoupe}"] [data-marqueur-topo]`, { hasText: '4 équipes' }).count()) === 1);
        await p.screenshot({ path: path.join(__dirname, 'sortie', 'topo-cote-a-cote.png') });

        // 7. Double-clic sur la coupe : nouveau point phone créé et placé à cet endroit
        const imgCoupe = await p.locator(`[data-vue-topo="${idCoupe}"] [data-image-topo]`).boundingBox();
        await p.mouse.dblclick(imgCoupe.x + imgCoupe.width * 0.3, imgCoupe.y + imgCoupe.height * 0.4);
        await p.waitForTimeout(400);
        const fiche = p.locator('.fiche-creation-pp');
        const lettreProposee = await fiche.locator('select').first().inputValue();
        await fiche.locator('button', { hasText: 'Créer et placer' }).click();
        await p.waitForTimeout(300);
        const refusNom = (await fiche.innerText()).includes('Donnez un nom');
        await fiche.locator('input').fill('Puits P40');
        await fiche.locator('button', { hasText: 'Créer et placer' }).click();
        await attendreEcriture(1000);
        s = lireSecours(dossier)[ID];
        const nouveau = s.pointsPhone.find(pp => pp.lettre === 'C');
        const posC = s.topos.find(t => t.id === idCoupe).positions.C;
        controler(`7. Double-clic : lettre ${lettreProposee} proposée, nom vide refusé, point phone C « ${nouveau && nouveau.nom} » créé sous terre et placé sur la coupe`,
            lettreProposee === 'C' && refusNom && !!nouveau && nouveau.nom === 'Puits P40' && nouveau.typePP === 'souterre'
            && !!posC && Math.abs(posC.x - 0.3) < 0.02 && Math.abs(posC.y - 0.4) < 0.02 && (await p.locator('.fiche-creation-pp').count()) === 0
            && (await p.locator(`[data-vue-topo="${idCoupe}"] [data-pp-topo="C"]`).count()) === 1);

        // 8. Repères (demande du 03/12/2026) : victime et point chaud posés par double-clic, victime glissée, modifiée, point chaud retiré
        const imgPlan = async () => p.locator(`[data-vue-topo="${idPlan}"] [data-image-topo]`).boundingBox();
        const poserRepere = async (fx, fy, type, nom) => {
            const r = await imgPlan();
            await p.mouse.dblclick(r.x + r.width * fx, r.y + r.height * fy);
            await p.waitForTimeout(300);
            const f = p.locator('.fiche-creation-pp');
            await f.locator('button', { hasText: 'Repère' }).click();
            if (type) await f.locator('select').first().selectOption(type);
            if (nom) await f.locator('input').fill(nom);
            await f.locator('button', { hasText: 'Poser le repère' }).click();
            await p.waitForTimeout(400);
        };
        await poserRepere(0.5, 0.5, null, 'au pied du P40');
        await poserRepere(0.2, 0.8, 'pointchaud', '');
        await attendreEcriture(800);
        s = lireSecours(dossier)[ID];
        let rep = s.topos.find(t => t.id === idPlan).reperes || [];
        const victime = rep.find(r => r.type === 'victime'), chaud = rep.find(r => r.type === 'pointchaud');
        controler(`8. Repères posés sur le plan, pas encore sur la coupe : ${rep.map(r => r.type).join(', ')}`, rep.length === 2 && !!victime && victime.nom === 'au pied du P40'
            && Math.abs(victime.x - 0.5) < 0.02 && !!chaud && chaud.nom === '' && !!chaud.heure
            && (await p.locator(`[data-vue-topo="${idCoupe}"] [data-repere-topo]`).count()) === 0);
        const panneau = await p.locator('[data-panneau-reperes]').innerText();
        controler('8. Panneau des repères : la victime en tête', /Repères \(2\)/.test(panneau) && panneau.indexOf('au pied du P40') < panneau.indexOf('Point chaud'));
        // Glisser la victime
        const mv = await p.locator(`[data-vue-topo="${idPlan}"] [data-repere-topo="${victime.id}"]`).boundingBox();
        let r8 = await imgPlan();
        await p.mouse.move(mv.x + mv.width / 2, mv.y + mv.height / 2);
        await p.mouse.down();
        await p.mouse.move(r8.x + r8.width * 0.55, r8.y + r8.height * 0.45, { steps: 5 });
        await p.mouse.move(r8.x + r8.width * 0.6, r8.y + r8.height * 0.4, { steps: 5 });
        await p.mouse.up();
        await attendreEcriture(800);
        s = lireSecours(dossier)[ID];
        const v2 = s.topos.find(t => t.id === idPlan).reperes.find(r => r.id === victime.id);
        controler(`8. Victime glissée (${v2.x}, ${v2.y}), sans fenêtre ouverte`, Math.abs(v2.x - 0.6) < 0.02 && Math.abs(v2.y - 0.4) < 0.02 && (await p.locator('.fenetre-topo').count()) === 0);
        // Victime placée aussi sur la coupe, comme un point phone (bouton 📍 du panneau des repères), puis retirée de la coupe
        const ligneVictime = p.locator('[data-panneau-reperes] > div', { hasText: 'au pied du P40' });
        await ligneVictime.locator(`[data-placer-repere="${idCoupe}"]`).click();
        const rC = await p.locator(`[data-vue-topo="${idCoupe}"] [data-image-topo]`).boundingBox();
        await p.mouse.click(rC.x + rC.width * 0.3, rC.y + rC.height * 0.7);
        await attendreEcriture(800);
        s = lireSecours(dossier)[ID];
        const v3 = s.topos.find(t => t.id === idPlan).reperes.find(r => r.id === victime.id);
        const placeC = (v3.places || {})[idCoupe];
        controler(`8. Victime placée sur la coupe (${placeC && placeC.x}, ${placeC && placeC.y}), place sur le plan inchangée, ✔ dans le panneau`,
            !!placeC && Math.abs(placeC.x - 0.3) < 0.02 && Math.abs(placeC.y - 0.7) < 0.02 && v3.x === v2.x && v3.y === v2.y
            && (await p.locator(`[data-vue-topo="${idCoupe}"] [data-repere-topo="${victime.id}"]`).count()) === 1
            && (await ligneVictime.locator(`[data-placer-repere="${idCoupe}"]`).innerText()).includes('✔'));
        await ligneVictime.locator(`[data-placer-repere="${idCoupe}"]`).click();
        await p.locator('[data-retirer-placement]').click();
        await attendreEcriture(800);
        s = lireSecours(dossier)[ID];
        const v4 = s.topos.find(t => t.id === idPlan).reperes.find(r => r.id === victime.id);
        controler('8. Victime retirée de la coupe, toujours sur le plan',
            !(v4.places || {})[idCoupe] && (await p.locator(`[data-vue-topo="${idCoupe}"] [data-repere-topo="${victime.id}"]`).count()) === 0
            && (await p.locator(`[data-vue-topo="${idPlan}"] [data-repere-topo="${victime.id}"]`).count()) === 1);
        // Clic : fenêtre, modification
        await p.locator(`[data-vue-topo="${idPlan}"] [data-repere-topo="${victime.id}"]`).click();
        await p.waitForTimeout(300);
        fen = await p.locator('.fenetre-topo').innerText();
        controler('8. Fenêtre de la victime : heure de pose et point phone le plus proche', /Posé à/.test(fen) && /Point phone le plus proche/.test(fen));
        await p.locator('.fenetre-topo button', { hasText: 'Modifier' }).click();
        await p.locator('.fenetre-topo input').fill('Victime au fond du P40');
        await p.locator('.fenetre-topo button', { hasText: 'Enregistrer' }).click();
        await p.screenshot({ path: path.join(__dirname, 'sortie', 'topo-reperes.png') });
        await p.keyboard.press('Escape');
        // Retrait du point chaud
        await p.locator(`[data-vue-topo="${idPlan}"] [data-repere-topo="${chaud.id}"]`).click();
        await p.waitForTimeout(300);
        await p.locator('.fenetre-topo button', { hasText: 'Retirer' }).click();
        await attendreEcriture(800);
        s = lireSecours(dossier)[ID];
        rep = s.topos.find(t => t.id === idPlan).reperes;
        controler('8. Victime renommée, point chaud retiré', rep.length === 1 && rep[0].nom === 'Victime au fond du P40' && rep[0].type === 'victime');

        // 9. Civière portée par une équipe, ventilation, type de repère personnalisé, légende limitée aux types posés
        const ouvrirFiche = async (fx, fy) => {
            const r = await imgPlan();
            await p.mouse.dblclick(r.x + r.width * fx, r.y + r.height * fy);
            await p.waitForTimeout(300);
            const f = p.locator('.fiche-creation-pp');
            await f.locator('button', { hasText: 'Repère' }).click();
            return f;
        };
        let f9 = await ouvrirFiche(0.7, 0.75);
        await f9.locator('[data-type-repere]').selectOption('civiere');
        await f9.locator('select').nth(1).selectOption('Équipe 1');
        await f9.locator('button', { hasText: 'Poser le repère' }).click();
        await attendreEcriture(800);
        s = lireSecours(dossier)[ID];
        const civ = s.topos.find(t => t.id === idPlan).reperes.find(r => r.type === 'civiere');
        const posB = s.topos.find(t => t.id === idPlan).positions.B;
        const boiteCiv = await p.locator(`[data-vue-topo="${idPlan}"] [data-repere-topo="${civ.id}"]`).boundingBox();
        r8 = await imgPlan();
        const presDeB = Math.abs(boiteCiv.x + boiteCiv.width / 2 - (r8.x + r8.width * posB.x)) < 60 && Math.abs(boiteCiv.y + boiteCiv.height / 2 - (r8.y + r8.height * posB.y)) < 60;
        controler('9. Civière portée par l’équipe 1 : affichée à son point phone B, 🛏️ sur la pastille de l’équipe',
            civ.equipe === 'Équipe 1' && civ.porteurs.length === 1 && presDeB && (await p.locator('[data-marqueur-topo]', { hasText: 'É1🛏️' }).count()) >= 1);
        await p.locator(`[data-vue-topo="${idPlan}"] [data-repere-topo="${civ.id}"]`).click();
        await p.waitForTimeout(300);
        // Victime installée pendant que l'équipe 1 la porte (à B) : civière rouge, la victime n'est plus dessinée à part
        await p.locator('.fenetre-topo [data-victime-civiere]').click();
        await attendreEcriture(800);
        await p.waitForTimeout(300);
        const bordCiv = await p.locator(`[data-vue-topo="${idPlan}"] [data-repere-topo="${civ.id}"]`).evaluate(el => getComputedStyle(el).borderTopColor);
        const victimeVisible = await p.locator(`[data-vue-topo="${idPlan}"] [data-repere-topo="${victime.id}"]`).count();
        controler(`9. Victime installée : civière rouge (${bordCiv}), victime plus dessinée à part`, bordCiv === 'rgb(220, 38, 38)' && victimeVisible === 0
            && /victime installée/.test(await p.locator('.fenetre-topo').innerText()));
        await p.locator('.fenetre-topo [data-porteur-civiere]').selectOption('Équipe 5');
        await attendreEcriture(800);
        s = lireSecours(dossier)[ID];
        const civ2 = s.topos.find(t => t.id === idPlan).reperes.find(r => r.type === 'civiere');
        await p.waitForTimeout(300);
        controler('9. Civière passée à l’équipe 5 : historique des porteurs, affichée à A sur le plan et sur la coupe',
            civ2.equipe === 'Équipe 5' && civ2.avecVictime && civ2.porteurs.map(x => x.equipe).join() === 'Équipe 1,Équipe 1,Équipe 5'
            && (await p.locator(`[data-vue-topo="${idCoupe}"] [data-repere-topo="${civ.id}"]`).count()) === 1);
        await p.locator('.fenetre-topo button', { hasText: 'Parcours de la civière' }).click();
        await p.waitForTimeout(300);
        fen = await p.locator('.fenetre-topo').innerText();
        controler('9. Parcours de la civière : B (équipe 1, vide) puis A (équipe 5, avec la victime), tronçon rouge',
            /B – Galerie des Bocons[^\n]*É1, vide[\s\S]*A – Cloaca[^\n]*É5, avec la victime/.test(fen)
            && (await p.locator(`[data-vue-topo="${idPlan}"] svg line[data-troncon-couleur="#dc2626"]`).count()) === 1);
        await p.screenshot({ path: path.join(__dirname, 'sortie', 'topo-civiere.png') });
        await p.keyboard.press('Escape');
        f9 = await ouvrirFiche(0.3, 0.6);
        await f9.locator('[data-type-repere]').selectOption('ventilation');
        await f9.locator('[data-sens-air="90"]').click();
        await f9.locator('button', { hasText: 'Poser le repère' }).click();
        f9 = await ouvrirFiche(0.15, 0.2);
        await f9.locator('[data-type-repere]').selectOption('__nouveau');
        await f9.locator('[data-icone-perso="📡"]').click();
        await f9.locator('[data-nouveau-type] input').last().fill('Relais radio');
        await f9.locator('button', { hasText: 'Ajouter à la liste' }).click();
        await f9.locator('button', { hasText: 'Poser le repère' }).click();
        await attendreEcriture(800);
        s = lireSecours(dossier)[ID];
        rep = s.topos.find(t => t.id === idPlan).reperes;
        const vent = rep.find(r => r.type === 'ventilation'), perso = rep.find(r => r.type === 'perso');
        controler('9. Ventilation (courant d’air vers le bas) et repère « 📡 Relais radio » posés', !!vent && vent.angle === 90 && !!perso && perso.icone === '📡' && perso.libelle === 'Relais radio');
        // Icône collée : trop récente (🤿, Emoji 12) refusée, puis 🔦 acceptée
        f9 = await ouvrirFiche(0.4, 0.15);
        await f9.locator('[data-type-repere]').selectOption('__nouveau');
        await f9.locator('[data-icone-collee]').fill('🤿');
        const refus = await f9.locator('[data-erreur-icone]').innerText().catch(() => '');
        const bloque = await f9.locator('button', { hasText: 'Ajouter à la liste' }).isDisabled();
        await f9.locator('[data-icone-collee]').fill('🔦');
        await f9.locator('[data-nouveau-type] input').last().fill('Éclairage');
        await f9.locator('button', { hasText: 'Ajouter à la liste' }).click();
        await f9.locator('button', { hasText: 'Poser le repère' }).click();
        await attendreEcriture(800);
        s = lireSecours(dossier)[ID];
        const eclairage = s.topos.find(t => t.id === idPlan).reperes.find(r => r.type === 'perso' && r.libelle === 'Éclairage');
        controler('9. Icône collée : 🤿 refusée (trop récente), 🔦 acceptée', /trop récente/.test(refus) && bloque && !!eclairage && eclairage.icone === '🔦');
        f9 = await ouvrirFiche(0.9, 0.1);
        const options = await f9.locator('[data-type-repere] option').allInnerTexts();
        await f9.locator('button', { hasText: 'Annuler' }).click();
        const legende = await p.locator('.zone-topo').innerText();
        controler('9. « Relais radio » proposé dans la liste ; légende limitée aux types posés',
            options.some(o => o.includes('Relais radio')) && options.some(o => o.includes('Nouveau type')) && legende.includes('📡 Relais radio')
            && !legende.includes('Désobstruction') && !legende.includes('Tente'));
        await p.screenshot({ path: path.join(__dirname, 'sortie', 'topo-reperes-2.png') });

        // 10. Civière depuis la main courante (une seule ligne, sans doublon) et à la création d'une équipe
        await p.keyboard.press('Escape');
        await b('Main Courante').first().click();
        await p.waitForTimeout(800);
        const nbAvant = lireSecours(dossier)[ID].events.length;
        await p.locator('textarea[placeholder="Description..."]').fill('Équipe 5 arrivée au porche');
        await p.locator('input[placeholder="T1..."]').fill('Équipe 5');
        await p.waitForTimeout(300);
        await p.locator('[data-action-civiere]').first().selectOption('pose');
        await b(/^✓ ENREGISTRER$/).click();
        await attendreEcriture(1000);
        s = lireSecours(dossier)[ID];
        const nouvelles = s.events.slice(nbAvant);
        const civPosee = s.topos.find(t => t.id === idPlan).reperes.find(r => r.type === 'civiere');
        controler(`10. Main courante : « Pose la civière » écrit dans la ligne (${nouvelles.length} ligne), civière posée`,
            nouvelles.length === 1 && /Équipe 5 arrivée au porche\n🛏️ Civière posée par Équipe 5 au point phone A – Cloaca Maxima/.test(nouvelles[0].evenement)
            && civPosee.equipe === '' && civPosee.avecVictime === true && (await p.locator('[data-civiere-ligne]').count()) >= 1);
        // Deux progressions de l'équipe 1 à B (sous terre) : une seule ligne « Activité Sous Terre »
        const progression = async (texte) => {
            await p.locator('textarea[placeholder="Description..."]').fill(texte);
            await p.locator('input[placeholder="T1..."]').fill('Équipe 1');
            await p.locator('input[placeholder="A, B..."]').first().fill('B');
            await b(/^✓ ENREGISTRER$/).click();
            await p.waitForTimeout(500);
            await b(/✓ Valider \(/).click();
            await attendreEcriture(800);
        };
        await progression('Équipe 1 à la galerie des Bocons');
        await progression('Équipe 1 toujours aux Bocons, RAS');
        s = lireSecours(dossier)[ID];
        const lignesActivite = s.events.filter(e => /Activité "Sous Terre"/.test(e.evenement || '') && e.equipe === 'Équipe 1');
        controler(`10. Deux progressions à B : ${lignesActivite.length} ligne « Activité Sous Terre » (pas de répétition)`, lignesActivite.length === 1);
        // Équipe 1 (sans civière) annoncée en brancardage : alerte, et un clic installe la victime dans la civière
        await p.locator('textarea[placeholder="Description..."]').fill('Équipe 1 repart en brancardage');
        await p.locator('input[placeholder="T1..."]').fill('Équipe 1');
        await p.waitForTimeout(400);
        const alerteVue = await p.locator('[data-alerte-brancardage]').innerText().catch(() => '');
        await p.locator('[data-victime-dans-civiere]').click();
        await p.waitForTimeout(300);
        const choixApres = await p.locator('[data-action-civiere]').first().inputValue();
        const alerteApres = await p.locator('[data-alerte-brancardage]').count();
        controler(`10. Brancardage sans la victime : alerte (« ${alerteVue.split(String.fromCharCode(10))[0]} »), « La victime est dans la civière » la lève`,
            /Brancardage sans la victime : Équipe 1 ne porte pas de civière/.test(alerteVue) && choixApres === 'victime' && alerteApres === 0);
        // Point phone où se trouve l'équipe 1 (B) : en couleur sous le champ, un clic le reprend
        const pastillePP = await p.locator('[data-pp-equipe]').getAttribute('data-pp-equipe').catch(() => null);
        await p.locator('[data-pp-equipe]').click();
        await p.waitForTimeout(200);
        const ppRepris = await p.locator('input[placeholder="A, B..."]').first().inputValue();
        controler(`10. Point phone de l'équipe 1 signalé (${pastillePP}) et repris d'un clic (« ${ppRepris} »)`, pastillePP === 'B' && /^B - /.test(ppRepris));
        await p.locator('input[placeholder="A, B..."]').first().fill('');
        await p.locator('[data-action-civiere]').first().selectOption('');
        await p.locator('textarea[placeholder="Description..."]').fill('');
        await p.locator('input[placeholder="T1..."]').fill('');
        await p.waitForTimeout(300);
        // Point phone B démonté par l'équipe 1 (transmissions coupées), puis remis en service
        const ligneDemontage = async (texte, bouton) => {
            await p.locator('textarea[placeholder="Description..."]').fill(texte);
            await p.locator('input[placeholder="T1..."]').fill('Équipe 1');
            await p.locator('input[placeholder="A, B..."]').first().fill('B - Galerie des Bocons');
            await p.waitForTimeout(300);
            await p.locator(`[data-demonter-pp="${bouton}"]`).click();
            await b(/^✓ ENREGISTRER$/).click();
            await p.waitForTimeout(600);
            if (await b(/✓ Valider \(/).count()) await b(/✓ Valider \(/).click();
            await attendreEcriture(800);
        };
        await ligneDemontage('Équipe 1 démonte le point phone et remonte', 'demonter');
        s = lireSecours(dossier)[ID];
        const ppB = s.pointsPhone.find(x => x.lettre === 'B');
        const ligneDm = s.events.filter(e => /démonté par Équipe 1 : transmissions coupées/.test(e.evenement || ''));
        await p.locator('input[placeholder="T1..."]').fill('Équipe 1');
        await p.waitForTimeout(300);
        const pastilleDm = await p.locator('[data-pp-equipe-demonte="B"]').count();
        const bDansListe = await p.locator('#pointsphone-list option[value^="B - "]').count();
        controler(`10. Point phone B démonté par l'équipe 1 : gardé (${!!ppB}), une ligne (${ligneDm.length}), plus proposé (${bDansListe}), dernier contact signalé (${pastilleDm})`,
            !!ppB && !!ppB.demonte && ppB.demonte.equipe === 'Équipe 1' && ligneDm.length === 1
            && /Équipe 1 démonte le point phone et remonte\n📵 Point phone B – Galerie des Bocons démonté par Équipe 1 : transmissions coupées/.test(ligneDm[0].evenement)
            && bDansListe === 0 && pastilleDm === 1 && !!s.topos.find(t => t.id === idPlan).positions.B);
        await ligneDemontage('Équipe 1 réinstalle le point phone', 'remettre');
        s = lireSecours(dossier)[ID];
        controler('10. Point phone B remis en service : de nouveau proposé, ligne « remis en service »',
            !s.pointsPhone.find(x => x.lettre === 'B').demonte && s.events.some(e => /🔁 Point phone B – Galerie des Bocons remis en service par Équipe 1/.test(e.evenement || ''))
            && (await p.locator('#pointsphone-list option[value^="B - "]').count()) === 1);
        await p.locator('input[placeholder="T1..."]').fill('');
        await p.waitForTimeout(300);
        await b(/^👥 Équipes$/).first().click();
        await p.waitForTimeout(800);
        await p.locator('label:visible', { hasText: '🌿 Surface' }).first().click();
        // Champs de la civière seulement si l'équipe en a besoin (titre, ordre de mission, type ASV / Brancardage)
        await p.locator('input[placeholder="Titre (ex: Reconnaissance Zone Nord)"]').fill('Reconnaissance amont');
        await p.waitForTimeout(300);
        const sansCiviere = await p.locator('[data-civiere-equipe]:visible').count();
        await p.locator('textarea[placeholder^="Détaillez précisément"]').fill('Ramener la civière au porche');
        await p.waitForTimeout(300);
        const avecCiviere = await p.locator('[data-civiere-equipe]:visible').count();
        await p.locator('textarea[placeholder^="Détaillez précisément"]').fill('');
        controler(`10. Équipe : champs de la civière cachés pour une reconnaissance (${sansCiviere}), affichés quand l'ordre de mission parle de civière (${avecCiviere})`,
            sansCiviere === 0 && avecCiviere === 1);
        await p.locator('input[placeholder="Titre (ex: Reconnaissance Zone Nord)"]').fill('Évacuation');
        await p.locator('select:visible', { has: p.locator('option', { hasText: 'Sélectionner un type' }) }).selectOption({ index: 1 });
        await p.locator('[data-action-civiere]:visible').selectOption('prend');
        await p.locator('label:visible', { hasText: 'SAUVETEUR10' }).last().locator('input[type="checkbox"]').check();
        await b('Créer l\'Équipe').click();
        await attendreEcriture(1200);
        s = lireSecours(dossier)[ID];
        const civEq = s.topos.find(t => t.id === idPlan).reperes.find(r => r.type === 'civiere');
        const nouvelleEq = s.teams[s.teams.length - 1];
        controler(`10. Création de « ${nouvelleEq.name} » avec la civière : portée par elle, ligne de main courante`,
            civEq.equipe === nouvelleEq.name && s.events.some(e => e.evenement === `🛏️ Civière prise en charge par ${nouvelleEq.name} (avec la victime)`));
        controler(`10. Victime dans la civière : ${nouvelleEq.name} passe en « Brancardage »`, (s.planning.s10 || []).includes('brancardage')
            && s.events.some(e => e.evenement === `📋 Planning — Activité "Brancardage" affectée à : Toute l'équipe (${nouvelleEq.name})`));
    } finally {
        if (app) await app.close().catch(() => {});
        fs.rmSync(dossier, { recursive: true, force: true });
    }
    const ok = controles.length > 0 && controles.every(Boolean);
    console.log(ok ? '\n✅ Onglet Topo conforme.' : '\n❌ Onglet Topo non conforme.');
    process.exitCode = ok ? 0 : 1;
})().catch(e => { console.error('❌', e); process.exit(1); });
