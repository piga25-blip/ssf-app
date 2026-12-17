// ============================================
// VÉRIFICATION À L'ÉCRAN : recherche en cavité labyrinthique (SSF 034 et 035)
// ============================================
// Demande du 17/12/2026. Dans l'application (Electron), secours avec la case cochée :
// 1. Badge de la phase et onglet « 🧭 Recherche labyrinthe »
// 2. Départ PC de l'équipe 1 : mission « Pose de l'axe principal » proposée, ligne n° 1 du tableau
// 3. Départ PC de l'équipe 2 sur un départ latéral (reprend la zone de l'axe)
// 4. Retour PC de l'équipe 2 : « Non terminée », observations, fil → ligne de MC, zone à réengager
// 5. Retour de l'équipe 1 « Rien trouvé » ; équipe 3 reprend la zone non terminée puis « Victime localisée »
//    (ligne de main courante importante)
// 6. Onglet : tableau, aides, bilan, fil ; changement de phase ; correction d'une ligne
// 7. Case décochée : onglet et blocs disparaissent ; données gardées
// Captures : tests/sortie/labyrinthe-*.png
// Utilisation : node tests/verif-labyrinthe-ecran.js

const path = require('path');
const fs = require('fs');
const os = require('os');
const { _electron: electron } = require('playwright-core');
const { attendreEcriture, lireSecours, ecrireSecours, fenetrePrincipale } = require('./outils-fichiers');
const { chargerDonneesJS } = require('../serveur/moteur');

const RACINE = path.join(__dirname, '..');
const SORTIE = path.join(__dirname, 'sortie');
const ID = 'EXERCICE - Grotte des Mille Boyaux - 17-12-2026';
const HEURE_DEBUT = Math.max(0, new Date().getHours() - 1);
const IMAGE = path.join(RACINE, 'Topo', 'Grotte du chateau de la roche.PNG');

