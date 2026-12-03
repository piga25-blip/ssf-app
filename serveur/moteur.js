// ============================================
// MOTEUR DE DONNÉES DU SERVEUR (lot 1 du plan réseau)
// ============================================
// Tient le secours actif (un seul à la fois, choisi sur le poste principal), applique les
// actions nommées avec EXACTEMENT la fonction de donnees.js (chargée telle quelle), écrit le
// journal puis les fichiers modifiés, et fait des sauvegardes horodatées.

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { creerStockage, PARTIES, PARTIE_DE_CLE } = require('./stockage');

// donnees.js et les constantes dont il dépend, chargés dans un contexte isolé
const chargerDonneesJS = (racineApp) => {
    const constantes = fs.readFileSync(path.join(racineApp, 'constants.js'), 'utf8');
    const lire = (motif) => { const m = constantes.match(motif); if (!m) throw new Error('constante introuvable : ' + motif); return m[1]; };
    const contexte = vm.createContext({ console });
    vm.runInContext(`
        const DEFAULT_TOTAL_DAYS = ${lire(/const DEFAULT_TOTAL_DAYS = (\d+);/)};
        const SLOTS_PER_HOUR = ${lire(/const SLOTS_PER_HOUR = (\d+);/)};
        const SLOTS_PER_DAY = 24 * SLOTS_PER_HOUR;
        const getTotalSlots = (totalDays, startHour = 0) => Math.max(SLOTS_PER_HOUR, totalDays * SLOTS_PER_DAY - (startHour || 0) * SLOTS_PER_HOUR);
    `, contexte);
    vm.runInContext(fs.readFileSync(path.join(racineApp, 'donnees.js'), 'utf8'), contexte, { filename: 'donnees.js' });
    return vm.runInContext('({ reducteurDonnees, etatInitialDonnees, CLES_DONNEES, idsUniques, ACTIONS_SAISIE_DISTANTE, indexCreneau, dateHeureFr, extraitPartenaire, actionBloqueeParCloture, MESSAGE_SECOURS_CLOTURE })', contexte);
};

// Taille maximale d'une image de topo (le canal accepte 20 Mo, base64 compris)
const TAILLE_MAX_TOPO = 12 * 1024 * 1024;

// Secours sans aucune donnée saisie (rien à enregistrer)
const estVide = (d) => !(d.masterSauveteursList || []).length && !(d.events || []).length && !(d.teams || []).length
    && !Object.keys(d.planning || {}).length && !(d.missionInfo && d.missionInfo.nomCavite) && !d.clotureInfo && !d.mcConfigured;

