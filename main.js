const { app, BrowserWindow, ipcMain, dialog, powerSaveBlocker, Menu } = require('electron');
const { autoUpdater } = require('electron-updater');
const path = require('path');

// Tests automatiques (tests/scenario-reference.js) : dossier de données jetable,
// pour ne jamais toucher aux données de l'application.
if (process.env.SSF_TEST_USER_DATA) {
  app.setPath('userData', process.env.SSF_TEST_USER_DATA);
}

const crypto = require('crypto');
const fs = require('fs');
const { demarrerServeur, adressesReseau, codeQR } = require('./serveur/serveur');
const { creerMoteur } = require('./serveur/moteur');
const { creerCanal } = require('./serveur/canal');
const { creerPrecompilation } = require('./serveur/precompilation');
const { creerPareFeu } = require('./serveur/parefeu');
const { creerProfilReseau } = require('./serveur/profil-reseau');
const { reprendreMemoireNavigateur, reglagesARecopier, marquerReglagesRecopies } = require('./serveur/migration');
const { recupererBaseNationale, deconnecterBaseNationale } = require('./serveur/base-nationale');
const { installerCorrecteur } = require('./serveur/correcteur');
const { installerZoom } = require('./serveur/zoom');

let mainWindow;
let fenetreSecondaire = null; // seconde fenêtre du poste principal (2e écran), voir ouvrirFenetreSecondaire
let serveurSSF = null; // { serveur, port, hote }
let moteurSSF = null;  // données des secours (fichiers, journal)
let canalSSF = null;   // canal temps réel avec les postes
let correcteurSSF = null; // correcteur orthographique de la fenêtre (dictionnaire des noms)
// Jeton secret transmis à la seule fenêtre de ce poste (preload.js) : il en fait le poste principal
const JETON_PRINCIPAL = crypto.randomBytes(24).toString('hex');

// La fenêtre du poste principal charge l'application servie par le serveur intégré
// (http://localhost:port), exactement comme le feront les autres postes en réseau.
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1024,
    minHeight: 600,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
    title: 'Application SSF',
  });

  // Correcteur orthographique en français et menu au clic droit dans les champs de saisie
  correcteurSSF = installerCorrecteur(mainWindow, { Menu });
  // Zoom : Ctrl + / Ctrl - / Ctrl 0 et Ctrl + roulette de la souris
  installerZoom(mainWindow);
  mainWindow.loadURL(`http://localhost:${serveurSSF.port}/index.html`);
  mainWindow.setMenuBarVisibility(false);
  // La fenêtre du 2e écran se ferme avec la fenêtre principale
  mainWindow.on('closed', () => { if (fenetreSecondaire && !fenetreSecondaire.isDestroyed()) fenetreSecondaire.close(); });
}

