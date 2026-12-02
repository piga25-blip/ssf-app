// ============================================
// VÉRIFICATION : onglet « Synthèse » (nombre de personnes par activité, pour le CT)
// ============================================
// Demande du 02/12/2026 : à l'heure actuelle, si la case du quart d'heure en cours n'est pas encore
// renseignée, compter l'activité du quart d'heure PRÉCÉDENT (et seulement celui-là) ; un clic sur une
// activité donne la liste des personnes (nom, spécialités, SSF, équipe).
//   s1 : quart d'heure précédent « Sous Terre », actuel vide      → Sous Terre
//   s2 : actuel « Gestion - PC »                                   → Gestion - PC
//   s3 : « Repos sur site » il y a 30 min, précédent et actuel vides → non renseigné
//   s4 : précédent « Sous Terre », actuel « Disponible »           → Disponible
// Utilisation : node tests/verif-synthese.js

const path = require('path');
const fs = require('fs');
const os = require('os');
const { _electron: electron } = require('playwright-core');
const { ecrireSecours, fenetrePrincipale } = require('./outils-fichiers');
const { chargerDonneesJS } = require('../serveur/moteur');

const RACINE = path.join(__dirname, '..');
const ID = 'EXERCICE - Gouffre Synthese - 02-12-2026';

