// Film : recherche en cavité labyrinthique (méthode SSF 034, tableau SSF 035), version 14.3.0.
// Case dans les infos du secours, mission au départ PC, résultat au retour PC, victime annoncée par
// téléphone, onglet « Recherche labyrinthe » (tableau, aides, phases, impressions), vérification par
// d'autres sauveteurs, zones tracées sur la topo, partage partenaire et Cron.
// Plan : « Mines supérieures de Combe Lambert », Citou (Aude), topo M. Guérard, M. Noël, C. Bès,
// © S.C.M. 2009, licence CC BY-SA (Grottocenter n° 20299) : Exercice Fontvieille/Fontvieille_plan_SCM_2009.jpg.
// Victimes, équipes et sauveteurs fictifs (comme l'exercice de Fontvieille).
const fs = require('fs');
const os = require('os');
const path = require('path');
const { executer } = require('./outils');
const P = require('./preparation');
const { outilsTopo } = require('./topo-soit');

const PLAN = path.join(__dirname, '..', '..', '..', 'Exercice Fontvieille', 'Fontvieille_plan_SCM_2009.jpg');
const POINTS = [['A', 'Entrée 1', '🚪 Entrée cavité'], ['B', 'Carrefour galerie 51', '🕳️ Sous terre'],
    ['C', 'Haut de la descenderie', '🕳️ Sous terre'], ['D', 'Éboulis de Paliopy', '🕳️ Sous terre'], ['E', 'Entrée 2', '🚪 Entrée cavité']];
// Emplacements sur le plan (fractions de la largeur et de la hauteur de l'image)
const SUR_PLAN = { A: [0.561, 0.308], B: [0.331, 0.301], C: [0.426, 0.566], D: [0.654, 0.736], E: [0.638, 0.435] };
// Galeries parcourues (d'après le plan du formateur de l'exercice)
const TRACE = {
    1: [[0.525, 0.308], [0.497, 0.308], [0.350, 0.308], [0.356, 0.386], [0.406, 0.513], [0.431, 0.567], [0.500, 0.677], [0.588, 0.729], [0.644, 0.729]],
    2: [[0.285, 0.255], [0.238, 0.255], [0.188, 0.190], [0.149, 0.112], [0.127, 0.130], [0.129, 0.177]],
    3: [[0.432, 0.345], [0.433, 0.429], [0.475, 0.462], [0.525, 0.498]],
};