app.whenReady().then(async () => {
  // Port : 8080 par défaut (les suivants s'il est pris) ; SSF_PORT=0 pour les tests (au hasard)
  const port = process.env.SSF_PORT !== undefined ? parseInt(process.env.SSF_PORT, 10) : 8080;
  // Mode réseau (réglage conservé) : désactivé par défaut → ce poste seulement
  const fichierReglages = path.join(app.getPath('userData'), 'reglages-serveur.json');
  let reglages = { modeReseau: false, saisieDistante: false, codeSession: null, codePartenaire: null, rolesPostes: {} };
  const enregistrerReglages = () => fs.writeFileSync(fichierReglages, JSON.stringify(reglages, null, 1));
  const nouveauCode = () => String(crypto.randomInt(0, 1000000)).padStart(6, '0');
  try { reglages = { ...reglages, ...JSON.parse(fs.readFileSync(fichierReglages, 'utf8')) }; } catch (e) { /* premier lancement */ }
  // Code des postes partenaires (PC pompiers…) : toujours différent du code de session
  const nouveauCodePartenaire = () => { let c; do { c = nouveauCode(); } while (c === reglages.codeSession); return c; };
  const completerCodes = () => {
    let change = false;
    if (!reglages.codeSession) { reglages.codeSession = nouveauCode(); change = true; }
    if (!reglages.codePartenaire || reglages.codePartenaire === reglages.codeSession) { reglages.codePartenaire = nouveauCodePartenaire(); change = true; }
    return change;
  };
  if (reglages.modeReseau && completerCodes()) enregistrerReglages();
  // Interface précompilée (tablettes) ; SSF_SANS_PRECOMPILATION=1 : transformation dans le navigateur
  const precompilation = process.env.SSF_SANS_PRECOMPILATION ? null
    : creerPrecompilation(__dirname, path.join(app.getPath('userData'), 'cache-interface'), { version: app.getVersion() });
  serveurSSF = await demarrerServeur({ racine: __dirname, port, hote: reglages.modeReseau ? '0.0.0.0' : '127.0.0.1', precompilation,
    dossierTopos: path.join(app.getPath('userData'), 'topos') });
  // Mode réseau actif : ce poste ne doit pas se mettre en veille (les autres postes en dépendent)
  let blocageVeille = null;
  const ajusterVeille = (actif) => {
    if (actif && blocageVeille === null) blocageVeille = powerSaveBlocker.start('prevent-app-suspension');
    if (!actif && blocageVeille !== null) { powerSaveBlocker.stop(blocageVeille); blocageVeille = null; }
  };
  ajusterVeille(!!reglages.modeReseau);
  // Pare-feu : à l'activation du mode réseau, autorisation des autres postes si nécessaire
  // (Windows / macOS demandent confirmation). Jamais pendant les tests (SSF_TEST_USER_DATA), sauf
  // SSF_PARE_FEU_NOM (nom de règle imposé, pour vérifier l'affichage)
  const pareFeu = ((process.env.SSF_TEST_USER_DATA && !process.env.SSF_PARE_FEU_NOM) || process.env.SSF_PARE_FEU === '0') ? null
    : creerPareFeu({ nomRegle: process.env.SSF_PARE_FEU_NOM || app.getName(), appMac: process.platform === 'darwin' ? path.resolve(process.execPath, '..', '..', '..') : null });
  let etatPareFeu = { statut: pareFeu ? 'inconnu' : 'non-gere' };
  // Profil du réseau (Windows : public / privé) : lu avec le pare-feu ; pendant les tests, seulement
  // simulé (SSF_PROFIL_RESEAU_TEST = public | prive), jamais lu ni modifié pour de vrai
  const profilReseau = process.env.SSF_PROFIL_RESEAU_TEST ? creerProfilReseau({ simulation: process.env.SSF_PROFIL_RESEAU_TEST })
    : (pareFeu ? creerProfilReseau() : null);
  let profils = [];
  let profilRefuse = false;
  const lireProfils = async () => { if (profilReseau) profils = await profilReseau.lire(); };
  const verifierPareFeu = async () => {
    await Promise.all([pareFeu ? pareFeu.etat().then(e => { etatPareFeu = e; }) : null, lireProfils()]);
  };
  if (reglages.modeReseau) verifierPareFeu().then(() => canalSSF && canalSSF.informerPrincipal());
  const reseau = {
    infos: () => ({ actif: serveurSSF.hote === '0.0.0.0', port: serveurSSF.port, saisieDistante: !!reglages.saisieDistante, code: reglages.codeSession,
      codePartenaire: reglages.codePartenaire,
      // Le code QR contient le code de session : la tablette se connecte sans le saisir
      adresses: adressesReseau().map(a => {
        const p = profils.find(x => x.interface === a.interface);
        return { ...a, qr: codeQR(`http://${a.adresse}:${serveurSSF.port}/?code=${reglages.codeSession || ''}`),
          // Code QR des postes partenaires : page de l'extrait de la main courante, avec le code partenaire
          qrPartenaire: codeQR(`http://${a.adresse}:${serveurSSF.port}/partenaire.html?code=${reglages.codePartenaire || ''}`),
          ...(p ? { profil: p.profil, nomReseau: p.nom, bloqueTout: p.bloqueTout } : {}) };
      }),
      profilRefuse,
      pareFeu: { ...etatPareFeu, systeme: pareFeu ? pareFeu.systeme : null } }),
    basculer: async (actif) => {
      await serveurSSF.changerHote(actif ? '0.0.0.0' : '127.0.0.1');
      if (!actif && canalSSF) canalSSF.deconnecterDistants();
      ajusterVeille(actif);
      reglages.modeReseau = actif;
      if (actif) completerCodes();
      enregistrerReglages();
      if (actif && (pareFeu || profilReseau)) {
        await verifierPareFeu();
        if (pareFeu && !['autorise', 'inutile'].includes(etatPareFeu.statut)) etatPareFeu = await pareFeu.autoriser();
      }
      return reseau.infos();
    },
    // Ouverture de la fenêtre « Mode réseau » : relecture de l'état (la règle a pu être retirée
    // entre-temps : antivirus, mise à jour de Windows…) — lecture seule, aucune demande
    verifierPareFeu: async () => {
      await verifierPareFeu();
      return reseau.infos();
    },
    // Bouton « Autoriser dans le pare-feu » (si la confirmation a été refusée à l'activation)
    autoriserPareFeu: async () => {
      if (pareFeu) etatPareFeu = await pareFeu.autoriser();
      return reseau.infos();
    },
    // Bouton « Passer ce réseau en privé » (Windows demande confirmation)
    passerEnPrive: async (nomInterface) => {
      if (profilReseau && profils.some(p => p.interface === nomInterface)) {
        profilRefuse = (await profilReseau.passerEnPrive(nomInterface)).refuse;
        await verifierPareFeu();
      }
      return reseau.infos();
    },
  };
  moteurSSF = creerMoteur({ racineApp: __dirname, racineDonnees: app.getPath('userData') });
  // Premier lancement de cette version : reprise des secours rangés dans la mémoire du navigateur
  const rapport = await reprendreMemoireNavigateur({ BrowserWindow, ipcMain, racineDonnees: app.getPath('userData'), moteur: moteurSSF });
  if (rapport) console.log(`Reprise des données : ${rapport.secours.length} secours repris, ${rapport.ignores.length} ignoré(s), ${rapport.erreurs.length} erreur(s)`);
  // Démarrage sur un dossier vide : le contenu éventuel de « secours-courant » (DEFAULT_RESCUE_ID) est rangé sous son nom
  try {
    const range = moteurSSF.rangerDossierDemarrage('secours-courant');
    if (range) console.log(`Dossier de démarrage rangé sous « ${range} »`);
  } catch (e) { console.error('Rangement du dossier de démarrage impossible :', e.message); }
  canalSSF = creerCanal({ serveurHttp: serveurSSF.serveur, moteur: moteurSSF, jetonPrincipal: JETON_PRINCIPAL,
    versionApp: app.getVersion(), reseau, journalConsole: (m) => console.log(m),
    // Saisie de la main courante et des points phones sur les autres postes (réglage conservé)
    saisie: {
      active: () => !!reglages.saisieDistante,
      changer: (actif) => { reglages.saisieDistante = actif; enregistrerReglages(); },
    },
    // Code de session et rôle de chaque poste (réglages conservés)
    session: {
      code: () => reglages.codeSession,
      changerCode: () => { do { reglages.codeSession = nouveauCode(); } while (reglages.codeSession === reglages.codePartenaire); reglages.rolesPostes = {}; enregistrerReglages(); },
      roleDe: (idPoste) => reglages.rolesPostes[idPoste],
      definirRole: (idPoste, role) => { reglages.rolesPostes[idPoste] = role; enregistrerReglages(); },
      codePartenaire: () => reglages.codePartenaire,
      changerCodePartenaire: () => { reglages.codePartenaire = nouveauCodePartenaire(); enregistrerReglages(); },
      // Nouveau dossier : nouveaux codes (un appareil d'un secours précédent n'a plus accès)
      nouveauxCodes: () => {
        do { reglages.codeSession = nouveauCode(); } while (reglages.codeSession === reglages.codePartenaire);
        reglages.codePartenaire = nouveauCodePartenaire();
        reglages.rolesPostes = {};
        enregistrerReglages();
      },
    } });
  console.log(`Serveur SSF : http://localhost:${serveurSSF.port}`);
  createWindow();

  // Mise à jour automatique depuis les publications GitHub (désactivée dans la version réseau
  // de test, réactivée pour la version officielle 14)
  const MISE_A_JOUR_AUTO = true;

  mainWindow.webContents.once('did-finish-load', () => {
    if (MISE_A_JOUR_AUTO && app.isPackaged) {
      autoUpdater.checkForUpdates().catch((err) => {
        console.log('Vérification MAJ échouée :', err.message);
      });
    }
  });
});