(async () => {
    const controles = [];
    const controler = (libelle, ok) => { controles.push(ok); console.log(`${ok ? '✅' : '❌'} ${libelle}`); };
    const { etatInitialDonnees } = chargerDonneesJS(RACINE);
    const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'ssf-synthese-'));
    let app = null;
    try {
        // Début du planning une heure avant l'heure actuelle : quart d'heure actuel = 4 à 7
        const maintenant = new Date();
        const startHour = (maintenant.getHours() + 23) % 24;
        const slot = Math.floor(((maintenant.getHours() * 60 + maintenant.getMinutes() - startHour * 60 + 1440) % 1440) / 15);
        const ligne = (affectations) => { const l = Array(24 * 4 * 3).fill(null); Object.entries(affectations).forEach(([i, a]) => { l[slot + Number(i)] = a; }); return l; };
        ecrireSecours(dossier, ID, {
            ...etatInitialDonnees(startHour),
            startHour,
            missionInfo: { typeSecours: 'exercice', nomCavite: 'Gouffre Synthese', commune: 'Ici', delaiAlerteOccupation: 360 },
            mcConfigured: true, mcMode: 'principale', mcIdentifiant: '',
            masterSauveteursList: [
                { id: 's1', name: 'MARTIN Alice', role: 'CE évacuation, Eq assistance victime', SSF: '25' },
                { id: 's2', name: 'GIRARD Antoine', role: 'CT, Gestion PC', SSF: '25' },
                { id: 's3', name: 'BERNARD Bruno', role: 'Équipier', SSF: '39' },
                { id: 's4', name: 'ROBERT Emma', role: 'Plongeuse', SSF: '70' },
            ],
            activeSauveteurIds: ['s1', 's2', 's3', 's4'], sauveteurPermanentNumbers: { s1: 1, s2: 2, s3: 3, s4: 4 }, nextPermanentNumber: 5,
            teams: [{ id: 'T1', name: 'Équipe 1', mission: 'Reco', ordreMission: '', typeMission: 'Reconnaissance', lieu: 'souterre',
                members: ['s1'], createdAt: new Date(Date.now() - 3600000).toISOString(), status: 'active', dissolvedAt: null, history: [] }],
            usedTeamNumbers: [1],
            planning: {
                s1: ligne({ '-2': 'souterre', '-1': 'souterre' }),
                s2: ligne({ '-1': 'gestion', '0': 'gestion' }),
                s3: ligne({ '-3': 'repos_site', '-2': 'repos_site' }),
                s4: ligne({ '-1': 'souterre', '0': 'disponible' }),
            },
        });
        app = await electron.launch({ args: [RACINE], cwd: RACINE, env: { ...process.env, SSF_TEST_USER_DATA: dossier, SSF_PORT: '0' } });
        const p = await fenetrePrincipale(app);
        await app.context().addInitScript(() => { window.alert = () => {}; window.confirm = () => false; });
        await p.evaluate(() => { localStorage.setItem('ssf_current_secretaire', 'Secretaire Test'); localStorage.setItem('ssf_planning_auto_propagate', 'false'); });
        await p.reload();
        await p.waitForFunction(() => document.querySelector('#root')?.children.length > 0, null, { timeout: 60000 });
        await p.waitForTimeout(1500);
        const b = (t) => p.locator('button:visible', { hasText: t });

        await p.getByText('Gouffre Synthese', { exact: false }).first().click();
        await b('Rouvrir ce dossier').last().click();
        await p.waitForTimeout(1500);
        const mc = p.getByText('PC de Terrain', { exact: false });
        if (await mc.count()) { await mc.last().click(); await b('Confirmer et Démarrer').last().click(); await p.waitForTimeout(1000); }

        await b('Synthèse').first().click();
        await p.waitForTimeout(1000);
        const comptes = () => p.evaluate(() => {
            const r = {};
            document.querySelectorAll('.section-synthese > div > table > tbody > tr').forEach(tr => {
                const c = tr.children; if (c.length === 2) r[c[0].innerText.replace(/^[▸▾]\s*/, '').trim()] = c[1].innerText.trim();
            });
            return r;
        });
        const c = await comptes();
        controler(`Quart d'heure actuel vide → quart d'heure précédent : Sous Terre = ${c['Sous Terre']} (attendu 1)`, c['Sous Terre'] === '1');
        controler(`Quart d'heure actuel renseigné : Gestion - PC = ${c['Gestion - PC']}, Disponible = ${c['Disponible']} (attendu 1 et 1)`, c['Gestion - PC'] === '1' && c['Disponible'] === '1');
        controler(`Activité plus ancienne que le quart d'heure précédent non comptée : Repos sur site = ${c['Repos sur site']}, non renseignée = ${c['Activité non renseignée']}`,
            c['Repos sur site'] === '0' && c['Activité non renseignée'] === '1');
        controler(`Total = ${c['TOTAL (Sauveteurs Affectés)']} (attendu 3)`, c['TOTAL (Sauveteurs Affectés)'] === '3');
        controler('Pas de ligne « Efface l\'activité »', !Object.keys(c).some(k => /Efface/.test(k)));

        // Clic sur l'activité → liste des personnes
        await p.locator('.section-synthese tr', { hasText: 'Sous Terre' }).first().click();
        await p.waitForTimeout(500);
        const liste = await p.locator('.liste-activite-synthese').innerText();
        controler(`Clic sur « Sous Terre » : liste (${liste.replace(/\s+/g, ' ').trim()})`,
            /MARTIN Alice/.test(liste) && /CE évacuation/.test(liste) && /25/.test(liste) && /Équipe 1/.test(liste) && !/ROBERT Emma/.test(liste));
        await p.locator('.section-synthese tr', { hasText: 'Sous Terre' }).first().click();
        await p.waitForTimeout(300);
        controler('Second clic : liste refermée', (await p.locator('.liste-activite-synthese').count()) === 0);

        // Capture : activités en pastilles lisibles (tableau 1 et listes du tableau 2)
        await b('Tout sélectionner').first().click();
        await p.locator('.section-synthese tr', { hasText: 'Gestion - PC' }).first().click();
        await p.waitForTimeout(300);
        fs.mkdirSync(path.join(__dirname, 'sortie'), { recursive: true });
        await p.locator('.zone-synthese').screenshot({ path: path.join(__dirname, 'sortie', 'synthese.png') });
        controler('Activités affichées en pastilles de couleur', (await p.locator('.section-synthese .pastille-activite').count()) >= 15);
        await p.locator('.section-synthese tr', { hasText: 'Gestion - PC' }).first().click();

        // Personne « non renseignée » : recopie proposée (mise à jour automatique décochée sur ce poste)
        const alerte = p.locator('.alerte-recopie-synthese');
        controler('Recopie proposée (1 personne sans activité, mise à jour automatique à activer)',
            (await alerte.count()) === 1 && /1 personne/.test(await alerte.innerText()) && (await alerte.locator('button', { hasText: 'Activer la mise à jour automatique' }).count()) === 1);
        await alerte.locator('button', { hasText: 'Recopier la dernière activité connue' }).click();
        await p.waitForTimeout(1500);
        const c2 = await comptes();
        controler(`Après la recopie : Repos sur site = ${c2['Repos sur site']}, plus de « non renseignée », proposition retirée`,
            c2['Repos sur site'] === '1' && !c2['Activité non renseignée'] && (await p.locator('.alerte-recopie-synthese').count()) === 0);

        // Tableau de bord : activités en pastilles, pourcentage lisible sur le jaune
        await b('Tableau de Bord').first().click();
        await p.waitForTimeout(1000);
        const nbPastilles = await p.locator('.pastille-activite').count();
        const gestion = p.locator('.pastille-activite', { hasText: 'Gestion - PC' }).first();
        const couleurTexte = await gestion.evaluate(el => getComputedStyle(el).color);
        controler(`Tableau de bord : ${nbPastilles} activités en pastilles, « Gestion - PC » écrit en noir (${couleurTexte})`,
            nbPastilles >= 15 && couleurTexte === 'rgb(17, 24, 39)' && !(await p.evaluate(() => document.body.innerText)).includes("Efface l'activité"));
        await p.screenshot({ path: path.join(__dirname, 'sortie', 'tableau-de-bord.png') });

        // Mise à jour automatique cochée par défaut sur un poste où rien n'a été réglé
        await p.evaluate(() => localStorage.removeItem('ssf_planning_auto_propagate'));
        await p.reload();
        await p.waitForFunction(() => document.querySelector('#root')?.children.length > 0, null, { timeout: 60000 });
        await p.waitForTimeout(1500);
        await p.getByText('Gouffre Synthese', { exact: false }).first().click();
        await b('Rouvrir ce dossier').last().click();
        await p.waitForTimeout(1500);
        if (await mc.count()) { await mc.last().click(); await b('Confirmer et Démarrer').last().click(); await p.waitForTimeout(1000); }
        await b('Planning').first().click();
        await p.waitForTimeout(800);
        const coche = await p.locator('label', { hasText: 'Mise à jour automatique du planning' }).locator('input[type="checkbox"]').isChecked();
        controler('Mise à jour automatique du planning cochée par défaut', coche);
    } finally {
        if (app) await app.close().catch(() => {});
        fs.rmSync(dossier, { recursive: true, force: true });
    }
    const ok = controles.length > 0 && controles.every(Boolean);
    console.log(ok ? '\n✅ Synthèse des affectations conforme.' : '\n❌ Synthèse des affectations non conforme.');
    process.exitCode = ok ? 0 : 1;
})().catch(e => { console.error('❌', e); process.exit(1); });
