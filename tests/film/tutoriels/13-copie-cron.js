// Film : envoyer une copie du secours à la CRON (conseillers techniques nationaux du SSF) — document
// interne : demande de renforts à cocher, effectifs, équipes et membres, main courante, topos ; fichier
// .html autonome ouvert chez le destinataire ; envoi depuis un smartphone relié au réseau du PC ;
// différence avec l'extrait partenaire. Dans les textes lus, « Cron » (et non « CRON », épelé par la voix).
const fs = require('fs');
const path = require('path');
const { executer } = require('./outils');
const P = require('./preparation');
const { POINTS, SUR_PLAN, SUR_COUPE, preparerTopos, outilsTopo } = require('./topo-soit');

executer('13-copie-cron', 'Envoyer une copie à la CRON', async (t) => {
    const p = t.page;
    await P.creerDossier(t, { cavite: 'Gouffre du Soit', commune: 'Montmahoux' });
    await P.remplirListe(t);
    await P.arrivees(t, ['MARTIN Alice', 'BERNARD Bruno', 'DUBOIS Chloé', 'THOMAS David', 'ROBERT Emma', 'PETIT Félix']);
    await P.pointsPhone(t, POINTS);
    await P.creerEquipe(t, { titre: 'Évacuation de la victime', membres: ['MARTIN Alice', 'BERNARD Bruno', 'DUBOIS Chloé'] });
    await P.creerEquipe(t, { titre: 'Équipement du puits du Karcher', membres: ['THOMAS David', 'ROBERT Emma'] });
    await t.clic(t.bouton('Planning Opérationnel'));
    await t.cocher(p.locator('label:visible', { hasText: 'Mise à jour automatique du planning' }).locator('input'));

    const valider = async () => {
        const b = p.locator('button:visible', { hasText: /✓ Valider \(/ });
        await b.first().waitFor({ timeout: 4000 }).catch(() => {});
        if (await b.count()) await t.clic(b);
    };
    const categorie = () => p.locator('select:visible').filter({ has: p.locator('option[value="intendance"]') }).first();
    const ligne = async ({ texte, cat, equipe, pp, sens }) => {
        await t.clic(t.bouton(/Main Courante/));
        if (equipe) await t.saisir(t.champ('T1...'), equipe);
        if (pp) await t.saisir(t.champ('A, B...'), pp);
        if (sens) await t.clic(t.etiquette(sens));
        if (texte) await t.saisir(t.champ('Description...'), texte);
        if (cat) await t.choisir(categorie(), cat);
        await t.clic(t.bouton(/^✓ ENREGISTRER$/));
        await valider();
    };
    await ligne({ equipe: 'Équipe 1', sens: 'Départ PC' });
    await ligne({ equipe: 'Équipe 2', sens: 'Départ PC' });
    await ligne({ equipe: 'Équipe 1', pp: 'A', sens: 'Entre sous terre' });
    await ligne({ equipe: 'Équipe 2', pp: 'A', sens: 'Entre sous terre' });
    await ligne({ texte: 'Victime localisée au puits Julo, consciente, douleur à la jambe droite.', cat: 'secours' });
    await ligne({ texte: 'Repas chauds commandés pour 12 h 30 à la salle des fêtes.', cat: 'intendance' });
    await ligne({ equipe: 'Équipe 2', pp: 'B', texte: 'Purge du puits terminée, deux blocs instables signalés.' });
    await ligne({ equipe: 'Équipe 1', pp: 'C' });
    await preparerTopos(t);
    // La victime sur le plan (au puits Julo), placée aussi sur la coupe
    const o = outilsTopo(t);
    await o.cliquerImage(0, [SUR_PLAN.C[0] - 0.05, SUR_PLAN.C[1] + 0.03], { double: true });
    const fiche = p.locator('.fiche-creation-pp');
    // (préparation non filmée : clics directs, la fiche se recale pendant l'affichage)
    await fiche.locator('button', { hasText: 'Repère' }).click({ force: true });
    await fiche.locator('input').fill('Au pied du puits Julo');
    await fiche.locator('button', { hasText: 'Poser le repère' }).click({ force: true });
    await p.waitForTimeout(800);
    await t.clic(p.locator('[data-panneau-reperes] [data-placer-repere]').nth(1));
    await o.cliquerImage(1, [SUR_COUPE.C[0] - 0.04, SUR_COUPE.C[1] + 0.06]);
    await t.clic(t.bouton(/Main Courante/));
    await p.evaluate(() => window.scrollTo(0, 0));

    // Le fichier enregistré, ouvert « chez le destinataire » par-dessus l'application (aperçu du film)
    const dernierFichier = () => {
        const f = fs.readdirSync(t.telechargements).filter(n => n.endsWith('.html')).sort().pop();
        return f ? fs.readFileSync(path.join(t.telechargements, f), 'utf8') : '';
    };
    const ouvrirApercu = async (html) => {
        await p.evaluate((h) => {
            const cadre = document.createElement('div');
            cadre.id = 'film-apercu';
            cadre.style.cssText = 'position:fixed;inset:20px 50px;z-index:99999;background:#fff;box-shadow:0 0 0 9999px rgba(0,0,0,.5);border-radius:8px;overflow:hidden';
            const f = document.createElement('iframe');
            f.style.cssText = 'width:100%;height:100%;border:0';
            f.srcdoc = h;
            cadre.appendChild(f);
            document.body.appendChild(cadre);
        }, html);
        await p.waitForTimeout(1500);
    };
    const apercu = () => p.frameLocator('#film-apercu iframe');
    const allerA = async (texte) => {
        const h = apercu().locator('h2.section', { hasText: texte }).first();
        await h.evaluate(el => el.scrollIntoView({ behavior: 'smooth', block: 'start' })).catch(() => {});
        await t.rythme(1.5);
    };
    const fermerApercu = () => p.evaluate(() => { const c = document.getElementById('film-apercu'); if (c) c.remove(); });
    const fenetre = () => p.locator('[data-copie-cron]');
    // Nombre de renforts : on tape par-dessus la valeur (vider le champ ramènerait le nombre à 0 et le ferait disparaître)
    const nombre = async (poste, locator, valeur) => {
        const pt = await poste.viser(locator);
        await poste.onde(pt);
        await locator.first().click();
        await locator.first().press('Control+a');
        await locator.first().pressSequentially(valeur, { delay: 120 });
        await poste.rythme(1.2);
    };
    const capture = async (poste, nom) => { if (process.env.FILM_RAPIDE) await poste.decrire('13-' + nom).catch(() => {}); };
    await t.debutFilm();

    await t.chapitre('Le principe');
    await t.dire('La Cron, ce sont les conseillers techniques nationaux du SSF. Ils peuvent nous octroyer des renforts : plongeurs, équipes d\'évacuation, relève… Pour décider, ils ont besoin des bonnes informations.',
        'Ils ne sont pas sur le site : ils ne sont pas reliés au réseau du PC. On leur envoie donc une copie de la situation, à un moment donné.');
    await t.dire('Cette copie est un document interne au SSF : contrairement à l\'extrait pour les partenaires, elle contient les noms des sauveteurs, leurs fonctions et toute la main courante.');

    await t.chapitre('Ouvrir la copie pour la Cron');
    await t.clic(t.bouton('🧭 Copie pour la CRON'));
    await capture(t, 'fenetre');
    await t.viser(fenetre().locator('p').first());
    await t.dire('Le bouton « 🧭 Copie pour la Cron », dans la main courante, ouvre la fenêtre. Elle rappelle que le document porte la mention « Document interne SSF, ne pas diffuser ».',
        'Pour les pompiers ou la préfecture, on utilise l\'autre bouton, « 🤝 Extrait pour un partenaire », qui ne donne jamais les noms.');

    await t.chapitre('La demande de renforts');
    await t.dire('En haut, la demande de renforts : une liste à cocher, avec le nombre pour chaque besoin.');
    await t.cocher(fenetre().locator('[data-renfort="plongeur"]'));
    await nombre(t, fenetre().locator('[data-quantite-renfort="plongeur"]'), '2');
    await t.dire('On coche « Plongeur » : une case de nombre apparaît. On demande deux plongeurs.');
    await t.vite(async () => {
        await t.cocher(fenetre().locator('[data-renfort="asv"]'));
        await t.cocher(fenetre().locator('[data-renfort="releve"]'));
    });
    await t.dire('Puis une assistance victime et une équipe de relève, une de chaque.');
    await t.saisir(fenetre().locator('input[placeholder^="Délai souhaité"]'), 'sur site avant 22 h');
    await t.saisir(fenetre().locator('textarea'), 'Siphon du bassin à franchir. Hébergement prévu à la salle des fêtes.');
    await t.dire('On précise le délai souhaité et ce qui aide la Cron à décider : ici, le siphon à franchir et l\'hébergement.');
    await capture(t, 'renforts');

    await t.chapitre('Choisir le contenu');
    const contenu = fenetre().locator('text=Contenu de la copie').locator('..');
    await contenu.scrollIntoViewIfNeeded();
    await t.viser(contenu);
    await t.dire('Ensuite, le contenu. Tout est coché au départ : les effectifs, les équipes avec leurs membres, la main courante et les topos.',
        'Les effectifs reprennent l\'activité du moment au planning, le département et les fonctions de chaque sauveteur.');
    await t.clic(fenetre().locator('label', { hasText: 'Intendance' }));
    await t.dire('Dans la main courante, on peut retirer des catégories. Ici, on décoche « Intendance » : les repas n\'intéressent pas la Cron.');
    await capture(t, 'contenu');

    await t.chapitre('Le fichier à envoyer');
    await t.saisir(fenetre().locator('input[placeholder^="Transmis à"]'), 'Cron, conseiller technique de permanence');
    await t.clic(fenetre().locator('[data-fichier-cron]'));
    await fenetre().locator('text=/Fichier « Copie_CRON_/').waitFor({ timeout: 20000 }).catch(() => {});
    await t.viser(fenetre().locator('text=/Fichier « Copie_CRON_/'));
    await capture(t, 'fichier');
    await t.dire('« 💾 Fichier à envoyer » enregistre un seul fichier, qui porte le nom de la cavité, la date et l\'heure. On le joint à un courriel ou à un message WhatsApp.',
        'Les images des topos sont incluses et réduites : le fichier reste léger, même sur une liaison téléphonique faible.');
    await t.dire('« 🖨️ Imprimer » donne le même document sur papier.');
    await t.vite(() => t.clic(fenetre().locator('button[title="Fermer"]')));

    await t.chapitre('Chez le destinataire');
    await ouvrirApercu(dernierFichier());
    await capture(t, 'apercu-haut');
    await t.dire('Le conseiller technique ouvre le fichier reçu : il s\'affiche dans son navigateur, sur un ordinateur ou un téléphone, sans rien installer et sans Internet.',
        'C\'est une photographie de la situation à l\'heure indiquée en tête : elle ne se met pas à jour. On renvoie une copie à chaque point de situation.');
    await t.dire('En tête : le secours, l\'heure de la situation, la durée depuis la première ligne, et la mention « Document interne SSF, ne pas diffuser ». Juste en dessous, la demande de renforts, encadrée en rouge.');
    await allerA('Effectifs');
    await capture(t, 'apercu-effectifs');
    await t.dire('Les effectifs : sauveteurs sur site, activité du moment, répartition par département, puis la liste des sauveteurs avec leurs fonctions et leur équipe.');
    await allerA('Équipes en cours');
    await t.dire('Les équipes en cours : mission, membres avec le chef en premier, et le dernier appel, avec le point phone et depuis combien de temps.');
    await allerA('Main courante');
    await capture(t, 'apercu-mc');
    await t.dire('La main courante des catégories choisies, la plus récente en haut, avec le secrétaire. La ligne des repas n\'y est pas.');
    await allerA('Topo : Plan');
    await apercu().locator('.topo-cadre .etq', { hasText: 'Au pied du puits Julo' }).first()
        .evaluate(el => el.scrollIntoView({ behavior: 'smooth', block: 'center' })).catch(() => {});
    await t.rythme(1.5);
    await capture(t, 'apercu-topo');
    await t.dire('Enfin, chaque topo, sur sa propre page à l\'impression : les points phone, les équipes à leur dernier appel avec l\'heure, et la victime avec la précision donnée au PC.');
    await fermerApercu();

    await t.chapitre('Envoyer depuis un smartphone');
    await t.dire('Souvent, sur le terrain, le PC n\'a pas Internet. Seul un téléphone capte : on envoie la copie depuis ce téléphone.');
    await t.clic(t.bouton('🌐 Mode réseau'));
    await t.clic(t.bouton('Activer le mode réseau'));
    await p.waitForTimeout(1500);
    const adresse = await p.locator('span.font-mono.text-xl').first().innerText();
    const code = await p.locator('span.font-mono.text-2xl').first().innerText();
    await t.viser(p.locator('span.font-mono.text-2xl').first());
    await t.dire(`Le smartphone se connecte au réseau du PC comme une tablette, avec le code de session (${code}), ou en photographiant le code QR.`,
        'Le code partenaire ne suffit pas : avec lui, on n\'a jamais accès à la copie pour la Cron.');
    await t.vite(() => t.clic(t.bouton(/^Fermer$/, { dernier: true })));
    const tel = await t.ouvrirPoste(adresse + '/', { largeur: 430, hauteur: 900, nom: 'Smartphone' });
    await tel.rythme(1);
    await tel.saisir(tel.page.locator('input[placeholder="000000"]'), code);
    await tel.clic(tel.page.locator('button:visible', { hasText: /Se connecter|Valider/ }).first());
    await tel.page.locator('button:visible', { hasText: '🧭 Copie pour la CRON' }).first().waitFor({ timeout: 20000 }).catch(() => {});
    await tel.clic(tel.page.locator('button:visible', { hasText: '🧭 Copie pour la CRON' }));
    await capture(tel, 'tel-fenetre');
    await t.dire('Sur le smartphone, dans la main courante, le même bouton « 🧭 Copie pour la Cron ». On coche les renforts, puis « 💾 Fichier à envoyer ».');
    await tel.vite(async () => {
        await tel.cocher(tel.page.locator('[data-renfort="plongeur"]'));
        await nombre(tel, tel.page.locator('[data-quantite-renfort="plongeur"]'), '2');
    });
    await tel.clic(tel.page.locator('[data-fichier-cron]'));
    await tel.page.locator('text=/Fichier « Copie_CRON_/').waitFor({ timeout: 20000 }).catch(() => {});
    await tel.viser(tel.page.locator('text=/Fichier « Copie_CRON_/'));
    await capture(tel, 'tel-fichier');
    await t.dire('Le fichier est dans les téléchargements du téléphone. On le partage par WhatsApp, par courriel ou par SMS, avec la liaison téléphonique.');

    await t.chapitre('Cron ou partenaire ?');
    await t.dire('Pour résumer : « 🤝 Extrait pour un partenaire », sans les noms, pour les pompiers, la gendarmerie ou la préfecture. « 🧭 Copie pour la Cron », document interne, pour les conseillers techniques du SSF.',
        'Un poste partenaire, connecté avec le code partenaire, n\'a pas le bouton de la copie pour la Cron.');
}, { debut: 'reel' });
