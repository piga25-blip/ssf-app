// ============================================
// VÉRIFICATION : fenêtre Équipes sur un petit écran ou avec un affichage agrandi
// ============================================
// Les boutons d'une équipe dépliée (imprimer, ajouter, scinder, fin de mission) restent
// entièrement dans le cadre de l'équipe, quelle que soit la largeur disponible.
// Utilisation : node tests/verif-equipes-etroit.js [dossier de captures]

process.env.FILM_RAPIDE = '1';
const path = require('path');
const { executer } = require('./film/tutoriels/outils');
const P = require('./film/tutoriels/preparation');

const captures = process.argv[2];
const controles = [];
const controler = (libelle, ok) => { controles.push(ok); console.log(`${ok ? '✅' : '❌'} ${libelle}`); };

executer('_verif-equipes-etroit', 'vérification', async (t) => {
    const p = t.page;
    await P.creerDossier(t);
    await P.remplirListe(t, 4);
    await P.arrivees(t, ['MARTIN Alice', 'BERNARD Bruno']);
    await P.creerEquipe(t, { titre: 'Reconnaissance pour estimation des moyens', membres: ['MARTIN Alice', 'BERNARD Bruno'] });
    await t.clic(t.bouton(/^👥 Équipes$/));
    const carte = p.locator('div.border-blue-300:visible').filter({ has: p.getByText('Équipe 1', { exact: true }) }).first();
    if (!(await carte.locator('button', { hasText: 'Fin de mission' }).isVisible())) await t.clic(carte.locator('div.cursor-pointer').first());

    for (const zoom of [1, 1.25, 1.5, 1.75, 2]) {
        await p.evaluate(z => { document.body.style.zoom = z; }, zoom);
        await p.waitForTimeout(300);
        const r = await carte.evaluate(c => {
            const cadre = c.getBoundingClientRect();
            const coupes = [...c.querySelectorAll('button')].filter(b => {
                const x = b.getBoundingClientRect();
                return x.right > cadre.right || x.left < cadre.left;
            }).map(b => b.innerText);
            return { coupes, nb: c.querySelectorAll('button').length, deborde: c.scrollWidth - c.clientWidth, largeur: c.clientWidth };
        });
        if (captures) await carte.screenshot({ path: path.join(captures, `equipe-${zoom * 100}.png`) });
        controler(`Affichage à ${zoom * 100} % (cadre de ${r.largeur} px) : aucun bouton coupé ${JSON.stringify(r)}`,
            r.nb >= 4 && r.coupes.length === 0 && r.deborde <= 0);
    }
    if (controles.some(ok => !ok)) throw new Error(`${controles.filter(ok => !ok).length} contrôle(s) en échec`);
});
