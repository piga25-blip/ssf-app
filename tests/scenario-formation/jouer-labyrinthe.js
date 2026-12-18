// ============================================
// SCÉNARIO DE FORMATION « RECHERCHE EN CAVITÉ LABYRINTHIQUE » : vérification sur l'application
// ============================================
// Joue, étape par étape, l'exercice de la mine de Fontvieille (« Exercice Fontvieille/Exercice_Fontvieille.docx »,
// scénario de formation à la méthode SSF 034 et au tableau SSF 035) sur la vraie application, avec un dossier
// de données jetable. Chaque étape est contrôlée ; une étape en échec est notée avec une capture d'écran et
// le jeu continue. L'horloge de la page suit le « T+ » du document (début de séance = T+0:00).
// À la fin, le tableau SSF 035 est comparé au corrigé du document (9 lignes, 525 m de fil).
//
// Utilisation (depuis E:\Projets\SSF) : node tests/scenario-formation/jouer-labyrinthe.js
// Résultat : tests/scenario-formation/sortie-labyrinthe/rapport.md (+ captures des étapes en échec)

const path = require('path');
const fs = require('fs');
const os = require('os');
const { _electron: electron } = require('playwright-core');
const { fenetrePrincipale } = require('../outils-fichiers');

const RACINE = path.join(__dirname, '..', '..');
const EXERCICE = path.join(RACINE, 'Exercice Fontvieille');
const SORTIE = path.join(__dirname, 'sortie-labyrinthe');
fs.rmSync(SORTIE, { recursive: true, force: true });
fs.mkdirSync(SORTIE, { recursive: true });
const TELECHARGEMENTS = path.join(SORTIE, 'telechargements');
fs.mkdirSync(TELECHARGEMENTS, { recursive: true });
// Fichiers donnés aux stagiaires (copiés : l'application prend le nom du fichier comme nom de la topo)
const FICHIER_CSV = path.join(SORTIE, 'Liste_sauveteurs.csv');
fs.copyFileSync(path.join(EXERCICE, 'Liste_sauveteurs.csv'), FICHIER_CSV);
const FICHIER_PLAN = path.join(SORTIE, 'Fontvieille_plan_SCM_2009.jpg');
fs.copyFileSync(path.join(EXERCICE, 'Fontvieille_plan_SCM_2009.jpg'), FICHIER_PLAN);

// Emplacements sur le plan (fractions de la largeur et de la hauteur de l'image), comme le film n° 10
const SUR_PLAN = { A: [0.561, 0.308], B: [0.331, 0.301], C: [0.426, 0.566], D: [0.654, 0.736], E: [0.638, 0.435],
    julie: [0.129, 0.177], marc: [0.840, 0.880] };
const TRACE = {
    1: [[0.525, 0.308], [0.350, 0.308], [0.356, 0.386], [0.406, 0.513], [0.431, 0.567], [0.500, 0.677], [0.588, 0.729], [0.644, 0.729]],
    2: [[0.285, 0.255], [0.238, 0.255], [0.188, 0.190], [0.149, 0.112], [0.127, 0.130], [0.129, 0.177]],
    3: [[0.432, 0.345], [0.433, 0.429], [0.475, 0.462], [0.525, 0.498]],
    4: [[0.545, 0.490], [0.590, 0.470], [0.625, 0.440]],
    5: [[0.670, 0.745], [0.720, 0.800], [0.780, 0.840]],
    6: [[0.415, 0.580], [0.360, 0.610], [0.310, 0.640]],
    7: [[0.440, 0.360], [0.445, 0.430], [0.480, 0.470]],
    8: [[0.790, 0.845], [0.840, 0.880]],
};

// Messages de l'application notés ; « OK » aux demandes de confirmation
const espion = () => {
    window.__msgs = window.__msgs || [];
    window.alert = (m) => { window.__msgs.push('A: ' + m); };
    window.confirm = (m) => { window.__msgs.push('C: ' + m); return true; };
    window.print = () => { window.__msgs.push('IMPRESSION'); };
};

const resultats = [];
const remarques = [];
const ecrireRapport = () => {
    const ko = resultats.filter(r => !r.ok);
    const md = [`# Vérification du scénario « recherche labyrinthe » (Fontvieille) — ${new Date().toLocaleString('fr-FR')}`, '',
        `${resultats.length} étapes jouées : ${resultats.length - ko.length} conformes, ${ko.length} en écart.`, '',
        ...(remarques.length ? ['## Remarques', '', ...remarques.map(r => '- ' + r), ''] : []), '| Étape | Ce qui est vérifié | Résultat |', '| --- | --- | --- |',
        ...resultats.map(r => `| ${r.id} | ${r.desc} | ${r.ok ? '✅' : '❌ ' + r.msg.replace(/\|/g, '/')} |`)].join('\n');
    fs.writeFileSync(path.join(SORTIE, 'rapport.md'), md);
    console.log(`\n${resultats.length - ko.length}/${resultats.length} étapes conformes — rapport : ${path.join(SORTIE, 'rapport.md')}`);
};