app.on('before-quit', () => {
  // Données en attente écrites avant de quitter
  if (moteurSSF) moteurSSF.fermer();
});

app.on('window-all-closed', () => {
  // Au démarrage, la fenêtre invisible de reprise des données se ferme avant l'ouverture de la
  // fenêtre principale : ce n'est pas une fermeture de l'application
  if (!mainWindow) return;
  if (process.platform !== 'darwin') app.quit();
});

autoUpdater.on('update-available', (info) => {
  mainWindow.webContents.send('update-available', info.version);
});

autoUpdater.on('download-progress', (progress) => {
  mainWindow.webContents.send('update-progress', Math.round(progress.percent));
});

autoUpdater.on('update-downloaded', () => {
  mainWindow.webContents.send('update-downloaded');
});

// Réponse au bandeau : { reporte: true } (mode réseau actif) ou { installation: true }. Le bandeau
// affiche alors « Installation en cours… » : l'application se ferme 1,5 s plus tard, le temps de le lire
ipcMain.handle('install-update', async () => {
  // Mode réseau actif : l'installation redémarrerait l'application et couperait les autres postes
  if (serveurSSF && serveurSSF.hote === '0.0.0.0') {
    await dialog.showMessageBox(mainWindow, {
      type: 'info', title: 'Mise à jour reportée',
      message: 'Le mode réseau est activé : d\'autres postes utilisent l\'application.',
      detail: 'Désactivez le mode réseau (bouton « 🌐 Mode réseau »), puis cliquez de nouveau sur la mise à jour.',
    });
    return { reporte: true };
  }
  // Tests : pas de redémarrage
  if (!process.env.SSF_TEST_USER_DATA) setTimeout(() => autoUpdater.quitAndInstall(false, true), 1500);
  return { installation: true };
});

