// Captures d'écran tirées d'un film de formation : le script du film est rejoué en mode rapide
// et la fenêtre est photographiée après chaque explication (t.dire), repères du tournage masqués.
// Sert à illustrer le mode d'emploi avec les fonctions filmées (topo, partenaires, CRON…).
// Utilisation : node tests/film/tutoriels/captures-films.js 11-topo 12-partenaires …
// Images : tests/film/sortie/captures-films/<film>-NN.png (+ index.txt : image → texte dit)
process.env.FILM_RAPIDE = '1';
const fs = require('fs');
const path = require('path');
const outils = require('./outils');

const DOSSIER = path.join(__dirname, '..', 'sortie', 'captures-films');
fs.mkdirSync(DOSSIER, { recursive: true });
const MASQUE = '#__film_curseur,#__film_messages,.__film_message,.__film_onde,#__film_balise,#__film_bandeau,#__film_explication{display:none!important}';

const films = process.argv.slice(2);
const suivant = () => {
    const id = films.shift();
    if (!id) return;
    const index = [];
    const original = outils.executer;
    outils.executer = (fid, titre, fn, options) => original(fid, titre, async (t) => {
        let n = 0;
        const dire = t.dire.bind(t);
        t.dire = async (texte, pourquoi) => {
            await dire(texte, pourquoi);
            if (t.enPreparation) return;
            const nom = `${id}-${String(++n).padStart(2, '0')}.png`;
            await t.page.addStyleTag({ content: MASQUE }).catch(() => {});
            await t.page.waitForTimeout(300);
            await t.page.screenshot({ path: path.join(DOSSIER, nom) }).catch(() => {});
            index.push(`${nom}\t${texte}`);
        };
        try { await fn(t); } finally {
            fs.writeFileSync(path.join(DOSSIER, `${id}-index.txt`), index.join('\n') + '\n', 'utf8');
            outils.executer = original;
            setTimeout(suivant, 3000);
        }
    }, options);
    require('./' + id);
};
suivant();