(async () => {
    const controles = [];
    const controler = (libelle, ok) => { controles.push(ok); console.log(`${ok ? '✅' : '❌'} ${libelle}`); };
    const { etatInitialDonnees } = chargerDonneesJS(RACINE);
    const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'ssf-laby-'));
    fs.mkdirSync(SORTIE, { recursive: true });
    let app = null;
    try {
        const ilYa = (min) => new Date(Date.now() - min * 60000).toISOString();
        const noms = ['GIRARD Antoine', 'MARTIN Alice', 'BERNARD Bruno', 'DUBOIS Chloé', 'ROBERT Emma', 'PETIT Félix'];
        const sauveteurs = noms.map((name, i) => ({ id: 's' + i, name, role: 'Équipier', SSF: '25' }));
        const equipe = (num, membres) => ({ id: 'T' + num, name: 'Équipe ' + num, mission: 'Recherche', ordreMission: num === 1 ? 'Poser 1 km de fil sur le cheminement évident' : '',
            typeMission: 'Reconnaissance', lieu: 'souterre', members: membres, createdAt: ilYa(100), status: 'active', dissolvedAt: null, history: [] });
        const base = etatInitialDonnees(HEURE_DEBUT);
        ecrireSecours(dossier, ID, {
            ...base,
            planning: Object.fromEntries(sauveteurs.map(s => [s.id, Array(base.totalDays * 96 - HEURE_DEBUT * 4).fill('nondef')])),
            missionInfo: { typeSecours: 'exercice', nomCavite: 'Grotte des Mille Boyaux', commune: 'Exemple', delaiAlerteOccupation: 360,
                labyrinthe: { actif: true, phase: 1, filDisponible: 3500 } },
            mcConfigured: true, mcMode: 'principale', mcIdentifiant: '',
            masterSauveteursList: sauveteurs, activeSauveteurIds: sauveteurs.map(s => s.id),
            sauveteurPermanentNumbers: Object.fromEntries(sauveteurs.map((s, i) => [s.id, i + 1])), nextPermanentNumber: 7,
            pointsPhone: [{ lettre: 'PC', nom: 'Poste de Commandement', sousTerre: false, typePP: 'surface', ordre: 0 },
                { lettre: 'E', nom: 'Entrée de la grotte', typePP: 'entree', sousTerre: false, estEntree: true, ordre: 1 }],
            teams: [equipe(1, ['s0', 's1']), equipe(2, ['s2', 's3']), equipe(3, ['s4', 's5'])],
            usedTeamNumbers: [1, 2, 3].map(n => ({ numero: 'T' + n, mission: '' })),
        });
        app = await electron.launch({ args: [RACINE], cwd: RACINE, env: { ...process.env, SSF_TEST_USER_DATA: dossier, SSF_PORT: '0' } });
        const p = await fenetrePrincipale(app);
        await app.context().addInitScript(() => { window.alert = () => {}; window.confirm = () => true; });
        await p.setViewportSize({ width: 1500, height: 1000 }).catch(() => {});
        await p.evaluate(() => localStorage.setItem('ssf_current_secretaire', 'Secretaire Test'));
        await p.reload();
        await p.waitForFunction(() => document.querySelector('#root')?.children.length > 0, null, { timeout: 60000 });
        await p.waitForTimeout(1500);
        const b = (t) => p.locator('button:visible', { hasText: t });
        const lab = (t) => p.locator('label:visible', { hasText: t });
        await p.getByText('Grotte des Mille Boyaux', { exact: false }).first().click();
        await b('Rouvrir ce dossier').last().click();
        await p.waitForTimeout(1500);
        const mc = p.getByText('PC de Terrain', { exact: false });
        if (await mc.count()) { await mc.last().click(); await b('Confirmer et Démarrer').last().click(); await p.waitForTimeout(1000); }

        // 1. Badge et onglet
        controler('Badge « 🧭 Phase 1 : Recherche rapide » dans l’en-tête', (await p.locator('[data-badge-labyrinthe]').innerText()).includes('Phase 1 : Recherche rapide'));
        controler('Onglet « 🧭 Recherche labyrinthe » présent', await p.locator('[data-onglet-bouton-labyrinthe]').count() === 1);

        // Fenêtre de mise à jour du planning (si elle s'ouvre) : toute l'équipe
        const validerPlanning = async () => {
            const v = p.locator('button:visible', { hasText: /^✓ Valider|Valider \(/ });
            try { await v.first().waitFor({ timeout: 2500 }); await v.first().click(); await p.waitForTimeout(500); } catch (e) { /* pas de fenêtre */ }
        };
        const ligne = async ({ equipe, depart, retour, texte, avant }) => {
            await p.locator('input[list="equipe-list"]:visible').fill(equipe);
            if (depart) await lab('🚀 Départ PC').click();
            if (retour) await lab('🏠 Retour PC').click();
            if (texte) await p.locator('textarea[placeholder="Description..."]:visible, input[placeholder="Description..."]:visible').first().fill(texte);
            if (avant) await avant();
            await b(/^✓ ENREGISTRER$/).click();
            await p.waitForTimeout(700);
            await validerPlanning();
        };
        // Ligne de main courante écrite par le formulaire (pas les lignes « Système » ajoutées ensuite)
        const derniereLigneMC = async () => { await attendreEcriture(800); const d = lireSecours(dossier)[ID]; return [...d.events].reverse().find(e => e.secretaire !== 'Système') || {}; };
        const tableau = async () => { await attendreEcriture(500); return lireSecours(dossier)[ID].recherches || []; };

        // 2. Départ de l'équipe 1 : pose de l'axe principal (première ligne)
        await ligne({ equipe: 'Équipe 1', depart: true, avant: async () => {
            controler('Départ PC : bloc « Mission de recherche » affiché', await p.locator('[data-mission-recherche]').isVisible());
            controler('Première équipe : « Pose de l’axe principal » proposé', await p.locator('[data-type-recherche]').inputValue() === 'axe');
            await p.locator('[data-zone-recherche]').fill('Axe principal');
            await p.screenshot({ path: path.join(SORTIE, 'labyrinthe-depart.png') });
        } });
        let t = await tableau();
        controler('Ligne n° 1 : Équipe 1, axe principal, chef GIRARD Antoine, consignes de l’ordre de mission',
            t.length === 1 && t[0].numero === 1 && t[0].type === 'axe' && t[0].chef === 'GIRARD Antoine' && t[0].consignes.includes('1 km'));
        controler('Main courante : « Recherche n° 1 — Pose de l’axe principal »', (await derniereLigneMC()).evenement.includes('🧭 Recherche n° 1 — Pose de l\'axe principal — zone « Axe principal »'));

        // 3. Départ de l'équipe 2 sur un départ latéral
        await ligne({ equipe: 'Équipe 2', depart: true, avant: async () => {
            controler('Ensuite : « Recherche rapide » proposée', await p.locator('[data-type-recherche]').inputValue() === 'rapide');
            await p.locator('[data-precedente-recherche]').selectOption({ index: 1 });
            await p.locator('[data-zone-recherche]').fill('Galerie des Marmites');
        } });
        t = await tableau();
        controler('Ligne n° 2 : Équipe 2, recherche rapide, Galerie des Marmites', t.length === 2 && t[1].numero === 2 && t[1].zone === 'Galerie des Marmites' && !t[1].retour);

        // Pas de recherche en cours pour l'équipe 3 : rien au retour
        await p.locator('input[list="equipe-list"]:visible').fill('Équipe 3');
        await lab('🏠 Retour PC').click();
        controler('Retour PC d’une équipe sans recherche en cours : pas de bloc résultat', await p.locator('[data-resultat-recherche-mc]').count() === 0);
        await lab('🏠 Retour PC').click();
        await p.locator('input[list="equipe-list"]:visible').fill('');

        // 4. Retour de l'équipe 2 : non terminée
        await ligne({ equipe: 'Équipe 2', retour: true, avant: async () => {
            controler('Retour PC : bloc « Résultat de la recherche » affiché', await p.locator('[data-resultat-recherche-mc]').isVisible());
            await p.locator('[data-resultat-recherche-mc] [data-resultat-recherche="nonTerminee"]').click();
            await p.locator('[data-observations-recherche]').fill('Trois départs à gauche non vus');
            await p.locator('[data-fil-recherche]').fill('420');
            await p.screenshot({ path: path.join(SORTIE, 'labyrinthe-retour.png') });
        } });
        t = await tableau();
        controler('Ligne n° 2 : retour, non terminée, observations, 420 m', !!t[1].retour && t[1].resultat === 'nonTerminee' && t[1].observations === 'Trois départs à gauche non vus' && t[1].fil === 420);
        const l2 = await derniereLigneMC();
        controler('Main courante : « 🔴 NON TERMINÉE », observations et fil', l2.evenement.includes('🔴 NON TERMINÉE') && l2.evenement.includes('Fil posé : 420 m') && l2.evenement.includes('Retour au PC'));

        // 5. Retour de l'équipe 1 (rien trouvé), puis l'équipe 3 reprend la zone non terminée et trouve la victime
        await ligne({ equipe: 'Équipe 1', retour: true, avant: async () => {
            await p.locator('[data-resultat-recherche-mc] [data-resultat-recherche="rien"]').click();
            await p.locator('[data-fil-recherche]').fill('1000');
        } });
        await ligne({ equipe: 'Équipe 3', depart: true, avant: async () => {
            const id2 = (await tableau())[1].id;
            await p.locator('[data-precedente-recherche]').selectOption(id2);
            controler('Zone reprise : la zone de la ligne reprise est proposée', await p.locator('[data-zone-recherche]').inputValue() === 'Galerie des Marmites');
        } });
        // Victime annoncée par téléphone : résultat saisi avant le retour (heure de retour vide)
        await p.locator('[data-onglet-bouton-labyrinthe]').click();
        await p.waitForTimeout(500);
        await p.locator('[data-ligne-recherche="3"] button[title="Corriger cette ligne"]').click();
        await p.locator('[data-formulaire-recherche] [data-resultat-recherche="victime"]').click();
        await p.locator('[data-formulaire-recherche] label', { hasText: 'Observations de l' }).locator('input').fill('Annoncée au point C');
        await p.locator('[data-enregistrer-recherche]').click();
        await p.waitForTimeout(600);
        t = await tableau();
        controler('Victime annoncée avant le retour : résultat enregistré, équipe toujours en recherche', t[2].resultat === 'victime' && !t[2].retour);
        controler('Aide : « équipe encore sous terre »', (await p.locator('[data-aides-labyrinthe]').innerText()).includes('équipe encore sous terre'));
        await b('Main Courante').first().click();
        await p.waitForTimeout(500);
        await ligne({ equipe: 'Équipe 3', retour: true, avant: async () => {
            controler('Au retour : observations annoncées déjà remplies', await p.locator('[data-observations-recherche]').inputValue() === 'Annoncée au point C');
        } });
        t = await tableau();
        controler('Retour sans rien ressaisir : résultat et observations gardés, heure de retour notée', t[2].resultat === 'victime' && t[2].observations === 'Annoncée au point C' && !!t[2].retour);
        const l5 = await derniereLigneMC();
        controler('Victime localisée : ligne de main courante importante', l5.messageImportant === true && l5.evenement.includes('🟢 VICTIME LOCALISÉE'));

        // 6. Onglet
        await p.locator('[data-onglet-bouton-labyrinthe]').click();
        await p.waitForTimeout(800);
        const lignes = p.locator('[data-ligne-recherche]');
        controler('Tableau : 3 lignes', await lignes.count() === 3);
        const txt = (n) => p.locator(`[data-ligne-recherche="${n}"]`).innerText();
        controler('Ligne 1 : rien trouvé, équipes suivantes 2, ligne traitée', /Rien trouvé/.test(await txt(1)) && /Équipe 2 \(n° 2\)/.test(await txt(1)) && /traitée/.test(await txt(1)));
        controler('Ligne 2 : non terminée, reprise par l’équipe 3, traitée grâce à la suivante', /Non terminée/.test(await txt(2)) && /Équipe 3 \(n° 3\)/.test(await txt(2)) && /traitée/.test(await txt(2)));
        const aides = await p.locator('[data-aides-labyrinthe]').innerText();
        controler('Aides : victime localisée, bilan 3 équipes, fil 1 420 m sur 3 500 m', /Victime localisée/.test(aides) && /3 équipes engagées/.test(aides) && /1\s420 m/.test(aides) && /3\s500 m/.test(aides));
        await p.screenshot({ path: path.join(SORTIE, 'labyrinthe-onglet.png') });

        // Correction d'une ligne
        await p.locator('[data-ligne-recherche="2"] button[title="Corriger cette ligne"]').click();
        await p.locator('[data-zone-ligne]').fill('Galerie des Marmites, départ ouest');
        await p.locator('[data-enregistrer-recherche]').click();
        await p.waitForTimeout(600);
        t = await tableau();
        controler('Correction : zone de la ligne 2 modifiée, numéro inchangé', t.find(l => l.numero === 2).zone === 'Galerie des Marmites, départ ouest');

        // Changement de phase
        await p.locator('[data-phase-labyrinthe]').selectOption('3');
        await p.waitForTimeout(600);
        controler('Phase 3 : badge mis à jour, étiquettes jaunes proposées', (await p.locator('[data-badge-labyrinthe]').innerText()).includes('Phase 3') && await b('Étiquettes 037 / 039').count() === 1);

        // Impression du tableau SSF 035 (nouvelle fenêtre)
        const [fen] = await Promise.all([app.waitForEvent('window', { timeout: 5000 }).catch(() => null), p.locator('[data-imprimer-035]').click()]);
        if (fen) { await fen.waitForLoadState().catch(() => {}); }
        const contenu = fen ? await fen.content() : '';
        controler('Impression SSF 035 : titre et 3 lignes', contenu.includes('Réf. SSF 035') && (contenu.match(/<tr>/g) || []).length >= 4);
        if (fen) await fen.close().catch(() => {});

        // 8. Topo : tracer la zone n° 2 le long de la galerie (trois clics), couleur du résultat
        await b('Topo').first().click();
        await p.waitForTimeout(600);
        await p.locator('input[type="file"][accept="image/png,image/jpeg"]').setInputFiles(IMAGE);
        await p.locator('[data-image-topo]').first().waitFor({ timeout: 15000 });
        await p.waitForTimeout(800);
        const id2 = (await tableau()).find(l => l.numero === 2).id;
        await p.locator('[data-ligne-a-tracer]').selectOption(id2);
        await p.locator('[data-commencer-trace]').click();
        const img = await p.locator('[data-image-topo]').first().boundingBox();
        for (const [fx, fy] of [[0.3, 0.4], [0.45, 0.5], [0.6, 0.45]]) {
            await p.mouse.click(img.x + img.width * fx, img.y + img.height * fy);
            await p.waitForTimeout(150);
        }
        controler('Tracé en cours : 3 points', (await p.locator('[data-barre-trace]').innerText()).includes('3 points'));
        await p.locator('[data-terminer-trace]').click();
        await p.waitForTimeout(800);
        const l2t = (await tableau()).find(l => l.numero === 2);
        const traces = Object.values(l2t.traces || {});
        controler('Tracé enregistré avec la ligne n° 2 (3 points, coordonnées relatives)', traces.length === 1 && traces[0].length === 3 && Math.abs(traces[0][0].x - 0.3) < 0.02);
        controler('Trait de la zone n° 2 en rouge (non terminée)', await p.locator('[data-zone-recherche-topo="2"]').getAttribute('data-couleur') === '#dc2626');
        await p.screenshot({ path: path.join(SORTIE, 'labyrinthe-topo.png') });
        // Pastilles posées sur la galerie (point phone et victime) : les clics du tracé passent au travers
        const point = async (fx, fy) => { const r = await p.locator('[data-image-topo]').first().boundingBox(); return [r.x + r.width * fx, r.y + r.height * fy]; };
        const dbl = async (fx, fy) => { await p.mouse.dblclick(...await point(fx, fy)); await p.waitForTimeout(400); };
        const fiche = p.locator('.fiche-creation-pp');
        await dbl(0.3, 0.2);
        await fiche.locator('input').first().fill('Carrefour');
        await fiche.locator('button', { hasText: 'Créer et placer' }).click();
        await p.waitForTimeout(500);
        await dbl(0.45, 0.2);
        await fiche.locator('button', { hasText: 'Repère' }).click();
        await fiche.locator('button', { hasText: 'Poser le repère' }).click();
        await p.waitForTimeout(500);
        const id3 = (await tableau()).find(l => l.numero === 3).id;
        await p.locator('[data-ligne-a-tracer]').selectOption(id3);
        await p.locator('[data-commencer-trace]').click();
        for (const fx of [0.3, 0.45, 0.6]) { await p.mouse.click(...await point(fx, 0.2)); await p.waitForTimeout(150); }
        controler('Tracé à travers un point phone et un repère : 3 points, aucune fiche ouverte',
            (await p.locator('[data-barre-trace]').innerText()).includes('3 points') && await p.locator('.fenetre-topo').count() === 0);
        await p.locator('[data-terminer-trace]').click();
        await p.waitForTimeout(500);
        await p.locator('[data-pp-topo]').first().click();
        await p.waitForTimeout(300);
        controler('Tracé terminé : la pastille ouvre de nouveau sa fiche', await p.locator('.fenetre-topo').count() === 1);

        // 9. Copie pour la CRON : case « Tableau SSF 035 » cochée, tableau complet dans le fichier
        await b('Main Courante').first().click();
        await p.waitForTimeout(500);
        await b('Copie pour la CRON').first().click();
        controler('Copie CRON : case « Tableau SSF 035 » proposée et cochée', await p.locator('[data-recherche-cron]').isChecked());
        // Le fichier « téléchargé » est gardé dans la page (comme dans verif-copie-secours)
        await p.evaluate(() => {
            window.__copies = [];
            HTMLAnchorElement.prototype.click = function () { if (this.download) fetch(this.href).then(r => r.text()).then(t => window.__copies.push(t)); };
        });
        await p.locator('[data-fichier-cron]').click();
        await p.waitForFunction(() => (window.__copies || []).length > 0, null, { timeout: 20000 });
        const htmlCron = await p.evaluate(() => window.__copies[0]);
        fs.writeFileSync(path.join(SORTIE, 'labyrinthe-copie-cron.html'), htmlCron);
        controler('Copie CRON : tableau SSF 035 avec les chefs et les observations', htmlCron.includes('🧭 Recherche en cavité labyrinthique') && htmlCron.includes('BERNARD Bruno') && htmlCron.includes('Trois départs à gauche non vus'));
        await p.keyboard.press('Escape');
        await p.locator('[data-copie-cron]').locator('xpath=..').click({ position: { x: 5, y: 5 } }).catch(() => {});
        await p.waitForTimeout(400);

        // 7. Case décochée
        await b('✏️ Modifier').first().click();
        await p.locator('[data-case-labyrinthe] input[type="checkbox"]').uncheck();
        await b('Enregistrer les modifications').click();
        await p.waitForTimeout(800);
        controler('Case décochée : plus d’onglet ni de badge, retour à la main courante',
            await p.locator('[data-onglet-bouton-labyrinthe]').count() === 0 && await p.locator('[data-badge-labyrinthe]').count() === 0);
        await p.locator('input[list="equipe-list"]:visible').fill('Équipe 1');
        await lab('🚀 Départ PC').click();
        controler('Case décochée : pas de bloc de recherche au départ', await p.locator('[data-mission-recherche]').count() === 0);
        await lab('🚀 Départ PC').click();
        controler('Case décochée : tableau gardé (3 lignes)', (await tableau()).length === 3);
    } catch (e) {
        controler('Erreur : ' + e.message.split('\n')[0], false);
    } finally {
        if (app) await app.close().catch(() => {});
    }
    const ok = controles.every(Boolean);
    console.log(`\n${ok ? '✅' : '❌'} ${controles.filter(Boolean).length}/${controles.length} contrôles — recherche en labyrinthe à l'écran`);
    process.exit(ok ? 0 : 1);
})();
