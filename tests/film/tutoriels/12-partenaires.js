// Film : partager avec les partenaires (PC pompiers, gendarmerie…) — catégories transmises,
// exceptions ligne par ligne (🔒 / 📤), document papier ou fichier (main courante et topos au choix), poste partenaire en réseau avec son propre
// code (extrait seulement, en direct), onglet Topo partagé (équipes sans les noms, appels sans le
// texte), sécurité des codes (nouveaux codes à chaque nouveau dossier).
const { executer } = require('./outils');
const P = require('./preparation');
const { POINTS, preparerTopos, outilsTopo } = require('./topo-soit');

executer('12-partenaires', 'Partager avec les partenaires', async (t) => {
    const p = t.page;
    await P.creerDossier(t, { cavite: 'Gouffre du Soit', commune: 'Montmahoux' });
    await P.remplirListe(t);
    await P.arrivees(t, ['MARTIN Alice', 'BERNARD Bruno', 'DUBOIS Chloé', 'THOMAS David', 'ROBERT Emma']);
    await P.pointsPhone(t, POINTS);
    await P.creerEquipe(t, { titre: 'Évacuation de la victime', membres: ['MARTIN Alice', 'BERNARD Bruno', 'DUBOIS Chloé'] });
    await P.creerEquipe(t, { titre: 'Équipement du puits du Karcher', membres: ['THOMAS David', 'ROBERT Emma'] });
    await t.clic(t.bouton('Planning Opérationnel'));
    await t.cocher(p.locator('label:visible', { hasText: 'Mise à jour automatique du planning' }).locator('input'));
    await t.clic(t.bouton(/Main Courante/));

    const valider = async () => {
        const b = p.locator('button:visible', { hasText: /✓ Valider \(/ });
        await b.first().waitFor({ timeout: 4000 }).catch(() => {});
        if (await b.count()) await t.clic(b);
    };
    const categorie = () => p.locator('select:visible').filter({ has: p.locator('option[value="intendance"]') }).first();
    const exception = () => p.locator('select[title^="Transmission de cette ligne"]');
    // Ligne de main courante : texte et catégorie (ou équipe et point phone)
    const ligne = async ({ texte, cat, equipe, pp, sens, transmission }) => {
        await t.clic(t.bouton(/Main Courante/));
        if (equipe) await t.saisir(t.champ('T1...'), equipe);
        if (pp) await t.saisir(t.champ('A, B...'), pp);
        if (sens) await t.clic(t.etiquette(sens));
        if (texte) await t.saisir(t.champ('Description...'), texte);
        if (cat) await t.choisir(categorie(), cat);
        if (transmission) await t.choisir(exception(), transmission);
        await t.clic(t.bouton(/^✓ ENREGISTRER$/));
        await valider();
    };
    await ligne({ equipe: 'Équipe 1', sens: 'Départ PC' });
    await ligne({ equipe: 'Équipe 2', sens: 'Départ PC' });
    await ligne({ equipe: 'Équipe 1', pp: 'A', sens: 'Entre sous terre' });
    await ligne({ equipe: 'Équipe 2', pp: 'A', sens: 'Entre sous terre' });
    await ligne({ texte: 'Victime localisée au puits Julo, consciente, douleur à la jambe droite.', cat: 'secours' });
    await ligne({ texte: 'Repas chauds commandés pour 12 h 30 à la salle des fêtes.', cat: 'intendance' });
    await ligne({ equipe: 'Équipe 1', pp: 'B' });
    await ligne({ equipe: 'Équipe 2', pp: 'B', texte: 'Purge du puits terminée, deux blocs instables signalés.' });
    await preparerTopos(t);
    await t.clic(t.bouton(/Main Courante/));
    const extrait = () => t.bouton('🤝 Extrait pour un partenaire');
    const fermerFenetre = () => t.vite(() => t.clic(p.locator('button[title="Fermer"]:visible').last()));
    const voirLigne = async (texte, explication, pourquoi) => {
        const l = p.locator('tbody tr:visible', { hasText: texte }).first();
        await l.scrollIntoViewIfNeeded();
        await t.viser(l);
        await t.dire(explication, pourquoi);
        await p.evaluate(() => window.scrollTo(0, 0));
    };
    const capture = async (poste, nom) => { if (process.env.FILM_RAPIDE) await poste.decrire('12-' + nom).catch(() => {}); };
    await t.debutFilm();

    await t.chapitre('Le principe');
    await t.dire('Pendant un secours, d\'autres services ont besoin de suivre ce qui se passe : PC des pompiers, gendarmerie, préfecture. L\'application leur transmet une partie seulement de la main courante.',
        'La main courante contient des informations qui ne regardent que le SSF : noms, état de santé, intendance. Le PC principal choisit ce qui part, et rien d\'autre ne sort.');
    await t.dire('Deux façons de transmettre : un document à remettre ou à envoyer, et, en mode réseau, un poste partenaire qui reçoit les lignes en direct.');

    await t.chapitre('Choisir les catégories transmises');
    await t.clic(extrait());
    await t.viser(p.locator('text=Catégories transmises').locator('..'));
    await t.dire('La fenêtre « 🤝 Extrait pour un partenaire » s\'ouvre. On coche les catégories transmises. Par défaut : Secours, Logistique, Progression et Incident.',
        'Le choix se fait par catégorie : pas besoin de trier les lignes une à une pendant le secours.');
    await t.viser(p.locator('.bg-gray-100.rounded.p-3').filter({ hasText: 'transmise' }));
    await t.dire('Le nombre de lignes transmises est affiché. Ici, la ligne d\'intendance, les repas, n\'est pas transmise.');
    await t.viser(p.locator('text=Ni le secrétaire').first());
    await t.dire('Pour chaque ligne transmise : numéro, heure, catégorie, texte, point phone et équipe. Jamais le secrétaire, la personne concernée, les pièces jointes ni les rappels.');
    await fermerFenetre();

    await t.chapitre('Une exception : ne pas transmettre une ligne');
    await t.dire('Le médecin donne le nom de la victime. C\'est une ligne « Secours », donc transmise… sauf si on le refuse pour cette ligne.');
    await t.vite(() => t.saisir(t.champ('Description...'), 'Identité de la victime : Paul LAMBERT, 34 ans, du club de Besançon.'));
    await t.choisir(categorie(), 'secours');
    await t.choisir(exception(), 'non');
    await t.viser(exception());
    await t.dire('Sous la catégorie, la liste « 🤝 Partenaires » indique si la ligne partira. On choisit « 🔒 Ne pas transmettre ».',
        'Ce choix est hors de la saisie habituelle au clavier : il ne gêne pas le secrétaire qui tape vite.');
    await t.clic(t.bouton(/^✓ ENREGISTRER$/));
    await voirLigne('Identité de la victime', 'Dans le tableau, la ligne porte la mention « 🔒 non transmise ».');

    await t.chapitre('Une exception : transmettre une ligne');
    await t.dire('À l\'inverse, l\'arrivée du véhicule des pompiers est une ligne « Personnel », non transmise. Elle intéresse pourtant le PC pompiers : « 📤 Transmettre ».');
    await t.vite(() => t.saisir(t.champ('Description...'), 'Arrivée du véhicule de secours des pompiers au parking de la cavité.'));
    await t.choisir(categorie(), 'personnel');
    await t.choisir(exception(), 'oui');
    await t.clic(t.bouton(/^✓ ENREGISTRER$/));
    await voirLigne('Arrivée du véhicule', 'La ligne porte la mention « 📤 transmise ».');
    await capture(t, 'pc-exceptions');

    await t.chapitre('Le document à remettre');
    await t.clic(extrait());
    await t.viser(p.locator('.bg-gray-100.rounded.p-3').filter({ hasText: 'transmise' }));
    await t.dire('Le compte tient compte des exceptions : une ligne 🔒 retenue, une ligne 📤 ajoutée.');
    await t.saisir(t.champ('Transmis à : ex. PC pompiers'), 'PC pompiers SDIS 25');
    await t.viser(p.locator('[data-choix-document]'));
    await t.dire('Sous « Document à remettre ou envoyer », on choisit le contenu : la main courante abrégée, cochée, et chaque topo du secours.',
        'Une topo imprimée aide beaucoup le PC pompiers ou la préfecture à situer les équipes.');
    await t.cocher(p.locator('[data-topo-document]').first());
    // La version papier s'ouvre d'habitude dans une nouvelle fenêtre : pour le film, elle est affichée par-dessus l'application
    await p.evaluate(() => {
        window.open = () => {
            let html = '';
            const cadre = document.createElement('div');
            cadre.id = 'film-apercu';
            cadre.style.cssText = 'position:fixed;inset:30px 60px;z-index:99999;background:#fff;box-shadow:0 0 0 9999px rgba(0,0,0,.45);border-radius:8px;overflow:hidden';
            return { document: { open: () => { html = ''; }, write: (s) => { html += s; }, close: () => {
                const f = document.createElement('iframe'); f.style.cssText = 'width:100%;height:100%;border:0'; f.srcdoc = html;
                cadre.appendChild(f); document.body.appendChild(cadre);
            } }, focus: () => {} };
        };
    });
    await t.clic(t.bouton(/^🖨️ Imprimer$/));
    await p.locator('#film-apercu iframe').waitFor({ timeout: 20000 }).catch(() => {});
    await p.waitForTimeout(1500);
    await capture(t, 'document');
    await t.dire('« Imprimer » met en page le document : le secours, le destinataire, puis les lignes transmises.',
        'La ligne avec le nom de la victime n\'y est pas ; celle de l\'arrivée des pompiers y est. Les repas non plus ne sont pas transmis.');
    const apercu = p.frameLocator('#film-apercu iframe');
    await apercu.locator('h2.section', { hasText: 'Topo' }).first().evaluate(el => el.scrollIntoView({ behavior: 'smooth', block: 'start' })).catch(() => {});
    await t.rythme(1.5);
    await apercu.locator('.topo-cadre .eqs').first().evaluate(el => el.scrollIntoView({ behavior: 'smooth', block: 'center' })).catch(() => {});
    await t.rythme(1.5);
    await capture(t, 'document-topo');
    await t.dire('Puis la topo, sur sa propre page : les points phone et les équipes à leur dernier appel, avec l\'heure. Jamais les noms des sauveteurs.');
    await p.evaluate(() => { const c = document.getElementById('film-apercu'); if (c) c.remove(); });
    await t.clic(p.locator('[data-fichier-partenaire]'));
    await p.locator('text=/Fichier « Extrait_SSF_/').waitFor({ timeout: 20000 }).catch(() => {});
    await t.viser(p.locator('text=/Fichier « Extrait_SSF_/'));
    await capture(t, 'fichier');
    await t.dire('« 💾 Fichier à envoyer » enregistre le même document dans un seul fichier, à joindre à un courriel ou à un message. Il s\'ouvre sur tout ordinateur ou téléphone, sans Internet.',
        'Pour un PDF, on imprime avec l\'imprimante « Enregistrer au format PDF ».');
    await fermerFenetre();

    await t.chapitre('Le poste partenaire en réseau');
    await t.clic(t.bouton('🌐 Mode réseau'));
    await t.clic(t.bouton('Activer le mode réseau'));
    await p.waitForTimeout(1500);
    const adresse = await p.locator('span.font-mono.text-xl').first().innerText();
    const codeP = await p.locator('span.font-mono.text-2xl').nth(1).innerText();
    const cadrePartenaire = p.locator('text=Postes partenaires').locator('..');
    await cadrePartenaire.scrollIntoViewIfNeeded();
    await t.viser(cadrePartenaire);
    await t.dire(`Le mode réseau activé, la fenêtre affiche en rouge un code à part : le code partenaire (${codeP}), avec sa propre adresse et son code QR « Partenaire ».`,
        'Le code de session des postes SSF n\'est jamais donné au partenaire : avec le code partenaire, on ne voit que l\'extrait, jamais l\'application.');
    await t.dire('Au PC pompiers, on ouvre cette adresse dans le navigateur (ou on photographie le code QR). La page demande le code partenaire.');
    const pomp = await t.ouvrirPoste(adresse + '/partenaire.html', { largeur: 900, hauteur: 1000, nom: 'PC pompiers', pret: () => document.readyState === 'complete' });
    await pomp.rythme(1.5);
    await pomp.saisir(pomp.page.locator('#saisie-code'), codeP);
    await pomp.clic(pomp.page.locator('#valider-code'));
    await pomp.page.locator('#document').waitFor({ timeout: 15000 }).catch(() => {});
    await pomp.rythme(1.5);
    await pomp.viser(pomp.page.locator('#document'));
    await capture(pomp, 'pomp-mc');
    await t.dire('Le PC pompiers voit la main courante abrégée : seulement les lignes transmises, sans secrétaire. Il ne peut rien modifier.');
    const listePostes = p.locator('text=/Postes connectés/').first();
    await listePostes.scrollIntoViewIfNeeded();
    await t.viser(p.locator('span[title^="Connecté avec le code partenaire"]').first());
    await capture(t, 'pc-postes');
    await t.dire('Sur le PC principal, le poste apparaît dans les postes connectés avec la mention « 🤝 Partenaire ».');
    await t.vite(() => t.clic(t.bouton(/^Fermer$/, { dernier: true })));

    await t.chapitre('Les lignes arrivent en direct');
    await t.dire('L\'équipe 1 appelle du puits Julo, point C. Le secrétaire écrit la ligne, comme d\'habitude.');
    await t.vite(() => ligne({ equipe: 'Équipe 1', pp: 'C' }));
    await pomp.rythme(1.5);
    await pomp.viser(pomp.page.locator('#document tr', { hasText: /C — Puits Julo/ }).first());
    await capture(pomp, 'pomp-direct');
    await t.dire('La ligne arrive aussitôt chez les pompiers. Si le PC principal décoche une catégorie, ses lignes disparaissent de leur écran.');

    await t.chapitre('Partager l\'onglet Topo');
    await t.clic(extrait());
    await t.viser(p.locator('label.partage-topo'));
    await t.dire('Dans « 🤝 Extrait pour un partenaire », une case permet aussi de partager l\'onglet Topo. Elle n\'est pas cochée au départ.');
    await t.cocher(p.locator('label.partage-topo input[type="checkbox"]'));
    await fermerFenetre();
    await pomp.rythme(1.5);
    await pomp.viser(pomp.page.locator('#onglets'));
    await t.dire('Chez les pompiers, deux onglets apparaissent : « 📋 Main courante abrégée » et « 🗺️ Topo ».');
    await pomp.clic(pomp.page.locator('#onglet-topo'));
    await pomp.page.locator('[data-image-topo]').first().waitFor({ timeout: 15000 }).catch(() => {});
    const o = outilsTopo(pomp);
    await o.cadrer();
    await pomp.rythme(1.5);
    await t.dire('Ils voient le plan et la coupe du gouffre, les points phone, et les équipes à leur dernier point phone, comme au PC principal. Ils ne peuvent rien modifier.');
    await capture(pomp, 'pomp-topo');
    await pomp.clic(o.pastille('C', 'É1'));
    await pomp.viser(pomp.page.locator('.fenetre-topo'));
    await capture(pomp, 'pomp-equipe');
    await t.dire('Un clic sur l\'équipe 1 : sa mission et son nombre de membres, mais pas leurs noms. Pour le dernier appel : le point phone et l\'heure, jamais le texte du message.',
        'Les noms des sauveteurs et le contenu des messages restent au SSF, même pour une ligne transmise dans la main courante abrégée.');
    await pomp.vite(() => pomp.clic(pomp.page.locator('.fenetre-topo button[title="Fermer"]')));

    await t.chapitre('Les codes');
    await t.dire('Le bouton « Changer le code partenaire », dans « 🌐 Mode réseau », déconnecte tous les postes partenaires : ils devront saisir le nouveau code.');
    await t.dire('Et à chaque nouveau dossier, l\'application donne de nouveaux codes, de session et partenaire : un appareil qui a servi à un secours précédent n\'a plus accès au suivant.',
        'Un appareil qui a eu le code de session garde l\'accès complet tant que le code ne change pas : ne pas le laisser au partenaire.');
}, { debut: 'reel' });
