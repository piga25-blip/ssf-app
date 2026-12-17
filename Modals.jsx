// ============================================
// MODAL - SECRÉTAIRES
// ============================================
let GestionSecretairesModal = ({ secretaires, actions, onClose }) => {
    const [nouveauSecretaire, setNouveauSecretaire] = useState('');
    useCloseOnEscape(onClose);

    const ajouterSecretaire = () => {
        if (!nouveauSecretaire.trim()) {
            alert('Veuillez renseigner le nom');
            return;
        }
        if (secretaires.includes(nouveauSecretaire.trim())) {
            alert('Ce secrétaire existe déjà');
            return;
        }
        actions.ajouterSecretaire(nouveauSecretaire.trim());
        setNouveauSecretaire('');
    };

    const supprimerSecretaire = (nom) => {
        if (window.confirm(`Voulez-vous vraiment supprimer ${nom} ?`)) {
            actions.supprimerSecretaire(nom);
        }
    };

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 modal-overlay">
            <div className="bg-white rounded-lg shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-auto">
                <div className="p-6">
                    <div className="flex justify-between items-center mb-6">
                        <h2 className="text-2xl font-bold">Gestion des Secrétaires</h2>
                        <button onClick={onClose} className="text-gray-500 hover:text-gray-700 text-2xl">×</button>
                    </div>
                    
                    <div className="bg-teal-50 p-4 rounded-lg mb-6">
                        <div className="flex gap-4">
                            <input
                                type="text"
                                value={nouveauSecretaire}
                                onChange={(e) => setNouveauSecretaire(e.target.value)}
                                placeholder="Ex: Jean Dupont"
                                className="flex-1 px-3 py-2 border rounded-lg"
                                onKeyPress={(e) => e.key === 'Enter' && ajouterSecretaire()}
                            />
                            <button onClick={ajouterSecretaire} className="bg-green-600 text-white px-6 py-2 rounded-lg hover:bg-green-700 font-semibold">
                                + Ajouter
                            </button>
                        </div>
                    </div>

                    <div className="bg-gray-50 p-4 rounded-lg">
                        <h3 className="font-bold text-lg mb-4">Liste ({secretaires.length})</h3>
                        <div className="space-y-2">
                            {secretaires.map((secretaire, idx) => (
                                <div key={idx} className="flex justify-between items-center p-3 bg-white rounded border">
                                    <span>{secretaire}</span>
                                    <button onClick={() => supprimerSecretaire(secretaire)} className="text-red-600 hover:text-red-800 font-semibold">
                                        Supprimer
                                    </button>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="mt-6 flex justify-end">
                        <button onClick={onClose} className="bg-gray-500 text-white px-6 py-2 rounded-lg hover:bg-gray-600">
                            Fermer
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};
GestionSecretairesModal = React.memo(GestionSecretairesModal);
// ============================================
// MODAL - ENREGISTREMENT DES SAUVETEURS
// ============================================
const GestionPlanningModal = ({ 
    masterSauveteursList, activeSauveteurIds, 
    teams, events, nextEventNumber,
    planning, totalDays, onClose, actions, verifierEtPropagerAvantAction, mcMode, mcIdentifiant, startHour,
    currentSecretaire
}) => {
    const [selectedSauveteurs, setSelectedSauveteurs] = useState([]);
    const [searchTerm, setSearchTerm] = useState('');
    // Fonction à l'arrivée : { id: 'gestion' | 'conseiller_technique' } (sinon « Disponible »)
    const [fonctionArrivee, setFonctionArrivee] = useState({});
    // Fonction cochée d'office (plus simple à décocher qu'à chercher) : secrétaire de ce poste en
    // gestion ; sinon conseiller technique pour un rôle de CT, même s'il a aussi un rôle de
    // gestion (un CT a souvent les deux) ; sinon gestion pour un rôle de gestion
    const fonctionsProposees = (s) => {
        const f = fonctionsDuRole(s.role);
        const secretaire = memePersonne(s.name, currentSecretaire);
        const parDefaut = secretaire ? 'gestion' : f.conseiller ? 'conseiller_technique' : f.gestion ? 'gestion' : null;
        return { gestion: f.gestion || secretaire, conseiller: f.conseiller, parDefaut };
    };
    const choisirArrivant = (s, coche) => {
        if (coche) {
            setSelectedSauveteurs([...selectedSauveteurs, s.id]);
            setFonctionArrivee({ ...fonctionArrivee, [s.id]: fonctionsProposees(s).parDefaut });
        } else {
            setSelectedSauveteurs(selectedSauveteurs.filter(id => id !== s.id));
        }
    };
    useCloseOnEscape(onClose);

    const listePrefectorale = masterSauveteursList
        .filter(s => !activeSauveteurIds.includes(s.id))
        .sort((a, b) => (a.name || '').localeCompare(b.name || '', 'fr', {sensitivity: 'base'}));
    const sauveteursSurSite = activeSauveteurIds.map(id => {
        const sauv = masterSauveteursList.find(s => s.id === id);
        return sauv ? { ...sauv, numeroPlanning: activeSauveteurIds.indexOf(id) + 1 } : null;
    }).filter(Boolean)
      .sort((a, b) => (a.name || '').localeCompare(b.name || '', 'fr', {sensitivity: 'base'}));

    const filteredListe = listePrefectorale.filter(s => 
        s.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        s.id.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const handleArrivee = () => {
        if (selectedSauveteurs.length === 0) {
            alert('Veuillez sélectionner au moins un sauveteur');
            return;
        }
        verifierEtPropagerAvantAction();
        const activites = {};
        selectedSauveteurs.forEach(id => { if (fonctionArrivee[id] && !activeSauveteurIds.includes(id)) activites[id] = fonctionArrivee[id]; });
        actions.arriveeSauveteurs(selectedSauveteurs, activites);
        setSelectedSauveteurs([]);
        setFonctionArrivee({});
        alert('✅ Sauveteurs ajoutés au planning !');
    };


    const handleDepart = () => {
        if (selectedSauveteurs.length === 0) {
            alert('Veuillez sélectionner au moins un sauveteur');
            return;
        }
        actions.departSauveteurs(selectedSauveteurs);
        setSelectedSauveteurs([]);
        alert('✅ Sauveteurs retirés du planning !');
    };


    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 modal-overlay">
            <div className="bg-white rounded-lg shadow-2xl max-w-5xl w-full max-h-[90vh] overflow-auto">
                <div className="p-6">
                    <div className="flex justify-between items-center mb-6">
                        <h2 className="text-2xl font-bold">Enregistrement des sauveteurs</h2>
                        <button onClick={onClose} className="text-gray-500 hover:text-gray-700 text-2xl">×</button>
                    </div>

                    <div className="grid grid-cols-2 gap-6">
                        <div className="bg-green-50 p-4 rounded-lg">
                            <h3 className="font-bold text-lg mb-3">Liste des sauveteurs ({listePrefectorale.length})</h3>
                            <input 
                                type="text" 
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                placeholder="🔍 Rechercher..."
                                className="w-full px-3 py-2 border rounded-lg mb-3"
                            />
                            <div className="max-h-80 overflow-y-auto space-y-2">
                                {filteredListe.map(s => {
                                    const choisi = selectedSauveteurs.includes(s.id);
                                    const proposees = fonctionsProposees(s);
                                    const caseFonction = (activite, libelle, couleur) => (
                                        <label className="flex items-center gap-1 text-xs cursor-pointer">
                                            <input
                                                type="checkbox"
                                                checked={fonctionArrivee[s.id] === activite}
                                                onChange={(e) => setFonctionArrivee({ ...fonctionArrivee, [s.id]: e.target.checked ? activite : null })}
                                                className="w-3.5 h-3.5"
                                            />
                                            <span className="inline-block rounded-sm border border-gray-400" style={{ width: '12px', height: '12px', backgroundColor: couleur }}></span>
                                            {libelle}
                                        </label>
                                    );
                                    return (
                                    <div key={s.id} className="p-2 hover:bg-green-100 rounded">
                                        <label className="flex items-center gap-2 cursor-pointer">
                                            <input 
                                                type="checkbox" 
                                                checked={choisi}
                                                onChange={(e) => choisirArrivant(s, e.target.checked)}
                                                className="w-4 h-4"
                                            />
                                            <span className="text-sm">{s.name}</span>
                                            {s.role && <span className="text-xs text-gray-500 truncate">{s.role}</span>}
                                        </label>
                                        {choisi && (proposees.gestion || proposees.conseiller) && (
                                            <div className="flex flex-wrap gap-3 ml-6 mt-1">
                                                {proposees.gestion && caseFonction('gestion', 'arrive en gestion', '#ffff00')}
                                                {proposees.conseiller && caseFonction('conseiller_technique', 'arrive comme conseiller technique', '#ffc0cb')}
                                            </div>
                                        )}
                                    </div>
                                    );
                                })}
                            </div>
                            <button 
                                onClick={handleArrivee}
                                disabled={selectedSauveteurs.length === 0}
                                className="w-full mt-4 bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 disabled:bg-gray-300 font-semibold"
                            >
                                → Arrivée ({selectedSauveteurs.length})
                            </button>
                        </div>

                        <div className="bg-blue-50 p-4 rounded-lg">
                            <h3 className="font-bold text-lg mb-3">Sur site ({sauveteursSurSite.length})</h3>
                            <div className="max-h-80 overflow-y-auto space-y-2 mt-11">
                                {sauveteursSurSite.map(s => (
                                    <label key={s.id} className="flex items-center gap-2 p-2 hover:bg-blue-100 rounded cursor-pointer">
                                        <input 
                                            type="checkbox" 
                                            checked={selectedSauveteurs.includes(s.id)}
                                            onChange={(e) => {
                                                if (e.target.checked) {
                                                    setSelectedSauveteurs([...selectedSauveteurs, s.id]);
                                                } else {
                                                    setSelectedSauveteurs(selectedSauveteurs.filter(id => id !== s.id));
                                                }
                                            }}
                                            className="w-4 h-4"
                                        />
                                        <span className="text-sm font-semibold text-blue-700 mr-2">N°{s.numeroPlanning}</span>
                                        <span className="text-sm">{s.name}</span>
                                    </label>
                                ))}
                            </div>
                            <button 
                                onClick={handleDepart}
                                disabled={selectedSauveteurs.length === 0}
                                className="w-full mt-4 bg-orange-600 text-white px-4 py-2 rounded-lg hover:bg-orange-700 disabled:bg-gray-300 font-semibold"
                            >
                                ← Départ ({selectedSauveteurs.length})
                            </button>
                        </div>
                    </div>

                    <div className="mt-6 flex justify-end">
                        <button onClick={onClose} className="bg-gray-500 text-white px-6 py-2 rounded-lg hover:bg-gray-600">Fermer</button>
                    </div>
                </div>
            </div>
        </div>
    );
};
// ============================================
// MODAUX MC SECONDAIRES
// ============================================
// Modal de configuration initiale MC
const McConfigModal = ({ mcMode, mcIdentifiant, actions, onConfirm, onClose }) => {
    const [localMode, setLocalMode] = React.useState(mcMode || 'principale');
    const [localId, setLocalId] = React.useState(mcIdentifiant || '');
    useCloseOnEscape(onClose);

    const handleConfirm = () => {
if (localMode === 'secondaire' && !localId.trim()) {
    alert('Veuillez saisir un identifiant pour la main courante secondaire (ex: A, B, CT1, CT2...)');
    return;
}
try {
    actions.configurerMC(localMode, localMode === 'secondaire' ? localId.trim().toUpperCase() : '');
} catch (error) {
    console.error('Erreur configuration Main Courante :', error);
    alert('⚠️ Une erreur est survenue, mais la fenêtre va se fermer.');
} finally {
    onConfirm();
}
    };

    return (
<div className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center z-[100] p-4 modal-overlay">
    <div className="bg-white rounded-lg shadow-2xl max-w-2xl w-full">
        <div className="p-8">
            <div className="text-center mb-8">
                <h2 className="text-3xl font-bold text-blue-800 mb-2">📋 Configuration Main Courante</h2>
                <p className="text-gray-600">Choisissez le type de main courante à créer</p>
            </div>
            
            <div className="space-y-4 mb-8">
                {/* Mode Principale */}
                <div 
                    onClick={() => setLocalMode('principale')}
                    className={`p-6 border-4 rounded-xl cursor-pointer transition-all ${
                        localMode === 'principale' 
                            ? 'border-blue-600 bg-blue-50 shadow-lg scale-105' 
                            : 'border-gray-300 bg-white hover:border-blue-300'
                    }`}
                >
                    <div className="flex items-start gap-4">
                        <div className="text-4xl">🏛️</div>
                        <div className="flex-1">
                            <h3 className="text-xl font-bold text-blue-900 mb-2">Main Courante Principale (PC)</h3>
                            <p className="text-gray-700 text-sm">
                                Utilisée sur le Poste de Commandement principal. Les événements seront numérotés : 
                                <span className="font-mono bg-gray-100 px-2 py-1 rounded ml-1">001, 002, 003...</span>
                            </p>
                            <p className="text-blue-600 font-semibold mt-2 text-sm">
                                ✓ Peut importer et fusionner des MC secondaires
                            </p>
                        </div>
                        {localMode === 'principale' && (
                            <div className="text-3xl text-blue-600">✓</div>
                        )}
                    </div>
                </div>

                {/* Mode Secondaire */}
                <div 
                    onClick={() => setLocalMode('secondaire')}
                    className={`p-6 border-4 rounded-xl cursor-pointer transition-all ${
                        localMode === 'secondaire' 
                            ? 'border-amber-600 bg-amber-50 shadow-lg scale-105' 
                            : 'border-gray-300 bg-white hover:border-amber-300'
                    }`}
                >
                    <div className="flex items-start gap-4">
                        <div className="text-4xl">📱</div>
                        <div className="flex-1">
                            <h3 className="text-xl font-bold text-amber-900 mb-2">Main Courante Secondaire (Base Arrière)</h3>
                            <p className="text-gray-700 text-sm">
                                Utilisée en base arrière par les conseillers techniques ou gestionnaires. Nécessite un identifiant unique.
                            </p>
                            <p className="text-amber-600 font-semibold mt-2 text-sm">
                                ✓ Peut être fusionnée dans la MC principale
                            </p>
                            
                            {localMode === 'secondaire' && (
                                <div className="mt-4">
                                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                                        Identifiant de la MC Secondaire :
                                    </label>
                                    <input
                                        type="text"
                                        value={localId}
                                        onChange={(e) => setLocalId(e.target.value.toUpperCase())}
                                        placeholder="Ex: A, B, CT1, CT2, G1..."
                                        className="w-full px-4 py-3 border-2 border-amber-400 rounded-lg text-lg font-mono focus:border-amber-600 focus:outline-none"
                                        maxLength="10"
                                        autoFocus
                                    />
                                    <p className="text-xs text-gray-500 mt-2">
                                        Les événements seront numérotés : 
                                        <span className="font-mono bg-gray-100 px-2 py-1 rounded ml-1">
                                            {localId || 'X'}-001, {localId || 'X'}-002...
                                        </span>
                                    </p>
                                </div>
                            )}
                        </div>
                        {localMode === 'secondaire' && (
                            <div className="text-3xl text-amber-600">✓</div>
                        )}
                    </div>
                </div>
            </div>

            <div className="flex gap-4">
                <button
                    onClick={handleConfirm}
                    className="flex-1 bg-green-600 text-white px-6 py-4 rounded-lg hover:bg-green-700 font-bold text-lg transition-all hover:scale-105"
                >
                    ✓ Confirmer et Démarrer
                </button>
                {mcMode && (
                    <button
                        onClick={onClose}
                        className="px-6 py-4 bg-gray-300 text-gray-700 rounded-lg hover:bg-gray-400 font-semibold"
                    >
                        Annuler
                    </button>
                )}
            </div>

            <div className="mt-6 p-4 bg-blue-50 rounded-lg border border-blue-200">
                <p className="text-sm text-blue-900">
                    <strong>💡 Conseil :</strong> Si vous êtes sur le PC principal, choisissez "Principale". 
                    Si vous travaillez en base arrière avant l'arrivée sur site, choisissez "Secondaire".
                </p>
            </div>
        </div>
    </div>
</div>
    );
};
// Modal de changement de secrétaire
let SecretaireModal = ({ currentSecretaire, setCurrentSecretaire, onClose, masterSauveteursList = [], activeSauveteurIds = [], planning = {}, startHour, totalDays, actions }) => {
    const [newName, setNewName] = React.useState(currentSecretaire || '');
    useCloseOnEscape(onClose);
    // Sauveteurs sur site, pour choisir le secrétaire dans la liste
    const presents = activeSauveteurIds
        .map(id => masterSauveteursList.find(s => s.id === id))
        .filter(Boolean)
        .sort((a, b) => (a.name || '').localeCompare(b.name || '', 'fr', { sensitivity: 'base' }));
    const sauveteurChoisi = presents.find(s => memePersonne(s.name, newName));

    // Le secrétaire du poste, s'il est sur site, passe en « Gestion - PC » au créneau actuel
    const mettreEnGestion = (sauveteur) => {
        if (!sauveteur || !actions) return false;
        const maintenant = new Date();
        const slot = indexCreneau({ startHour }, maintenant.toISOString());
        if (slot < 0 || slot >= getTotalSlots(totalDays, startHour)) return false;
        if ((planning[sauveteur.id] || [])[slot] === 'gestion') return false;
        actions.affecterPlanningDepuisMC({
            id: nouvelId(),
            isoTimestamp: maintenant.toISOString(),
            secretaire: 'Système',
            dateHeure: maintenant.toLocaleString('fr-FR'),
            messageImportant: false,
            categorie: 'equipe',
            evenement: `👔 Activité "Gestion - PC" affectée à : ${sauveteur.name} (secrétaire de ce poste)`,
            numero: NUMERO_AUTO,
            fait: false
        }, [sauveteur.id], 'gestion', slot);
        return true;
    };

    const handleSave = () => {
if (!newName.trim()) {
    alert('⚠️ Veuillez entrer un nom');
    return;
}
try {
    setCurrentSecretaire(newName.trim());
    localStorage.setItem('ssf_current_secretaire', newName.trim());
    const enGestion = mettreEnGestion(sauveteurChoisi);
    alert(`✅ Secrétaire enregistré : ${newName.trim()}\n\nCe nom sera automatiquement utilisé pour vos prochains événements.`
        + (enGestion ? `\n\n👔 ${sauveteurChoisi.name} passe en « Gestion - PC » au planning.` : ''));
} catch (error) {
    console.error('Erreur enregistrement secrétaire :', error);
    alert('⚠️ Une erreur est survenue, mais la fenêtre va se fermer.');
} finally {
    onClose();
}
    };

    return (
<div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 modal-overlay">
    <div className="bg-white rounded-lg shadow-2xl max-w-md w-full p-6">
        <div className="flex justify-between items-center mb-6">
            <h2 className="text-2xl font-bold text-blue-800">👤 Secrétaire de ce PC</h2>
            <button onClick={onClose} className="text-gray-500 hover:text-gray-700 text-2xl">×</button>
        </div>

        <div className="space-y-4">
            <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
                <p className="text-sm text-blue-900">
                    <strong>💡 Information :</strong> Le nom du secrétaire sera mémorisé sur <strong>ce PC uniquement</strong>. 
                    Il sera automatiquement utilisé pour pré-remplir le champ lors de la création d'événements.
                </p>
            </div>

            {currentSecretaire && (
                <div className="bg-gray-50 p-3 rounded border border-gray-300">
                    <p className="text-sm text-gray-700">
                        <strong>Nom actuel :</strong> {currentSecretaire}
                    </p>
                </div>
            )}

            <div>
                <label className="block text-sm font-semibold mb-2">
                    {currentSecretaire ? 'Nouveau nom :' : 'Votre nom :'}
                </label>
                <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Ex: Martin DUPONT"
                    className="w-full px-4 py-3 border-2 border-blue-400 rounded-lg text-lg focus:border-blue-600 focus:outline-none"
                    autoFocus
                    onKeyPress={(e) => e.key === 'Enter' && handleSave()}
                />
                {presents.length > 0 && (
                    <div className="mt-3">
                        <p className="text-xs text-gray-600 mb-1">Ou choisissez parmi les sauveteurs sur site (il passera en « Gestion - PC » au planning) :</p>
                        <div className="flex flex-wrap gap-1 max-h-32 overflow-y-auto">
                            {presents.map(s => (
                                <button
                                    key={s.id}
                                    type="button"
                                    onClick={() => setNewName(s.name)}
                                    className={`text-xs px-2 py-1 rounded border ${sauveteurChoisi && sauveteurChoisi.id === s.id ? 'bg-yellow-200 border-yellow-500 font-semibold' : 'bg-gray-50 border-gray-300 hover:bg-yellow-50'}`}
                                >
                                    {s.name}
                                </button>
                            ))}
                        </div>
                    </div>
                )}
            </div>

            <div className="flex gap-3">
                <button
                    onClick={handleSave}
                    className="flex-1 bg-green-600 text-white px-6 py-3 rounded-lg hover:bg-green-700 font-bold transition-all"
                >
                    ✓ Enregistrer
                </button>
                <button
                    onClick={onClose}
                    className="px-6 py-3 bg-gray-300 text-gray-700 rounded-lg hover:bg-gray-400 font-semibold"
                >
                    Annuler
                </button>
            </div>
        </div>
    </div>
</div>
    );
};
SecretaireModal = React.memo(SecretaireModal);
// ============================================
// MODAL - INFORMATIONS DE MISSION (démarrage)
// ============================================
const MissionInfoModal = ({ onConfirm, onSkip, initialMissionInfo, connexion, modification }) => {
    const [onglet, setOnglet] = React.useState('nouveau'); // 'nouveau' | 'rouvrir'
    // Onglet Nouveau dossier — pré-rempli si initialMissionInfo fourni
    const [typeSecours, setTypeSecours] = React.useState(initialMissionInfo?.typeSecours || 'secours');
    const [nomCavite, setNomCavite] = React.useState(initialMissionInfo?.nomCavite || '');
    const [commune, setCommune] = React.useState(initialMissionInfo?.commune || '');
    const [delaiAlerteOccupation, setDelaiAlerteOccupation] = React.useState(
initialMissionInfo?.delaiAlerteOccupation ? Math.round(initialMissionInfo.delaiAlerteOccupation / 60) : 10
    );
    // Recherche en cavité labyrinthique (SSF 034) : case, phase en cours, fil disponible (facultatif)
    const [labyActif, setLabyActif] = React.useState(!!initialMissionInfo?.labyrinthe?.actif);
    const [labyPhase, setLabyPhase] = React.useState(initialMissionInfo?.labyrinthe?.phase || 1);
    const [labyFil, setLabyFil] = React.useState(initialMissionInfo?.labyrinthe?.filDisponible ?? 3500);
    // Ouverte par « ✏️ Modifier » : formulaire seul (pas d'onglets, pas de liste des dossiers)
    const isModification = modification !== undefined ? !!modification : !!(initialMissionInfo?.nomCavite);
    // Onglet Rouvrir
    const [dossiersExistants, setDossiersExistants] = React.useState([]);
    const [dossierSelectionne, setDossierSelectionne] = React.useState(null);

    // Dossiers enregistrés : liste demandée au serveur à l'ouverture de la fenêtre
    const ongletChoisi = React.useRef(false);
    React.useEffect(() => { connexion.envoyer({ type: 'lister' }); }, []);
    React.useEffect(() => {
if (!connexion.dossiers) return;
const dossiers = connexion.dossiers.map(d => ({
    key: d.rescueId,
    rescueId: d.rescueId,
    nbEvents: d.nbEvenements || 0,
    timestamp: d.majLe ? new Date(d.majLe).toLocaleString('fr-FR') : '—',
}));
// Trier par timestamp décroissant (plus récent en premier)
dossiers.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
setDossiersExistants(dossiers);
// Si des dossiers existent, ouvrir directement l'onglet "rouvrir" (à la première liste reçue)
if (!ongletChoisi.current) { ongletChoisi.current = true; if (dossiers.length > 0 && !isModification) setOnglet('rouvrir'); }
    }, [connexion.dossiers]);

    const handleConfirmNouveau = () => {
if (!nomCavite.trim()) { alert('⚠️ Veuillez saisir le nom de la cavité'); return; }
if (!commune.trim()) { alert('⚠️ Veuillez saisir la commune'); return; }
if (!delaiAlerteOccupation || delaiAlerteOccupation < 1) { alert('⚠️ Veuillez sélectionner un délai valide'); return; }
const labyrinthe = labyActif ? { actif: true, phase: labyPhase, filDisponible: Number(labyFil) > 0 ? Number(labyFil) : null }
    : (initialMissionInfo?.labyrinthe ? { ...initialMissionInfo.labyrinthe, actif: false } : null);
onConfirm({ typeSecours, nomCavite: nomCavite.trim(), commune: commune.trim(), delaiAlerteOccupation: delaiAlerteOccupation * 60, ...(labyrinthe ? { labyrinthe } : {}) });
    };

    const handleRouvrir = () => {
if (!dossierSelectionne) { alert('⚠️ Veuillez sélectionner un dossier'); return; }
// Passer la clé exacte + les données brutes pour un chargement fiable
onConfirm({ typeSecours: null, nomCavite: null, commune: null, delaiAlerteOccupation: 6, rouvrir: true, rescueId: dossierSelectionne.rescueId });
    };

    const handleSupprimerDossier = (e, d) => {
        e.stopPropagation();
        if (!window.confirm(`⚠️ Supprimer définitivement le dossier "${d.rescueId}" ?\n\nCette action est irréversible.`)) return;
        connexion.envoyer({ type: 'supprimer', rescueId: d.rescueId });
        setDossiersExistants(prev => prev.filter(x => x.key !== d.key));
        if (dossierSelectionne && dossierSelectionne.key === d.key) setDossierSelectionne(null);
    };

    const isExercice = typeSecours === 'exercice';

    return (
<div className="fixed inset-0 flex items-center justify-center z-[200] p-4 modal-overlay"
    style={{ backgroundColor: 'rgba(0,0,0,0.85)' }}>
    <div className="bg-white rounded-2xl shadow-2xl w-full overflow-hidden" style={{ maxWidth: '680px', maxHeight: '95vh', display: 'flex', flexDirection: 'column' }}>

        {/* En-tête fixe */}
        <div className="bg-blue-900 p-5 text-center flex-shrink-0">
            <div className="text-4xl mb-1">🏔️</div>
            <h1 className="text-2xl font-black text-white tracking-wide">Application SSF — Démarrage</h1>
            <p className="text-blue-200 text-sm mt-1">{isModification ? 'Modifier les informations du secours en cours' : 'Choisissez comment démarrer cette session'}</p>
        </div>

        {/* Onglets */}
        {!isModification && (
        <div className="flex border-b flex-shrink-0">
            <button
                onClick={() => setOnglet('nouveau')}
                className={`flex-1 py-3 font-bold text-sm transition-all ${onglet === 'nouveau' ? 'bg-white border-b-4 border-blue-600 text-blue-700' : 'bg-gray-50 text-gray-500 hover:bg-gray-100'}`}
            >
                ➕ Nouveau dossier
            </button>
            <button
                onClick={() => setOnglet('rouvrir')}
                className={`flex-1 py-3 font-bold text-sm transition-all relative ${onglet === 'rouvrir' ? 'bg-white border-b-4 border-green-600 text-green-700' : 'bg-gray-50 text-gray-500 hover:bg-gray-100'}`}
            >
                📂 Rouvrir un dossier
                {dossiersExistants.length > 0 && (
                    <span className="ml-2 bg-green-600 text-white text-xs rounded-full px-2 py-0.5">{dossiersExistants.length}</span>
                )}
            </button>
        </div>
        )}

        {/* Contenu scrollable */}
        <div className="overflow-y-auto flex-1 p-6">

            {/* ── ONGLET NOUVEAU DOSSIER ── */}
            {onglet === 'nouveau' && (
                <div className="space-y-5">
                    {/* Type d'intervention */}
                    <div>
                        <label className="block text-xs font-bold text-gray-500 mb-2 uppercase tracking-wider">Type d'intervention</label>
                        <div className="grid grid-cols-2 gap-3">
                            <div onClick={() => setTypeSecours('secours')}
                                className={`p-4 border-4 rounded-xl cursor-pointer transition-all text-center ${typeSecours === 'secours' ? 'border-red-600 bg-red-50 shadow-md' : 'border-gray-200 hover:border-red-300'}`}>
                                <div className="text-3xl">🚨</div>
                                <div className="font-black text-lg text-red-700 mt-1">SECOURS</div>
                                <div className="text-xs text-gray-500">Intervention réelle</div>
                                {typeSecours === 'secours' && <div className="text-xl mt-1">✅</div>}
                            </div>
                            <div onClick={() => setTypeSecours('exercice')}
                                className={`p-4 border-4 rounded-xl cursor-pointer transition-all text-center ${typeSecours === 'exercice' ? 'border-amber-500 bg-amber-50 shadow-md' : 'border-gray-200 hover:border-amber-300'}`}>
                                <div className="text-3xl">🎓</div>
                                <div className="font-black text-lg text-amber-700 mt-1">EXERCICE</div>
                                <div className="text-xs text-gray-500">Simulation / manœuvre</div>
                                {typeSecours === 'exercice' && <div className="text-xl mt-1">✅</div>}
                            </div>
                        </div>
                    </div>

                    {/* Aperçu ID généré */}
                    {nomCavite.trim() && (
                        <div className="bg-blue-50 border border-blue-200 rounded-lg px-4 py-2 text-sm">
                            <span className="text-blue-500 font-semibold">ID généré : </span>
                            <span className="font-mono font-bold text-blue-800">
                                {(typeSecours === 'exercice' ? 'EXERCICE' : 'SECOURS')} - {nomCavite.trim()} - {String(new Date().getDate()).padStart(2,'0')}-{String(new Date().getMonth()+1).padStart(2,'0')}-{new Date().getFullYear()}
                            </span>
                        </div>
                    )}

                    {/* Nom cavité */}
                    <div>
                        <label className="block text-xs font-bold text-gray-500 mb-1 uppercase tracking-wider">🕳️ Nom de la cavité <span className="text-red-500">*</span></label>
                        <input type="text" value={nomCavite} onChange={(e) => setNomCavite(e.target.value)}
                            placeholder="Ex: Gouffre de Padirac, Grotte de Clamouse..."
                            className="w-full px-4 py-3 border-2 border-blue-300 rounded-lg text-base focus:border-blue-600 focus:outline-none"
                            autoFocus onKeyPress={(e) => e.key === 'Enter' && handleConfirmNouveau()} />
                    </div>

                    {/* Commune */}
                    <div>
                        <label className="block text-xs font-bold text-gray-500 mb-1 uppercase tracking-wider">📍 Commune <span className="text-red-500">*</span></label>
                        <input type="text" value={commune} onChange={(e) => setCommune(e.target.value)}
                            placeholder="Ex: Saint-Martin-de-Londres..."
                            className="w-full px-4 py-3 border-2 border-blue-300 rounded-lg text-base focus:border-blue-600 focus:outline-none"
                            onKeyPress={(e) => e.key === 'Enter' && handleConfirmNouveau()} />
                    </div>

                    {/* Délai alerte */}
                    <div>
                        <label className="block text-xs font-bold text-gray-500 mb-1 uppercase tracking-wider">⏱️ Délai d'alerte pour les temps d'engagement des sauveteurs <span className="text-red-500">*</span></label>
                        <div className="flex items-center gap-4">
                            <select
                                value={delaiAlerteOccupation}
                                onChange={(e) => setDelaiAlerteOccupation(parseInt(e.target.value))}
                                className="w-32 px-3 py-3 border-2 border-blue-300 rounded-lg text-xl font-bold text-center focus:border-blue-600 focus:outline-none bg-white cursor-pointer"
                            >
                                <option value="0" disabled hidden>—</option>
                                {Array.from({length: 20}, (_, i) => i + 1).map(h => (
                                    <option key={h} value={h}>{h}h</option>
                                ))}
                            </select>
                            <p className="text-sm text-gray-500 flex-1">
                                Définir le délai d'alerte pour les temps d'engagement des sauveteurs.
                                <span className="ml-1 font-semibold text-blue-600">→ {delaiAlerteOccupation}h00</span>
                            </p>
                        </div>
                    </div>

                    {/* Recherche en cavité labyrinthique (SSF 034) : ajoute l'onglet du tableau SSF 035 */}
                    <div data-case-labyrinthe style={{ background: labyActif ? '#f5f3ff' : '#f9fafb', border: '1px solid ' + (labyActif ? '#c4b5fd' : '#e5e7eb'), borderRadius: 10, padding: '12px 14px' }}>
                        <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', fontWeight: 800, color: '#4c1d95', fontSize: 15 }}>
                            <input type="checkbox" checked={labyActif} onChange={(e) => setLabyActif(e.target.checked)} style={{ width: 18, height: 18 }} />
                            🧭 Recherche en cavité labyrinthique (méthode SSF 034)
                        </label>
                        <p style={{ fontSize: 12, color: '#4b5563', margin: '6px 0 0 28px' }}>
                            Ajoute l'onglet « Recherche labyrinthe » (tableau SSF 035), la mission de recherche au départ des équipes et leur résultat au retour au PC. Rien ne change si la case n'est pas cochée.
                        </p>
                        {labyActif && (
                            <div style={{ display: 'flex', gap: 16, margin: '10px 0 0 28px', flexWrap: 'wrap' }}>
                                <label style={{ fontSize: 12, fontWeight: 700, color: '#374151' }}>Phase en cours<br />
                                    <select value={labyPhase} onChange={(e) => setLabyPhase(parseInt(e.target.value))} style={{ marginTop: 4, padding: '6px 8px', border: '1px solid #c4b5fd', borderRadius: 6, fontSize: 14, background: 'white' }}>
                                        {Object.entries(PHASES_LABYRINTHE).map(([n, l]) => <option key={n} value={n}>{n} — {l}</option>)}
                                    </select>
                                </label>
                                <label style={{ fontSize: 12, fontWeight: 700, color: '#374151' }}>Fil disponible, en mètres (facultatif)<br />
                                    <input type="number" min="0" step="100" value={labyFil === null ? '' : labyFil} onChange={(e) => setLabyFil(e.target.value === '' ? null : e.target.value)}
                                        style={{ marginTop: 4, padding: '6px 8px', border: '1px solid #c4b5fd', borderRadius: 6, fontSize: 14, width: 140 }} />
                                </label>
                            </div>
                        )}
                    </div>

                </div>
            )}

            {/* ── ONGLET ROUVRIR ── */}
            {onglet === 'rouvrir' && (
                <div className="space-y-4">
                    {dossiersExistants.length === 0 ? (
                        <div className="text-center py-12 text-gray-400">
                            <div className="text-5xl mb-3">📭</div>
                            <p className="font-semibold">Aucun dossier en mémoire</p>
                            <p className="text-sm mt-1">Créez un nouveau dossier depuis l'autre onglet.</p>
                        </div>
                    ) : (
                        <>
                            <p className="text-sm text-gray-500 mb-2">
                                {dossiersExistants.length} dossier{dossiersExistants.length > 1 ? 's' : ''} trouvé{dossiersExistants.length > 1 ? 's' : ''} en mémoire locale. Cliquez sur un dossier pour le sélectionner.
                            </p>
                            <div className="space-y-2">
                                {dossiersExistants.map((d, i) => (
                                    <div key={i}
                                        onClick={() => setDossierSelectionne(d)}
                                        className={`p-4 rounded-xl border-2 cursor-pointer transition-all ${dossierSelectionne && dossierSelectionne.key === d.key ? 'border-green-500 bg-green-50 shadow-md' : 'border-gray-200 hover:border-green-300 hover:bg-gray-50'}`}>
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-center gap-2 mb-1">
                                                    {d.rescueId.toUpperCase().startsWith('EXERCICE') ? <span className="text-lg">🎓</span> : <span className="text-lg">🚨</span>}
                                                    <span className="font-bold text-gray-800 truncate">{d.rescueId}</span>
                                                </div>
                                                <div className="text-xs text-gray-500 flex gap-4">
                                                    <span>📅 {d.timestamp}</span>
                                                    <span>📋 {d.nbEvents} événement{d.nbEvents > 1 ? 's' : ''}</span>
                                                    <span>👥 {d.nbSauveteurs} sauveteur{d.nbSauveteurs > 1 ? 's' : ''}</span>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-2 flex-shrink-0">
                                                {dossierSelectionne && dossierSelectionne.key === d.key && (
                                                    <div className="text-2xl text-green-600">✅</div>
                                                )}
                                                <button
                                                    onClick={(e) => handleSupprimerDossier(e, d)}
                                                    title="Supprimer ce dossier"
                                                    className="text-xs font-semibold text-red-600 border border-red-300 rounded-lg px-2 py-1 hover:bg-red-50 hover:border-red-500 transition-all"
                                                >
                                                    🗑️ Supprimer
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                            <button onClick={handleRouvrir}
                                disabled={!dossierSelectionne}
                                className="w-full py-4 rounded-xl font-black text-lg text-white bg-green-600 hover:bg-green-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-all hover:scale-105 shadow-lg">
                                📂 Rouvrir ce dossier
                            </button>
                        </>
                    )}
                </div>
            )}
        </div>

        {/* Pied de page fixe avec boutons d'action */}
        <div className="flex-shrink-0 border-t bg-gray-50 px-6 py-4 flex items-center justify-between gap-3">
            <p className="text-xs text-gray-400">Les données sont enregistrées au fur et à mesure dans des fichiers sur ce PC.</p>
            <div className="flex items-center gap-3">
                {onglet === 'nouveau' && (
                    <button onClick={handleConfirmNouveau}
                        className="px-6 py-2 rounded-lg font-black text-base text-white transition-all shadow-md hover:scale-105"
                        style={{backgroundColor: isExercice ? '#f59e0b' : '#b91c1c', border: isExercice ? '1px solid #d97706' : '1px solid #991b1b'}}
                        onMouseEnter={e=>e.currentTarget.style.backgroundColor=isExercice?'#d97706':'#991b1b'}
                        onMouseLeave={e=>e.currentTarget.style.backgroundColor=isExercice?'#f59e0b':'#b91c1c'}
                    >
                        ✓ {isModification ? 'Enregistrer les modifications' : 'Créer le dossier et continuer'}
                    </button>
                )}
                <button
                    onClick={onSkip}
                    className="px-5 py-2 rounded-lg text-sm font-semibold text-white transition-all shadow-md" style={{backgroundColor:"#f97316",border:"1px solid #ea580c"}} onMouseEnter={e=>e.target.style.backgroundColor="#ea580c"} onMouseLeave={e=>e.target.style.backgroundColor="#f97316"}
                    title="Démarrer sans renseigner les informations de mission"
                >
                    {isModification ? 'Annuler' : '⏭ Passer'}
                </button>
            </div>
        </div>
    </div>
</div>
    );
};
// Modal de sélection du mode STANDALONE
const ModeSelectionModal = ({ onConfirm }) => {
    const [selectedMode, setSelectedMode] = React.useState('');
    const [identifiant, setIdentifiant] = React.useState('');
    // PC Base Arrière : saisie en direct, ou recopie d'une main courante écrite sur papier
    const [typeBase, setTypeBase] = React.useState('direct');
    const [auteurPapier, setAuteurPapier] = React.useState('');

    const handleConfirm = () => {
if (selectedMode === 'base' && !identifiant.trim()) {
    alert('⚠️ Veuillez saisir un identifiant pour le PC Base Arrière');
    return;
}
if (selectedMode === 'base' && typeBase === 'recopie' && !auteurPapier.trim()) {
    alert('⚠️ Veuillez indiquer qui a rédigé la main courante papier');
    return;
}
if (!['terrain', 'base'].includes(selectedMode)) {
    alert('⚠️ Veuillez sélectionner un mode');
    return;
}
try {
    if (selectedMode === 'terrain') {
        // PC de Terrain : mode principale, numérotation simple
        onConfirm('principale', '');
    } else {
        // PC Base Arrière : mode secondaire, avec identifiant
        onConfirm('secondaire', identifiant.trim(),
            typeBase === 'recopie' ? { auteur: auteurPapier.trim(), commenceLe: new Date().toISOString() } : null);
    }
} catch (error) {
    console.error('Erreur sélection du mode :', error);
    alert('⚠️ Une erreur est survenue lors de la configuration du mode. Veuillez réessayer.');
}
    };

    return (
<div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 modal-overlay">
    <div className="bg-white rounded-lg shadow-2xl max-w-3xl w-full p-8">
        <div className="text-center mb-8">
            <h1 className="text-3xl font-bold text-blue-800 mb-2">Application SSF Unifiée{APP_VERSION ? ' - Version ' + APP_VERSION : ''}</h1>
            <p className="text-xl text-gray-700">Choisissez votre mode d'utilisation</p>
        </div>

        <div className="space-y-6">
            {/* Mode PC de Terrain */}
            <div 
                onClick={() => setSelectedMode('terrain')}
                className={`border-4 rounded-lg p-6 cursor-pointer transition-all ${
                    selectedMode === 'terrain' 
                        ? 'border-blue-600 bg-blue-50' 
                        : 'border-gray-300 hover:border-blue-400 hover:bg-gray-50'
                }`}
            >
                <div className="flex items-center gap-4">
                    <div className="text-5xl">🎯</div>
                    <div className="flex-1">
                        <h2 className="text-2xl font-bold text-gray-800 mb-2">
                            PC de Terrain 🏛️ (Poste Maître)
                        </h2>
                        <p className="text-gray-700 mb-2">
                            Gestion complète : Main Courante + Planning + Équipes
                        </p>
                        <p className="text-sm text-gray-600 font-mono bg-gray-100 px-3 py-1 rounded inline-block">
                            Numérotation : 001, 002, 003...
                        </p>
                    </div>
                    <div className="text-3xl">
                        {selectedMode === 'terrain' ? '✅' : '○'}
                    </div>
                </div>
            </div>

            {/* Mode PC Base Arrière */}
            <div 
                onClick={() => setSelectedMode('base')}
                className={`border-4 rounded-lg p-6 cursor-pointer transition-all ${
                    selectedMode === 'base' 
                        ? 'border-amber-600 bg-amber-50' 
                        : 'border-gray-300 hover:border-amber-400 hover:bg-gray-50'
                }`}
            >
                <div className="flex items-center gap-4">
                    <div className="text-5xl">🚗</div>
                    <div className="flex-1">
                        <h2 className="text-2xl font-bold text-gray-800 mb-2">
                            PC Base Arrière 📡
                        </h2>
                        <p className="text-gray-700 mb-2">
                            (Alerte, véhicule, poste avancé, dispositif mobile)
                        </p>
                        <p className="text-sm text-gray-600 font-mono bg-gray-100 px-3 py-1 rounded inline-block mb-3">
                            Numérotation avec préfixe : MC2-001, VEHICULE1-001...
                        </p>
                        {selectedMode === 'base' && (
                            <div>
                                <label className="block text-sm font-semibold mb-2 text-gray-700">
                                    Identifiant de ce PC :
                                </label>
                                <input
                                    type="text"
                                    value={identifiant}
                                    onChange={(e) => setIdentifiant(e.target.value.toUpperCase())}
                                    placeholder="Ex: MC2, VEHICULE1, BASE-A..."
                                    className="w-full px-4 py-3 border-2 border-amber-400 rounded-lg text-lg font-mono focus:border-amber-600 focus:outline-none"
                                    maxLength="15"
                                    autoFocus
                                />
                                <p className="text-xs text-gray-500 mt-2">
                                    Les événements seront numérotés : 
                                    <span className="font-mono bg-gray-100 px-2 py-1 rounded ml-1">
                                        {identifiant || 'XXX'}-001, {identifiant || 'XXX'}-002...
                                    </span>
                                </p>
                                <div className="mt-4 space-y-2" onClick={(e) => e.stopPropagation()}>
                                    <label className="flex items-start gap-2 cursor-pointer">
                                        <input type="radio" name="type-base" checked={typeBase === 'direct'} onChange={() => setTypeBase('direct')} className="mt-1" />
                                        <span><strong>Saisie en direct</strong> <span className="text-sm text-gray-600">— les événements sont notés au fur et à mesure</span></span>
                                    </label>
                                    <label className="flex items-start gap-2 cursor-pointer">
                                        <input type="radio" name="type-base" checked={typeBase === 'recopie'} onChange={() => setTypeBase('recopie')} className="mt-1" />
                                        <span><strong>📝 Recopie d'une main courante papier</strong> <span className="text-sm text-gray-600">— après coup, avec la date et l'heure écrites sur le papier</span></span>
                                    </label>
                                    {typeBase === 'recopie' && (
                                        <div className="ml-6">
                                            <label className="block text-sm font-semibold mb-1 text-gray-700">
                                                Rédigée sur papier par :
                                            </label>
                                            <input
                                                type="text"
                                                value={auteurPapier}
                                                onChange={(e) => setAuteurPapier(e.target.value)}
                                                placeholder="Ex: Martin DUPONT"
                                                className="w-full px-3 py-2 border-2 border-amber-400 rounded-lg focus:border-amber-600 focus:outline-none"
                                            />
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                    <div className="text-3xl">
                        {selectedMode === 'base' ? '✅' : '○'}
                    </div>
                </div>
            </div>
        </div>

        <div className="mt-8 flex gap-4">
            <button
                onClick={handleConfirm}
                className="flex-1 bg-green-600 text-white px-6 py-4 rounded-lg hover:bg-green-700 font-bold text-lg transition-all hover:scale-105"
            >
                ✓ Confirmer et Démarrer
            </button>
        </div>

        <div className="mt-6 p-4 bg-blue-50 rounded-lg border border-blue-200">
            <p className="text-sm text-blue-900">
                <strong>💡 Information :</strong> Toutes les données sont enregistrées sur ce PC.
                D'autres postes (PC, tablettes) peuvent s'y connecter par le réseau local : bouton « 🌐 Mode réseau ».
            </p>
        </div>
    </div>
</div>
    );
};
// Modal d'import/fusion des MC Secondaires
const ImportMcModal = ({ events, actions, onClose }) => {
    const [importedData, setImportedData] = React.useState(null);
    const [mergePreview, setMergePreview] = React.useState([]);
    const [showConfirm, setShowConfirm] = React.useState(false);
    useCloseOnEscape(onClose);

    const handleFileUpload = (e) => {
const file = e.target.files[0];
if (!file) return;

const reader = new FileReader();
reader.onload = (event) => {
    try {
        const data = JSON.parse(event.target.result);
        
        // Vérifier que c'est bien une MC secondaire
        if (!data.mcMode || data.mcMode !== 'secondaire') {
            alert('⚠️ Ce fichier ne semble pas être une Main Courante Secondaire valide.');
            return;
        }

        if (!data.mcIdentifiant) {
            alert('⚠️ Cette Main Courante Secondaire n\'a pas d\'identifiant.');
            return;
        }

        setImportedData(data);
        generateMergePreview(data);
        setShowConfirm(true);
    } catch (error) {
        alert('❌ Erreur lors de la lecture du fichier : ' + error.message);
    }
};
reader.readAsText(file);
    };

    // Fusionne et trie par date/heure : pour l'aperçu, puis de nouveau à la confirmation sur
    // l'état le plus récent (un événement ajouté pendant l'aperçu n'est pas perdu)
    const fusionner = (base, data) => {
const importedEvents = separerDejaImportes(base, data.events || []).nouveaux;
const allEvents = [...base, ...importedEvents];

// Trier par timestamp (convertir dateHeure en timestamp pour comparaison)
allEvents.sort((a, b) => {
    const dateA = parseFrenchDate(a.dateHeure);
    const dateB = parseFrenchDate(b.dateHeure);
    return dateA - dateB;
});

return allEvents;
    };

    const generateMergePreview = (data) => {
setMergePreview(fusionner(events, data));
    };

    const parseFrenchDate = (dateStr) => {
// Format: "DD/MM/YYYY HH:MM:SS" ou "DD/MM/YYYY à HH:MM:SS"
try {
    const parts = dateStr.replace(' à ', ' ').split(/[\/\s:]/);
    if (parts.length >= 5) {
        const [day, month, year, hour, minute] = parts.map(p => parseInt(p, 10));
        return new Date(year, month - 1, day, hour, minute);
    }
} catch (e) {
    // En cas d'erreur, utiliser l'ID pour l'ordre
}
return new Date(0);
    };

    const confirmMerge = () => {
if (!importedData) return;

try {
    // Fusion triée par date/heure et prochain numéro au-delà des numéros importés (action nommée)
    // (les lignes déjà présentes sont écartées, ici pour le message et dans l'action elle-même)
    const { nouveaux, doublons } = separerDejaImportes(events, importedData.events || []);
    actions.importerMCSecondaire(nouveaux);

    alert(`✓ ${nouveaux.length} événement(s) de la MC "${importedData.mcIdentifiant}" fusionné(s) avec succès !` +
        (doublons.length ? `\n${doublons.length} déjà présent(s), non importé(s) en double.` : ''));
} catch (error) {
    console.error('Erreur lors de la fusion des événements importés :', error);
    alert('❌ Une erreur est survenue pendant la fusion. La fenêtre va se fermer sans appliquer la fusion.');
} finally {
    onClose();
}
    };

    // Lignes du fichier déjà présentes dans la main courante (MC déjà importée)
    const tri = importedData ? separerDejaImportes(events, importedData.events || []) : { nouveaux: [], doublons: [] };
    const dejaImportes = tri.doublons, nouveauxAImporter = tri.nouveaux.length;

    const getSourceBadge = (event) => {
if (!event.numero || !event.numero.match(/^[A-Z]+[0-9]*-/)) {
    return <span className="bg-blue-500 text-white px-2 py-1 rounded text-xs font-bold">PC</span>;
}
const prefix = event.numero.split('-')[0];
return <span className="bg-amber-500 text-white px-2 py-1 rounded text-xs font-bold">{prefix}</span>;
    };

    return (
<div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[100] p-4 modal-overlay">
    <div className="bg-white rounded-lg shadow-2xl max-w-6xl w-full max-h-[90vh] overflow-auto">
        <div className="p-6">
            <div className="flex justify-between items-center mb-6">
                <h2 className="text-2xl font-bold">📥 Importer et Fusionner une MC Secondaire</h2>
                <button onClick={onClose} className="text-gray-500 hover:text-gray-700 text-2xl">×</button>
            </div>

            {!showConfirm ? (
                <div>
                    <div className="bg-amber-50 border-2 border-amber-300 rounded-lg p-6 mb-6">
                        <h3 className="text-lg font-bold text-amber-900 mb-3">📋 Instructions</h3>
                        <ol className="space-y-2 text-sm text-gray-700">
                            <li className="flex gap-2">
                                <span className="font-bold">1.</span>
                                <span>Sélectionnez le fichier JSON exporté depuis une Main Courante Secondaire</span>
                            </li>
                            <li className="flex gap-2">
                                <span className="font-bold">2.</span>
                                <span>Vérifiez l'aperçu de la fusion chronologique</span>
                            </li>
                            <li className="flex gap-2">
                                <span className="font-bold">3.</span>
                                <span>Confirmez la fusion - les événements seront triés par ordre chronologique</span>
                            </li>
                        </ol>
                        <p className="mt-4 text-amber-800 font-semibold text-sm">
                            ⚠️ Important : L'identifiant de la MC secondaire sera conservé pour tracer l'origine de chaque événement.
                        </p>
                    </div>

                    <div className="border-4 border-dashed border-blue-300 rounded-lg p-8 text-center hover:border-blue-500 transition-colors">
                        <input
                            type="file"
                            accept=".json"
                            onChange={handleFileUpload}
                            className="hidden"
                            id="mc-file-input"
                        />
                        <label htmlFor="mc-file-input" className="cursor-pointer">
                            <div className="text-6xl mb-4">📂</div>
                            <p className="text-xl font-bold text-blue-800 mb-2">
                                Cliquez pour sélectionner un fichier
                            </p>
                            <p className="text-gray-600">
                                Formats acceptés : .json (Main Courante exportée)
                            </p>
                        </label>
                    </div>
                </div>
            ) : (
                <div>
                    <div className="bg-green-50 border-2 border-green-300 rounded-lg p-4 mb-6">
                        <h3 className="text-lg font-bold text-green-900 mb-2">✓ Fichier chargé avec succès</h3>
                        <div className="grid grid-cols-2 gap-4 text-sm">
                            <div>
                                <strong>Identifiant MC :</strong>
                                <span className="ml-2 bg-amber-500 text-white px-3 py-1 rounded font-bold">
                                    {importedData.mcIdentifiant}
                                </span>
                            </div>
                            <div>
                                <strong>Événements :</strong>
                                <span className="ml-2">{importedData.events.length}</span>
                            </div>
                            <div>
                                <strong>Date export :</strong>
                                <span className="ml-2">{new Date(importedData.timestamp).toLocaleString('fr-FR')}</span>
                            </div>
                            <div>
                                <strong>Total après fusion :</strong>
                                <span className="ml-2 font-bold">{mergePreview.length} événements</span>
                            </div>
                        </div>
                    </div>

                    {dejaImportes.length > 0 && (
                        <div className={`${nouveauxAImporter === 0 ? 'bg-red-50 border-red-300 text-red-900' : 'bg-amber-50 border-amber-300 text-amber-900'} border-2 rounded-lg p-4 mb-6 font-semibold`}>
                            {nouveauxAImporter === 0
                                ? `⚠️ Les ${dejaImportes.length} événements de cette MC sont déjà dans la main courante : elle a déjà été importée. Il n'y a rien à fusionner.`
                                : `⚠️ ${dejaImportes.length} événement(s) de cette MC sont déjà dans la main courante (déjà importés) : ils ne seront pas remis en double. ${nouveauxAImporter} nouvel(s) événement(s) seront fusionnés.`}
                        </div>
                    )}

                    <div className="mb-6">
                        <h3 className="font-bold text-lg mb-3">📊 Aperçu de la fusion chronologique</h3>
                        <div className="bg-gray-50 rounded-lg px-4 pb-2 max-h-96 overflow-y-auto border">
                            <table className="w-full text-sm">
                                <thead className="sticky top-0 bg-gray-200">
                                    <tr>
                                        <th className="p-2 text-left">Source</th>
                                        <th className="p-2 text-left">N°</th>
                                        <th className="p-2 text-left">Date/Heure</th>
                                        <th className="p-2 text-left">Événement</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {mergePreview.map((event, idx) => (
                                        <tr key={idx} className="border-t hover:bg-gray-100">
                                            <td className="p-2">{getSourceBadge(event)}</td>
                                            <td className="p-2 font-mono font-bold">{event.numero}</td>
                                            <td className="p-2 text-xs">{event.dateHeure}</td>
                                            <td className="p-2 truncate max-w-md">{event.evenement.substring(0, 80)}...</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    <div className="flex gap-4">
                        <button
                            onClick={confirmMerge}
                            disabled={nouveauxAImporter === 0}
                            className="flex-1 bg-green-600 text-white px-6 py-3 rounded-lg hover:bg-green-700 font-bold text-lg disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            ✓ Confirmer la Fusion
                        </button>
                        <button
                            onClick={() => {
                                setShowConfirm(false);
                                setImportedData(null);
                                setMergePreview([]);
                            }}
                            className="px-6 py-3 bg-gray-300 text-gray-700 rounded-lg hover:bg-gray-400 font-semibold"
                        >
                            ← Retour
                        </button>
                    </div>
                </div>
            )}
        </div>
    </div>
</div>
    );
};

// ============================================
// MODAL - CLÔTURE DU SECOURS
// ============================================
// Remplace window.prompt() (non supporté par Electron : ne s'affiche jamais
// et renvoie null, ce qui bloquait silencieusement toute clôture dès qu'un
// événement existait déjà dans la main courante).
let ClotureModal = ({ dernierEvenement, onConfirm, onCancel }) => {
    useCloseOnEscape(onCancel);
    const now = new Date();
    const dernierTs = dernierEvenement ? new Date(dernierEvenement.isoTimestamp) : null;
    const diffMin = dernierTs ? Math.round((now - dernierTs) / 60000) : null;
    const fmt = (d) => d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

    return (
        <div className="fixed inset-0 flex items-center justify-center z-[200] p-4 modal-overlay" style={{ backgroundColor: 'rgba(0,0,0,0.85)' }}>
            <div className="bg-white rounded-2xl shadow-2xl w-full overflow-hidden" style={{ maxWidth: '480px' }}>
                <div className="p-5 text-center" style={{ backgroundColor: '#7f1d1d' }}>
                    <div className="text-4xl mb-1">🔒</div>
                    <h1 className="text-xl font-black text-white tracking-wide">Clôturer le secours</h1>
                </div>
                <div className="p-5 space-y-3">
                    {dernierTs && (
                        <p className="text-sm text-gray-600">
                            Dernier événement : <strong>{fmt(dernierTs)}</strong> (N°{dernierEvenement.numero})<br/>
                            Heure actuelle : <strong>{fmt(now)}</strong> (écart : {diffMin} min)
                        </p>
                    )}
                    <p className="text-sm font-semibold text-gray-700">Choisissez la date/heure de clôture :</p>
                    <div className="space-y-2">
                        {dernierTs && (
                            <button
                                onClick={() => onConfirm(new Date(dernierTs.getTime() + 60000))}
                                className="w-full text-left px-4 py-2 border border-red-300 rounded-lg hover:bg-red-50 font-medium text-sm"
                            >
                                Dernier événement + 1 min — {fmt(new Date(dernierTs.getTime() + 60000))}
                            </button>
                        )}
                        {dernierTs && (
                            <button
                                onClick={() => onConfirm(new Date(dernierTs.getTime() + 300000))}
                                className="w-full text-left px-4 py-2 border border-red-300 rounded-lg hover:bg-red-50 font-medium text-sm"
                            >
                                Dernier événement + 5 min — {fmt(new Date(dernierTs.getTime() + 300000))}
                            </button>
                        )}
                        <button
                            onClick={() => onConfirm(now)}
                            className="w-full text-left px-4 py-2 border border-red-300 rounded-lg hover:bg-red-50 font-medium text-sm"
                        >
                            Heure actuelle — {fmt(now)}
                        </button>
                    </div>
                    <button
                        onClick={onCancel}
                        className="w-full mt-2 py-2 rounded-lg text-sm font-semibold text-gray-600 hover:bg-gray-100 border"
                    >
                        Annuler
                    </button>
                </div>
            </div>
        </div>
    );
};