executer('14-labyrinthe', 'Rechercher dans une cavité labyrinthique', async (t) => {
    const p = t.page;
    const o = outilsTopo(t);
    await P.creerDossier(t, { cavite: 'Mine de Fontvieille', commune: 'Citou' });
    await P.remplirListe(t);
    await P.arrivees(t, P.SAUVETEURS.map(s => s[1]));
    await P.pointsPhone(t, POINTS);
    const reco = '🔍 Reconnaissance';
    await P.creerEquipe(t, { titre: 'Recherche axe principal', ordre: 'Poser le fil sur le cheminement évident, de l\'entrée 1 à l\'éboulis de Paliopy.', type: reco, membres: ['MARTIN Alice', 'BERNARD Bruno'] });
    await P.creerEquipe(t, { titre: 'Recherche galerie 51', ordre: 'Fouiller la galerie 51 jusqu\'au fond.', type: reco, membres: ['DUBOIS Chloé', 'THOMAS David'] });
    await P.creerEquipe(t, { titre: 'Recherche galerie Guiraud', ordre: 'Fouiller la galerie Guiraud.', type: reco, membres: ['ROBERT Emma', 'PETIT Félix'] });
    await P.creerEquipe(t, { titre: 'Recherche, équipe prête', type: reco, membres: ['DURAND Gaëlle', 'LEROY Hugo'] });
    await t.clic(t.bouton('Planning Opérationnel'));
    await t.cocher(p.locator('label:visible', { hasText: 'Mise à jour automatique du planning' }).locator('input'));
    // La topo (nommée d'après le fichier), points phone placés
    const dossierTopo = fs.mkdtempSync(path.join(os.tmpdir(), 'ssf-film-laby-'));
    const fichierTopo = path.join(dossierTopo, 'Mine de Fontvieille.jpg');
    fs.copyFileSync(PLAN, fichierTopo);
    await t.clic(t.bouton('🗺️ Topo'));
    await o.ajouter(fichierTopo, 'Mine de Fontvieille');
    for (const [l] of POINTS) await o.placer(l, 0, SUR_PLAN[l]);
    await t.clic(t.bouton(/Main Courante/));
    await p.evaluate(() => window.scrollTo(0, 0));

    // Fenêtres qui suivent l'enregistrement : membres revenus, mise à jour du planning
    const valider = async () => {
        for (let i = 0; i < 2; i++) {
            const b = p.locator('button:visible', { hasText: /✓ Valider \(/ });
            await b.first().waitFor({ timeout: 2500 }).catch(() => {});
            if (await b.count()) await t.clic(b); else break;
        }
    };
    const mc = async () => { await t.clic(t.bouton(/Main Courante/)); };
    const onglet = async () => { await t.clic(p.locator('[data-onglet-bouton-labyrinthe]')); };
    const equipe = async (nom) => t.saisir(t.champ('T1...'), nom);
    const enregistrer = async () => { await t.clic(t.bouton(/^✓ ENREGISTRER$/)); await valider(); };
    const valeurLigne = (sel, n) => p.locator(`${sel} option`, { hasText: `n° ${n} —` }).first().getAttribute('value');
    const ligneMC = (texte) => p.locator('tr:visible', { hasText: texte }).first();
    const capture = async (nom) => { if (process.env.FILM_RAPIDE) await t.decrire('14-' + nom).catch(() => {}); };
    await t.debutFilm();

    await t.chapitre('La méthode SSF 034');
    await t.dire('Dans une cavité ou une mine aux galeries multiples, on ne cherche pas une victime au hasard. La méthode SSF 034 organise la recherche en phases : recherche rapide, vérification du maillage, recherche approfondie, puis double vérification.',
        'Chaque équipe reçoit une zone. Au retour, le PC note ce qu\'elle a trouvé dans le tableau SSF 035. Rien n\'est oublié, et une zone n\'est jamais fouillée deux fois par les mêmes personnes.');
    await t.dire('Notre exemple : deux personnes ne sont pas ressorties de la mine de Fontvieille, à Citou, dans l\'Aude. Le plan est celui de Marie Guérard, Michel Noël et Christophe Bès, publié sous licence Creative Commons. Les victimes et les équipes sont fictives.');

    await t.chapitre('Cocher la case dans les infos du secours');
    await t.clic(t.bouton('✏️ Modifier'));
    const caseLaby = p.locator('[data-case-labyrinthe]');
    await t.viser(caseLaby);
    await t.dire('Le bouton « ✏️ Modifier » des infos du secours propose la case « Recherche en cavité labyrinthique ». Sans elle, rien ne change dans l\'application.');
    await t.cocher(caseLaby.locator('input[type="checkbox"]'));
    await t.saisir(caseLaby.locator('input[type="number"]'), '3000');
    await capture('case');
    await t.dire('On la coche. La phase en cours est la recherche rapide. On indique le fil disponible sur le site : trois mille mètres. L\'application dira combien il en reste.');
    await t.clic(t.bouton('Enregistrer les modifications'));
    await t.viser(p.locator('[data-badge-labyrinthe]'));
    await t.dire('Dans l\'en-tête, un badge rappelle la phase en cours. Un nouvel onglet apparaît : « 🧭 Recherche labyrinthe ».');

    await t.chapitre('Le départ d\'une équipe de recherche');
    await t.dire('Quatre équipes sont prêtes. La première part poser l\'axe principal : un fil sur le cheminement évident, de l\'entrée 1 jusqu\'à l\'éboulis de Paliopy.');
    await equipe('Équipe 1');
    await t.clic(t.etiquette('Départ PC'));
    const mission = p.locator('[data-mission-recherche]');
    await t.viser(mission);
    await capture('mission');
    await t.dire('Au « 🚀 Départ PC » d\'une équipe sous terre, un bloc violet s\'ouvre : la mission de recherche. Pour la première équipe, l\'application propose « Pose de l\'axe principal ».');
    await t.saisir(mission.locator('[data-zone-recherche]'), 'Axe principal, entrée 1 à Paliopy');
    await t.dire('On nomme la zone comme sur le plan et comme sur les étiquettes posées sous terre.');
    await enregistrer();
    await t.viser(ligneMC('Recherche n° 1'));
    await capture('mc-depart');
    await t.dire('La ligne de main courante du départ porte la mission : « Recherche numéro 1, pose de l\'axe principal », avec la zone.');
    await onglet();
    await t.viser(p.locator('[data-ligne-recherche="1"]'));
    await capture('onglet-1');
    await t.dire('Dans l\'onglet, la ligne numéro 1 du tableau SSF 035 est créée : l\'équipe, son chef, la consigne reprise de l\'ordre de mission, l\'heure de départ. Elle est « en cours ».');
    await t.viser(p.locator('[data-aides-labyrinthe]'));
    await t.dire('À droite, les aides au PC. La méthode demande cinq minutes entre deux départs : l\'application donne l\'heure du prochain départ possible.');

    await t.chapitre('Les zones suivantes');
    await mc();
    await t.avancer(6);
    await equipe('Équipe 2');
    await t.clic(t.etiquette('Départ PC'));
    await t.dire('Six minutes plus tard, l\'équipe 2 part en recherche rapide dans la galerie 51, qui s\'ouvre sur l\'axe. Le type proposé est maintenant « Recherche rapide ».');
    await t.choisir(mission.locator('[data-precedente-recherche]'), await valeurLigne('[data-precedente-recherche]', 1));
    await t.saisir(mission.locator('[data-zone-recherche]'), 'Galerie 51');
    await t.dire('« Reprend la zone de » relie cette recherche à la ligne d\'où elle part : ici, l\'axe principal. Le tableau garde ainsi le fil de la recherche.');
    await enregistrer();
    await t.avancer(5);
    await t.vite(async () => {
        await equipe('Équipe 3');
        await t.clic(t.etiquette('Départ PC'));
        await t.choisir(mission.locator('[data-precedente-recherche]'), await valeurLigne('[data-precedente-recherche]', 1));
        await t.saisir(mission.locator('[data-zone-recherche]'), 'Galerie Guiraud');
        await enregistrer();
    });
    await t.dire('Cinq minutes après, l\'équipe 3 part dans la galerie Guiraud.');

    await t.chapitre('Le retour au PC');
    await t.avancer(35);
    await equipe('Équipe 1');
    await t.clic(t.etiquette('Retour PC'));
    const resultat = p.locator('[data-resultat-recherche-mc]');
    await t.viser(resultat);
    await t.dire('L\'équipe 1 est revenue. Au « 🏠 Retour PC », l\'application demande le résultat de sa recherche : rien trouvé, non terminée, ou victime localisée.');
    await t.clic(resultat.locator('[data-resultat-recherche="rien"]'));
    await t.saisir(resultat.locator('[data-fil-recherche]'), '250');
    await capture('retour');
    await t.dire('Rien trouvé sur l\'axe. Elle a posé deux cent cinquante mètres de fil.');
    await enregistrer();
    await t.viser(ligneMC('RIEN TROUVÉ'));
    await t.dire('La main courante note le retour, le résultat et le fil posé. Les membres revenus redeviennent disponibles.');
    await t.avancer(8);
    await equipe('Équipe 3');
    await t.clic(t.etiquette('Retour PC'));
    await t.clic(resultat.locator('[data-resultat-recherche="nonTerminee"]'));
    await t.saisir(resultat.locator('[data-observations-recherche]'), 'Passage bas à droite non vu, trop étroit pour nous');
    await t.saisir(resultat.locator('[data-fil-recherche]'), '80');
    await t.dire('L\'équipe 3 revient sans avoir fini la galerie Guiraud : un passage bas n\'a pas été vu. « Non terminée » n\'est pas un échec : cela dit où retourner.');
    await enregistrer();

    await t.chapitre('Une victime annoncée par téléphone');
    await t.avancer(4);
    await equipe('Équipe 2');
    await t.saisir(t.champ('A, B...'), 'B');
    await t.saisir(t.champ('Description...'), 'Victime localisée au fond de la galerie 51, consciente, jambe coincée.');
    await t.dire('L\'équipe 2 appelle du point phone B : elle a trouvé une victime au fond de la galerie 51. Elle reste avec elle : il n\'y aura pas de retour au PC avant longtemps.');
    await enregistrer();
    await onglet();
    await t.clic(p.locator('[data-ligne-recherche="2"] button[title="Corriger cette ligne"]'));
    const formulaire = p.locator('[data-formulaire-recherche]');
    await t.clic(formulaire.locator('[data-resultat-recherche="victime"]'));
    await t.saisir(formulaire.locator('label', { hasText: 'Observations de l' }).locator('input'), 'Consciente, jambe coincée');
    await capture('victime');
    await t.dire('Dans l\'onglet, le crayon de la ligne 2 permet de noter le résultat tout de suite, sans heure de retour : l\'équipe est encore sous terre. Au retour, le résultat sera déjà rempli.');
    await t.clic(p.locator('[data-enregistrer-recherche]'));

    await t.chapitre('Le tableau SSF 035 et les aides');
    await t.viser(p.locator('[data-ligne-recherche="1"]'));
    await capture('tableau');
    await t.dire('Le tableau se lit ligne par ligne. La ligne 1 est traitée : rien trouvé. Elle indique les équipes parties de sa zone, la 2 et la 3. La ligne 3, non terminée, est en rouge. La ligne 2, en vert, a localisé la victime.');
    await t.viser(p.locator('[data-aides-labyrinthe]'));
    await t.dire('Les aides résument ce qui demande une action : la zone à réengager, la galerie Guiraud ; la victime localisée ; et le bilan, avec le fil posé et le fil qui reste.');
    await t.viser(p.locator('[data-imprimer-035]'));
    await t.dire('Le bouton « Imprimer la SSF 035 » donne le tableau sur papier, au format de l\'imprimé. À côté, les étiquettes 036 et 038 à poser sous terre : blanches en recherche rapide, jaunes en recherche approfondie.');

    await t.chapitre('La vérification par d\'autres sauveteurs');
    await t.choisir(p.locator('[data-phase-labyrinthe]'), '2');
    await t.viser(p.locator('[data-badge-labyrinthe]'));
    await t.dire('La seconde victime n\'est pas encore trouvée. Le PC passe en phase 2, vérification du maillage : le badge de l\'en-tête suit.');
    await t.vite(() => P.creerEquipe(t, { titre: 'Recherche, vérification', type: reco, membres: ['MARTIN Alice', 'BERNARD Bruno'] }));
    await t.dire('Une équipe 5 est formée avec Alice MARTIN et Bruno BERNARD, revenus de l\'axe.');
    await mc();
    await t.avancer(5);
    await equipe('Équipe 5');
    await t.clic(t.etiquette('Départ PC'));
    await t.choisir(mission.locator('[data-precedente-recherche]'), await valeurLigne('[data-precedente-recherche]', 1));
    await t.viser(p.locator('[data-alerte-verificateur]'));
    await capture('alerte');
    await t.dire('On veut lui faire vérifier l\'axe principal. L\'application prévient aussitôt : ces deux sauveteurs ont déjà fouillé cette zone. La méthode demande d\'autres yeux.',
        'Elle compare les personnes, pas les numéros d\'équipe : un sauveteur passé dans une autre équipe est reconnu.');
    await t.saisir(t.champ('T1...'), 'Équipe 4');
    await t.dire('C\'est donc l\'équipe 4, qui n\'est jamais descendue, qui part vérifier l\'axe. L\'alerte disparaît.');
    await enregistrer();

    await t.chapitre('Les zones sur la topo');
    await t.clic(t.bouton('🗺️ Topo'));
    const barre = p.locator('[data-barre-trace]');
    await t.viser(barre);
    await t.dire('Dans l\'onglet Topo, une barre violette, « Zones de recherche », permet de dessiner sur le plan la galerie parcourue par chaque équipe.');
    const tracer = async (n) => {
        await t.choisir(barre.locator('[data-ligne-a-tracer]'), await valeurLigne('[data-ligne-a-tracer]', n));
        await t.clic(barre.locator('[data-commencer-trace]'));
        for (const pt of TRACE[n]) await o.cliquerImage(0, pt);
        await t.clic(barre.locator('[data-terminer-trace]'));
    };
    await t.choisir(barre.locator('[data-ligne-a-tracer]'), await valeurLigne('[data-ligne-a-tracer]', 1));
    await t.clic(barre.locator('[data-commencer-trace]'));
    await t.dire('On choisit la ligne du tableau, puis « Tracer sur la topo ». On clique le long de la galerie, point après point.');
    await t.vite(async () => { for (const pt of TRACE[1]) await o.cliquerImage(0, pt); }, 0.35);
    await t.clic(barre.locator('[data-terminer-trace]'));
    await capture('trace-1');
    await t.dire('« Terminer » enregistre le trait. Il prend la couleur du résultat : bleu, rien trouvé. Le numéro de la ligne est au départ du trait.');
    await t.vite(async () => { await tracer(2); await tracer(3); }, 0.3);
    await capture('traces');
    await t.dire('La galerie 51 apparaît en vert, là où la victime a été localisée ; la galerie Guiraud en rouge, non terminée. Un trait est gris tant que l\'équipe est en recherche.',
        'La couleur change d\'elle-même quand le résultat est noté au retour de l\'équipe.');

    await t.chapitre('Partager avec les partenaires et la Cron');
    await mc();
    await t.clic(t.bouton('🤝 Extrait pour un partenaire'));
    await t.clic(p.locator('[data-fichier-partenaire]'));
    await p.waitForTimeout(2500);
    await t.vite(() => t.clic(p.locator('button[title="Fermer"]:visible').first()));
    // Le fichier enregistré, ouvert « chez le partenaire » par-dessus l'application (aperçu du film)
    const f = fs.readdirSync(t.telechargements).filter(n => n.endsWith('.html')).sort().pop();
    await p.evaluate((h) => {
        const cadre = document.createElement('div');
        cadre.id = 'film-apercu';
        cadre.style.cssText = 'position:fixed;inset:20px 50px;z-index:99999;background:#fff;box-shadow:0 0 0 9999px rgba(0,0,0,.5);border-radius:8px;overflow:hidden';
        const fr = document.createElement('iframe');
        fr.style.cssText = 'width:100%;height:100%;border:0';
        fr.srcdoc = h;
        cadre.appendChild(fr);
        document.body.appendChild(cadre);
    }, f ? fs.readFileSync(path.join(t.telechargements, f), 'utf8') : '<p>Fichier introuvable</p>');
    await t.rythme(1.5);
    await p.frameLocator('#film-apercu iframe').locator('h2.section', { hasText: 'Recherche en cavité' }).first()
        .evaluate(el => el.scrollIntoView({ behavior: 'smooth', block: 'start' })).catch(() => {});
    await t.rythme(1.5);
    await capture('partenaire');
    await t.dire('Le partenaire, pompiers ou gendarmerie, reçoit dans son extrait un résumé de la recherche sans aucun nom : la phase, la victime localisée, le bilan, et la liste des zones avec leur état.',
        'Les traits de la topo ne lui sont pas montrés.');
    await p.evaluate(() => { const c = document.getElementById('film-apercu'); if (c) c.remove(); });
    await t.clic(t.bouton('🧭 Copie pour la CRON'));
    await t.viser(p.locator('[data-recherche-cron]'));
    await capture('cron');
    await t.dire('La copie pour la Cron propose une case de plus, « Tableau SSF 035 », cochée d\'office : le tableau complet, avec les chefs d\'équipe, les observations et les zones reprises.');
    await t.vite(() => t.clic(p.locator('[data-copie-cron] button[title="Fermer"]')));
    await t.dire('Pour résumer : la case dans les infos du secours, la mission au départ, le résultat au retour, et le tableau SSF 035 se tient tout seul.');
});