const creerMoteur = ({ racineApp, racineDonnees, delaiEcritureMs = 300, intervalleSauvegardeMs = 30 * 60 * 1000 }) => {
    const { reducteurDonnees, etatInitialDonnees, CLES_DONNEES, idsUniques, ACTIONS_SAISIE_DISTANTE, indexCreneau, dateHeureFr, extraitPartenaire, actionBloqueeParCloture, MESSAGE_SECOURS_CLOTURE } = chargerDonneesJS(racineApp);
    const stockage = creerStockage(racineDonnees);
    const dossierTopos = path.join(racineDonnees, 'topos');
    let actif = null;            // { rescueId, version, donnees }
    let partiesAEcrire = new Set();
    let minuterieEcriture = null;
    let modifieDepuisSauvegarde = false;

    const ecrireMaintenant = () => {
        clearTimeout(minuterieEcriture); minuterieEcriture = null;
        if (!actif || partiesAEcrire.size === 0) return;
        stockage.ecrireParties(actif.rescueId, actif.donnees, [...partiesAEcrire], actif.version);
        partiesAEcrire = new Set();
    };

    const sauvegardePeriodique = setInterval(() => {
        if (actif && modifieDepuisSauvegarde) { ecrireMaintenant(); stockage.sauvegarder(actif.rescueId); modifieDepuisSauvegarde = false; }
    }, intervalleSauvegardeMs);
    if (sauvegardePeriodique.unref) sauvegardePeriodique.unref();

    return {
        stockage,
        actif: () => actif,
        ACTIONS_SAISIE_DISTANTE,

        // Action venue d'un poste de saisie : l'heure est celle du serveur (les horloges des postes
        // peuvent être décalées). Toutes les heures de l'action sont décalées d'autant, ce qui garde
        // les écarts voulus entre elles ; la ligne garde le nom du poste.
        horodaterActionDistante(action, nomPoste) {
            const maintenant = new Date().toISOString();
            const reference = action.horodatage || (action.evenement && action.evenement.isoTimestamp)
                || (action.evenements && action.evenements[0] && action.evenements[0].isoTimestamp)
                || (action.evenementValidation && action.evenementValidation.isoTimestamp);
            const ecart = reference && !isNaN(Date.parse(reference)) ? Date.parse(maintenant) - Date.parse(reference) : 0;
            const decaler = (iso) => (iso && !isNaN(Date.parse(iso))) ? new Date(Date.parse(iso) + ecart).toISOString() : iso;
            const ligne = (ev) => {
                if (!ev) return ev;
                const iso = decaler(ev.isoTimestamp) || maintenant;
                return { ...ev, isoTimestamp: iso, dateHeure: dateHeureFr(iso), poste: nomPoste };
            };
            const a = { ...action };
            if (a.horodatage !== undefined) a.horodatage = decaler(a.horodatage);
            if (a.type === 'MC/INSERER') a.evenement = { ...a.evenement, poste: nomPoste };   // heure choisie entre deux lignes
            // Ligne recopiée du papier : l'heure écrite sur le papier est gardée telle quelle
            else if (a.type === 'MC/RECOPIER') a.evenement = { ...a.evenement, poste: nomPoste, recopie: { ...(a.evenement.recopie || {}), le: maintenant } };
            else if (a.evenement) a.evenement = ligne(a.evenement);
            if (Array.isArray(a.evenements)) a.evenements = a.evenements.map(ligne);
            if (a.evenementValidation) a.evenementValidation = ligne(a.evenementValidation);
            if (a.type === 'PLANNING/AFFECTER_DEPUIS_MC' && actif) a.slot = indexCreneau(actif.donnees, maintenant);
            // Auteur d'une correction : le secrétaire et son poste (sans répétition si le poste porte déjà son nom)
            if (a.type === 'MC/MODIFIER') { a.horodatage = maintenant; a.par = !a.par || String(nomPoste).startsWith(a.par) ? nomPoste : `${a.par} — ${nomPoste}`; }
            const equipe = (eq) => eq && { ...eq, createdAt: decaler(eq.createdAt), history: (eq.history || []).map(h => ({ ...h, timestamp: decaler(h.timestamp) })) };
            if (a.equipe) a.equipe = equipe(a.equipe);
            if (a.nouvelleEquipe) a.nouvelleEquipe = equipe(a.nouvelleEquipe);
            return a;
        },
        lister: () => stockage.lister(),

        // Ouvre le secours rescueId et en fait le secours actif. S'il n'existe pas, il est créé avec
        // donneesSiNouveau (les données en cours sur le poste principal, comme « enregistrer sous »).
        // Un secours neuf encore vide n'est écrit sur le disque qu'à sa première modification.
        ouvrir(rescueId, donneesSiNouveau = null) {
            if (actif && actif.rescueId === rescueId) return actif;
            ecrireMaintenant();
            const initial = etatInitialDonnees(Math.max(0, new Date().getHours() - 1));
            const charge = stockage.charger(rescueId, reducteurDonnees);
            if (!charge) {
                const donnees = { ...initial };
                if (donneesSiNouveau) CLES_DONNEES.forEach(c => { if (donneesSiNouveau[c] !== undefined) donnees[c] = donneesSiNouveau[c]; });
                actif = { rescueId, version: 0, donnees, surDisque: false, nouveau: true }; // nouveau : créé par cette ouverture
                if (!estVide(donnees)) { stockage.creer(rescueId, donnees); actif.surDisque = true; }
            } else {
                // Données manquantes (anciens dossiers) : valeurs d'un secours neuf
                const donnees = { ...initial };
                CLES_DONNEES.forEach(c => { if (charge.donnees[c] !== undefined) donnees[c] = charge.donnees[c]; });
                // Identifiants de lignes en double (anciennes versions) réparés une fois pour toutes
                const events = idsUniques(donnees.events || []);
                const repare = events.some((e, i) => e !== donnees.events[i]);
                donnees.events = events;
                // Le point phone du PC est toujours présent
                if (!(donnees.pointsPhone || []).some(pp => (typeof pp === 'object' ? pp.lettre : pp) === 'PC')) {
                    donnees.pointsPhone = [{ lettre: 'PC', nom: 'Poste de Commandement', sousTerre: false, typePP: 'surface', ordre: 0 }, ...(donnees.pointsPhone || [])];
                }
                actif = { rescueId: charge.rescueId || rescueId, version: charge.version, donnees, surDisque: true };
                if (repare || charge.rattrapees > 0) { partiesAEcrire = new Set(Object.keys(PARTIES)); ecrireMaintenant(); }
            }
            modifieDepuisSauvegarde = false;
            return actif;
        },

        // Applique une action nommée : journal d'abord, puis état, puis écriture (différée) des parties modifiées
        appliquer(action, origine = '') {
            if (!actif) throw new Error('Aucun secours ouvert');
            if (actionBloqueeParCloture(actif.donnees, action)) throw new Error(MESSAGE_SECOURS_CLOTURE);
            const nouveau = reducteurDonnees(actif.donnees, action);   // erreur → action refusée, rien n'est écrit
            if (!actif.surDisque) { stockage.creer(actif.rescueId, actif.donnees); actif.surDisque = true; }
            const version = actif.version + 1;
            stockage.ajouterJournal(actif.rescueId, { version, recuLe: new Date().toISOString(), origine, action });
            CLES_DONNEES.forEach(c => { if (nouveau[c] !== actif.donnees[c]) partiesAEcrire.add(PARTIE_DE_CLE[c]); });
            actif = { ...actif, version, donnees: nouveau };
            modifieDepuisSauvegarde = true;
            if (!minuterieEcriture) {
                minuterieEcriture = setTimeout(ecrireMaintenant, delaiEcritureMs);
                if (minuterieEcriture.unref) minuterieEcriture.unref();
            }
            return version;
        },

        renommer(ancien, nouveau) {
            // Secours neuf pas encore écrit sur le disque : seul son nom change
            if (actif && actif.rescueId === ancien && !actif.surDisque) { actif = { ...actif, rescueId: nouveau }; return; }
            ecrireMaintenant();
            stockage.renommer(ancien, nouveau);
            if (actif && actif.rescueId === ancien) actif = { ...actif, rescueId: nouveau };
        },

        // Au lancement, l'application démarre sur un dossier vide : si le dossier de démarrage
        // (« secours-courant ») contient des données, il est rangé sous un nom à lui
        // (« EXERCICE - Cavité - jj-mm-aaaa »), retrouvable dans « Rouvrir un dossier ». Rien n'est perdu.
        // Renvoie le nouveau nom, ou null s'il n'y avait rien à ranger.
        rangerDossierDemarrage(idDemarrage) {
            if (actif && actif.rescueId === idDemarrage) return null;
            if (!stockage.existe(idDemarrage)) return null;
            const charge = stockage.charger(idDemarrage, reducteurDonnees);
            if (!charge) return null;
            const d = charge.donnees, info = d.missionInfo || {};
            // Rien de saisi (au plus le réglage de la main courante, fait à l'ouverture) : pas de dossier « Sans nom »
            const saisi = (d.masterSauveteursList || []).length || (d.events || []).length || (d.teams || []).length
                || Object.keys(d.planning || {}).length || String(info.nomCavite || '').trim() || d.clotureInfo;
            if (!saisi) { stockage.supprimer(idDemarrage); return null; }
            // Date du dossier : sa première ligne de main courante, sinon sa dernière modification
            const premiere = (d.events || []).map(e => e && e.isoTimestamp).filter(Boolean).sort()[0];
            const meta = stockage.lireMeta(idDemarrage) || {};
            const quand = new Date(premiere || meta.majLe || Date.now());
            const jour = isNaN(quand) ? new Date() : quand;
            const date = String(jour.getDate()).padStart(2, '0') + '-' + String(jour.getMonth() + 1).padStart(2, '0') + '-' + jour.getFullYear();
            const base = `${info.typeSecours === 'exercice' ? 'EXERCICE' : 'SECOURS'} - ${String(info.nomCavite || '').trim() || 'Sans nom'} - ${date}`;
            let nom = base;
            for (let n = 2; stockage.existe(nom) || fs.existsSync(path.join(stockage.racine, stockage.nomDossier(nom))); n++) nom = `${base} (${n})`;
            stockage.renommer(idDemarrage, nom);
            return nom;
        },

        // Maintenance : suppression de tous les secours enregistrés
        toutSupprimer() {
            stockage.lister().forEach(d => this.supprimer(d.rescueId));
            if (actif) this.supprimer(actif.rescueId);
        },

        supprimer(rescueId) {
            if (actif && actif.rescueId === rescueId) { clearTimeout(minuterieEcriture); minuterieEcriture = null; partiesAEcrire = new Set(); actif = null; }
            stockage.supprimer(rescueId);
        },

        // Topo envoyée par le poste principal : image PNG ou JPG (base64) enregistrée dans <données>/topos/
        // sous un nom au hasard, puis action TOPOS/AJOUTER. Renvoie { action, version }.
        ajouterTopo({ nom, donnees, largeur, hauteur }, origine = '') {
            if (!actif) throw new Error('Aucun secours ouvert');
            if (actionBloqueeParCloture(actif.donnees, { type: 'TOPOS/AJOUTER' })) throw new Error(MESSAGE_SECOURS_CLOTURE);
            const octets = Buffer.from(String(donnees || ''), 'base64');
            if (octets.length === 0) throw new Error('Topo : image vide');
            if (octets.length > TAILLE_MAX_TOPO) throw new Error(`Topo trop lourde (${Math.round(octets.length / 1048576)} Mo, ${TAILLE_MAX_TOPO / 1048576} Mo au plus)`);
            const png = octets.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
            const jpg = octets[0] === 0xff && octets[1] === 0xd8 && octets[2] === 0xff;
            if (!png && !jpg) throw new Error('Topo : seules les images PNG et JPG sont acceptées');
            const id = require('crypto').randomBytes(12).toString('hex');
            const fichier = `${id}.${png ? 'png' : 'jpg'}`;
            fs.mkdirSync(dossierTopos, { recursive: true });
            const chemin = path.join(dossierTopos, fichier);
            fs.writeFileSync(chemin, octets);
            const action = { type: 'TOPOS/AJOUTER', topo: { id, nom: String(nom || '').slice(0, 80), fichier, largeur: Number(largeur), hauteur: Number(hauteur) } };
            try { return { action, version: this.appliquer(action, origine) }; }
            catch (e) { fs.rmSync(chemin, { force: true }); throw e; }
        },

        // Extrait de la main courante pour les postes partenaires (PC pompiers…) : seules les lignes
        // transmises, avec quelques champs (voir extraitPartenaire dans donnees.js) ; null sans secours ouvert
        extraitPartenaire() {
            return actif ? { rescueId: actif.rescueId, ...extraitPartenaire(actif.donnees) } : null;
        },

        // Outils pour la reprise des données des versions précédentes (serveur/migration.js)
        outilsReprise: () => ({ stockage, CLES_DONNEES, estVide }),

        ecrireMaintenant,
        fermer() { ecrireMaintenant(); clearInterval(sauvegardePeriodique); },
    };
};

module.exports = { creerMoteur, chargerDonneesJS };