(async () => {
    const donnees = fs.mkdtempSync(path.join(os.tmpdir(), 'ssf-scenario-laby-'));
    const app = await electron.launch({ args: [RACINE], cwd: RACINE, env: { ...process.env, SSF_TEST_USER_DATA: donnees, SSF_PORT: '0' } });
    await app.evaluate(({ session }, dossier) => {
        session.defaultSession.on('will-download', (e, item) => item.setSavePath(dossier + '\\' + Date.now() + '-' + item.getFilename()));
    }, TELECHARGEMENTS);
    const p = await fenetrePrincipale(app);
    await app.context().addInitScript(espion);
    // Séance à 16 h 05 (alerte à 16 h)
    const debut = new Date(); debut.setHours(16, 5, 0, 0);
    await p.clock.install({ time: debut });
    await p.reload();
    await p.waitForFunction(() => document.querySelector('#root')?.children.length > 0, null, { timeout: 60000 });
    await p.waitForTimeout(1500);
    p.setDefaultTimeout(8000);
    const debutSeance = await p.evaluate(() => Date.now());

    // ── Outils ──────────────────────────────────────────────────────────
    let nEtape = 0;
    const attendre = (ms = 400) => p.waitForTimeout(ms);
    const b = (texte, { dernier = false } = {}) => { const l = p.locator('button:visible', { hasText: texte }); return dernier ? l.last() : l.first(); };
    const champ = (ph) => p.locator(`input[placeholder="${ph}"]:visible, textarea[placeholder="${ph}"]:visible`).first();
    const lab = (texte, { dernier = false } = {}) => { const l = p.locator('label:visible', { hasText: texte }); return dernier ? l.last() : l.first(); };
    const msgs = () => p.evaluate(() => window.__msgs.slice());
    const viderMsgs = () => p.evaluate(() => { window.__msgs.length = 0; });
    const texte = () => p.evaluate(() => document.body.innerText);
    const verifier = (cond, quoi) => { if (!cond) throw new Error(quoi); };
    const contient = async (t, quoi) => verifier((await texte()).includes(t), quoi || `texte attendu absent : « ${t} »`);
    const msgContient = async (t) => verifier((await msgs()).some(m => m.includes(t)), `message attendu absent : « ${t} » — reçus : ${JSON.stringify((await msgs()).slice(-3))}`);
    const fermerTout = async () => { for (let i = 0; i < 4; i++) { await p.keyboard.press('Escape').catch(() => {}); await attendre(150); } };
    // Horloge : T+ du document (« 1:26 » = 1 h 26 après le début)
    const aT = async (tplus) => {
        const [h, m] = tplus.split(':').map(Number);
        const cible = debutSeance + (h * 60 + m) * 60000;
        const ecart = cible - (await p.evaluate(() => Date.now()));
        if (ecart > 0) { await p.clock.fastForward(ecart); await attendre(500); }
    };
    const etape = async (id, desc, fn) => {
        nEtape++;
        try {
            await aT(id);
            await fn();
            resultats.push({ id, desc, ok: true });
            console.log(`✅ ${id} ${desc}`);
        } catch (e) {
            const msg = String(e.message || e).split('\n')[0].slice(0, 300);
            resultats.push({ id, desc, ok: false, msg });
            console.log(`❌ ${id} ${desc} — ${msg}`);
            await p.screenshot({ path: path.join(SORTIE, `KO-${String(nEtape).padStart(3, '0')}-${id.replace(/[^\w]/g, '_')}.png`) }).catch(() => {});
            await fermerTout().catch(() => {});
            if (/crashed|closed/i.test(msg)) throw e;
        }
    };
    const onglet = async (nom) => { await b(nom).click(); await attendre(600); };
    const mc = () => onglet(/Main Courante/);
    const ongletLaby = async () => { await p.locator('[data-onglet-bouton-labyrinthe]').click(); await attendre(600); };
    // Fenêtres qui suivent l'enregistrement : membres revenus, mise à jour du planning (toute l'équipe)
    const valider = async () => {
        for (let i = 0; i < 2; i++) {
            const v = p.locator('button:visible', { hasText: /✓ Valider \(/ });
            await v.first().waitFor({ timeout: 2500 }).catch(() => {});
            if (await v.count()) { await v.first().click(); await attendre(500); } else break;
        }
    };
    const mission = () => p.locator('[data-mission-recherche]');
    const resultatMC = () => p.locator('[data-resultat-recherche-mc]');
    const valeurLigne = (sel, n) => p.locator(`${sel} option`, { hasText: `n° ${n} —` }).first().getAttribute('value');
    const enregistrerMC = async () => { await b(/^✓ ENREGISTRER$/).click(); await attendre(700); await valider(); };
    const depart = async (equipe, { zone, type, reprend, typeAttendu } = {}) => {
        await mc();
        await p.locator('input[list="equipe-list"]:visible').fill(equipe);
        await lab('🚀 Départ PC').click();
        await mission().waitFor({ timeout: 4000 });
        const t = mission().locator('[data-type-recherche]');
        if (typeAttendu) { const lu = await t.locator('option:checked').innerText(); verifier(lu === typeAttendu, `type proposé : « ${lu} » au lieu de « ${typeAttendu} »`); }
        if (type !== undefined) await t.selectOption({ label: type });
        if (reprend) await mission().locator('[data-precedente-recherche]').selectOption(await valeurLigne('[data-precedente-recherche]', reprend));
        if (zone) await mission().locator('[data-zone-recherche]').fill(zone);
    };
    const retour = async (equipe, { resultat, observations, fil } = {}) => {
        await mc();
        await p.locator('input[list="equipe-list"]:visible').fill(equipe);
        await lab('🏠 Retour PC').click();
        await attendre(300);
        if (resultat) await resultatMC().locator(`[data-resultat-recherche="${resultat}"]`).click();
        if (observations) await resultatMC().locator('[data-observations-recherche]').fill(observations);
        if (fil) await resultatMC().locator('[data-fil-recherche]').fill(String(fil));
    };
    const ligneTableau = (n) => p.locator(`[data-ligne-recherche="${n}"]`);
    const aides = async () => { await ongletLaby(); return p.locator('[data-aides-labyrinthe]').innerText(); };
    // Lignes de main courante (les lignes « Système » du planning peuvent suivre la ligne saisie)
    const derniereLigneMC = () => p.evaluate(() => [...document.querySelectorAll('table tbody tr')].slice(0, 4).map(tr => tr.innerText).join('\n'));
    // Équipes
    const ouvrirEquipes = async () => { if (!(await p.locator('h2:visible', { hasText: 'Gestion des Équipes' }).count())) { await b(/^👥 Équipes$/).click(); await attendre(500); } };
    const fermer = async () => { await b(/^Fermer$/, { dernier: true }).click(); await attendre(300); };
    const creerEquipe = async ({ titre, ordre, membres }) => {
        await ouvrirEquipes();
        await lab('🕳️ Sous terre').click();
        await champ('Titre (ex: Reconnaissance Zone Nord)').fill(titre);
        if (ordre) await champ('Détaillez précisément ce que l\'équipe doit faire...').fill(ordre);
        const choix = p.locator('select:visible', { has: p.locator('option', { hasText: 'Sélectionner un type' }) });
        const type = await choix.locator('option:checked').innerText();
        for (const n of membres) await p.locator('label:visible', { hasText: n }).last().locator('input[type="checkbox"]').check();
        await viderMsgs();
        await b('Créer l\'Équipe').click();
        await attendre(600);
        return type;
    };
    // Topo
    const cadrer = () => p.evaluate(() => { const z = document.querySelector('.zone-topo'); if (z) window.scrollBy(0, z.getBoundingClientRect().top - 8); });
    const point = async ([fx, fy]) => { await cadrer(); const r = await p.locator('[data-vue-topo] [data-image-topo]').first().boundingBox(); return [r.x + fx * r.width, r.y + fy * r.height]; };
    const fiche = () => p.locator('.fiche-creation-pp');
    const placerPP = async (lettre, nom, typeLieu) => {
        const [x, y] = await point(SUR_PLAN[lettre]);
        await p.mouse.dblclick(x, y); await attendre(400);
        const proposee = await fiche().locator('select[title="Lettre"]').inputValue();
        verifier(proposee === lettre, `lettre proposée : ${proposee} au lieu de ${lettre}`);
        await fiche().locator('input[placeholder="Nom (ex. : Base du P40)"]').fill(nom);
        await fiche().locator('select[title="Type de lieu"]').selectOption({ label: typeLieu });
        await fiche().locator('button', { hasText: '✓ Créer et placer' }).click();
        await attendre(500);
    };
    const repereVictime = async (ou, nom) => {
        await onglet('🗺️ Topo');
        const [x, y] = await point(ou);
        await p.mouse.dblclick(x, y); await attendre(400);
        await fiche().locator('button', { hasText: '📌 Repère' }).click();
        await fiche().locator('[data-type-repere]').selectOption('victime');
        await fiche().locator('input').last().fill(nom);
        await fiche().locator('button', { hasText: '✓ Poser le repère' }).click();
        await attendre(500);
    };
    const tracer = async (n) => {
        const barre = p.locator('[data-barre-trace]');
        await barre.locator('[data-ligne-a-tracer]').selectOption(await valeurLigne('[data-ligne-a-tracer]', n));
        await barre.locator('[data-commencer-trace]').click();
        for (const pt of TRACE[n]) { const [x, y] = await point(pt); await p.mouse.click(x, y); await attendre(150); }
        await barre.locator('[data-terminer-trace]').click();
        await attendre(400);
    };

    // ══ PHASE 1 — L'alerte et le dossier ═══════════════════════════════
    await etape('0:05', 'Nouveau dossier EXERCICE avec la case labyrinthe, phase 1 et 3500 m proposés', async () => {
        if (await b('Nouveau dossier').count()) { await b('Nouveau dossier').click(); await attendre(300); }
        await p.getByText('EXERCICE', { exact: true }).click();
        await champ('Ex: Gouffre de Padirac, Grotte de Clamouse...').fill('Mine de Fontvieille');
        await champ('Ex: Saint-Martin-de-Londres...').fill('Citou');
        await p.locator('select:visible').filter({ has: p.locator('option[value="0"]') }).last().selectOption('6');
        const caseL = p.locator('[data-case-labyrinthe]');
        verifier((await caseL.innerText()).includes('🧭 Recherche en cavité labyrinthique (méthode SSF 034)'), 'libellé de la case');
        await caseL.locator('input[type="checkbox"]').check();
        const phase = await caseL.locator('select option:checked').innerText();
        verifier(phase === '1 — Recherche rapide', `phase proposée : « ${phase} »`);
        const fil = await caseL.locator('input[type="number"]').inputValue();
        verifier(fil === '3500', `fil proposé : ${fil}`);
        await b('Créer le dossier et continuer').click();
        await attendre(500);
    });
    await etape('0:07', 'PC de Terrain, secrétaire VIDAL Claire, badge « 🧭 Phase 1 : Recherche rapide » et onglet', async () => {
        await p.getByText('PC de Terrain', { exact: false }).last().click();
        await b('Confirmer et Démarrer', { dernier: true }).click();
        await attendre(1500);
        if (await p.locator('h2:visible', { hasText: 'Secrétaire de ce PC' }).count()) { await champ('Ex: Martin DUPONT').fill('Claire VIDAL'); await b(/^✓ Enregistrer$/).click(); await attendre(400); }
        else remarques.push('0:07 : la fenêtre « Secrétaire de ce PC » ne s\'est pas ouverte d\'elle-même.');
        verifier((await p.locator('[data-badge-labyrinthe]').innerText()).includes('🧭 Phase 1 : Recherche rapide'), 'badge');
        verifier((await p.locator('[data-onglet-bouton-labyrinthe]').innerText()).includes('🧭 Recherche labyrinthe'), 'onglet');
    });
    await etape('0:08', 'Message du CODIS, important', async () => {
        await p.locator('input[list="expediteurs-list"]:visible').fill('CODIS');
        await champ('Description...').fill('Deux personnes entrées à 10 h par l\'Entrée 1, retour prévu à 14 h. Alerte donnée à 16 h par Karim BENALI, resté dehors.');
        await lab('⚠️ Important').locator('input').check();
        await b(/^✓ ENREGISTRER$/).click(); await attendre(600);
        verifier((await derniereLigneMC()).includes('Karim BENALI'), 'ligne absente');
    });
    await etape('0:10', 'Identité des victimes, importante', async () => {
        await champ('Description...').fill('Disparus : FONTAINE Julie, 34 ans, et TISSOT Marc, 41 ans. Une lampe chacun.');
        await lab('⚠️ Important').locator('input').check();
        await b(/^✓ ENREGISTRER$/).click(); await attendre(600);
        verifier((await derniereLigneMC()).includes('TISSOT Marc'), 'ligne absente');
    });
    await etape('0:12', 'Import de Liste_sauveteurs.csv : « Liste complète (21) »', async () => {
        await viderMsgs();
        await b('Liste des sauveteurs').click(); await attendre(500);
        await p.locator('input[type="file"][accept*=".csv"]').setInputFiles(FICHIER_CSV);
        await attendre(800);
        await contient('Liste complète (21)');
        await fermer();
    });
    const ARRIVES = ['GIRARD Antoine', 'MARTIN Alice', 'BERNARD Bruno', 'DUBOIS Chloé', 'THOMAS David', 'ROBERT Emma', 'PETIT Félix', 'DURAND Gaëlle',
        'MOREAU Inès', 'SIMON Julien', 'LAURENT Karine', 'LEFEBVRE Léo', 'MICHEL Manon', 'VIDAL Claire', 'FAURE Lucie'];
    await etape('0:14', 'Arrivée des 15 : « → Arrivée (15) »', async () => {
        await b('Enregistrement des sauveteurs').click(); await attendre(500);
        for (const n of ARRIVES) await p.locator('label:visible', { hasText: n }).first().locator('input').check();
        await b('Arrivée (15)').click(); await attendre(600);
        if (await p.locator('h2:visible', { hasText: 'Enregistrement des sauveteurs' }).count()) await fermer();
    });

    // ══ PHASE 2 — Le plan, les points phones et les équipes ═════════════
    await etape('0:20', 'Onglet Topo, « ➕ Ajouter une topo (PNG, JPG) », plan de Fontvieille', async () => {
        await mc();
        await onglet('🗺️ Topo');
        await contient('➕ Ajouter une topo (PNG, JPG)');
        await p.locator('input[type="file"][accept="image/png,image/jpeg"]').setInputFiles(FICHIER_PLAN);
        await p.locator('[data-image-topo]').first().waitFor({ timeout: 20000 });
        await attendre(800);
    });
    await etape('0:26', 'Points phones A à E créés par double-clic sur le plan (lettre proposée, type)', async () => {
        await placerPP('A', 'Entrée 1', 'Entrée de la cavité');
        await placerPP('B', 'Carrefour galerie 51', 'Sous terre');
        await placerPP('C', 'Haut de la descenderie', 'Sous terre');
        await placerPP('D', 'Éboulis de Paliopy', 'Sous terre');
        await placerPP('E', 'Entrée 2', 'Entrée de la cavité');
        for (const l of 'ABCDE') verifier(await p.locator(`[data-pp-topo="${l}"]`).count() > 0, `point ${l} absent du plan`);
    });
    const consigne = 'Suivre le fil, étiqueter chaque départ, rendre compte au point phone.';
    await etape('0:31', 'Quatre équipes sous terre : type « 🔍 Reconnaissance » détecté', async () => {
        await mc();
        const eqs = [['Recherche axe principal', ['MARTIN Alice', 'BERNARD Bruno']], ['Recherche galerie 51', ['MOREAU Inès', 'SIMON Julien']],
            ['Recherche galerie Guiraud', ['DUBOIS Chloé', 'PETIT Félix']], ['Recherche Salle et Entrée 2', ['LAURENT Karine', 'THOMAS David']]];
        for (const [titre, membres] of eqs) {
            const type = await creerEquipe({ titre, ordre: consigne, membres });
            verifier(type.includes('Reconnaissance'), `type détecté pour « ${titre} » : « ${type} »`);
        }
        await contient('Équipe 4');
        await fermer();
    });

    // ══ PHASE 3 — La recherche rapide ═══════════════════════════════════
    await etape('0:40', 'Départ équipe 1 : « Pose de l\'axe principal (R) » proposé, zone Axe principal', async () => {
        await depart('Équipe 1', { zone: 'Axe principal', typeAttendu: 'Pose de l\'axe principal (R)' });
        await enregistrerMC();
        verifier((await derniereLigneMC()).includes('Recherche n° 1'), 'ligne de départ sans « Recherche n° 1 »');
    });
    await etape('0:42', 'Onglet : ligne n° 1 (consigne reprise), aide « Espacement de 5 min »', async () => {
        const a = await aides();
        verifier(a.includes('Espacement de 5 min'), 'aide absente : ' + a.slice(0, 120));
        const l = await ligneTableau(1).innerText();
        verifier(l.includes('Suivre le fil'), 'consigne non reprise : ' + l.slice(0, 120));
    });
    await etape('0:45', 'Départs des équipes 2, 3 et 4 : « Recherche rapide (R) » proposé', async () => {
        for (const [eq, zone] of [['Équipe 2', 'Galerie 51'], ['Équipe 3', 'Galerie Guiraud'], ['Équipe 4', 'Salle et Entrée 2']]) {
            await depart(eq, { zone, typeAttendu: 'Recherche rapide (R)' });
            await enregistrerMC();
        }
    });
    await etape('0:53', 'Retour équipe 1 : 🔵 Rien trouvé, 140 m', async () => {
        await retour('Équipe 1', { resultat: 'rien', observations: 'Axe posé de l\'Entrée 1 à l\'éboulis de Paliopy. Personne.', fil: 140 });
        await enregistrerMC();
        verifier((await p.locator('table tbody tr', { hasText: 'RIEN TROUVÉ' }).count()) > 0, 'ligne « RIEN TROUVÉ » absente');
    });
    await etape('0:55', 'Retour équipe 3 : 🔴 Non terminée (avertissement), « 1 zone à réengager »', async () => {
        await retour('Équipe 3', { resultat: 'nonTerminee', observations: 'Deux départs à droite vers la descenderie non vus.', fil: 60 });
        verifier((await resultatMC().innerText()).includes('à réengager'), 'avertissement absent');
        await enregistrerMC();
        verifier((await aides()).includes('1 zone à réengager'), 'aide « 1 zone à réengager » absente');
    });
    await etape('0:58', 'Retour équipe 2 : 🟢 Victime localisée, ligne importante', async () => {
        await retour('Équipe 2', { resultat: 'victime', observations: 'FONTAINE Julie au bout de la branche −24, lampe en panne, non blessée.', fil: 95 });
        verifier((await resultatMC().innerText()).includes('marquée importante'), 'message « marquée importante » absent');
        await enregistrerMC();
        verifier((await p.locator('table tbody tr', { hasText: 'VICTIME LOCALISÉE' }).count()) > 0, 'ligne absente');
    });
    await etape('1:00', 'Renseignement de Julie, important', async () => {
        await mc();
        await champ('Description...').fill('Julie FONTAINE : séparés dans la Salle, Marc voulait voir la galerie Paliopy.');
        await lab('⚠️ Important').locator('input').check();
        await b(/^✓ ENREGISTRER$/).click(); await attendre(600);
    });
    await etape('1:01', 'Retour équipe 4 : 🔵 Rien trouvé, sac rouge, 70 m', async () => {
        await retour('Équipe 4', { resultat: 'rien', observations: 'Personne. Sac à dos rouge trouvé dans la Salle.', fil: 70 });
        await enregistrerMC();
    });
    await etape('1:02', 'Topo : repère 🆘 « FONTAINE Julie », zones 1 à 4 tracées', async () => {
        await repereVictime(SUR_PLAN.julie, 'FONTAINE Julie');
        for (const n of [1, 2, 3, 4]) await tracer(n);
        verifier(await p.locator('[data-vue-topo] svg polyline, [data-vue-topo] svg path').count() >= 4, 'traits absents');
    });

    // ══ PHASE 4 — Reprendre les zones ═══════════════════════════════════
    await etape('1:08', 'Équipes 5, 6 et 7 recomposées (sauveteurs retirés de leur équipe après confirmation)', async () => {
        await mc();
        await creerEquipe({ titre: 'Recherche fond de Paliopy', membres: ['DURAND Gaëlle', 'ROBERT Emma'] });
        await creerEquipe({ titre: 'Recherche descenderie', ordre: '40 m de corde.', membres: ['SIMON Julien', 'THOMAS David'] });
        const avis6 = (await msgs()).find(m => m.startsWith('C: ')) || '';
        if (avis6) remarques.push(`1:08 : à la création de l'équipe 6, l'application demande : « ${avis6.slice(3).replace(/\n+/g, ' ')} » (OK).`);
        await creerEquipe({ titre: 'Recherche suite de Guiraud', membres: ['BERNARD Bruno', 'LAURENT Karine'] });
        const avis7 = (await msgs()).find(m => m.startsWith('C: ')) || '';
        if (avis7) remarques.push(`1:08 : à la création de l'équipe 7 : « ${avis7.slice(3).replace(/\n+/g, ' ')} » (OK).`);
        await contient('Équipe 7');
        await fermer();
    });
    await etape('1:11', 'Départs équipes 5 (Fond de Paliopy) et 6 (Descenderie)', async () => {
        await depart('Équipe 5', { zone: 'Fond de Paliopy' }); await enregistrerMC();
        await depart('Équipe 6', { zone: 'Descenderie' }); await enregistrerMC();
    });
    await etape('1:12', 'Départ équipe 7 : « Reprend la zone de » n° 3, zone remplie seule, plus de zone à réengager', async () => {
        await depart('Équipe 7', { reprend: 3 });
        const z = await mission().locator('[data-zone-recherche]').inputValue();
        verifier(z === 'Galerie Guiraud', `zone remplie : « ${z} »`);
        await enregistrerMC();
        verifier(!(await aides()).includes('à réengager'), 'aide « à réengager » toujours là');
    });
    await etape('1:14', 'Retour équipe 7 : 🔵 Rien trouvé, 30 m ; ligne n° 3 « ✓ traitée »', async () => {
        await retour('Équipe 7', { resultat: 'rien', observations: 'Les deux départs rejoignent l\'axe. Personne.', fil: 30 });
        await enregistrerMC();
        await ongletLaby();
        verifier((await ligneTableau(3).innerText()).includes('traitée'), 'ligne n° 3 non traitée');
    });
    await etape('1:15', 'Retour équipe 5 : 🔴 Non terminée, « Fond de Paliopy » à réengager', async () => {
        await retour('Équipe 5', { resultat: 'nonTerminee', observations: 'Passage bas au bout de la galerie, non franchi. Courant d\'air. Pas de réponse.', fil: 70 });
        await enregistrerMC();
        verifier((await aides()).includes('Fond de Paliopy'), 'Fond de Paliopy absent des aides');
    });
    await etape('1:17', 'Retour équipe 6 : 🔵 Rien trouvé, 40 m', async () => {
        await retour('Équipe 6', { resultat: 'rien', observations: 'Fond de la descenderie atteint à −47. Personne.', fil: 40 });
        await enregistrerMC();
    });

    // ══ PHASE 5 — Vérifier le maillage et trouver Marc ═════════════════
    await etape('1:20', 'Phase 2 — Vérification du maillage : badge mis à jour', async () => {
        await ongletLaby();
        await p.locator('[data-phase-labyrinthe]').selectOption('2');
        await attendre(400);
        verifier((await p.locator('[data-badge-labyrinthe]').innerText()).includes('Vérification du maillage'), 'badge');
    });
    await etape('1:21', 'Équipe 7 en vérification de sa propre zone : l\'application nomme BERNARD et LAURENT', async () => {
        await depart('Équipe 7', { reprend: 7 });
        const al = p.locator('[data-alerte-verificateur]');
        verifier(await al.count() > 0, 'pas d\'alerte');
        const t = await al.innerText();
        verifier(t.includes('BERNARD Bruno') && t.includes('LAURENT Karine'), 'alerte : ' + t);
        // On ne l'envoie pas : le formulaire est vidé
        await p.locator('input[list="equipe-list"]:visible').fill('');
        await lab('🚀 Départ PC').click();
    });
    await etape('1:22', 'Équipes 8 et 9 recomposées', async () => {
        await creerEquipe({ titre: 'Recherche suite de Paliopy', membres: ['MARTIN Alice', 'DUBOIS Chloé'] });
        await creerEquipe({ titre: 'Recherche vérification Guiraud', membres: ['MOREAU Inès', 'ROBERT Emma'] });
        await contient('Équipe 9');
        await fermer();
    });
    await etape('1:24', 'Départ 8 : « Vérification du maillage (R) » proposé, remis en recherche rapide, reprend n° 5 ; départ 9 reprend n° 7, sans alerte', async () => {
        await depart('Équipe 8', { typeAttendu: 'Vérification du maillage (R)', type: 'Recherche rapide (R)', reprend: 5 });
        await enregistrerMC();
        await depart('Équipe 9', { typeAttendu: 'Vérification du maillage (R)', reprend: 7 });
        verifier(await p.locator('[data-alerte-verificateur]').count() === 0, 'alerte vérificateur alors que MOREAU et ROBERT n\'ont pas fouillé la zone');
        await enregistrerMC();
    });
    await etape('1:26', 'Appel du point D (MARTIN Alice), important ; repère 🆘 « TISSOT Marc »', async () => {
        await mc();
        await p.locator('input[list="expediteurs-list"]:visible').fill('MARTIN Alice');
        await p.locator('input[list="pointsphone-list"]:visible').fill('D - Éboulis de Paliopy');
        await champ('Description...').fill('Marc TISSOT localisé au bout de Paliopy, derrière le passage bas. Conscient, cheville blessée, il a froid. DUBOIS reste avec lui.');
        await lab('⚠️ Important').locator('input').check();
        await enregistrerMC();
        verifier((await derniereLigneMC()).includes('TISSOT'), 'ligne absente');
        await repereVictime(SUR_PLAN.marc, 'TISSOT Marc');
    });
    await etape('1:28', 'Crayon de la ligne n° 8 : 🟢 Victime localisée sans heure de retour ; aide « équipe encore sous terre »', async () => {
        await ongletLaby();
        await ligneTableau(8).locator('button[title="Corriger cette ligne"]').click();
        const f = p.locator('[data-formulaire-recherche]');
        verifier((await f.locator('label', { hasText: 'Retour' }).locator('input').inputValue()) === '', 'heure de retour déjà remplie');
        await f.locator('[data-resultat-recherche="victime"]').click();
        await f.locator('label', { hasText: 'Observations de l' }).locator('input').fill('Marc TISSOT, cheville blessée, derrière le passage bas.');
        await f.locator('label', { hasText: 'Fil posé' }).locator('input').fill('20');
        await p.locator('[data-enregistrer-recherche]').click(); await attendre(500);
        verifier((await p.locator('[data-aides-labyrinthe]').innerText()).includes('équipe encore sous terre'), 'aide « équipe encore sous terre » absente');
    });
    await etape('1:30', 'Équipe 10 (ASV et civière) : départ « — Pas une recherche — », aucune ligne ajoutée', async () => {
        await creerEquipe({ titre: 'ASV et civière', ordre: 'Soigner Marc TISSOT et l\'évacuer par l\'Entrée 1.', membres: ['DURAND Gaëlle', 'LEFEBVRE Léo', 'MICHEL Manon'] });
        await fermer();
        await depart('Équipe 10', { type: '— Pas une recherche —' });
        await enregistrerMC();
        await ongletLaby();
        verifier(await ligneTableau(10).count() === 0, 'une ligne n° 10 a été ajoutée');
    });
    await etape('1:32', 'Retour équipe 9 : 🔵 Rien trouvé ; ligne n° 7 « Double vérif. » cochée', async () => {
        await retour('Équipe 9', { resultat: 'rien', observations: 'Maillage conforme, étiquettes en place.' });
        await enregistrerMC();
        await ongletLaby();
        verifier((await ligneTableau(7).innerText()).includes('☑') || (await ligneTableau(7).locator('input[type="checkbox"]:checked, [data-double-verif="1"]').count()) > 0
            || (await ligneTableau(7).innerHTML()).includes('✓'), 'double vérification non marquée sur la ligne n° 7');
    });
    await etape('1:34', 'Zones 5 à 8 tracées', async () => {
        await onglet('🗺️ Topo');
        for (const n of [5, 6, 7, 8]) await tracer(n);
    });
    await etape('1:37', 'Retours équipes 8 (résultat déjà rempli) et 10 (pas de bloc de résultat)', async () => {
        await retour('Équipe 8');
        const choisi = await resultatMC().locator('[data-resultat-recherche="victime"]').evaluate(e => e.style.border.includes('rgb(17, 24, 39)') || e.style.border.includes('#111827'));
        verifier(choisi, 'résultat « Victime localisée » non prérempli');
        await enregistrerMC();
        await mc();
        await p.locator('input[list="equipe-list"]:visible').fill('Équipe 10');
        await lab('🏠 Retour PC').click(); await attendre(300);
        verifier(await resultatMC().count() === 0, 'bloc de résultat affiché pour l\'équipe 10');
        await enregistrerMC();
    });

    // ══ PHASE 6 — Les documents ═════════════════════════════════════════
    await etape('1:40', 'Corrigé : 9 lignes toutes traitées, 525 m, 5 rien / 2 non terminées / 2 victimes, aucune zone à réengager', async () => {
        const a = await aides();
        verifier(!a.includes('à réengager'), 'zone à réengager');
        verifier(a.includes('525'), 'fil total ≠ 525 m : ' + a.replace(/\n/g, ' ').slice(-200));
        verifier(await ligneTableau(9).count() === 1 && await ligneTableau(10).count() === 0, 'nombre de lignes ≠ 9');
        const attendus = { 1: ['Pose de l', 'Rien trouvé'], 2: ['Victime localisée'], 3: ['Non terminée'], 4: ['Rien trouvé'], 5: ['Non terminée'], 6: ['Rien trouvé'], 7: ['Rien trouvé'], 8: ['Victime localisée'], 9: ['Rien trouvé'] };
        for (const [n, mots] of Object.entries(attendus)) {
            const l = await ligneTableau(n).innerText();
            for (const m of mots) verifier(l.includes(m), `ligne n° ${n} sans « ${m} »`);
            verifier(l.includes('traitée'), `ligne n° ${n} non traitée`);
        }
        await p.screenshot({ path: path.join(SORTIE, 'tableau-final.png'), fullPage: true });
    });
    await etape('1:42', '« 🖨️ Imprimer la SSF 035 » : fenêtre d\'impression avec les 9 lignes', async () => {
        const [w] = await Promise.all([app.waitForEvent('window', { timeout: 8000 }), p.locator('[data-imprimer-035]').click()]);
        await w.waitForLoadState();
        const h = await w.content();
        verifier(h.includes('SSF 035') && h.includes('Fond de Paliopy'), 'contenu de l\'impression');
        await w.close().catch(() => {});
    });
    await etape('1:44', 'Copie pour la CRON : case « 🧭 Tableau SSF 035 » cochée, « 💾 Fichier à envoyer »', async () => {
        await mc();
        await b('Copie pour la CRON').click(); await attendre(500);
        const c = p.locator('[data-recherche-cron]');
        verifier(await c.count() === 1, 'case absente');
        verifier((await p.locator('label', { has: c }).innerText()).includes('Tableau SSF 035'), 'libellé de la case');
        verifier(await c.isChecked(), 'case non cochée');
        const avant = fs.readdirSync(TELECHARGEMENTS).length;
        await p.locator('[data-fichier-cron]').click(); await attendre(2500);
        const f = fs.readdirSync(TELECHARGEMENTS).filter(n => n.endsWith('.html')).sort().pop();
        verifier(fs.readdirSync(TELECHARGEMENTS).length > avant && f, 'fichier non créé');
        const h = fs.readFileSync(path.join(TELECHARGEMENTS, f), 'utf8');
        verifier(h.includes('MARTIN Alice'), 'nom du chef absent de la copie CRON');
        const fermerCron = p.locator('[data-copie-cron] button[title="Fermer"]');
        if (await fermerCron.count()) await fermerCron.click();
        await attendre(300);
    });
    await etape('1:46', 'Extrait pour un partenaire : résumé de la recherche sans noms ni observations', async () => {
        await b('🤝 Extrait pour un partenaire').click(); await attendre(500);
        const avant = new Set(fs.readdirSync(TELECHARGEMENTS));
        await p.locator('[data-fichier-partenaire]').click(); await attendre(2500);
        const f = fs.readdirSync(TELECHARGEMENTS).filter(n => !avant.has(n) && n.endsWith('.html')).pop();
        verifier(f, 'fichier non créé');
        const h = fs.readFileSync(path.join(TELECHARGEMENTS, f), 'utf8');
        // Le résumé de la recherche (la main courante partagée suit les catégories choisies, à part)
        const i = h.indexOf('Recherche en cavité');
        verifier(i >= 0, 'résumé de la recherche absent');
        const fin = h.indexOf('<h2', i + 30);
        const resume = h.slice(i, fin > 0 ? fin : undefined);
        verifier(resume.includes('Fond de Paliopy'), 'zones absentes du résumé');
        for (const nom of ['MARTIN', 'MOREAU', 'DURAND', 'Sac à dos rouge', 'passage bas'])
            verifier(!resume.includes(nom), `« ${nom} » présent dans le résumé partenaire`);
        const fermerP = p.locator('button[title="Fermer"]:visible').first();
        if (await fermerP.count()) await fermerP.click();
    });

    ecrireRapport();
    await app.close();
})().catch(async (e) => { console.error(e); ecrireRapport(); process.exit(1); });