ipcMain.handle('get-app-version', () => app.getVersion());

// Liste des sauveteurs depuis la base nationale : fenêtre du site, l'utilisateur s'identifie lui-même
ipcMain.handle('base-nationale-recuperer', () => recupererBaseNationale(mainWindow));
ipcMain.handle('base-nationale-deconnecter', () => deconnecterBaseNationale());

// Filet de sécurité (léger) : nudge de focus côté webContents, insuffisant
// à lui seul contre le bug ci-dessous mais conservé au cas où il aide dans
// d'autres situations.
ipcMain.on('refocus-window', () => {
  if (mainWindow && !mainWindow.isDestroyed() && mainWindow.isFocused()) {
    mainWindow.webContents.focus();
  }
});

// Contournement d'un bug connu Electron/Chromium sur Windows : après la
// fermeture d'une boîte de dialogue native bloquante (alert/confirm), la
// fenêtre parente reste parfois bloquée côté routage clavier OS — elle est
// visuellement au premier plan mais ne reçoit plus aucune entrée, même les
// raccourcis DevTools. Un minimiser/restaurer force Windows à recalculer le
// focus correctement, mais provoque une animation visible et désagréable.
// setEnabled(false)/setEnabled(true) est l'équivalent bas niveau Windows
// (EnableWindow) de ce qu'un dialogue natif modal fait à la fenêtre parente
// pour la bloquer/débloquer — sans déplacer ni minimiser la fenêtre, donc
// sans effet visuel. On reproduit ce cycle automatiquement juste après
// chaque alert()/confirm() (voir index.html), au lieu de demander à
// l'utilisateur de minimiser/restaurer manuellement.
ipcMain.on('unstick-window', () => {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  mainWindow.setEnabled(false);
  setTimeout(() => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    mainWindow.setEnabled(true);
    mainWindow.blur();
    mainWindow.focus();
    mainWindow.webContents.focus();
  }, 30);
});

