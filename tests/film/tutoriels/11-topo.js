// Film : suivre les équipes sur la topo — ajouter le plan et la coupe du gouffre du Soit, y placer
// les points phone (📍 puis clic), créer un point phone par double-clic, plan et coupe côte à côte,
// équipes au dernier point phone d'où elles ont appelé (couleur selon l'ancienneté de l'appel),
// fenêtre d'une équipe et d'un point phone, trajet, zoom ; une ligne de main courante fait
// avancer l'équipe sur la topo.
// Topos : tests/film/tutoriels/topo-soit-plan.png et topo-soit-coupe.png (topographie du Club
// Spéléo La Roche Saint-Hippolyte, non publiées dans le dépôt : voir .gitignore).
const { executer } = require('./outils');
const P = require('./preparation');
const { POINTS, SUR_PLAN, SUR_COUPE, fichiers, outilsTopo } = require('./topo-soit');
const { plan: PLAN, coupe: COUPE } = fichiers();

executer('11-topo', 'Suivre les équipes sur la topo', async (t) => {
    const p = t.page;
    await P.creerDossier(t, { cavite: 'Gouffre du Soit', commune: 'Montmahoux' });
    await P.remplirListe(t);
    await P.arrivees(t, ['MARTIN Alice', 'BERNARD Bruno', 'DUBOIS Chloé', 'THOMAS David', 'ROBERT Emma']);
    await P.pointsPhone(t, POINTS);
    await P.creerEquipe(t, { titre: 'Équipement jusqu\'au Bassin', membres: ['MARTIN Alice', 'BERNARD Bruno', 'DUBOIS Chloé'] });
    await P.creerEquipe(t, { titre: 'Purge du puits du Karcher', membres: ['THOMAS David', 'ROBERT Emma'] });
    await t.clic(t.bouton('Planning Opérationnel'));
    await t.cocher(p.locator('label:visible', { hasText: 'Mise à jour automatique du planning' }).locator('input'));
    await t.clic(t.bouton(/Main Courante/));

    const valider = async () => {
        const b = p.locator('button:visible', { hasText: /✓ Valider \(/ });
        await b.first().waitFor({ timeout: 4000 }).catch(() => {});
        if (await b.count()) await t.clic(b);
    };
    // Ligne de main courante : équipe, point phone, sens éventuel
    const appel = async (equipe, pp, sens = null) => {
        await t.vite(async () => {
            await t.clic(t.bouton(/Main Courante/));
            await t.saisir(t.champ('T1...'), equipe);
            if (pp) await t.saisir(t.champ('A, B...'), pp);
            if (sens) await t.clic(t.etiquette(sens));
            await t.clic(t.bouton(/^✓ ENREGISTRER$/));
            await valider();
        });
    };
    // Préparation : 8 h départ des deux équipes, 8 h 20 entrée sous terre, appels au point B
    await appel('Équipe 1', null, 'Départ PC');
    await appel('Équipe 2', null, 'Départ PC');
    await t.avancer(20);
    await appel('Équipe 1', 'A', 'Entre sous terre');
    await appel('Équipe 2', 'A', 'Entre sous terre');
    await t.avancer(30);
    await appel('Équipe 2', 'B');
    await t.avancer(65);
    await appel('Équipe 1', 'B');
    await t.avancer(20);

    const { vue, cadrer, cliquerImage, placer, pastille } = outilsTopo(t);
    const ongletTopo = async () => { await t.clic(t.bouton('🗺️ Topo')); await cadrer(); };
    await t.debutFilm();

    await t.chapitre('Le principe');
    await t.dire('Le gouffre du Soit, à Montmahoux. Deux équipes sont sous terre et appellent des points phone A à D. L\'onglet « 🗺️ Topo » montre où elles sont, sur le plan et sur la coupe de la cavité.',
        'Chaque équipe s\'affiche au dernier point phone d\'où elle a appelé : il suffit que la ligne de main courante indique l\'équipe et le point phone. Il n\'y a rien d\'autre à saisir.');
    await ongletTopo();
    await t.dire('Pour l\'instant, aucune topo pour ce secours. Seul le PC principal peut en ajouter, en image PNG ou JPG.',
        'Une topo en PDF doit d\'abord être enregistrée en image. Les autres postes du réseau voient les topos, sans pouvoir les modifier.');

    await t.chapitre('Ajouter le plan');
    await t.fichier(t.bouton('➕ Ajouter une topo'), p.locator('input[type="file"][accept="image/png,image/jpeg"]'), PLAN);
    await p.locator('[data-image-topo]').first().waitFor({ timeout: 20000 });
    await t.rythme(1.5);
    await t.dire('Le plan du gouffre s\'affiche. Il prend le nom du fichier, « Plan » ; le bouton ✏️ permet de le renommer.',
        'L\'image est enregistrée avec le secours, sur le PC principal.');
    await t.viser(p.locator('[data-pp-ligne="A"]').locator('..'));
    await t.dire('À droite, la liste des points phone du secours. Leur lettre est grisée tant qu\'ils ne sont pas placés sur la topo.');

    await t.chapitre('Placer les points phone');
    await t.dire('Pour placer le point A, l\'entrée : on clique sur 📍 à côté de A, puis sur la topo, à l\'endroit de l\'entrée.');
    await placer('A', 0, SUR_PLAN.A);
    await t.dire('Le point A apparaît en bleu, la couleur des entrées. Les deux équipes, entrées par là, ne s\'affichent pas encore : leur dernier appel vient du point B.');
    await placer('B', 0, SUR_PLAN.B);
    await t.viser(pastille('B', 'É1'));
    await t.dire('Le point B est placé, à la base du puits du Karcher : les équipes 1 et 2 apparaissent aussitôt à côté de lui, avec le temps écoulé depuis leur dernier appel.',
        'Sur le plan, le puits est vu d\'en haut : l\'entrée et sa base sont presque au même endroit. La coupe, plus loin, les sépare.');
    await t.vite(async () => {
        await placer('C', 0, SUR_PLAN.C);
        await placer('D', 0, SUR_PLAN.D);
    });
    await t.dire('C, le puits Julo, et D, le bassin, sont placés de la même façon. ✔ signale un point placé : un clic dessus permet de le déplacer ou de le retirer de la topo.');

    await t.chapitre('Créer un point phone sur la topo');
    await t.dire('Une équipe va installer un téléphone au terminus. On peut créer ce point phone directement sur la topo : double-clic à l\'endroit voulu.');
    await cliquerImage(0, SUR_PLAN.E, { double: true });
    await t.dire('Une petite fenêtre propose la première lettre libre, E. On donne un nom, on garde le type « Sous terre », puis « Créer et placer ».');
    await t.saisir(p.locator('input[placeholder="Nom (ex. : Base du P40)"]'), 'Terminus');
    await t.clic(t.bouton('✓ Créer et placer'));
    await t.viser(p.locator('[data-pp-topo="E"]'));
    await t.dire('Le point E est créé et placé. Il est aussi inscrit dans la liste des points phone du secours, comme s\'il avait été créé avec le bouton « Points Phone ».');

    await t.chapitre('Ajouter la coupe');
    await t.fichier(t.bouton('➕ Ajouter une topo'), p.locator('input[type="file"][accept="image/png,image/jpeg"]'), COUPE);
    await p.locator('button:visible', { hasText: /^Coupe$/ }).first().waitFor({ timeout: 20000 });
    await t.rythme(1.5);
    await t.dire('On ajoute de la même façon la coupe développée. Les points phone se placent sur chaque topo séparément.');
    await t.vite(async () => {
        for (const l of ['A', 'B', 'C', 'D', 'E']) await placer(l, 0, SUR_COUPE[l]);
    }, 0.35);
    await t.dire('Sur la coupe, les équipes 1 et 2 sont au point B, à 87 mètres de profondeur, en bas du puits du Karcher.');

    await t.chapitre('Plan et coupe côte à côte');
    await t.vite(() => t.clic(p.locator('button:visible', { hasText: /^Plan$/ })));
    await t.clic(t.bouton('◫ Côte à côte'));
    await t.dire('« Côte à côte » affiche les deux topos ensemble : le plan à gauche, la coupe à droite. Chacune a son zoom, et la liste en haut de chaque côté permet de changer de topo.',
        'Avec deux écrans, le bouton « 🖥️ Sur l\'autre écran » peut aussi mettre l\'onglet Topo en grand sur le deuxième écran.');

    await t.chapitre('Une équipe appelle : elle avance sur la topo');
    await t.avancer(10, '10 minutes plus tard, l\'équipe 1 appelle du puits Julo, point C. Le secrétaire écrit la ligne de main courante, comme d\'habitude.');
    await t.vite(async () => {
        await t.clic(t.bouton(/Main Courante/));
        await t.saisir(t.champ('T1...'), 'Équipe 1');
        await t.saisir(t.champ('A, B...'), 'C');
        await t.clic(t.bouton(/^✓ ENREGISTRER$/));
        await valider();
    });
    await ongletTopo();
    await t.viser(pastille('C', 'É1', 0));
    await t.viser(pastille('C', 'É1', 1));
    await t.dire('De retour dans l\'onglet Topo : l\'équipe 1 est passée au point C, sur le plan comme sur la coupe. L\'équipe 2 est restée au point B.');

    await t.chapitre('Les couleurs : depuis quand l\'équipe n\'a pas appelé');
    await t.viser(p.locator('text=Légende :').locator('..'));
    await t.dire('Le contour de chaque pastille indique l\'ancienneté du dernier appel : vert, moins d\'une heure ; orange, de 1 à 2 heures ; rouge, plus de 2 heures. Le temps est écrit dans la pastille.',
        'D\'un coup d\'œil, on voit l\'équipe qu\'il faudrait relancer ou dont l\'appel est en retard.');
    await t.avancer(40, '40 minutes passent sans appel de l\'équipe 2.');
    await t.viser(pastille('B', 'É2', 0));
    await t.dire('Son dernier appel date de plus de 2 heures : le contour de sa pastille passe au rouge. Le panneau « Équipes » à droite donne la même information.');

    await t.chapitre('La fenêtre d\'une équipe');
    await t.clic(pastille('C', 'É1', 0));
    await t.viser(p.locator('.fenetre-topo'));
    await t.dire('Un clic sur une équipe ouvre sa fenêtre : sa mission, son chef, ses membres, son dernier appel (point phone, heure, depuis combien de temps) et le texte de la ligne s\'il y en a un.');
    await t.clic(p.locator('.fenetre-topo button', { hasText: 'Afficher le trajet' }));
    await t.dire('« Afficher le trajet » dessine son parcours d\'un point phone à l\'autre, avec l\'heure de chaque appel, sur les deux topos. La fenêtre en donne aussi la liste.',
        'Utile pour savoir par où l\'équipe est passée, par exemple pour envoyer une équipe à sa rencontre.');
    await t.clic(p.locator('.fenetre-topo button', { hasText: 'Masquer le trajet' }));
    await t.vite(() => t.clic(p.locator('.fenetre-topo button[title="Fermer"]')));

    await t.chapitre('La fenêtre d\'un point phone');
    await t.clic(vue(1).locator('[data-pp-topo="B"]'));
    await t.viser(p.locator('.fenetre-topo'));
    await t.dire('Un clic sur un point phone donne son nom, son type, les équipes qui s\'y trouvent et les derniers messages venus de ce point.');
    await t.vite(() => t.clic(p.locator('.fenetre-topo button[title="Fermer"]')));

    await t.chapitre('Zoomer');
    await t.clic(vue(0).locator('button[title="Zoomer (ou molette)"]'));
    await t.clic(vue(0).locator('button[title="Zoomer (ou molette)"]'));
    await t.dire('Les boutons ➕ et ➖, ou la molette de la souris, zooment la topo. On la déplace en la faisant glisser avec la souris ; ⛶ revient à la topo entière.');
    await t.clic(vue(0).locator('button[title="Voir toute la topo"]'));
    await t.dire('Les topos et les positions des points phone sont enregistrées avec le secours. À la clôture, les équipes restent figées à l\'heure de clôture.');
});
