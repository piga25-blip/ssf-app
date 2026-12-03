// ============================================
// VÉRIFICATION : nouveaux codes de session et partenaire à chaque nouveau dossier (demande du 03/12/2026)
// ============================================
// Un appareil qui a eu le code de session le garde et se reconnecte seul : pendant le secours, c'est
// voulu ; au secours suivant, il ne doit plus avoir accès.
// 1. Ouverture d'un nouveau dossier : nouveaux codes, les autres postes (réseau, partenaire) déconnectés,
//    l'ancien code refusé, le nouveau accepté.
// 2. Réouverture d'un dossier existant, ou dossier vide du démarrage (« secours-courant ») : codes inchangés.
// Utilisation : node tests/verif-codes-nouveau-dossier.js

const path = require('path');
const fs = require('fs');
const os = require('os');
const WebSocket = require('ws');
const { demarrerServeur } = require('../serveur/serveur');
const { creerMoteur } = require('../serveur/moteur');
const { creerCanal } = require('../serveur/canal');

const RACINE = path.join(__dirname, '..');
const JETON = 'jeton-test-principal';

(async () => {
    const controles = [];
    const controler = (libelle, ok) => { controles.push(ok); console.log(`${ok ? '✅' : '❌'} ${libelle}`); };
    const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'ssf-codes-'));
    const sockets = [];
    let srv = null;
    try {
        const moteur = creerMoteur({ racineApp: RACINE, racineDonnees: dossier });
        let n = 0;
        const codes = { session: '111111', partenaire: '222222' };
        const session = {
            code: () => codes.session, codePartenaire: () => codes.partenaire,
            changerCode: () => {}, changerCodePartenaire: () => {}, roleDe: () => undefined, definirRole: () => {},
            nouveauxCodes: () => { n++; codes.session = String(300000 + n); codes.partenaire = String(400000 + n); },
        };
        srv = await demarrerServeur({ racine: RACINE, port: 0 });
        creerCanal({ serveurHttp: srv.serveur, moteur, jetonPrincipal: JETON, versionApp: 'test', session });
        const url = (params) => `ws://127.0.0.1:${srv.port}/canal?${params}`;
        // Connexion : messages reçus, fermeture notée
        const connecter = (params) => new Promise((ok) => {
            const ws = new WebSocket(url(params));
            const c = { ws, recus: [], ferme: false };
            sockets.push(ws);
            ws.on('message', (m) => { try { c.recus.push(JSON.parse(m)); } catch (e) { /* rien */ } });
            ws.on('close', () => { c.ferme = true; });
            ws.on('open', () => setTimeout(() => ok(c), 300));
            ws.on('error', () => { c.ferme = true; ok(c); });
        });
        const attendre = (ms) => new Promise(r => setTimeout(r, ms));
        const principal = await connecter(`jeton=${JETON}&poste=principal`);
        const ouvrir = async (rescueId, donnees = null) => { principal.ws.send(JSON.stringify({ type: 'ouvrir', rescueId, donneesSiNouveau: donnees })); await attendre(400); };

        // Dossier vide du démarrage : pas de nouveaux codes
        await ouvrir('secours-courant');
        controler('2. Dossier vide du démarrage : codes inchangés', n === 0 && codes.session === '111111');

        // Postes connectés avec les codes actuels
        const tablette = await connecter('poste=tablette&code=111111');
        const partenaire = await connecter('poste=pompiers&code=222222');
        controler('Tablette et partenaire connectés avec les codes actuels',
            tablette.recus.some(m => m.type === 'bienvenue') && partenaire.recus.some(m => m.type === 'bienvenue' && m.role === 'partenaire'));

        // 1. Nouveau dossier
        await ouvrir('EXERCICE - Gouffre Neuf - 03-12-2026', { missionInfo: { typeSecours: 'exercice', nomCavite: 'Gouffre Neuf' } });
        controler(`1. Nouveau dossier : nouveaux codes (session ${codes.session}, partenaire ${codes.partenaire})`, n === 1 && codes.session !== '111111' && codes.partenaire !== '222222');
        controler('1. Tablette et partenaire déconnectés, poste principal toujours connecté', tablette.ferme && partenaire.ferme && !principal.ferme);
        const ancien = await connecter('poste=tablette&code=111111');
        controler('1. Ancien code de session refusé (code demandé)', ancien.recus.some(m => m.type === 'code-requis') && !ancien.recus.some(m => m.type === 'bienvenue'));
        const ancienP = await connecter('poste=pompiers&code=222222');
        controler('1. Ancien code partenaire refusé', ancienP.recus.some(m => m.type === 'code-requis'));
        const nouveau = await connecter(`poste=tablette&code=${codes.session}`);
        controler('1. Nouveau code de session accepté', nouveau.recus.some(m => m.type === 'bienvenue'));

        // 2. Réouverture d'un dossier existant
        await ouvrir('secours-courant');
        await ouvrir('EXERCICE - Gouffre Neuf - 03-12-2026');
        controler('2. Réouverture d\'un dossier existant : codes inchangés', n === 1);
        // Même dossier ouvert deux fois de suite : rien
        await ouvrir('EXERCICE - Gouffre Neuf - 03-12-2026');
        controler('2. Dossier déjà ouvert : codes inchangés', n === 1);
        moteur.fermer();
    } finally {
        sockets.forEach(s => { try { s.terminate(); } catch (e) { /* rien */ } });
        if (srv) srv.serveur.close();
        fs.rmSync(dossier, { recursive: true, force: true });
    }
    const ok = controles.length > 0 && controles.every(Boolean);
    console.log(ok ? '\n✅ Nouveaux codes à chaque nouveau dossier conformes.' : '\n❌ Nouveaux codes à chaque nouveau dossier non conformes.');
    process.exitCode = ok ? 0 : 1;
})().catch(e => { console.error('❌', e); process.exit(1); });