// Réglages de ce poste repris des versions précédentes, à recopier dans la mémoire du navigateur
ipcMain.on('get-reglages-repris-sync', (event) => {
  event.returnValue = (mainWindow && event.sender === mainWindow.webContents) ? reglagesARecopier(app.getPath('userData')) : null;
});
ipcMain.on('reglages-recopies', () => marquerReglagesRecopies(app.getPath('userData')));

// Noms des sauveteurs ajoutés au dictionnaire du correcteur (uniquement la fenêtre de ce poste)
ipcMain.on('dictionnaire-ajouter', (event, noms) => {
  if (!mainWindow || event.sender !== mainWindow.webContents || !correcteurSSF || !Array.isArray(noms)) return;
  correcteurSSF.ajouterNoms(noms.filter(n => typeof n === 'string').slice(0, 5000));
});

// Jeton du poste principal, pour preload.js (uniquement les fenêtres de ce poste)
ipcMain.on('get-jeton-sync', (event) => {
  const fenetreDuPoste = (mainWindow && event.sender === mainWindow.webContents)
    || (fenetreSecondaire && !fenetreSecondaire.isDestroyed() && event.sender === fenetreSecondaire.webContents);
  event.returnValue = fenetreDuPoste ? JETON_PRINCIPAL : null;
});

// Seconde fenêtre du poste principal (deux écrans, demande du 02/12/2026) : un ou plusieurs onglets
// sur l'autre écran (ex. la topo). Elle suit le secours ouvert dans la fenêtre principale
// (index.html?fenetre=2, voir FENETRE_SECONDAIRE dans hooks/useConnexion.js). Déjà ouverte :
// l'onglet demandé y est affiché.
function ouvrirFenetreSecondaire(onglet) {
  if (fenetreSecondaire && !fenetreSecondaire.isDestroyed()) {
    fenetreSecondaire.webContents.send('afficher-onglet', onglet);
    if (fenetreSecondaire.isMinimized()) fenetreSecondaire.restore();
    fenetreSecondaire.show(); fenetreSecondaire.focus();
    return;
  }
  const { screen } = require('electron');
  const ecranPrincipal = screen.getDisplayMatching(mainWindow.getBounds());
  const autreEcran = screen.getAllDisplays().find(d => d.id !== ecranPrincipal.id);
  const zone = (autreEcran || ecranPrincipal).workArea;
  fenetreSecondaire = new BrowserWindow({
    x: zone.x + (autreEcran ? 0 : 80), y: zone.y + (autreEcran ? 0 : 60),
    width: autreEcran ? zone.width : Math.min(1300, zone.width - 80), height: autreEcran ? zone.height : Math.min(850, zone.height - 60),
    minWidth: 800, minHeight: 500,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false },
    title: 'Application SSF — 2e écran',
  });
  if (autreEcran) fenetreSecondaire.maximize();
  installerCorrecteur(fenetreSecondaire, { Menu });
  installerZoom(fenetreSecondaire);
  fenetreSecondaire.setMenuBarVisibility(false);
  fenetreSecondaire.loadURL(`http://localhost:${serveurSSF.port}/index.html?fenetre=2&onglet=${encodeURIComponent(onglet)}`);
  fenetreSecondaire.on('closed', () => { fenetreSecondaire = null; });
}
ipcMain.on('ouvrir-fenetre-secondaire', (event, onglet) => {
  if (!mainWindow || event.sender !== mainWindow.webContents) return;
  ouvrirFenetreSecondaire(/^[a-z]{2,20}$/.test(String(onglet)) ? String(onglet) : 'topo');
});

// Version synchrone pour preload.js (disponible avant le chargement de la page)
ipcMain.on('get-app-version-sync', (event) => {
  event.returnValue = app.getVersion();
});
