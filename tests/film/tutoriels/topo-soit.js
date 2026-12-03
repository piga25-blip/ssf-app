// Gouffre du Soit (Montmahoux, 25) pour les films « topo » et « partenaires » : points phone,
// emplacements sur le plan et la coupe, fichiers des topos, ajout et placement (préparation).
// Topos : topo-soit-plan.png et topo-soit-coupe.png, topographie du Club Spéléo La Roche
// Saint-Hippolyte (juillet 2013), non publiées dans le dépôt (voir .gitignore).
const path = require('path');
const fs = require('fs');
const os = require('os');

const POINTS = [['A', 'Entrée', '🚪 Entrée cavité'], ['B', 'Base du puits du Karcher', '🕳️ Sous terre'],
    ['C', 'Puits Julo', '🕳️ Sous terre'], ['D', 'Bassin', '🕳️ Sous terre']];
// Emplacements sur les images (fractions de la largeur et de la hauteur) ; E = terminus
const SUR_PLAN = { A: [0.150, 0.838], B: [0.205, 0.862], C: [0.385, 0.712], D: [0.655, 0.372], E: [0.940, 0.214] };
const SUR_COUPE = { A: [0.058, 0.040], B: [0.116, 0.620], C: [0.311, 0.789], D: [0.663, 0.800], E: [0.972, 0.766] };

// Fichiers nommés « Plan » et « Coupe » : l'application prend le nom du fichier comme nom de la topo
const fichiers = () => {
    const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'ssf-film-topo-'));
    const plan = path.join(dossier, 'Plan.png'), coupe = path.join(dossier, 'Coupe.png');
    fs.copyFileSync(path.join(__dirname, 'topo-soit-plan.png'), plan);
    fs.copyFileSync(path.join(__dirname, 'topo-soit-coupe.png'), coupe);
    return { plan, coupe };
};

// Outils de l'onglet Topo pour un poste (t) : vue n (0 à gauche, 1 à droite), clic sur l'image
const outilsTopo = (t) => {
    const p = t.page;
    const vue = (n = 0) => p.locator('[data-vue-topo]').nth(n);
    // La zone Topo en haut de la fenêtre : la topo entière est visible (clics possibles partout)
    const cadrer = () => p.evaluate(() => { const z = document.querySelector('.zone-topo'); if (z) window.scrollBy(0, z.getBoundingClientRect().top - 8); });
    const cliquerImage = async (n, [fx, fy], { double = false } = {}) => {
        await cadrer();
        const b = await vue(n).locator('[data-image-topo]').boundingBox();
        const x = b.x + fx * b.width, y = b.y + fy * b.height;
        await p.evaluate(([x, y]) => window.__film && window.__film.curseur(x, y), [x, y]);
        await t.rythme(1.4 * t.cadence);
        await p.evaluate(([x, y]) => window.__film && window.__film.onde(x, y), [x, y]);
        if (double) await p.mouse.dblclick(x, y); else await p.mouse.click(x, y);
        await t.rythme(1.8 * t.cadence);
    };
    // Bouton 📍 du point phone pour la vue n, puis clic sur l'image
    const placer = async (lettre, n, ou) => {
        await t.clic(p.locator(`[data-pp-ligne="${lettre}"] [data-placer-topo]`).nth(n));
        await cliquerImage(n, ou);
    };
    const pastille = (lettre, equipe, n = 0) => vue(n).locator(`[data-pp-topo="${lettre}"] + div button`, { hasText: equipe });
    const ajouter = async (fichier, nom) => {
        await t.fichier(t.bouton('➕ Ajouter une topo'), p.locator('input[type="file"][accept="image/png,image/jpeg"]'), fichier);
        await p.locator('button:visible, strong', { hasText: new RegExp('^' + nom + '$') }).first().waitFor({ timeout: 20000 });
        await p.locator('[data-image-topo]').first().waitFor({ timeout: 20000 });
    };
    return { vue, cadrer, cliquerImage, placer, pastille, ajouter };
};

// Préparation (non filmée) : plan et coupe ajoutés, points A à D placés sur les deux, côte à côte
const preparerTopos = async (t) => {
    const p = t.page;
    const { plan, coupe } = fichiers();
    const o = outilsTopo(t);
    await t.clic(t.bouton('🗺️ Topo'));
    await o.ajouter(plan, 'Plan');
    for (const [l] of POINTS) await o.placer(l, 0, SUR_PLAN[l]);
    await o.ajouter(coupe, 'Coupe');
    for (const [l] of POINTS) await o.placer(l, 0, SUR_COUPE[l]);
    await t.clic(p.locator('button:visible', { hasText: /^Plan$/ }));
    await t.clic(t.bouton('◫ Côte à côte'));
};

module.exports = { POINTS, SUR_PLAN, SUR_COUPE, fichiers, outilsTopo, preparerTopos };
