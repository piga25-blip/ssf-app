// ============================================
// MODAL - RECHERCHE MAIN COURANTE
// ============================================
const RechercheMainCouranteModal = ({ events, onClose }) => {
    const [searchTerm, setSearchTerm] = useState('');
    const [filterType, setFilterType] = useState('all'); // all, important, alert, categories
    const [selectedCategories, setSelectedCategories] = useState([]);
    const [sortColumn, setSortColumn] = useState('numero'); // numero, secretaire, timestamp, categorie
    const [sortDirection, setSortDirection] = useState('desc'); // asc ou desc
    useCloseOnEscape(onClose);

    const now = new Date();

    // Liste des catégories disponibles (liste unique : extrait-partenaire.js)
    const availableCategories = CATEGORIES_MC;

    const getAlertStatus = (event) => {
        if (!event.dateRappel) return null;
        
        const rappelDate = new Date(event.dateRappel + 'T' + (event.heureRappel || '00:00'));
        const diff = rappelDate - now;
        const hours = diff / (1000 * 60 * 60);
        
        if (event.fait) return 'done';
        if (hours < 0) return 'passed';
        if (hours <= 2) return 'urgent';
        return 'scheduled';
    };

    const toggleCategory = (categoryId) => {
        setSelectedCategories(prev => {
            if (prev.includes(categoryId)) {
                return prev.filter(id => id !== categoryId);
            } else {
                return [...prev, categoryId];
            }
        });
    };

    const selectAllCategories = () => {
        setSelectedCategories(availableCategories.map(c => c.id));
    };

    const clearAllCategories = () => {
        setSelectedCategories([]);
    };

    const getFilteredEvents = () => {
        let filtered = events;

        // Filtre par type
        if (filterType === 'important') {
            filtered = filtered.filter(e => e.messageImportant);
        } else if (filterType === 'alert') {
            filtered = filtered.filter(e => e.dateRappel);
        } else if (filterType === 'categories') {
            // Filtre par catégories sélectionnées
            if (selectedCategories.length > 0) {
                filtered = filtered.filter(e => selectedCategories.includes(e.categorie));
            }
        }

        // Filtre par texte de recherche
        if (searchTerm.trim()) {
            filtered = filtered.filter(e => 
                e.evenement.toLowerCase().includes(searchTerm.toLowerCase()) ||
                e.secretaire.toLowerCase().includes(searchTerm.toLowerCase()) ||
                e.numero.includes(searchTerm)
            );
        }

        // Tri selon la colonne et direction sélectionnées
        const ordre = ordreMainCourante(events);
        return filtered.sort((a, b) => {
            let compareA, compareB;

            switch (sortColumn) {
                case 'numero':
                    compareA = ordre.get(a.id);
                    compareB = ordre.get(b.id);
                    break;
                case 'secretaire':
                    compareA = (a.secretaire || '').toLowerCase();
                    compareB = (b.secretaire || '').toLowerCase();
                    break;
                case 'timestamp':
                    compareA = heureLigne(a);
                    compareB = heureLigne(b);
                    break;
                case 'categorie':
                    compareA = (a.categorie || 'autre').toLowerCase();
                    compareB = (b.categorie || 'autre').toLowerCase();
                    break;
                default:
                    compareA = a.id;
                    compareB = b.id;
            }

            if (sortDirection === 'asc') {
                return compareA > compareB ? 1 : compareA < compareB ? -1 : 0;
            } else {
                return compareA < compareB ? 1 : compareA > compareB ? -1 : 0;
            }
        });
    };

    // Fonction pour changer le tri
    const handleSort = (column) => {
        if (sortColumn === column) {
            // Inverser la direction si même colonne
            setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
        } else {
            // Nouvelle colonne : tri décroissant par défaut
            setSortColumn(column);
            setSortDirection('desc');
        }
    };

    const filteredEvents = getFilteredEvents();

    const alertCounts = {
        scheduled: events.filter(e => getAlertStatus(e) === 'scheduled').length,
        urgent: events.filter(e => getAlertStatus(e) === 'urgent').length,
        passed: events.filter(e => getAlertStatus(e) === 'passed').length,
        done: events.filter(e => getAlertStatus(e) === 'done').length
    };

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 modal-overlay">
            <div className="bg-white rounded-lg shadow-2xl max-w-6xl w-full max-h-[90vh] overflow-auto">
                <div className="p-6">
                    <div className="flex justify-between items-center mb-6">
                        <h2 className="text-2xl font-bold">🔍 Recherche Main Courante</h2>
                        <button onClick={onClose} className="text-gray-500 hover:text-gray-700 text-2xl">×</button>
                    </div>

                    {/* Barre de recherche */}
                    <div className="mb-4">
                        <input 
                            type="text" 
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            placeholder="🔍 Rechercher un événement, secrétaire, numéro..."
                            className="w-full px-4 py-3 border-2 border-blue-300 rounded-lg text-lg focus:border-blue-500 focus:outline-none"
                            autoFocus
                        />
                    </div>

                    {/* Filtres rapides */}
                    <div className="flex gap-3 mb-6 flex-wrap">
                        <button 
                            onClick={() => setFilterType('all')}
                            className={`px-4 py-2 rounded-lg font-semibold ${filterType === 'all' ? 'bg-blue-600 text-white' : 'bg-gray-200 hover:bg-gray-300'}`}
                        >
                            Tous ({events.length})
                        </button>
                        <button 
                            onClick={() => setFilterType('important')}
                            className={`px-4 py-2 rounded-lg font-semibold ${filterType === 'important' ? 'bg-red-600 text-white' : 'bg-gray-200 hover:bg-gray-300'}`}
                        >
                            ⚠️ Messages Importants ({events.filter(e => e.messageImportant).length})
                        </button>
                        <button 
                            onClick={() => setFilterType('alert')}
                            className={`px-4 py-2 rounded-lg font-semibold ${filterType === 'alert' ? 'bg-orange-600 text-white' : 'bg-gray-200 hover:bg-gray-300'}`}
                        >
                            🔔 Avec Alerte ({events.filter(e => e.dateRappel).length})
                        </button>
                        <button 
                            onClick={() => setFilterType('categories')}
                            className={`px-4 py-2 rounded-lg font-semibold ${filterType === 'categories' ? 'bg-purple-600 text-white' : 'bg-gray-200 hover:bg-gray-300'}`}
                        >
                            🏷️ Catégories ({events.length})
                        </button>
                    </div>

                    {/* Interface de sélection des catégories */}
                    {filterType === 'categories' && (
                        <div className="mb-6 bg-purple-50 border-2 border-purple-200 rounded-lg p-4">
                            <div className="flex justify-between items-center mb-4">
                                <h3 className="text-lg font-bold text-purple-800">🏷️ Filtrer par Catégories</h3>
                                <div className="flex gap-2">
                                    <button 
                                        onClick={selectAllCategories}
                                        className="bg-purple-600 text-white px-3 py-1 rounded hover:bg-purple-700 text-sm font-semibold"
                                    >
                                        ✓ Tout sélectionner
                                    </button>
                                    <button 
                                        onClick={clearAllCategories}
                                        className="bg-gray-500 text-white px-3 py-1 rounded hover:bg-gray-600 text-sm font-semibold"
                                    >
                                        ✗ Tout décocher
                                    </button>
                                </div>
                            </div>
                            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
                                {availableCategories.map(category => {
                                    const count = events.filter(e => e.categorie === category.id).length;
                                    const isSelected = selectedCategories.includes(category.id);
                                    const colorClasses = {
                                        red: isSelected ? 'bg-red-100 border-red-500 border-2' : 'bg-red-50 border-red-200',
                                        blue: isSelected ? 'bg-blue-100 border-blue-500 border-2' : 'bg-blue-50 border-blue-200',
                                        green: isSelected ? 'bg-green-100 border-green-500 border-2' : 'bg-green-50 border-green-200',
                                        purple: isSelected ? 'bg-purple-100 border-purple-500 border-2' : 'bg-purple-50 border-purple-200',
                                        indigo: isSelected ? 'bg-indigo-100 border-indigo-500 border-2' : 'bg-indigo-50 border-indigo-200',
                                        orange: isSelected ? 'bg-orange-100 border-orange-500 border-2' : 'bg-orange-50 border-orange-200',
                                        yellow: isSelected ? 'bg-yellow-100 border-yellow-500 border-2' : 'bg-yellow-50 border-yellow-200',
                                        gray: isSelected ? 'bg-gray-200 border-gray-500 border-2' : 'bg-gray-100 border-gray-300',
                                        cyan: isSelected ? 'bg-cyan-100 border-cyan-500 border-2' : 'bg-cyan-50 border-cyan-200',
                                        pink: isSelected ? 'bg-pink-100 border-pink-500 border-2' : 'bg-pink-50 border-pink-200'
                                    };
                                    return (
                                        <label 
                                            key={category.id}
                                            className={`flex items-center gap-2 p-3 rounded-lg border cursor-pointer hover:shadow-md transition ${colorClasses[category.couleur]}`}
                                        >
                                            <input 
                                                type="checkbox"
                                                checked={isSelected}
                                                onChange={() => toggleCategory(category.id)}
                                                className="w-5 h-5 cursor-pointer"
                                            />
                                            <div className="flex-1">
                                                <div className="font-semibold text-sm">{category.nom}</div>
                                                <div className="text-xs text-gray-600">({count} événement{count !== 1 ? 's' : ''})</div>
                                            </div>
                                        </label>
                                    );
                                })}
                            </div>
                            <div className="mt-3 text-sm text-gray-600">
                                {selectedCategories.length > 0 
                                    ? `${selectedCategories.length} catégorie(s) sélectionnée(s)` 
                                    : 'Aucune catégorie sélectionnée - Sélectionnez au moins une catégorie pour filtrer'}
                            </div>
                        </div>
                    )}

                    {/* Statistiques alertes */}
                    {filterType === 'alert' && (
                        <div className="grid grid-cols-4 gap-3 mb-4">
                            <div className="bg-blue-50 p-3 rounded-lg text-center">
                                <div className="text-2xl font-bold text-blue-600">{alertCounts.scheduled}</div>
                                <div className="text-sm text-gray-600">Programmées</div>
                            </div>
                            <div className="bg-orange-50 p-3 rounded-lg text-center">
                                <div className="text-2xl font-bold text-orange-600">{alertCounts.urgent}</div>
                                <div className="text-sm text-gray-600">Urgentes (≤2h)</div>
                            </div>
                            <div className="bg-red-50 p-3 rounded-lg text-center">
                                <div className="text-2xl font-bold text-red-600">{alertCounts.passed}</div>
                                <div className="text-sm text-gray-600">Dépassées</div>
                            </div>
                            <div className="bg-green-50 p-3 rounded-lg text-center">
                                <div className="text-2xl font-bold text-green-600">{alertCounts.done}</div>
                                <div className="text-sm text-gray-600">Réalisées</div>
                            </div>
                        </div>
                    )}

                    {/* Résultats */}
                    <div className="bg-gray-50 rounded-lg p-4">
                        <div className="mb-3 flex items-center justify-between">
                            <div className="font-semibold">
                                Résultats : {filteredEvents.length} événement(s)
                            </div>
                            {/* Contrôles de tri */}
                            <div className="flex items-center gap-2 text-sm">
                                <span className="text-gray-600">Trier par :</span>
                                <button
                                    onClick={() => handleSort('numero')}
                                    className={`px-3 py-1 rounded ${sortColumn === 'numero' ? 'bg-blue-600 text-white' : 'bg-white text-gray-700 hover:bg-gray-100'}`}
                                >
                                    N° {sortColumn === 'numero' && (sortDirection === 'asc' ? '↑' : '↓')}
                                </button>
                                <button
                                    onClick={() => handleSort('timestamp')}
                                    className={`px-3 py-1 rounded ${sortColumn === 'timestamp' ? 'bg-blue-600 text-white' : 'bg-white text-gray-700 hover:bg-gray-100'}`}
                                >
                                    Date {sortColumn === 'timestamp' && (sortDirection === 'asc' ? '↑' : '↓')}
                                </button>
                                <button
                                    onClick={() => handleSort('secretaire')}
                                    className={`px-3 py-1 rounded ${sortColumn === 'secretaire' ? 'bg-blue-600 text-white' : 'bg-white text-gray-700 hover:bg-gray-100'}`}
                                >
                                    Secrétaire {sortColumn === 'secretaire' && (sortDirection === 'asc' ? '↑' : '↓')}
                                </button>
                                <button
                                    onClick={() => handleSort('categorie')}
                                    className={`px-3 py-1 rounded ${sortColumn === 'categorie' ? 'bg-blue-600 text-white' : 'bg-white text-gray-700 hover:bg-gray-100'}`}
                                >
                                    Catégorie {sortColumn === 'categorie' && (sortDirection === 'asc' ? '↑' : '↓')}
                                </button>
                            </div>
                        </div>
                        <div className="max-h-96 overflow-y-auto">
                            {filteredEvents.length > 0 ? (
                                <div className="space-y-3">
                                    {filteredEvents.map(event => {
                                        const alertStatus = getAlertStatus(event);
                                        return (
                                            <div key={event.id} className="bg-white p-4 rounded-lg border-2 border-gray-200 hover:border-blue-400 transition">
                                                <div className="flex justify-between items-start mb-2">
                                                    <div className="flex items-center gap-3">
                                                        <span className="font-bold text-blue-700 text-lg">N°{event.numero}</span>
                                                        {event.messageImportant && (
                                                            <span className="bg-red-600 text-white px-2 py-1 rounded text-xs font-bold">IMPORTANT</span>
                                                        )}
                                                        {alertStatus && (
                                                            <span className={`px-2 py-1 rounded text-xs font-bold ${
                                                                alertStatus === 'urgent' ? 'bg-orange-600 text-white' :
                                                                alertStatus === 'passed' ? 'bg-red-600 text-white' :
                                                                alertStatus === 'done' ? 'bg-green-600 text-white' :
                                                                'bg-blue-600 text-white'
                                                            }`}>
                                                                {alertStatus === 'urgent' ? '🔔 URGENT' :
                                                                 alertStatus === 'passed' ? '⚠️ DÉPASSÉE' :
                                                                 alertStatus === 'done' ? '✓ FAITE' :
                                                                 '📅 PROGRAMMÉE'}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <div className="text-sm text-gray-500">{event.dateHeure}</div>
                                                </div>
                                                <div className="mb-2">
                                                    <span className="text-sm font-semibold text-gray-600">Secrétaire: </span>
                                                    <span className="text-sm">{event.secretaire}</span>
                                                </div>
                                                {event.categorie && (
                                                    <div className="mb-2">
                                                        <span className="text-sm font-semibold text-gray-600">Catégorie: </span>
                                                        <span className={`inline-flex items-center px-2 py-1 rounded text-xs font-semibold ${
                                                            availableCategories.find(c => c.id === event.categorie)?.couleur === 'red' ? 'bg-red-100 text-red-800' :
                                                            availableCategories.find(c => c.id === event.categorie)?.couleur === 'blue' ? 'bg-blue-100 text-blue-800' :
                                                            availableCategories.find(c => c.id === event.categorie)?.couleur === 'green' ? 'bg-green-100 text-green-800' :
                                                            availableCategories.find(c => c.id === event.categorie)?.couleur === 'purple' ? 'bg-purple-100 text-purple-800' :
                                                            availableCategories.find(c => c.id === event.categorie)?.couleur === 'indigo' ? 'bg-indigo-100 text-indigo-800' :
                                                            availableCategories.find(c => c.id === event.categorie)?.couleur === 'orange' ? 'bg-orange-100 text-orange-800' :
                                                            availableCategories.find(c => c.id === event.categorie)?.couleur === 'yellow' ? 'bg-yellow-100 text-yellow-800' :
                                                            availableCategories.find(c => c.id === event.categorie)?.couleur === 'gray' ? 'bg-gray-100 text-gray-800' :
                                                            availableCategories.find(c => c.id === event.categorie)?.couleur === 'cyan' ? 'bg-cyan-100 text-cyan-800' :
                                                            'bg-pink-100 text-pink-800'
                                                        }`}>
                                                            {availableCategories.find(c => c.id === event.categorie)?.nom}
                                                        </span>
                                                    </div>
                                                )}
                                                <div className="text-gray-700 whitespace-pre-line">{event.evenement}</div>
                                                {event.dateRappel && (
                                                    <div className="mt-3 bg-blue-50 p-2 rounded text-sm">
                                                        <span className="font-semibold">Rappel: </span>
                                                        {new Date(event.dateRappel).toLocaleDateString('fr-FR')} à {event.heureRappel}
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            ) : (
                                <div className="text-center py-12 text-gray-500">
                                    <p className="text-lg">Aucun événement trouvé</p>
                                    <p className="text-sm">Modifiez vos critères de recherche</p>
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="mt-6 flex justify-end">
                        <button onClick={onClose} className="bg-gray-500 text-white px-6 py-2 rounded-lg hover:bg-gray-600 font-semibold">
                            Fermer
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

// ============================================
// HISTORIQUE DES CORRECTIONS D'UNE LIGNE (lot 2, décision 9)
// ============================================
// « Corrigée par X à HH:MM » ; un clic affiche les versions précédentes (rien n'est jamais effacé).
// Une ligne saisie sur un autre poste du réseau indique ce poste.
const LIBELLES_CHAMPS = {
    evenement: 'Événement', secretaire: 'Secrétaire', categorie: 'Catégorie', messageImportant: 'Important',
    dateRappel: 'Date de rappel', heureRappel: 'Heure de rappel', expediteur: 'Message venant de',
    destinataire: 'Message à destination de', pointPhone: 'Point phone', personneConcernee: 'Personne concernée',
    equipe: 'Équipe', departDuPC: 'Départ PC', lieuDepart: 'Lieu de départ', sensEntree: 'Sens', fichier: 'Pièce jointe',
    transmission: 'Transmission aux partenaires',
};
const valeurLisible = (v) => v === null || v === undefined || v === '' ? '(vide)' : v === true ? 'oui' : v === false ? 'non'
    : (typeof v === 'object' ? (v.nom || JSON.stringify(v)) : String(v));
const heureCorrection = (iso) => { try { return new Date(iso).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } };

let HistoriqueCorrections = ({ event }) => {
    const [ouvert, setOuvert] = React.useState(false);
    const corrections = event.corrections || [];
    if (corrections.length === 0 && !event.poste) return null;
    const derniere = corrections[corrections.length - 1];
    return (
        <div className="mt-1 text-xs">
            {event.poste && <div className="text-gray-500">📡 Saisie sur {event.poste}</div>}
            {derniere && (
                <button type="button" onClick={(e) => { e.stopPropagation(); setOuvert(!ouvert); }}
                    className="text-amber-700 hover:underline font-semibold" title="Voir les versions précédentes">
                    ✏️ Corrigée par {derniere.par || '?'} le {heureCorrection(derniere.le)}
                    {corrections.length > 1 ? ` (${corrections.length} corrections)` : ''} {ouvert ? '▲' : '▼'}
                </button>
            )}
            {ouvert && (
                <div className="mt-1 border-l-4 border-amber-300 pl-2 space-y-1">
                    {[...corrections].reverse().map((c, i) => (
                        <div key={i} className="text-gray-600">
                            <div className="font-semibold">Avant la correction du {heureCorrection(c.le)} ({c.par || '?'}) :</div>
                            {Object.entries(c.avant || {}).map(([champ, valeur]) => (
                                <div key={champ} className="whitespace-pre-line"><span className="italic">{LIBELLES_CHAMPS[champ] || champ}</span> : {valeurLisible(valeur)}</div>
                            ))}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

// ============================================
// PARTAGE AVEC LES PARTENAIRES (PC pompiers…)
// ============================================
// Réglage des catégories transmises (poste principal) et impression de l'extrait. Les mêmes lignes
// partent en direct vers les postes partenaires du réseau (code partenaire, fenêtre « 🌐 Mode réseau »).
// Document : main courante abrégée et/ou topos choisies (demande du 09/12/2026), imprimé ou enregistré
// dans un fichier à envoyer (copie-secours.js).
const PartagePartenairesModal = ({ events, pointsPhone, missionInfo, clotureInfo, topos = [], teams = [], recherches = [], actions, peutRegler, onClose }) => {
    const etat = { events, pointsPhone, missionInfo, clotureInfo, topos, teams, recherches };
    const cochees = categoriesPartagees(etat);
    const extrait = extraitPartenaire(etat);
    const [destinataire, setDestinataire] = React.useState(() => { try { return localStorage.getItem('ssf_destinataire_partenaire') || ''; } catch (e) { return ''; } });
    const nbExclues = (events || []).filter(e => e && e.transmission === 'non' && cochees.includes(e.categorie || 'autre')).length;
    const nbAjoutees = (events || []).filter(e => e && e.transmission === 'oui' && !cochees.includes(e.categorie || 'autre')).length;
    const basculer = (id) => {
        if (!peutRegler) return;
        const liste = cochees.includes(id) ? cochees.filter(c => c !== id) : [...cochees, id];
        actions.reglerPartagePartenaires(CATEGORIES_MC.map(c => c.id).filter(c => liste.includes(c)));
    };
    const [avecMC, setAvecMC] = React.useState(true);
    const [toposChoisies, setToposChoisies] = React.useState([]);
    const [message, setMessage] = React.useState('');
    const produire = (action) => {
        try { localStorage.setItem('ssf_destinataire_partenaire', destinataire); } catch (e) { /* rien */ }
        if (!avecMC && !toposChoisies.length) { setMessage('⚠️ Cochez la main courante ou au moins une topo.'); return; }
        // Topos : vues comme sur un poste partenaire (sans noms de sauveteurs, ni précision sur la victime)
        const copie = { ...extrait, topo: topoPartenaire(etat) };
        setMessage(action === 'fichier' ? '⏳ Préparation du fichier…' : '');
        produireCopieSecours(copie, { type: 'partenaire', destinataire: destinataire.trim(), mc: avecMC, topos: toposChoisies }, action)
            .then(r => setMessage(r ? `✅ Fichier « ${r.nom} » enregistré (${Math.max(1, Math.round(r.taille / 1024))} Ko) : à joindre à un mail, WhatsApp…` : ''))
            .catch(e => setMessage('⚠️ ' + e.message));
    };
    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50" onClick={onClose}>
            <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
                <div className="bg-red-700 text-white px-6 py-4 rounded-t-lg flex justify-between items-center">
                    <h2 className="text-xl font-bold">🤝 Extrait pour un partenaire</h2>
                    <button onClick={onClose} className="text-2xl leading-none hover:text-gray-200" title="Fermer">×</button>
                </div>
                <div className="p-6 space-y-4">
                    <p className="text-sm text-gray-700">
                        Les lignes des catégories cochées sont transmises aux partenaires (PC pompiers, gendarmerie…),
                        sauf celles marquées <strong>🔒 Ne pas transmettre</strong> ; une ligne marquée <strong>📤 Transmettre</strong> l'est
                        quelle que soit sa catégorie. Ni le secrétaire, ni la personne concernée, ni les pièces jointes ne sont transmis.
                    </p>
                    <div>
                        <div className="font-semibold mb-2">Catégories transmises</div>
                        {!peutRegler && <p className="text-xs text-amber-700 mb-2">Réglage réservé au poste principal.</p>}
                        <div className="grid grid-cols-2 gap-2">
                            {CATEGORIES_MC.map(c => {
                                const n = (events || []).filter(e => e && (e.categorie || 'autre') === c.id).length;
                                return (
                                    <label key={c.id} className={`flex items-center gap-2 p-2 rounded border ${cochees.includes(c.id) ? 'bg-red-50 border-red-300' : 'bg-gray-50 border-gray-200'} ${peutRegler ? 'cursor-pointer' : 'opacity-70'}`}>
                                        <input type="checkbox" className="w-4 h-4" checked={cochees.includes(c.id)} disabled={!peutRegler} onChange={() => basculer(c.id)} />
                                        <span className="text-sm">{c.nom}</span>
                                        <span className="ml-auto text-xs text-gray-500">{n} ligne{n > 1 ? 's' : ''}</span>
                                    </label>
                                );
                            })}
                        </div>
                    </div>
                    <label className={`flex items-start gap-2 p-3 rounded border partage-topo ${topoPartagee(etat) ? 'bg-red-50 border-red-300' : 'bg-gray-50 border-gray-200'} ${peutRegler ? 'cursor-pointer' : 'opacity-70'}`}>
                        <input type="checkbox" className="w-4 h-4 mt-1" checked={topoPartagee(etat)} disabled={!peutRegler}
                            onChange={() => peutRegler && actions.reglerPartageTopo(!topoPartagee(etat))} />
                        <span className="text-sm">
                            <strong>🗺️ Partager l'onglet Topo</strong> (postes partenaires en réseau) : plan et coupe de la cavité, points phone,
                            position de chaque équipe à son dernier appel et son trajet. Les équipes apparaissent avec leur mission et
                            leur nombre de membres, sans les noms des sauveteurs ; pour chaque appel, seulement le point phone et l'heure, jamais le texte du message.
                        </span>
                    </label>
                    <div className="bg-gray-100 rounded p-3 text-sm">
                        <strong>{extrait.lignes.length}</strong> ligne{extrait.lignes.length > 1 ? 's' : ''} transmise{extrait.lignes.length > 1 ? 's' : ''} sur {(events || []).length}
                        {nbExclues > 0 && <span> — dont {nbExclues} 🔒 retenue{nbExclues > 1 ? 's' : ''}</span>}
                        {nbAjoutees > 0 && <span> — dont {nbAjoutees} 📤 ajoutée{nbAjoutees > 1 ? 's' : ''}</span>}
                    </div>
                    <div className="border-t pt-4">
                        <label className="block font-semibold mb-1">Document à remettre ou envoyer</label>
                        <div data-choix-document className="flex flex-wrap gap-2 mb-2 text-sm">
                            <label className="flex items-center gap-1 px-2 py-1 border rounded cursor-pointer">
                                <input type="checkbox" checked={avecMC} onChange={() => setAvecMC(!avecMC)} /> 📋 Main courante abrégée
                            </label>
                            {topos.map(t => (
                                <label key={t.id} className="flex items-center gap-1 px-2 py-1 border rounded cursor-pointer">
                                    <input type="checkbox" data-topo-document={t.id} checked={toposChoisies.includes(t.id)}
                                        onChange={() => setToposChoisies(toposChoisies.includes(t.id) ? toposChoisies.filter(x => x !== t.id) : [...toposChoisies, t.id])} /> 🗺️ {t.nom}
                                </label>
                            ))}
                        </div>
                        <div className="flex flex-wrap gap-2">
                            <input value={destinataire} onChange={(e) => setDestinataire(e.target.value)} placeholder="Transmis à : ex. PC pompiers"
                                className="flex-1 px-3 py-2 border rounded" style={{ minWidth: 160 }} />
                            <button onClick={() => produire('imprimer')} className="bg-red-700 text-white px-4 py-2 rounded font-semibold hover:bg-red-800">🖨️ Imprimer</button>
                            <button data-fichier-partenaire onClick={() => produire('fichier')} className="bg-gray-700 text-white px-4 py-2 rounded font-semibold hover:bg-gray-600">💾 Fichier à envoyer</button>
                        </div>
                        {message && <p className="text-sm mt-2 font-semibold">{message}</p>}
                        <p className="text-xs text-gray-500 mt-1">Chaque topo cochée est imprimée sur sa page, avec les points phone, les repères et les équipes à leur dernier appel (sans les noms des sauveteurs).
                            Le fichier (.html) s'ouvre sur tout ordinateur ou téléphone, sans Internet. Pour un PDF : imprimer avec « Enregistrer au format PDF ».</p>
                    </div>
                    <p className="text-xs text-gray-600 border-t pt-3">
                        🌐 En mode réseau, les postes partenaires reçoivent ces mêmes lignes en direct (et l'onglet Topo s'il est partagé), sans rien d'autre du secours :
                        code partenaire et code QR « Partenaire » dans la fenêtre « 🌐 Mode réseau ».
                    </p>
                </div>
            </div>
        </div>
    );
};

// ============================================
// COPIE POUR LA CRON (conseillers techniques nationaux du SSF, demande du 09/12/2026)
// ============================================
// Document INTERNE SSF, plus complet que l'extrait partenaire (extraitCRON, donnees.js) : demande de
// renforts, effectifs, équipes avec leurs membres, main courante, topos. Imprimé ou enregistré dans un
// fichier à envoyer (copie-secours.js), depuis tout poste SSF (pas depuis un poste partenaire).
const CopieCRONModal = ({ etat, onClose }) => {
    const topos = etat.topos || [];
    const [destinataire, setDestinataire] = React.useState(() => { try { return localStorage.getItem('ssf_destinataire_cron') || 'CRON'; } catch (e) { return 'CRON'; } });
    const [avecMC, setAvecMC] = React.useState(true);
    const [categories, setCategories] = React.useState(() => CATEGORIES_MC.map(c => c.id));
    const [toposChoisies, setToposChoisies] = React.useState(() => topos.map(t => t.id));
    const [avecEquipes, setAvecEquipes] = React.useState(true);
    const [avecEffectifs, setAvecEffectifs] = React.useState(true);
    // Recherche en cavité labyrinthique : tableau SSF 035 complet (case cochée par défaut si la recherche est active)
    const avecLaby = labyrintheActif(etat.missionInfo);
    const [avecRecherche, setAvecRecherche] = React.useState(true);
    const [quantites, setQuantites] = React.useState({});
    const [delai, setDelai] = React.useState('');
    const [commentaire, setCommentaire] = React.useState('');
    const [message, setMessage] = React.useState('');
    const basculer = (liste, setListe, id) => setListe(liste.includes(id) ? liste.filter(x => x !== id) : [...liste, id]);
    const nbRenforts = Object.values(quantites).filter(n => n > 0).length;
    const produire = (action) => {
        try { localStorage.setItem('ssf_destinataire_cron', destinataire); } catch (e) { /* rien */ }
        const copie = extraitCRON(etat, { categories: categories.length === CATEGORIES_MC.length ? null : categories });
        setMessage(action === 'fichier' ? '⏳ Préparation du fichier…' : '');
        produireCopieSecours(copie, { type: 'cron', destinataire: destinataire.trim(), mc: avecMC, topos: toposChoisies, equipes: avecEquipes,
            effectifs: avecEffectifs, recherche: avecLaby && avecRecherche, renforts: { quantites, delai: delai.trim(), commentaire: commentaire.trim() } }, action)
            .then(r => setMessage(r ? `✅ Fichier « ${r.nom} » enregistré (${Math.max(1, Math.round(r.taille / 1024))} Ko) : à joindre à un mail, WhatsApp…` : ''))
            .catch(e => setMessage('⚠️ ' + e.message));
    };
    const caseACocher = (coche, changer, texte, attr = {}) => (
        <label className={`flex items-center gap-2 px-2 py-1 rounded border cursor-pointer ${coche ? 'bg-blue-50 border-blue-300' : 'bg-gray-50 border-gray-200'}`}>
            <input type="checkbox" className="w-4 h-4" checked={coche} onChange={changer} {...attr} /> <span className="text-sm">{texte}</span>
        </label>
    );
    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50" onClick={onClose}>
            <div data-copie-cron className="bg-white rounded-lg shadow-xl max-w-3xl w-full mx-4 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
                <div className="bg-blue-900 text-white px-6 py-4 rounded-t-lg flex justify-between items-center">
                    <h2 className="text-xl font-bold">🧭 Copie pour la CRON</h2>
                    <button onClick={onClose} className="text-2xl leading-none hover:text-gray-200" title="Fermer">×</button>
                </div>
                <div className="p-6 space-y-4">
                    <p className="text-sm text-gray-700">
                        Document <strong>interne SSF</strong> pour les conseillers techniques nationaux : il contient les noms des sauveteurs.
                        Il porte la mention « Document interne SSF – ne pas diffuser » ; pour les pompiers ou la préfecture, utiliser « 🤝 Extrait pour un partenaire ».
                    </p>
                    <div>
                        <div className="font-semibold mb-2">🆘 Demande de renforts {nbRenforts > 0 && <span className="text-red-700">({nbRenforts} besoin{nbRenforts > 1 ? 's' : ''})</span>}</div>
                        <div className="grid grid-cols-2 gap-1">
                            {RENFORTS_CRON.map(r => (
                                <label key={r.id} className={`flex items-center gap-2 px-2 py-1 rounded border ${quantites[r.id] > 0 ? 'bg-red-50 border-red-300' : 'bg-gray-50 border-gray-200'}`}>
                                    <input type="checkbox" className="w-4 h-4" data-renfort={r.id} checked={quantites[r.id] > 0}
                                        onChange={() => setQuantites({ ...quantites, [r.id]: quantites[r.id] > 0 ? 0 : 1 })} />
                                    <span className="text-sm flex-1">{r.nom}</span>
                                    {quantites[r.id] > 0 && <input type="number" min="1" max="99" value={quantites[r.id]} data-quantite-renfort={r.id}
                                        onChange={(e) => setQuantites({ ...quantites, [r.id]: Math.max(0, Math.min(99, parseInt(e.target.value, 10) || 0)) })}
                                        className="w-20 px-1 border rounded text-center" title="Nombre" />}
                                </label>
                            ))}
                        </div>
                        <div className="flex flex-wrap gap-2 mt-2">
                            <input value={delai} onChange={(e) => setDelai(e.target.value)} placeholder="Délai souhaité (ex. : sur site avant 22 h)" className="flex-1 px-3 py-2 border rounded text-sm" style={{ minWidth: 200 }} />
                        </div>
                        <textarea value={commentaire} onChange={(e) => setCommentaire(e.target.value)} rows={2} placeholder="Précisions (matériel, relève, hébergement…)" className="w-full mt-2 px-3 py-2 border rounded text-sm" />
                    </div>
                    <div>
                        <div className="font-semibold mb-2">Contenu de la copie</div>
                        <div className="flex flex-wrap gap-2">
                            {caseACocher(avecEffectifs, () => setAvecEffectifs(!avecEffectifs), '👥 Effectifs (sauveteurs sur site, fonctions, activité)')}
                            {caseACocher(avecEquipes, () => setAvecEquipes(!avecEquipes), '🧗 Équipes et leurs membres')}
                            {caseACocher(avecMC, () => setAvecMC(!avecMC), '📋 Main courante')}
                            {avecLaby && caseACocher(avecRecherche, () => setAvecRecherche(!avecRecherche), '🧭 Tableau SSF 035 (recherche en labyrinthe)', { 'data-recherche-cron': '1' })}
                        </div>
                        {avecMC && (
                            <div className="flex flex-wrap gap-1 mt-2 ml-4">
                                {CATEGORIES_MC.map(c => <span key={c.id}>{caseACocher(categories.includes(c.id), () => basculer(categories, setCategories, c.id), c.nom)}</span>)}
                            </div>
                        )}
                        {topos.length > 0 && (
                            <div className="flex flex-wrap gap-2 mt-2">
                                {topos.map(t => <span key={t.id}>{caseACocher(toposChoisies.includes(t.id), () => basculer(toposChoisies, setToposChoisies, t.id), '🗺️ ' + t.nom, { 'data-topo-cron': t.id })}</span>)}
                            </div>
                        )}
                    </div>
                    <div className="border-t pt-4">
                        <div className="flex flex-wrap gap-2">
                            <input value={destinataire} onChange={(e) => setDestinataire(e.target.value)} placeholder="Transmis à : ex. CRON, CT de permanence"
                                className="flex-1 px-3 py-2 border rounded" style={{ minWidth: 160 }} />
                            <button onClick={() => produire('imprimer')} className="bg-blue-900 text-white px-4 py-2 rounded font-semibold hover:bg-blue-800">🖨️ Imprimer</button>
                            <button data-fichier-cron onClick={() => produire('fichier')} className="bg-gray-700 text-white px-4 py-2 rounded font-semibold hover:bg-gray-600">💾 Fichier à envoyer</button>
                        </div>
                        {message && <p className="text-sm mt-2 font-semibold">{message}</p>}
                        <p className="text-xs text-gray-500 mt-1">
                            Le fichier (.html) s'ouvre sur tout ordinateur ou téléphone, sans Internet ; il montre la situation à l'heure de la copie.
                            Depuis un smartphone relié au réseau du PC (code de session), il s'envoie ensuite par mail ou WhatsApp avec la liaison téléphonique.
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
};

// ============================================
// COMPOSANT MAIN COURANTE
// ============================================
let MainCouranteTab = ({
    events, nextEventNumber, actions, missionInfo, clotureInfo, roleConnexion,
    secretaires, sauveteursSurSiteNoms, teams, sauveteursSurSite,
    showSearchModal, setShowSearchModal, mcMode, mcIdentifiant, mcRecopie,
    pointsPhone, masterSauveteursList, categories,
    currentSecretaire, setCurrentSecretaire, showSecretaireModal, setShowSecretaireModal,
    showAlertsModal, setShowAlertsModal, alertModalPosition, setAlertModalPosition,
    isDraggingAlert, setIsDraggingAlert, dragStartPos, setDragStartPos,
    showGestionPointsPhone, setShowGestionPointsPhone,
    planning, startHour, totalDays, activeSauveteurIds,
    modalRepos, setModalRepos, topos = [], recherches = []
}) => {
    // Civière (onglet Topo) : l'équipe de la ligne la prend, y installe la victime ou la pose
    const civieresMC = civieresDuSecours(topos);
    const [civiereMC, setCiviereMC] = useState({ choix: '', id: '' });
    const [formData, setFormData] = useState({
        secretaire: '',
        messageImportant: false,
        categorie: 'autre',
        fichier: null,
        evenement: '',
        dateRappel: '',
        heureRappel: '',
        expediteur: '',
        destinataire: '',
        pointPhone: '',
        personneConcernee: '',
        equipe: '',
        departDuPC: false,
        lieuDepart: 'souterre',
        sensEntree: null
    });
    // ── Recopie d'une main courante papier (PC Base Arrière) ──────────
    // Chaque ligne prend la date et l'heure écrites sur le papier ; la main courante
    // est rangée dans l'ordre chronologique et renumérotée après chaque ligne.
    const [recopieDate, setRecopieDate] = useState(() => {
        const d = new Date();
        return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    });
    const [recopieHeure, setRecopieHeure] = useState('');
    const [infoRecopie, setInfoRecopie] = useState('');
    const [showPartage, setShowPartage] = useState(false); // fenêtre « 🤝 Extrait pour un partenaire »
    const [showCopieCRON, setShowCopieCRON] = useState(false); // fenêtre « 🧭 Copie pour la CRON »
    const refHeureRecopie = React.useRef(null);
    const horaireRecopie = (date, heure) => {
        if (!date || !heure) return null;
        const d = new Date(date + 'T' + heure);
        return isNaN(d.getTime()) ? null : d;
    };
    // Rangement fait à l'application de l'action (donnees.js) ; ici seulement pour annoncer la place
    const rangerRecopie = (liste) => {
        const rangees = [...liste].sort((a, b) => (Date.parse(a.isoTimestamp) || 0) - (Date.parse(b.isoTimestamp) || 0));
        return rangees.map((e, i) => ({ ...e, numero: `${mcIdentifiant}-${(i + 1).toString().padStart(3, '0')}` }));
    };
    const [insertAfterEvent, setInsertAfterEvent] = useState(null);
    const [insertMode, setInsertMode] = useState('after'); // 'after' (défaut) ou 'before' (insérer avant le tout premier événement)
    const [insertBornes, setInsertBornes] = useState({ min: null, max: null, defaut: null });
    const [membresSelectionnes, setMembresSelectionnes] = useState([]);
    const [modalSelectionMembres, setModalSelectionMembres] = useState(null);
    const [insertFormData, setInsertFormData] = useState({
        secretaire: '',
        messageImportant: false,
        categorie: 'autre',
        fichier: null,
        evenement: '',
        dateRappel: '',
        heureRappel: '',
        expediteur: '',
        destinataire: '',
        pointPhone: '',
        personneConcernee: '',
         equipe: '',
         dateManuelle: '',
         heureManuelle: ''
    });
    const [currentTime, setCurrentTime] = useState(new Date());
    const [rechercheRapide, setRechercheRapide] = useState('');
    const [suggestionPPIgnoree, setSuggestionPPIgnoree] = useState(false);
    useEffect(() => { setSuggestionPPIgnoree(false); }, [formData.evenement]);

    // Détecte si le texte de "Événement" mentionne un point phone (lettre en mot entier,
    // ou nom complet) alors que le champ 📍 Point Phone n'est pas renseigné — beaucoup
    // d'utilisateurs tapent le lieu directement ici au lieu de le sélectionner à côté.
    const suggestionPointPhone = React.useMemo(() => {
        if (formData.pointPhone || !formData.evenement || !formData.evenement.trim()) return null;
        const texte = formData.evenement;
        const echapper = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        for (const pp of pointsPhone) {
            const lettre = typeof pp === 'object' ? pp.lettre : pp;
            if (!lettre) continue;
            const regexLettre = new RegExp('\\b' + echapper(lettre) + '\\b', 'i');
            if (regexLettre.test(texte)) return pp;
        }
        for (const pp of pointsPhone) {
            const nom = typeof pp === 'object' ? pp.nom : '';
            if (nom && nom.length >= 3 && texte.toLowerCase().includes(nom.toLowerCase())) return pp;
        }
        return null;
    }, [formData.evenement, formData.pointPhone, pointsPhone]);
    const [showCategorieAlert, setShowCategorieAlert] = useState(false);
    const [sortColumn, setSortColumn] = useState('numero'); // numero, secretaire, timestamp, categorie
    const [sortDirection, setSortDirection] = useState('desc');
    // Tri par numéro : une ligne venue d'une autre main courante (PCA-003) se range à son heure
    const ordreLignes = React.useMemo(() => ordreMainCourante(events), [events]);
    // ── Refs navigation clavier (formulaire principal MC) ──────────────
    const refDestinataire = React.useRef(null);
    const refEquipe       = React.useRef(null);
    const refVenantDe     = React.useRef(null);
    const refPointPhone   = React.useRef(null);
    const refEvenement    = React.useRef(null);
    const refEnregistrer  = React.useRef(null);
    // Focus sur le 1er champ après enregistrement
    const focusDestinataire = () => setTimeout(() => refDestinataire.current?.focus(), 60);
    // ────────────────────────────────────────────────────────────────────
    const [editingEvent, setEditingEvent] = useState(null); // Événement en cours d'édition
    useCloseOnEscape(() => {
        // handleCancelEdit est défini plus bas dans ce composant ; la closure
        // capture la liaison à jour, résolue au moment où Echap est réellement pressé.
        if (insertAfterEvent) setInsertAfterEvent(null);
        if (editingEvent) handleCancelEdit();
    });
    const [editFormData, setEditFormData] = useState({
        secretaire: '',
        messageImportant: false,
        categorie: 'autre',
        fichier: null,
        evenement: '',
        dateRappel: '',
        heureRappel: '',
        expediteur: '',
        destinataire: '',
        pointPhone: '',
        personneConcernee: '',
        equipe: '',
        departDuPC: false,
        lieuDepart: 'souterre',
        sensEntree: null
    });


    // Mettre à jour le champ secrétaire quand currentSecretaire change
    useEffect(() => {
        if (currentSecretaire) {
            setInsertFormData(prev => ({ ...prev, secretaire: currentSecretaire }));
            setFormData(prev => ({ ...prev, secretaire: currentSecretaire }));
        }
    }, [currentSecretaire]);

    // Créer le mapping sauveteur -> équipe
    const sauveteurToTeamMap = useMemo(() => {
        const map = {};
        teams.filter(t => t.status !== 'dissolved').forEach(team => {
            team.members.forEach(memberId => {
                map[memberId] = team.id;
            });
        });
        return map;
    }, [teams]);

    // Rafraîchir l'heure toutes les 30 secondes pour les alertes
    useEffect(() => {
        const interval = setInterval(() => {
            setCurrentTime(new Date());
        }, 30000);
        return () => clearInterval(interval);
    }, []);

    // Gérer le drag de la modal d'alertes de manière globale
    useEffect(() => {
        const handleMouseMove = (e) => {
            if (isDraggingAlert) {
                setAlertModalPosition({
                    x: Math.max(0, Math.min(window.innerWidth - 600, e.clientX - dragStartPos.x)),
                    y: Math.max(0, Math.min(window.innerHeight - 100, e.clientY - dragStartPos.y))
                });
            }
        };

        const handleMouseUp = () => {
            setIsDraggingAlert(false);
        };

        if (isDraggingAlert) {
            document.addEventListener('mousemove', handleMouseMove);
            document.addEventListener('mouseup', handleMouseUp);
        }

        return () => {
            document.removeEventListener('mousemove', handleMouseMove);
            document.removeEventListener('mouseup', handleMouseUp);
        };
    }, [isDraggingAlert, dragStartPos]);

// Surveillance des alertes geree dans UnifiedSSFApp

    // Fonction de détection automatique de catégorie
    const detectCategorie = (formDataToCheck) => {
        const texte = (formDataToCheck.evenement || '').toLowerCase();
        
        // 🚑 SECOURS - Mots-clés : victime, civière, fiche bilan, blessé, soins, Bilan
        const motsClesSecours = ['victime', 'civière', 'civiere', 'fiche bilan', 'blessé', 'blesse', 'soins', 'trauma', 'brancardage'];
        if (motsClesSecours.some(mot => texte.includes(mot))) {
            return 'secours';
        }
        
        // 📦 LOGISTIQUE - Mots-clés : matériel, équipement, livraison, stock
        const motsClesLogistique = ['matériel', 'materiel', 'équipement', 'equipement', 'livraison', 'stock', 'commande', 'fourniture'];
        if (motsClesLogistique.some(mot => texte.includes(mot))) {
            return 'logistique';
        }
        
        // 💬 COMMUNICATION - Seulement si "Message à destination de" est renseigné
        if (formDataToCheck.destinataire) {
            return 'communication';
        }
        
        // 📍 PROGRESSION - Si départ PC, point phone, personne, équipe, ou expediteur seul
        if (formDataToCheck.departDuPC || formDataToCheck.expediteur || formDataToCheck.pointPhone || formDataToCheck.personneConcernee || formDataToCheck.equipe) {
            return 'progression';
        }
        
        // 🍽️ INTENDANCE - Mots-clés : repas, manger, pause, hébergement
        const motsClesIntendance = ['repas', 'manger', 'déjeuner', 'dejeuner', 'dîner', 'diner', 'pause', 'hébergement', 'hebergement', 'logement'];
        if (motsClesIntendance.some(mot => texte.includes(mot))) {
            return 'intendance';
        }
        
        // ⚠️ INCIDENT - Mots-clés : problème, danger, alerte OU date de rappel
        const motsClesIncident = ['problème', 'probleme', 'incident', 'danger', 'alerte', 'urgence', 'accident', 'panne'];
        if (motsClesIncident.some(mot => texte.includes(mot)) || formDataToCheck.dateRappel) {
            return 'incident';
        }
        
        // 📋 ADMINISTRATIF - Si pièce jointe
        if (formDataToCheck.fichier) {
            return 'administratif';
        }
        
        // 👤 PERSONNEL - Mots-clés : arrivée, départ, sauveteur, relève
        const motsClesPersonnel = ['arrivée', 'arrivee', 'départ', 'depart', 'sauveteur', 'relève', 'releve', 'équipier', 'equipier', 'présence', 'presence'];
        if (motsClesPersonnel.some(mot => texte.includes(mot))) {
            return 'personnel';
        }
        
        // 🎯 AUTRE - Par défaut
        return 'autre';
    };

    // Fonction pour obtenir le niveau de priorité d'une catégorie (plus le nombre est petit, plus c'est prioritaire)
    const getPrioriteCategorie = (categorie) => {
        const priorites = {
            'secours': 1,        // TOUJOURS prioritaire
            'logistique': 2,
            'communication': 3,
            'progression': 4,
            'intendance': 5,
            'incident': 6,
            'administratif': 7,
            'personnel': 8,
            'autre': 9
        };
        return priorites[categorie] || 10;
    };

    // Détecter automatiquement la catégorie quand les champs changent
    useEffect(() => {
        const categorieDetectee = detectCategorie(formData);
        const prioriteActuelle = getPrioriteCategorie(formData.categorie);
        const prioriteDetectee = getPrioriteCategorie(categorieDetectee);
        
        // Changer la catégorie si :
        // 1. La catégorie détectée est plus prioritaire (nombre plus petit)
        // 2. OU la catégorie actuelle est "autre" et une catégorie est détectée
        if (prioriteDetectee < prioriteActuelle || (formData.categorie === 'autre' && categorieDetectee !== 'autre')) {
            setFormData(prev => ({...prev, categorie: categorieDetectee}));
            setShowCategorieAlert(false); // Masquer l'alerte si catégorie détectée
        }
    }, [formData.evenement, formData.expediteur, formData.destinataire, formData.pointPhone, 
        formData.personneConcernee, formData.equipe, formData.fichier, formData.dateRappel]);

    // Calculer le statut d'une alerte
    const getAlertStatus = (event) => {
        if (!event.dateRappel || !event.heureRappel) return null;
        if (event.fait) return 'done';

        const rappelDateTime = new Date(event.dateRappel + 'T' + event.heureRappel);
        const diffMs = rappelDateTime - (clotureInfo ? heureDeCalcul(clotureInfo) : currentTime); // clôturé : arrêté à la clôture
        const diffMinutes = diffMs / (1000 * 60);

        if (diffMinutes < 0) return 'passed'; // Dépassée
        if (diffMinutes <= 10) return 'urgent'; // Moins de 10 minutes
        return 'scheduled'; // Programmée
    };

    // Valider une alerte
    const handleValidateAlert = (event) => {
        // Créer un événement de validation
        const validationEvent = {
            id: nouvelId(),
            isoTimestamp: new Date().toISOString(),
            secretaire: formData.secretaire || 'Système',
            dateHeure: new Date().toLocaleString('fr-FR'),
            messageImportant: false,
            evenement: `✓ Rappel N°${event.numero} réalisé : ${event.evenement.substring(0, 50)}...`,
            numero: NUMERO_AUTO, // attribué à l'application de l'action (préfixe en MC secondaire)
            fait: false
        };
        
        actions.validerRappel(event.id, validationEvent);
    };

    // Fonction pour ouvrir l'édition d'un événement
    const handleEditEvent = (event) => {
        setEditingEvent(event);
        setEditFormData({
            secretaire: event.secretaire || '',
            messageImportant: event.messageImportant || false,
            categorie: event.categorie || 'autre',
            fichier: event.fichier || null,
            evenement: event.evenement || '',
            dateRappel: event.dateRappel || '',
            heureRappel: event.heureRappel || '',
            expediteur: event.expediteur || '',
            destinataire: event.destinataire || '',
            pointPhone: event.pointPhone || '',
            personneConcernee: event.personneConcernee || '',
            equipe: event.equipe || '',
            departDuPC: event.departDuPC || false,
            lieuDepart: event.lieuDepart || 'souterre',
            sensEntree: event.sensEntree !== undefined ? event.sensEntree : null,
            transmission: event.transmission || '',
            ...(event.recopie ? (() => {
                const d = new Date(event.isoTimestamp);
                const p = (n) => String(n).padStart(2, '0');
                return isNaN(d.getTime()) ? { recopieDate: '', recopieHeure: '' }
                    : { recopieDate: d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()), recopieHeure: p(d.getHours()) + ':' + p(d.getMinutes()) };
            })() : {})
        });
    };

    // Fonction pour sauvegarder les modifications
    const handleSaveEdit = () => {
        if (!editFormData.secretaire) {
            alert('Veuillez renseigner le secrétaire');
            return;
        }

        const hasLocationInfo = editFormData.pointPhone || editFormData.personneConcernee || editFormData.equipe;
        if (!editFormData.evenement && !hasLocationInfo) {
            alert('Veuillez renseigner soit un événement, soit au moins une information de localisation');
            return;
        }
        let horaireCorrige = null;
        if (editingEvent.recopie) {
            horaireCorrige = horaireRecopie(editFormData.recopieDate, editFormData.recopieHeure);
            if (!horaireCorrige) {
                alert('📝 Indiquez la date et l\'heure écrites sur le papier pour cette ligne.');
                return;
            }
        }

        actions.modifierLigneMC(editingEvent.id, {
                    ...(horaireCorrige ? { isoTimestamp: horaireCorrige.toISOString(), dateHeure: horaireCorrige.toLocaleString('fr-FR') } : {}),
                    secretaire: editFormData.secretaire,
                    messageImportant: editFormData.messageImportant,
                    categorie: editFormData.categorie,
                    fichier: editFormData.fichier,
                    evenement: editFormData.evenement,
                    dateRappel: editFormData.dateRappel,
                    heureRappel: editFormData.heureRappel,
                    expediteur: editFormData.expediteur,
                    destinataire: editFormData.destinataire,
                    pointPhone: editFormData.pointPhone,
                    personneConcernee: editFormData.personneConcernee,
                    equipe: editFormData.equipe,
                    departDuPC: editFormData.departDuPC,
                    // « Sous-terre » est la valeur par défaut d'une ligne sans lieu de départ : ce n'est pas une correction
                    lieuDepart: (!editingEvent.lieuDepart && editFormData.lieuDepart === 'souterre') ? editingEvent.lieuDepart : editFormData.lieuDepart,
                    sensEntree: editFormData.sensEntree,
                    // Exception au partage : enregistrée seulement si elle est choisie (ou retirée)
                    ...((editFormData.transmission || editingEvent.transmission) ? { transmission: editFormData.transmission || '' } : {})
        }, formData.secretaire || currentSecretaire || '');
        setEditingEvent(null);
        alert('✅ Événement modifié avec succès !');
    };

    // Fonction pour annuler l'édition
    const handleCancelEdit = () => {
        setEditingEvent(null);
        setEditFormData({
            secretaire: '',
            messageImportant: false,
            categorie: 'autre',
            fichier: null,
            evenement: '',
            dateRappel: '',
            heureRappel: '',
            expediteur: '',
            destinataire: '',
            pointPhone: '',
            personneConcernee: '',
            equipe: ''
        });
    };

    // Fonctions de gestion des Points Phone


    // Fonction d'impression de la main courante
    const handlePrintMainCourante = () => {
        // Création d'une nouvelle fenêtre pour l'impression
        const printWindow = window.open('', '_blank');
        
        // Déterminer le titre selon le mode
        const titre = mcMode === 'secondaire' 
            ? `Main Courante Secondaire - ${mcIdentifiant}` 
            : 'Main Courante Principale';
        
        // Statistiques
        const totalEvents = events.length;
        const messagesImportants = events.filter(e => e.messageImportant).length;
        const evenementsFaits = events.filter(e => e.fait).length;
        
        // Même ordre que le tableau (plus récent en haut) : un événement inséré (002a) se range
        // à sa place et non à la fin
        const ordre = ordreMainCourante(events);
        const eventsTries = [...events].sort((a, b) => ordre.get(b.id) - ordre.get(a.id));

        // Construction du HTML pour l'impression
        const printContent = `
            <!DOCTYPE html>
            <html>
            <head>
                <meta charset="UTF-8">
                <title>${titre}</title>
                <style>
                    @media print {
                        @page { margin: 1cm; }
                    }
                    body {
                        font-family: Arial, sans-serif;
                        margin: 20px;
                        color: #000;
                    }
                    .header {
                        text-align: center;
                        margin-bottom: 30px;
                        border-bottom: 3px solid #2563eb;
                        padding-bottom: 20px;
                    }
                    .header h1 {
                        margin: 0;
                        color: #2563eb;
                        font-size: 24px;
                    }
                    .header .subtitle {
                        margin-top: 10px;
                        color: #666;
                        font-size: 14px;
                    }
                    .stats {
                        display: flex;
                        justify-content: space-around;
                        margin-bottom: 30px;
                        padding: 15px;
                        background-color: #f3f4f6;
                        border-radius: 8px;
                    }
                    .stats div {
                        text-align: center;
                    }
                    .stats .label {
                        font-size: 12px;
                        color: #666;
                        margin-bottom: 5px;
                    }
                    .stats .value {
                        font-size: 20px;
                        font-weight: bold;
                        color: #2563eb;
                    }
                    table {
                        width: 100%;
                        border-collapse: collapse;
                        margin-bottom: 20px;
                    }
                    th {
                        background-color: #2563eb;
                        color: white;
                        padding: 12px 8px;
                        text-align: left;
                        font-size: 12px;
                        font-weight: bold;
                    }
                    td {
                        padding: 10px 8px;
                        border-bottom: 1px solid #e5e7eb;
                        font-size: 11px;
                        vertical-align: top;
                    }
                    tr:nth-child(even) {
                        background-color: #f9fafb;
                    }
                    .numero {
                        font-weight: bold;
                        color: #2563eb;
                    }
                    .important {
                        background-color: #fef2f2 !important;
                    }
                    .important .numero {
                        color: #dc2626;
                    }
                    .fait {
                        opacity: 0.6;
                    }
                    .badge-important {
                        background-color: #dc2626;
                        color: white;
                        padding: 2px 6px;
                        border-radius: 4px;
                        font-size: 9px;
                        font-weight: bold;
                        margin-left: 5px;
                    }
                    .badge-fait {
                        background-color: #059669;
                        color: white;
                        padding: 2px 6px;
                        border-radius: 4px;
                        font-size: 9px;
                        font-weight: bold;
                        margin-left: 5px;
                    }
                    .badge-imported {
                        background-color: #7c3aed;
                        color: white;
                        padding: 2px 6px;
                        border-radius: 4px;
                        font-size: 9px;
                        font-weight: bold;
                        margin-left: 5px;
                    }
                    .evenement-text {
                        white-space: pre-wrap;
                        word-wrap: break-word;
                    }
                    .footer {
                        margin-top: 30px;
                        padding-top: 20px;
                        border-top: 2px solid #e5e7eb;
                        text-align: center;
                        font-size: 10px;
                        color: #666;
                    }
                    .no-print {
                        margin: 20px 0;
                        text-align: center;
                    }
                    @media print {
                        .no-print {
                            display: none;
                        }
                    }
                </style>
            </head>
            <body>
                <div class="header">
                    <h1>📋 ${titre}</h1>
                    <div class="subtitle">
                        Imprimé le ${new Date().toLocaleString('fr-FR')}
                    </div>
                </div>

                <div class="stats">
                    <div>
                        <div class="label">Total événements</div>
                        <div class="value">${totalEvents}</div>
                    </div>
                    <div>
                        <div class="label">Messages importants</div>
                        <div class="value" style="color: #dc2626;">${messagesImportants}</div>
                    </div>
                    <div>
                        <div class="label">Événements réalisés</div>
                        <div class="value" style="color: #059669;">${evenementsFaits}</div>
                    </div>
                </div>

                <div class="no-print">
                    <button onclick="window.print()" style="background-color: #2563eb; color: white; padding: 10px 20px; border: none; border-radius: 5px; cursor: pointer; font-size: 14px; font-weight: bold;">
                        🖨️ Imprimer
                    </button>
                    <button onclick="window.close()" style="background-color: #6b7280; color: white; padding: 10px 20px; border: none; border-radius: 5px; cursor: pointer; font-size: 14px; font-weight: bold; margin-left: 10px;">
                        Fermer
                    </button>
                </div>

                <table>
                    <thead>
                        <tr>
                            <th style="width: 6%;">N°</th>
                            <th style="width: 9%;">Secrétaire</th>
                            <th style="width: 11%;">Date/Heure</th>
                            <th style="width: 10%;">Catégorie</th>
                            <th style="width: 38%;">Événement</th>
                            <th style="width: 26%;">Localisation</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${eventsTries.map(event => {
                            const localisation = [
                                event.pointPhone ? '📍 ' + event.pointPhone : '',
                                event.personneConcernee ? '👤 ' + event.personneConcernee : '',
                                event.equipe ? '👥 ' + event.equipe : ''
                            ].filter(Boolean).join('<br>');
                            const categorie = event.categorie ? event.categorie.charAt(0).toUpperCase() + event.categorie.slice(1) : '-';
                            return `
                            <tr class="${event.messageImportant ? 'important' : ''} ${event.fait ? 'fait' : ''}">
                                <td class="numero">${event.numero || '-'}</td>
                                <td>${event.secretaire || '-'}</td>
                                <td>${event.dateHeure || '-'}</td>
                                <td style="font-size:10px;">${categorie}</td>
                                <td>
                                    <div class="evenement-text">${event.evenement || '-'}</div>
                                    ${event.messageImportant ? '<span class="badge-important">⚠️ IMPORTANT</span>' : ''}
                                    ${event.fait ? '<span class="badge-fait">✓ FAIT</span>' : ''}
                                    ${event.importedFrom ? '<span class="badge-imported">📥 ' + event.importedFrom + '</span>' : ''}
                                    ${event.recopie ? '<span class="badge-imported">📝 Recopiée du papier par ' + event.recopie.par + ' le ' + new Date(event.recopie.le).toLocaleString('fr-FR') + '</span>' : ''}
                                </td>
                                <td style="font-size:10px;color:#374151;">${localisation || '-'}</td>
                            </tr>`;
                        }).join('')}
                    </tbody>
                </table>

                <div class="footer">
                    <p>Document généré par Application SSF Unifiée V${APP_VERSION}</p>
                    <p>${titre} - ${totalEvents} événement(s)</p>
                </div>
            </body>
            </html>
        `;
        
        printWindow.document.write(printContent);
        printWindow.document.close();
        
        // Déclencher l'impression automatiquement après un court délai
        setTimeout(() => {
            printWindow.focus();
        }, 250);
    };

    // ===== Point phone où se trouve l'équipe de la ligne (demande du 04/12/2026) =====
    const lettrePP = (pp) => typeof pp === 'object' && pp ? pp.lettre : String(pp || '').split(' - ')[0].trim();
    // Point phone démonté (transmissions coupées) : { heure, equipe } ou null
    const demontagePP = (lettre) => { const pp = lettre && pointsPhone.find(p => lettrePP(p) === lettre); return pp && typeof pp === 'object' && pp.demonte ? pp.demonte : null; };
    const heureCourte = (iso) => { const d = new Date(iso || 0); return iso && !isNaN(d) ? d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : ''; };
    // Démontage (ou remise en service) du point phone de la ligne : { lettre, demonte } ou null
    const [demontageMC, setDemontageMC] = useState(null);
    const ppEquipeMC = useMemo(() => {
        if (!formData.equipe) return {};
        const der = events.filter(e => e.equipe === formData.equipe && e.pointPhone)
            .sort((a, b) => new Date(b.isoTimestamp || 0) - new Date(a.isoTimestamp || 0))[0];
        if (!der) return {};
        const lettre = lettrePP(der.pointPhone);
        const pp = pointsPhone.find(p => lettrePP(p) === lettre);
        const valeur = pp && typeof pp === 'object' ? `${pp.lettre} - ${pp.nom}` : (typeof der.pointPhone === 'object' ? `${der.pointPhone.lettre} - ${der.pointPhone.nom}` : String(der.pointPhone));
        const d = new Date(der.isoTimestamp || 0);
        return { lettre, valeur, heure: isNaN(d) ? '' : d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) };
    }, [formData.equipe, events, pointsPhone]);

    // ===== Recherche en cavité labyrinthique (SSF 034 / 035) =====
    // Départ PC sous terre : mission de recherche de l'équipe (nouvelle ligne du tableau SSF 035) ;
    // Retour PC d'une équipe en recherche : résultat, observations, fil posé
    const [missionRechMC, setMissionRechMC] = useState({ type: null, zone: '', precedente: '' });
    const [saisieRechMC, setResultatRechMC] = useState({ resultat: null, observations: null, fil: null }); // null : pas touché
    const avecLabyMC = labyrintheActif(missionInfo) && !mcRecopie;
    const phaseLabyMC = (avecLabyMC && missionInfo.labyrinthe.phase) || 1;
    const typeRechParDefaut = phaseLabyMC === 2 ? 'maillage' : phaseLabyMC === 3 ? 'approfondie' : phaseLabyMC === 4 ? 'double'
        : (recherches.length === 0 ? 'axe' : 'rapide');
    const typeRechMC = missionRechMC.type === null ? typeRechParDefaut : missionRechMC.type;
    const afficherMissionRechMC = avecLabyMC && !!formData.departDuPC && !!formData.equipe && (formData.lieuDepart || 'souterre') === 'souterre';
    const ligneRechEnCoursMC = avecLabyMC && formData.equipe ? rechercheEnCours(recherches, formData.equipe) : null;
    // Résultat déjà annoncé par téléphone (onglet Recherche labyrinthe) : repris tant qu'il n'est pas changé ici
    const resultatRechMC = {
        resultat: saisieRechMC.resultat || (ligneRechEnCoursMC && ligneRechEnCoursMC.resultat) || null,
        observations: saisieRechMC.observations !== null ? saisieRechMC.observations : ((ligneRechEnCoursMC && ligneRechEnCoursMC.observations) || ''),
        fil: saisieRechMC.fil !== null ? saisieRechMC.fil : (ligneRechEnCoursMC && ligneRechEnCoursMC.fil ? String(ligneRechEnCoursMC.fil) : ''),
    };
    // Retour au PC, ou sortie de la cavité « 🏠 Sort — rentre au PC » au point phone de l'entrée
    const afficherResultatRechMC = avecLabyMC && (!!formData.retourPC || formData.sensEntree === 'retourPC') && !!ligneRechEnCoursMC;

    // ===== Civière de la ligne (demande du 04/12/2026) =====
    // Les champs de la civière s'affichent quand la ligne en parle (civière, victime, brancard…), quand l'équipe
    // porte une civière, quand elle est de type ASV ou Brancardage, ou quand ses membres sont en Brancardage
    const equipeFormMC = formData.equipe ? teams.find(t => t.name === formData.equipe && t.status !== 'dissolved') : null;
    const civiereEquipeMC = civiereDeLEquipe(civieresMC, formData.equipe, Date.now() + 1000);
    const slotMaintenantMC = typeof indexCreneau === 'function' ? indexCreneau({ startHour }, new Date().toISOString()) : -1;
    const membresEnBrancardage = !!equipeFormMC && slotMaintenantMC >= 0
        && (equipeFormMC.members || []).some(id => activiteAuCreneau((planning || {})[id], slotMaintenantMC) === 'brancardage');
    const afficherCiviereMC = topos.length > 0 && !!formData.equipe && !mcRecopie && (!!civiereMC.choix || !!civiereEquipeMC
        || parleDeCiviere(formData.evenement) || membresEnBrancardage || (!!equipeFormMC && TYPES_MISSION_CIVIERE.includes(equipeFormMC.typeMission)));
    // Alerte : l'équipe part (ou reste) en Brancardage sans la victime dans sa civière
    const [alerteBrancIgnoree, setAlerteBrancIgnoree] = useState('');
    const civiereChoisieMC = civiereMC.id === ID_NOUVELLE_CIVIERE ? null
        : (civieresMC.find(c => c.r.id === civiereMC.id) || civieresMC.find(c => c.r.equipe === formData.equipe) || civieresMC[0] || null);
    const victimeApresMC = civiereMC.choix === 'victime' ? true
        : civiereMC.choix === 'prend' ? !!(civiereChoisieMC && civiereChoisieMC.r.avecVictime)
        : civiereMC.choix === 'pose' ? null : !!(civiereEquipeMC && civiereEquipeMC.avecVictime);
    const brancardageAnnonce = /brancard|evac/.test(sansAccents(formData.evenement)) || membresEnBrancardage;
    const alerteBrancardageMC = !mcRecopie && !!formData.equipe && brancardageAnnonce && victimeApresMC === false && alerteBrancIgnoree !== formData.equipe
        ? alerteBrancardageSansVictime(civieresMC, [formData.equipe]) : '';

    const handleSubmit = () => {
        if (alerteBrancardageMC && !window.confirm(alerteBrancardageMC + '\n\nSi la victime est dans la civière, choisissez « 🆘 La victime est dans la civière » sous le champ Équipe.\n\nEnregistrer quand même avec la civière vide ?')) return;
        // Vérifier le secrétaire (soit dans le champ, soit mémorisé)
        const secretaireValue = formData.secretaire || currentSecretaire;
        if (!secretaireValue) {
            alert('Veuillez renseigner au minimum le secrétaire');
            setShowSecretaireModal(true); // Ouvrir la modal pour définir le secrétaire
            return;
        }
        
        // Si le secrétaire n'était pas dans formData, l'ajouter
        if (!formData.secretaire && currentSecretaire) {
            setFormData(prev => ({ ...prev, secretaire: currentSecretaire }));
        }
        
        // Vérifier qu'il y a soit un événement, soit au moins un des 3 champs de localisation
        const hasLocationInfo = formData.pointPhone || formData.personneConcernee || formData.equipe;
        if (!formData.evenement && !hasLocationInfo) {
            alert('Veuillez renseigner soit un événement, soit au moins une information de localisation (Point Phone, Personne ou Équipe)');
            return;
        }
        // Si catégorie Communication → libellé obligatoire (minimum 1 caractère)
        if (formData.categorie === 'communication' && (!formData.evenement || formData.evenement.trim().length === 0)) {
            alert('Une communication doit avoir un libellé (au moins 1 caractère).');
            return;
        }
        const horairePapier = mcRecopie ? horaireRecopie(recopieDate, recopieHeure) : null;
        if (mcRecopie) {
            if (!horairePapier) {
                alert('📝 Indiquez la date et l\'heure écrites sur le papier pour cette ligne.');
                refHeureRecopie.current?.focus();
                return;
            }
            if (horairePapier > new Date() && !window.confirm('⚠️ La date et l\'heure saisies (' + horairePapier.toLocaleString('fr-FR') + ') sont dans le futur.\n\nEnregistrer quand même ?')) {
                refHeureRecopie.current?.focus();
                return;
            }
        }

        let messageComplet = formData.evenement || '';
        // Ajouter mention Départ PC dans le libellé si coché
        if (formData.departDuPC && !messageComplet.toLowerCase().includes('départ')) {
            const lieuDepart = formData.lieuDepart || 'souterre';
            const lieuLabel = lieuDepart === 'souterre' ? 'Sous-terre → Approche'
                            : lieuDepart === 'surface' ? 'Surface → Mission de surface'
                            : 'Hors site → Mission hors site';
            const departMsg = 'Départ du PC - ' + lieuLabel;
            messageComplet = messageComplet ? messageComplet + '\n' + departMsg : departMsg;
        }
        // Ajouter mention Retour PC dans le libellé si coché
        if (formData.retourPC && !messageComplet.toLowerCase().includes('retour')) {
            messageComplet = messageComplet ? messageComplet + '\nRetour au PC' : 'Retour au PC';
        }
        // Ajouter mention sens entrée cavité dans le libellé
        if (formData.pointPhone) {
            const ppId3b = formData.pointPhone.indexOf(' - ') >= 0 ? formData.pointPhone.split(' - ')[0].trim() : formData.pointPhone.trim();
            const ppObj3b = pointsPhone.find(function(pp) { return (typeof pp === 'object' ? pp.lettre : pp) === ppId3b; });
            var nomPP3b = (ppObj3b ? (ppObj3b.nom || '') : formData.pointPhone || '').toLowerCase();
            var isEntreeSortie3b = ppObj3b && (ppObj3b.typePP === 'entree' || ppObj3b.typePP === 'sortie' || ppObj3b.estEntree ||
                nomPP3b.includes('entr') || nomPP3b.includes('sorti') || nomPP3b.includes('cavit'));
            if (isEntreeSortie3b) {
                const sensLabel = formData.sensEntree === true ? 'Entre sous terre'
                                : formData.sensEntree === 'surface' ? 'Reste à l\'entrée'
                                : formData.sensEntree === 'retourPC' ? 'Sort de sous terre — rentre au PC'
                                : 'Au point phone';
                if (!messageComplet.toLowerCase().includes(sensLabel.toLowerCase())) {
                    messageComplet = messageComplet ? messageComplet + '\n' + sensLabel : sensLabel;
                }
            }
        }
        // Civière : mentionnée dans la ligne (la civière est mise à jour après l'enregistrement)
        const nouvelleCiviere = !mcRecopie && civiereMC.choix && formData.equipe && afficherCiviereMC && civiereMC.id === ID_NOUVELLE_CIVIERE;
        const civiereChoisie = !mcRecopie && civiereMC.choix && formData.equipe && afficherCiviereMC && !nouvelleCiviere ? civiereChoisieMC : null;
        // Posée : au point phone de la ligne, sinon au dernier point phone de l'équipe
        let lettreCiviere = '';
        if (civiereChoisie || nouvelleCiviere) {
            const dernierePP = events.filter(e => e.equipe === formData.equipe && e.pointPhone).sort((a, b) => new Date(b.isoTimestamp || 0) - new Date(a.isoTimestamp || 0))[0];
            lettreCiviere = (formData.pointPhone || '').split(' - ')[0].trim() || (dernierePP ? String(dernierePP.pointPhone).split(' - ')[0].trim() : '');
            const nomCiv = civiereChoisie && civiereChoisie.r.nom ? ` « ${civiereChoisie.r.nom} »` : '';
            const lieuCiv = lieuPointPhone(pointsPhone, lettreCiviere);
            const texteCiv = civiereMC.choix === 'pose' ? `🛏️ Civière${nomCiv} posée par ${formData.equipe}${lieuCiv ? ' au ' + lieuCiv : ''}`
                : civiereMC.choix === 'victime' ? `🆘 Victime installée dans la civière${nomCiv} (${formData.equipe})`
                : `🛏️ Civière${nomCiv} prise en charge par ${formData.equipe}`;
            messageComplet = messageComplet ? messageComplet + '\n' + texteCiv : texteCiv;
        }
        // Point phone démonté ou remis en service avec cette ligne
        const lettreLigne = lettrePP(formData.pointPhone);
        const demontage = !mcRecopie && demontageMC && demontageMC.lettre === lettreLigne && lettreLigne && lettreLigne !== 'PC' ? demontageMC : null;
        if (demontage) {
            const ppD = pointsPhone.find(p => lettrePP(p) === lettreLigne);
            const texteD = texteDemontage(typeof ppD === 'object' && ppD ? ppD : { lettre: lettreLigne, nom: '' }, demontage.demonte, formData.equipe);
            messageComplet = messageComplet ? messageComplet + '\n' + texteD : texteD;
        }
        // Recherche en labyrinthe : mission au départ, résultat au retour (tableau SSF 035 mis à jour après l'enregistrement)
        let rechercheDepart = null, rechercheRetour = null;
        if (afficherMissionRechMC && typeRechMC) {
            const equipeRech = teams.find(t => t.name === formData.equipe && t.status !== 'dissolved');
            rechercheDepart = {
                id: nouvelId(), equipe: formData.equipe, membres: membresDeLEquipe(teams, formData.equipe), chef: chefDeLEquipe(teams, masterSauveteursList, formData.equipe),
                type: typeRechMC, zone: (missionRechMC.zone || '').trim(), precedente: missionRechMC.precedente || null,
                consignes: equipeRech ? (equipeRech.ordreMission || equipeRech.mission || '') : '',
                depart: (horairePapier || new Date()).toISOString(),
            };
            const numeroPrevu = recherches.reduce((m, l) => Math.max(m, l.numero || 0), 0) + 1;
            const texteR = texteDepartRecherche({ ...rechercheDepart, numero: numeroPrevu });
            messageComplet = messageComplet ? messageComplet + '\n' + texteR : texteR;
        }
        if (afficherResultatRechMC) {
            rechercheRetour = {
                id: ligneRechEnCoursMC.id,
                champs: { retour: (horairePapier || new Date()).toISOString(), resultat: resultatRechMC.resultat || null,
                    observations: (resultatRechMC.observations || '').trim(), fil: Number(resultatRechMC.fil) > 0 ? Number(resultatRechMC.fil) : ligneRechEnCoursMC.fil },
            };
            const texteR = texteRetourRecherche(ligneRechEnCoursMC, resultatRechMC.resultat, (resultatRechMC.observations || '').trim(), resultatRechMC.fil);
            messageComplet = messageComplet ? messageComplet + '\n' + texteR : texteR;
        }
        if (formData.expediteur || formData.destinataire) {
            const prefix = (formData.expediteur ? 'Message de : ' + formData.expediteur : '') + 
                           (formData.destinataire ? ' pour ' + formData.destinataire : '');
            messageComplet = prefix + (messageComplet ? '\n' + messageComplet : '');
        }

        const newEvent = {
            id: nouvelId(),
            isoTimestamp: (horairePapier || new Date()).toISOString(),
            secretaire: mcRecopie ? mcRecopie.auteur : formData.secretaire,
            dateHeure: (horairePapier || new Date()).toLocaleString('fr-FR'),
            // Victime localisée par une équipe de recherche : ligne importante
            messageImportant: formData.messageImportant || !!(rechercheRetour && rechercheRetour.champs.resultat === 'victime'),
            categorie: formData.categorie,
            fichier: formData.fichier,
            evenement: messageComplet,
            dateRappel: formData.dateRappel,
            heureRappel: formData.heureRappel,
            pointPhone: formData.pointPhone,
            personneConcernee: formData.personneConcernee,
            equipe: formData.equipe,
            // Exception au partage avec les partenaires : 'non' (🔒 jamais) ou 'oui' (📤 toujours)
            ...(formData.transmission ? { transmission: formData.transmission } : {}),
            numero: NUMERO_AUTO, // attribué à l'application de l'action (préfixe en MC secondaire)
            fait: false
        };
        if (mcRecopie) {
            newEvent.recopie = { par: secretaireValue, le: new Date().toISOString() };
            const rangees = rangerRecopie([...events, newEvent]);
            const place = rangees.find(e => e.id === newEvent.id);
            const derniere = rangees[rangees.length - 1].id === newEvent.id;
            if (actions.recopierLigneMC(newEvent) === false) return; // pas envoyée : le formulaire est gardé
            setInfoRecopie((derniere ? '✓ Ligne N°' : '↕️ Ligne rangée à sa place chronologique : N°') + place.numero + ' — ' + place.dateHeure);
            setFormData({
                secretaire: formData.secretaire, messageImportant: false, categorie: 'autre', fichier: null,
                evenement: '', dateRappel: '', heureRappel: '', expediteur: '', destinataire: '',
                pointPhone: '', personneConcernee: '', equipe: '', departDuPC: false, lieuDepart: 'souterre', sensEntree: null
            });
            setRecopieHeure('');
            setTimeout(() => refHeureRecopie.current?.focus(), 60);
            return; // recopie après coup : pas de mise à jour du planning
        }

        // Ligne non envoyée (poste hors ligne ou sans droit de saisie) : le formulaire est gardé
        if (actions.ajouterLigneMC(newEvent) === false) return;
        if (rechercheDepart) actions.ajouterRecherche(rechercheDepart);
        if (rechercheRetour) actions.modifierRecherche(rechercheRetour.id, rechercheRetour.champs);
        setMissionRechMC({ type: null, zone: '', precedente: '' });
        setResultatRechMC({ resultat: null, observations: null, fil: null });
        if (civiereChoisie || nouvelleCiviere) appliquerChoixCiviere(actions, civiereChoisie, civiereMC.choix, formData.equipe, lettreCiviere, { sansLigneMC: true, topos });
        setAlerteBrancIgnoree('');
        if (demontage) actions.demonterPointPhone(lettreLigne, demontage.demonte, formData.equipe, { sansLigneMC: true });
        setDemontageMC(null);
        // L'équipe porte-t-elle la victime après cette ligne ? (Brancardage au lieu de Sous terre)
        const civiereAvant = civiereDeLEquipe(civieresMC, formData.equipe, Date.now());
        const porteVictime = civiereChoisie || nouvelleCiviere
            ? (civiereMC.choix === 'victime' || (civiereMC.choix === 'prend' && !!(civiereChoisie && civiereChoisie.r.avecVictime)))
            : !!(civiereAvant && civiereAvant.avecVictime);
        const equipeLigne = teams.find(t => t.name === formData.equipe && t.status !== 'dissolved');
        setCiviereMC({ choix: '', id: '' });

        // ============================================================
        // MISE À JOUR PLANNING DEPUIS MC
        // ============================================================
        (function() {
            var ppEff = (formData.pointPhone || '').trim() || (formData.departDuPC || formData.retourPC ? 'PC' : '');
            if (!ppEff && porteVictime && equipeLigne) { passerEnBrancardage(actions, equipeLigne, planning, startHour, totalDays); return; }
            if (!ppEff || !formData.equipe) return;
            var ppId2 = ppEff.indexOf(' - ') >= 0 ? ppEff.split(' - ')[0].trim() : ppEff;
            var ppObj2 = null;
            for (var pi = 0; pi < pointsPhone.length; pi++) {
                var pp2 = pointsPhone[pi];
                if ((typeof pp2 === 'object' ? pp2.lettre : pp2) === ppId2) { ppObj2 = pp2; break; }
            }
            var texte2 = (formData.evenement || '').toLowerCase();
            var estDepart2 = !formData.retourPC && (formData.departDuPC ||
                ['depart','départ','part ','quitte','engagement','deploye','descend'].some(function(m){return texte2.indexOf(m)>=0;}));
            var estRetour2 = formData.retourPC || (!estDepart2 &&
                ['retour','revient','arrive','remonte','sorti'].some(function(m){return texte2.indexOf(m)>=0;}));
            var numEq = (formData.equipe.match(/(\d+)/) || [])[1] || '';
            var teamTrouve = null;
            // Priorité 1 : correspondance exacte du nom
            teamTrouve = teams.find(t => t.name === formData.equipe || t.id === formData.equipe) || null;
            // Priorité 2 : par ID ou numéro (seulement si pas trouvé exactement)
            if (!teamTrouve) {
                for (var ti = 0; ti < teams.length; ti++) {
                    var t2 = teams[ti];
                    var numT = (t2.name.match(/(\d+)/) || [])[1] || '';
                    if (t2.id === 'T' + numEq || numT === numEq) { teamTrouve = t2; break; }
                }
            }
            // Personne concernée : chercher dans masterSauveteursList
            var personneConcernee2 = (formData.expediteur || formData.personneConcernee || '').trim();
            var sauveteurCible = null;
            if (personneConcernee2) {
                for (var si = 0; si < masterSauveteursList.length; si++) {
                    var sv = masterSauveteursList[si];
                    if (sv.name === personneConcernee2 || sv.name.toLowerCase().includes(personneConcernee2.toLowerCase())) {
                        sauveteurCible = sv; break;
                    }
                }
            }
            var activite2 = null;
            var confirm2 = null;
            if (ppId2 === 'PC') {
                if (estDepart2) {
                var lieuEff = formData.lieuDepart || (teamTrouve && teamTrouve.lieu) || (teamTrouve && teamTrouve.sousTerre ? 'souterre' : 'surface');
                if (lieuEff === 'souterre') activite2 = 'approche';
                else if (lieuEff === 'horssite') activite2 = 'mission_hors_site';
                else activite2 = 'mission_surface';
            }
                else if (estRetour2) activite2 = 'disponible';
            } else if (ppObj2 && (ppObj2.typePP === 'entree' || ppObj2.typePP === 'sortie' || ppObj2.estEntree ||
                ((ppObj2.nom||'').toLowerCase().includes('entr') || (ppObj2.nom||'').toLowerCase().includes('sorti') || (ppObj2.nom||'').toLowerCase().includes('cavit')))) {
                // Entrée/sortie cavité : selon le sens choisi
                if (formData.sensEntree === null) {
                    // "Au point phone" = pas de modification planning
                } else if (formData.sensEntree === true) {
                    activite2 = 'souterre';
                    // Pas de confirmation — le type PP "Entre sous terre" est explicite
                } else if (formData.sensEntree === 'surface') {
                    activite2 = 'mission_surface';
                } else if (formData.sensEntree === 'retourPC') {
                    activite2 = 'approche';
                } else if (formData.sensEntree === false) {
                    activite2 = 'approche';
                }
            } else if (ppObj2 && (ppObj2.typePP === 'souterre' || ppObj2.sousTerre)) {
                activite2 = 'souterre';
                // Automatique — type PP = sous terre, pas besoin de confirmation
            } else if (ppObj2 && (ppObj2.typePP === 'entree' || ppObj2.typePP === 'sortie' || ppObj2.estEntree)) {
                activite2 = 'approche';
            } else if (ppObj2 && ppObj2.typePP === 'surface') {
                activite2 = 'mission_surface';
            } else if (ppObj2 && ppObj2.typePP === 'horssite') {
                activite2 = 'mission_hors_site';
            }
            // Retour avec la victime dans la civière : « Brancardage » au lieu de « Sous terre »
            if (porteVictime && activite2 === 'souterre') activite2 = 'brancardage';
            if (!activite2 && porteVictime && equipeLigne) passerEnBrancardage(actions, equipeLigne, planning, startHour, totalDays);
            if (!activite2) {
                // Pas de mise à jour planning, mais si équipe définie → proposer quand même la sélection membres pour le libellé MC
                if (teamTrouve && formData.pointPhone) {
                    var initSelecPP = sauveteurCible ? [sauveteurCible.id] : teamTrouve.members.slice();
                    setMembresSelectionnes(initSelecPP);
                    setModalSelectionMembres({ team: teamTrouve, sauveteurCible: sauveteurCible, activite: null, slotP: slotP, pointPhoneOnly: true, eventId: newEvent.id });
                }
                return;
            }
            // Plus de window.confirm — l'activité est déterminée par le type du point phone
            var nowP2 = new Date();
            var hP = nowP2.getHours() - startHour;
            if (hP < 0) hP += 24;
            var slotP = hP * 4 + Math.floor(nowP2.getMinutes() / 15);
            var totalSlotsP = getTotalSlots(totalDays, startHour);
            if (slotP < 0 || slotP >= totalSlotsP) return;
             // Ouvrir le modal de sélection des membres ; la mise à jour du planning se fait à sa validation
             if (sauveteurCible || teamTrouve) {
                 var initSelec = sauveteurCible ? [sauveteurCible.id] : (teamTrouve ? teamTrouve.members.slice() : []);
                 setMembresSelectionnes(initSelec);
                 setModalSelectionMembres({ team: teamTrouve, sauveteurCible: sauveteurCible, activite: activite2, slotP: slotP, retourPC: !!formData.retourPC && !!teamTrouve });
             }
        })();

        setFormData({
            secretaire: formData.secretaire,
            messageImportant: false,
            categorie: 'autre',
            fichier: null,
            evenement: '',
            dateRappel: '',
            heureRappel: '',
            expediteur: '',
            destinataire: '',
            pointPhone: '',
            personneConcernee: '',
            equipe: '',
            departDuPC: false,
            lieuDepart: 'souterre',
            sensEntree: null
        });
        focusDestinataire();
    };

    const handleInsertEvent = () => {
        // Vérifier le secrétaire (soit dans le champ, soit mémorisé)
        const secretaireValue = insertFormData.secretaire || currentSecretaire;
        if (!secretaireValue) {
            alert('Veuillez renseigner au minimum le secrétaire');
            setShowSecretaireModal(true); // Ouvrir la modal pour définir le secrétaire
            return;
        }
        
        // Si le secrétaire n'était pas dans insertFormData, l'ajouter
        if (!insertFormData.secretaire && currentSecretaire) {
            setInsertFormData(prev => ({ ...prev, secretaire: currentSecretaire }));
        }
        
        // Vérifier qu'il y a soit un événement, soit au moins un des 3 champs de localisation
        const hasLocationInfo = insertFormData.pointPhone || insertFormData.personneConcernee || insertFormData.equipe;
        if (!insertFormData.evenement && !hasLocationInfo) {
            alert('Veuillez renseigner soit un événement, soit au moins une information de localisation (Point Phone, Personne ou Équipe)');
            return;
        }
        
        let messageComplet = insertFormData.evenement || '';
        if (insertFormData.expediteur || insertFormData.destinataire) {
            const prefix = (insertFormData.expediteur ? 'Message de : ' + insertFormData.expediteur : '') + 
                           (insertFormData.destinataire ? ' pour ' + insertFormData.destinataire : '');
            messageComplet = prefix + (messageComplet ? '\n' + messageComplet : '');
        }

        // Trouver l'index de l'événement de référence (après lequel, ou avant lequel, on insère)
        const insertIndex = events.findIndex(e => e.id === insertAfterEvent.id);

        let nouveauNumero;
        if (insertMode === 'before') {
            nouveauNumero = getNumeroInsertionAvant(insertAfterEvent.numero);
            if (!nouveauNumero) {
                alert('Limite atteinte : "0a" est le numéro le plus tôt possible avant le premier événement. Contactez le support si vous avez réellement besoin d\'insérer davantage d\'événements ici.');
                return;
            }
        } else {
            // Générer le nouveau numéro en ajoutant un suffixe (ex: 5a, 5b)
            const baseNumero = insertAfterEvent.numero;
            const existingSuffixes = events
                .filter(e => e.numero && e.numero.startsWith(baseNumero) && e.numero !== baseNumero)
                .map(e => e.numero.replace(baseNumero, ''))
                .filter(s => s.match(/^[a-z]$/));

            let newSuffix = 'a';
            if (existingSuffixes.length > 0) {
                const lastSuffix = existingSuffixes.sort().pop();
                newSuffix = String.fromCharCode(lastSuffix.charCodeAt(0) + 1);
            }
            nouveauNumero = `${baseNumero}${newSuffix}`;
        }

        let eventDateHeure = new Date().toLocaleString('fr-FR');
        let eventIsoTimestamp = new Date().toISOString();
        if (insertFormData.heureManuelle) {
            const now = new Date();
            let jour = String(now.getDate()).padStart(2,'0');
            let mois = String(now.getMonth()+1).padStart(2,'0');
            let annee = now.getFullYear();
            if (insertFormData.dateManuelle) {
                // Le type="date" renvoie aaaa-mm-jj (format ISO)
                const parts = insertFormData.dateManuelle.split('-');
                if (parts.length === 3) { annee = parts[0]; mois = parts[1]; jour = parts[2]; }
            }
            const hParts = insertFormData.heureManuelle.split(':');
            const parsed = new Date(annee, parseInt(mois)-1, parseInt(jour), parseInt(hParts[0]), parseInt(hParts[1]));
            if (!isNaN(parsed.getTime())) {
                eventDateHeure = parsed.toLocaleString('fr-FR');
                eventIsoTimestamp = parsed.toISOString();
            }
        } else if (insertMode === 'before') {
            // Pas d'événement antérieur par définition : 1 minute avant l'événement de référence
            const tsBefore = insertAfterEvent.isoTimestamp ? Date.parse(insertAfterEvent.isoTimestamp) : null;
            if (tsBefore) {
                const midDate = new Date(tsBefore - 60000);
                eventDateHeure = midDate.toLocaleString('fr-FR');
                eventIsoTimestamp = midDate.toISOString();
            }
        } else {
            // Calculer automatiquement le timestamp = milieu entre l'événement précédent et le suivant
            const tsAfter = insertAfterEvent.isoTimestamp
                ? Date.parse(insertAfterEvent.isoTimestamp)
                : (typeof insertAfterEvent.id === 'number' && insertAfterEvent.id > 1e12 ? insertAfterEvent.id : null);
            const nextEvent = insertIndex + 1 < events.length ? events[insertIndex + 1] : null;
            const tsBefore = nextEvent && nextEvent.isoTimestamp
                ? Date.parse(nextEvent.isoTimestamp)
                : (nextEvent && typeof nextEvent.id === 'number' && nextEvent.id > 1e12 ? nextEvent.id : null);
            if (tsAfter && tsBefore && tsBefore > tsAfter) {
                // Milieu exact entre les deux événements adjacents
                const tsMid = Math.round((tsAfter + tsBefore) / 2);
                const midDate = new Date(tsMid);
                eventDateHeure = midDate.toLocaleString('fr-FR');
                eventIsoTimestamp = midDate.toISOString();
            } else if (tsAfter) {
                // Pas d'événement suivant : 1 minute après l'événement précédent
                const tsMid = tsAfter + 60000;
                const midDate = new Date(tsMid);
                eventDateHeure = midDate.toLocaleString('fr-FR');
                eventIsoTimestamp = midDate.toISOString();
            }
        }

        // ── GARDE-FOU : vérifier que l'heure saisie manuellement est cohérente ──
        if (insertFormData.heureManuelle) {
            const tsNew = Date.parse(eventIsoTimestamp);
            const fmtTs = (ts) => new Date(ts).toLocaleString('fr-FR', {day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});
            if (insertMode === 'before') {
                // Pas de borne "antérieure" (par définition, on insère avant tout) : on vérifie
                // seulement que la nouvelle heure reste bien avant l'événement de référence.
                const tsBeforeCheck = insertAfterEvent.isoTimestamp ? Date.parse(insertAfterEvent.isoTimestamp) : null;
                if (tsBeforeCheck && tsNew > tsBeforeCheck) {
                    const confirm = window.confirm(
                        `⚠️ ATTENTION — Heure incohérente !\n\n` +
                        `L'heure saisie (${fmtTs(tsNew)}) est POSTÉRIEURE à l'événement N°${insertAfterEvent.numero} (${fmtTs(tsBeforeCheck)}), alors que vous insérez AVANT celui-ci.\n\n` +
                        `Voulez-vous quand même insérer cet événement ?`
                    );
                    if (!confirm) return;
                }
            } else {
                const tsAfterCheck = insertAfterEvent.isoTimestamp ? Date.parse(insertAfterEvent.isoTimestamp) : null;
                const nextEventCheck = insertIndex + 1 < events.length ? events[insertIndex + 1] : null;
                const tsBeforeCheck = nextEventCheck && nextEventCheck.isoTimestamp ? Date.parse(nextEventCheck.isoTimestamp) : null;
                if (tsAfterCheck && tsNew < tsAfterCheck) {
                    const confirm = window.confirm(
                        `⚠️ ATTENTION — Heure incohérente !\n\n` +
                        `L'heure saisie (${fmtTs(tsNew)}) est ANTÉRIEURE à l'événement précédent (${fmtTs(tsAfterCheck)}).\n\n` +
                        `Voulez-vous quand même insérer cet événement ?`
                    );
                    if (!confirm) return;
                } else if (tsBeforeCheck && tsNew > tsBeforeCheck) {
                    const confirm = window.confirm(
                        `⚠️ ATTENTION — Heure incohérente !\n\n` +
                        `L'heure saisie (${fmtTs(tsNew)}) est POSTÉRIEURE à l'événement suivant (${fmtTs(tsBeforeCheck)}).\n\n` +
                        `Voulez-vous quand même insérer cet événement ?`
                    );
                    if (!confirm) return;
                }
            }
        }

        const newEvent = {
            id: nouvelId(),
            isoTimestamp: eventIsoTimestamp,
            secretaire: insertFormData.secretaire,
            dateHeure: eventDateHeure,
            messageImportant: insertFormData.messageImportant,
            categorie: insertFormData.categorie,
            fichier: insertFormData.fichier,
            evenement: messageComplet,
            dateRappel: insertFormData.dateRappel,
            heureRappel: insertFormData.heureRappel,
            pointPhone: insertFormData.pointPhone,
            personneConcernee: insertFormData.personneConcernee,
            equipe: insertFormData.equipe,
            numero: (mcMode === 'secondaire' && mcIdentifiant) ?
                            `${mcIdentifiant}-${nouveauNumero}` :
                            `${nouveauNumero}`,
            fait: false
        };

        // Insérer l'événement après l'événement sélectionné (ou juste avant, en mode 'before')
        actions.insererLigneMC(newEvent, insertAfterEvent.id, insertMode === 'before');
        
        // Réinitialiser le formulaire et fermer la modal
        setInsertFormData({
            secretaire: insertFormData.secretaire,
            messageImportant: false,
            evenement: '',
            dateRappel: '',
            heureRappel: '',
            expediteur: '',
            destinataire: '',
            pointPhone: '',
            personneConcernee: '',
            equipe: '',
            dateManuelle: '',
            heureManuelle: ''
        });
        setInsertAfterEvent(null);
        setInsertMode('after');
    };

    const openInsertModal = (event, mode = 'after') => {
        // Pré-remplir le formulaire d'insertion avec le secrétaire actuel
        setInsertFormData({
            secretaire: formData.secretaire || insertFormData.secretaire,
            messageImportant: false,
            evenement: '',
            dateRappel: '',
            heureRappel: '',
            expediteur: '',
            destinataire: '',
            pointPhone: '',
            personneConcernee: '',
            equipe: ''
        });
        setInsertMode(mode);
        setInsertAfterEvent(event);
    };

    // Calcule le numéro à attribuer à un événement inséré AVANT le tout premier
    // événement (anchor). Réutilise le même principe de suffixe lettré que
    // l'insertion "après", mais en sens inverse et ancré sur "0" : la première
    // donnée ajoutée avant N°1 devient "0z", la suivante encore plus tôt "0y",
    // puis "0x"... ce qui reste trié alphabétiquement avant "1" sans jamais
    // renuméroter les entrées déjà créées (numéros potentiellement déjà
    // communiqués par radio/écrit).
    const getNumeroInsertionAvant = (anchorNumero) => {
        const match = (anchorNumero || '').match(/^0([a-z])$/);
        if (match) {
            const currentLetter = match[1];
            if (currentLetter === 'a') return null; // Limite atteinte (0a = le plus tôt possible)
            const prevLetter = String.fromCharCode(currentLetter.charCodeAt(0) - 1);
            return `0${prevLetter}`;
        }
        return '0z';
    };

    return (
        <div>
            {/* Modal d'insertion d'événement */}
            {insertAfterEvent && (
                <ModalErrorBoundary onClose={() => setInsertAfterEvent(null)}>
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 modal-overlay">
                    <div className="bg-white rounded-lg shadow-2xl max-w-3xl w-full max-h-[90vh] overflow-auto">
                        <div className="p-6">
                            <div className="flex justify-between items-center mb-6">
                                <h2 className="text-2xl font-bold">➕ Insérer un événement {insertMode === 'before' ? 'avant' : 'après'} N°{insertAfterEvent.numero}</h2>
                                <button onClick={() => setInsertAfterEvent(null)} className="text-gray-500 hover:text-gray-700 text-2xl">×</button>
                            </div>

                            <div className="bg-blue-50 p-4 rounded-lg mb-4">
                                <p className="text-sm text-gray-700">
                                    <strong>Événement N°{insertAfterEvent.numero}:</strong> {insertAfterEvent.evenement.substring(0, 100)}...
                                </p>
                                {insertMode === 'before' ? (() => {
                                    const tsBefore = insertAfterEvent.isoTimestamp ? Date.parse(insertAfterEvent.isoTimestamp) : null;
                                    if (!insertFormData.heureManuelle && tsBefore) {
                                        const tsMid = tsBefore - 60000;
                                        return (
                                            <p className="text-xs text-blue-700 mt-2 font-semibold">
                                                🕐 Heure attribuée automatiquement : <strong>{new Date(tsMid).toLocaleTimeString('fr-FR', {hour:'2-digit',minute:'2-digit'})}</strong>
                                                {' (1 min avant l\'événement N°' + insertAfterEvent.numero + ')'}
                                                <span className="ml-2 text-blue-500 italic">— ou saisissez une heure manuelle ci-dessous</span>
                                            </p>
                                        );
                                    }
                                    return null;
                                })() : (() => {
                                    const insertIdx = events.findIndex(e => e.id === insertAfterEvent.id);
                                    const tsAfter = insertAfterEvent.isoTimestamp ? Date.parse(insertAfterEvent.isoTimestamp) : null;
                                    const nextEv = insertIdx + 1 < events.length ? events[insertIdx + 1] : null;
                                    const tsBefore = nextEv && nextEv.isoTimestamp ? Date.parse(nextEv.isoTimestamp) : null;
                                    let tsMid = null;
                                    if (tsAfter && tsBefore && tsBefore > tsAfter) tsMid = Math.round((tsAfter + tsBefore) / 2);
                                    else if (tsAfter) tsMid = tsAfter + 60000;
                                    if (!insertFormData.heureManuelle && tsMid) {
                                        return (
                                            <p className="text-xs text-blue-700 mt-2 font-semibold">
                                                🕐 Heure attribuée automatiquement : <strong>{new Date(tsMid).toLocaleTimeString('fr-FR', {hour:'2-digit',minute:'2-digit'})}</strong>
                                                {nextEv ? ` (milieu entre ${insertAfterEvent.dateHeure.split(' ')[1]||''} et ${nextEv.dateHeure.split(' ')[1]||''})` : ' (1 min après l\'événement précédent)'}
                                                <span className="ml-2 text-blue-500 italic">— ou saisissez une heure manuelle ci-dessous</span>
                                            </p>
                                        );
                                    }
                                    return null;
                                })()}
                            </div>

                            <div className="space-y-4">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <div className="flex items-center justify-between mb-2">
                                            <label className="block text-sm font-semibold">Secrétaire</label>
                                            <button
                                                onClick={() => setShowSecretaireModal(true)}
                                                className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded hover:bg-blue-200 flex items-center gap-1"
                                                title={currentSecretaire ? "Changer de secrétaire" : "Définir le secrétaire"}
                                            >
                                                🔄 {currentSecretaire ? 'Changer' : 'Définir'}
                                            </button>
                                        </div>
                                        <input
                                            type="text"
                                            value={insertFormData.secretaire}
                                            onChange={(e) => setInsertFormData({...insertFormData, secretaire: e.target.value})}
                                            placeholder={currentSecretaire || "Entrez votre nom"}
                                            className="w-full px-4 py-2 border rounded-lg"
                                        />
                                        {currentSecretaire && (
                                            <p className="text-xs text-gray-500 mt-1">
                                                Secrétaire actuel : {currentSecretaire}
                                            </p>
                                        )}
                                    </div>
                                    <div className="flex items-end pb-2">
                                        <label className="flex items-center gap-2">
                                            <input 
                                                type="checkbox" 
                                                checked={insertFormData.messageImportant} 
                                                onChange={(e) => setInsertFormData({...insertFormData, messageImportant: e.target.checked})} 
                                                className="w-5 h-5" 
                                            />
                                            <span className="font-semibold">Message Important</span>
                                        </label>
                                    </div>
                                </div>

                                <div className="grid grid-cols-12 gap-2">
                                    <div className="col-span-3">
                                        <label className="block text-xs font-semibold mb-1">Message à destination de :</label>
                                        <input 
                                            list="insert-destinataires-list"
                                            value={insertFormData.destinataire} 
                                            onChange={(e) => setInsertFormData({...insertFormData, destinataire: e.target.value})} 
                                            className="w-full px-2 py-2 border rounded text-sm"
                                            placeholder="Nom..."
                                        />
                                        <datalist id="insert-destinataires-list">
                                            <option value="PC" />
                                            <option value="PCA" />
                                            {[...sauveteursSurSiteNoms].sort((a, b) => a.localeCompare(b)).map((a, i) => <option key={i} value={a} />)}
                                        </datalist>
                                    </div>
                                    <div className="col-span-2">
                                        <label className="block text-xs font-semibold mb-1">👔 Équipe</label>
                                        <input 
                                            list="equipe-list-insert"
                                            value={insertFormData.equipe} 
                                            onChange={(e) => setInsertFormData({...insertFormData, equipe: e.target.value})} 
                                            className="w-full px-2 py-2 border rounded text-sm"
                                            placeholder="T1..."
                                        />
                                        <datalist id="equipe-list-insert">
                                            {teams.filter(t => t.status !== 'dissolved').map((team, i) => {
                                                const lastPP = events.filter(e => e.equipe === team.name && e.pointPhone).sort((a,b) => new Date(b.isoTimestamp||0)-new Date(a.isoTimestamp||0))[0];
                                                const ppLabel = lastPP ? ` | 📍${(typeof lastPP.pointPhone === 'object' ? lastPP.pointPhone.lettre : (lastPP.pointPhone||'').split(' - ')[0].trim())}` : '';
                                                const mission2 = team.mission ? (team.mission.length > 30 ? team.mission.substring(0,30)+'...' : team.mission) : '';
                                                return <option key={i} value={team.name} label={team.name + (mission2 ? ' : '+mission2 : '') + ppLabel} />;
                                            })}
                                        </datalist>
                                    </div>
                                    <div className="col-span-3">
                                        <label className="block text-xs font-semibold mb-1">Message venant de :</label>
                                        <input 
                                            list="insert-expediteurs-list"
                                            value={insertFormData.expediteur} 
                                            onChange={(e) => {
                                                const nom = e.target.value;
                                                setInsertFormData({...insertFormData, expediteur: nom});
                                                
                                                // Auto-remplir l'équipe si pas déjà renseignée
                                                if (!insertFormData.equipe) {
                                                    const sauv = masterSauveteursList.find(s => s.name === nom);
                                                    if (sauv) {
                                                        const teamId = sauveteurToTeamMap[sauv.id];
                                                        if (teamId) {
                                                            const team = teams.find(t => t.id === teamId);
                                                            if (team) {
                                                                setInsertFormData({...insertFormData, expediteur: nom, equipe: team.name});
                                                            }
                                                        }
                                                    }
                                                }
                                            }}
                                            className="w-full px-2 py-2 border rounded text-sm"
                                            placeholder="Nom..."
                                        />
                                        <datalist id="insert-expediteurs-list">
                                            {(() => {
                                                // Si une équipe est sélectionnée, filtrer les noms par équipe
                                                if (insertFormData.equipe) {
                                                    const selectedTeam = teams.find(t => t.name === insertFormData.equipe);
                                                    if (selectedTeam) {
                                                        const teamMemberNames = sauveteursSurSite
                                                            .filter(s => selectedTeam.members.includes(s.id))
                                                            .map(s => s.nom)
                                                            .sort((a, b) => a.localeCompare(b));
                                                        return teamMemberNames.map((a, i) => <option key={i} value={a} />);
                                                    }
                                                }
                                                // Sinon, afficher tous les noms
                                                return [...sauveteursSurSiteNoms].sort((a, b) => a.localeCompare(b)).map((a, i) => <option key={i} value={a} />);
                                            })()}
                                        </datalist>
                                    </div>
                                    <div className="col-span-4">
                                        <label className="block text-xs font-semibold mb-1">📍 Point Phone</label>
                                        <input 
                                            list="pointsphone-list-insert"
                                            value={insertFormData.pointPhone} 
                                            onChange={(e) => setInsertFormData({...insertFormData, pointPhone: e.target.value})} 
                                            className="w-full px-2 py-2 border rounded text-sm"
                                            placeholder="A, B..."
                                        />
                                        <datalist id="pointsphone-list-insert">
                                            {[...pointsPhone].sort((a, b) => { const oa = typeof a === 'object' && a.ordre !== undefined ? parseFloat(a.ordre) : 999; const ob = typeof b === 'object' && b.ordre !== undefined ? parseFloat(b.ordre) : 999; return oa - ob; }).map((pp, i) => { const value = typeof pp === 'object' ? `${pp.lettre} - ${pp.nom}` : pp; return <option key={i} value={value} /> })}
                                        </datalist>
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-sm font-semibold mb-2">Événement</label>
                                    <textarea 
                                        value={insertFormData.evenement} 
                                        onChange={(e) => setInsertFormData({...insertFormData, evenement: e.target.value})} 
                                        className="w-full px-4 py-2 border rounded-lg"
                                        rows="4" 
                                        placeholder="Description..."
                                    />
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-sm font-semibold mb-2">Date du rappel</label>
                                        <input 
                                            type="date" 
                                            value={insertFormData.dateRappel} 
                                            onChange={(e) => setInsertFormData({...insertFormData, dateRappel: e.target.value})} 
                                            className="w-full px-4 py-2 border rounded-lg"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-semibold mb-2">Heure du rappel</label>
                                        <input 
                                            type="time" 
                                            value={insertFormData.heureRappel} 
                                            onChange={(e) => setInsertFormData({...insertFormData, heureRappel: e.target.value})} 
                                            className="w-full px-4 py-2 border rounded-lg"
                                        />
                                    </div>
                                </div>

                                {/* Date/heure manuelle */}
                                <div style={{background:'#fffbeb',border:'1px solid #f59e0b',borderRadius:'6px',padding:'10px 14px',marginBottom:'8px'}}>
                                    <p style={{fontSize:'12px',fontWeight:'700',color:'#92400e',marginBottom:'6px'}}>⏰ Horodatage manuel (optionnel)</p>
                                    <div style={{display:'flex',gap:'8px',alignItems:'center',flexWrap:'wrap'}}>
                                        <div>
                                            <label style={{fontSize:'11px',fontWeight:'600',color:'#78350f'}}>Date</label>
                                            <input type="date" value={insertFormData.dateManuelle||''}
                                                onChange={(e)=>setInsertFormData({...insertFormData,dateManuelle:e.target.value})}
                                                style={{display:'block',padding:'3px 6px',border:'1px solid #d97706',borderRadius:'4px',fontSize:'12px'}}
                                            />
                                        </div>
                                        <div>
                                            <label style={{fontSize:'11px',fontWeight:'600',color:'#78350f'}}>Heure</label>
                                            <input type="time" value={insertFormData.heureManuelle||''}
                                                onChange={(e)=>setInsertFormData({...insertFormData,heureManuelle:e.target.value})}
                                                style={{display:'block',padding:'3px 6px',border:'1px solid #d97706',borderRadius:'4px',fontSize:'12px'}}
                                            />
                                        </div>
                                        {insertBornes.min && <span style={{fontSize:'11px',color:'#6b7280'}}>Après : {insertBornes.min}</span>}
                                        {insertBornes.max && <span style={{fontSize:'11px',color:'#6b7280'}}>Avant : {insertBornes.max}</span>}
                                    </div>
                                    {/* Indicateur visuel en temps réel */}
                                    {insertFormData.heureManuelle && (() => {
                                        const insertIdx2 = events.findIndex(e => e.id === insertAfterEvent.id);
                                        // En mode 'before' : pas de borne "antérieure" (par définition, rien avant) ;
                                        // la borne "postérieure" devient l'événement de référence lui-même.
                                        const tsAfterV = insertMode === 'before'
                                            ? null
                                            : (insertAfterEvent.isoTimestamp ? Date.parse(insertAfterEvent.isoTimestamp) : null);
                                        const nextEvV = insertMode === 'before'
                                            ? null
                                            : (insertIdx2 + 1 < events.length ? events[insertIdx2 + 1] : null);
                                        const tsBeforeV = insertMode === 'before'
                                            ? (insertAfterEvent.isoTimestamp ? Date.parse(insertAfterEvent.isoTimestamp) : null)
                                            : (nextEvV && nextEvV.isoTimestamp ? Date.parse(nextEvV.isoTimestamp) : null);
                                        // Reconstruire le timestamp depuis les champs du formulaire
                                        const now2 = new Date();
                                        let j2 = String(now2.getDate()).padStart(2,'0'), m2 = String(now2.getMonth()+1).padStart(2,'0'), a2 = now2.getFullYear();
                                        if (insertFormData.dateManuelle) {
                                            const p2 = insertFormData.dateManuelle.split('-');
                                            if (p2.length === 3) { a2 = p2[0]; m2 = p2[1]; j2 = p2[2]; }
                                        }
                                        const hP2 = insertFormData.heureManuelle.split(':');
                                        const parsedV = new Date(a2, parseInt(m2)-1, parseInt(j2), parseInt(hP2[0]), parseInt(hP2[1]));
                                        if (isNaN(parsedV.getTime())) return null;
                                        const tsV = parsedV.getTime();
                                        const fmt2 = (ts) => new Date(ts).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'});
                                        if (tsAfterV && tsV < tsAfterV) return (
                                            <div style={{marginTop:'6px',padding:'5px 8px',borderRadius:'4px',background:'#fee2e2',border:'1px solid #f87171',fontSize:'11px',fontWeight:'700',color:'#b91c1c'}}>
                                                ⛔ Heure trop ancienne — antérieure à l'événement précédent ({fmt2(tsAfterV)})
                                            </div>
                                        );
                                        if (tsBeforeV && tsV > tsBeforeV) return (
                                            <div style={{marginTop:'6px',padding:'5px 8px',borderRadius:'4px',background:'#fee2e2',border:'1px solid #f87171',fontSize:'11px',fontWeight:'700',color:'#b91c1c'}}>
                                                ⛔ Heure trop récente — postérieure à l'événement {insertMode === 'before' ? `N°${insertAfterEvent.numero} (avant lequel vous insérez)` : 'suivant'} ({fmt2(tsBeforeV)})
                                            </div>
                                        );
                                        return (
                                            <div style={{marginTop:'6px',padding:'5px 8px',borderRadius:'4px',background:'#d1fae5',border:'1px solid #6ee7b7',fontSize:'11px',fontWeight:'700',color:'#065f46'}}>
                                                ✅ Heure valide — dans l'intervalle correct
                                            </div>
                                        );
                                    })()}
                                </div>

                                <div className="flex gap-4 justify-end mt-6">
                                    <button 
                                        onClick={() => setInsertAfterEvent(null)}
                                        className="bg-gray-500 text-white px-6 py-2 rounded-lg hover:bg-gray-600 font-semibold"
                                    >
                                        Annuler
                                    </button>
                                    <button 
                                        onClick={handleInsertEvent}
                                        className="bg-green-600 text-white px-6 py-2 rounded-lg hover:bg-green-700 font-semibold"
                                    >
                                        ➕ Insérer l'événement
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
                </ModalErrorBoundary>
            )}

            <div className="space-y-4 mb-6">
                {mcRecopie && (
                    <div className="bg-amber-50 border-2 border-amber-400 rounded-lg p-3 flex items-center gap-4 flex-wrap">
                        <div className="font-bold text-amber-900">📝 Recopie papier — {mcRecopie.auteur}</div>
                        <label className="flex items-center gap-2 text-sm font-semibold">
                            Date
                            <input type="date" value={recopieDate} onChange={(e) => setRecopieDate(e.target.value)}
                                className="px-2 py-1.5 border-2 border-amber-400 rounded text-sm bg-white" />
                        </label>
                        <label className="flex items-center gap-2 text-sm font-semibold">
                            Heure écrite
                            <input ref={refHeureRecopie} type="time" value={recopieHeure} onChange={(e) => setRecopieHeure(e.target.value)}
                                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); refDestinataire.current?.focus(); } }}
                                className="px-2 py-1.5 border-2 border-amber-400 rounded text-sm bg-white font-mono" />
                        </label>
                        {infoRecopie && <span className="text-sm text-amber-800">{infoRecopie}</span>}
                    </div>
                )}
                <div className="grid grid-cols-12 gap-2">
                    <div className="col-span-2">
                        <div className="flex items-center justify-between mb-1">
                            <label className="block text-xs font-semibold">{mcRecopie ? 'Recopié par' : 'Secrétaire'}</label>
                            <button
                                onClick={() => setShowSecretaireModal(true)}
                                className="text-xs bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded hover:bg-blue-200"
                                title={currentSecretaire ? "Changer de secrétaire" : "Définir le secrétaire"}
                            >
                                🔄
                            </button>
                        </div>
                        <input
                            type="text"
                            value={formData.secretaire}
                            onChange={(e) => setFormData({...formData, secretaire: e.target.value})}
                            placeholder={currentSecretaire || "Votre nom"}
                            className="w-full px-2 py-2 border rounded text-sm bg-green-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-green-400"
                        />
                    </div>
                    <div className="col-span-1 flex items-end pb-1">
                        <label className="flex items-center gap-1">
                            <input 
                                type="checkbox" 
                                checked={formData.messageImportant} 
                                onChange={(e) => setFormData({...formData, messageImportant: e.target.checked})} 
                                className="w-4 h-4" 
                            />
                            <span className="font-semibold text-xs whitespace-nowrap">⚠️ Important</span>
                        </label>
                    </div>
                    <div className="col-span-2">
                        <label className="block text-xs font-semibold mb-1">📅 Date rappel</label>
                        <input 
                            type="date" 
                            value={formData.dateRappel} 
                            onChange={(e) => setFormData({...formData, dateRappel: e.target.value})} 
                            className="w-full px-2 py-1.5 border rounded text-sm bg-green-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-green-400"
                        />
                    </div>
                    <div className="col-span-2">
                        <label className="block text-xs font-semibold mb-1">⏰ Heure rappel</label>
                        <input 
                            type="time" 
                            value={formData.heureRappel} 
                            onChange={(e) => setFormData({...formData, heureRappel: e.target.value})} 
                            className="w-full px-2 py-1.5 border rounded text-sm bg-green-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-green-400"
                        />
                    </div>
                    <div className="col-span-5">
                        <label className="block text-xs font-semibold mb-1">📎 Pièce jointe</label>
                        <input 
                            type="file" 
                            accept="image/*,.pdf,.doc,.docx"
                            onChange={(e) => {
                                const file = e.target.files[0];
                                if (file) {
                                    if (file.size > 10 * 1024 * 1024) {
                                        alert('⚠️ Fichier trop volumineux (max 10 MB)');
                                        e.target.value = '';
                                        return;
                                    }
                                    const reader = new FileReader();
                                    reader.onload = (event) => {
                                        setFormData({
                                            ...formData, 
                                            fichier: {
                                                nom: file.name,
                                                type: file.type,
                                                taille: file.size,
                                                data: event.target.result
                                            }
                                        });
                                    };
                                    reader.readAsDataURL(file);
                                }
                            }}
                            className="w-full text-xs py-1.5 px-2 border rounded"
                        />
                        {formData.fichier && (
                            <div className="text-xs mt-1 flex items-center gap-1">
                                <span className="text-green-600">✓ {formData.fichier.nom.substring(0, 15)}{formData.fichier.nom.length > 15 ? '...' : ''}</span>
                                <button 
                                    onClick={() => setFormData({...formData, fichier: null})}
                                    className="text-red-600 hover:text-red-800 font-bold"
                                >×</button>
                            </div>
                        )}
                    </div>
                </div>

                <div className="grid grid-cols-12 gap-2">
                    <div className="col-span-2">
                        <label className="block text-xs font-semibold mb-1">Message à destination de :</label>
                        <input
                            ref={refDestinataire}
                            list="destinataires-list"
                            value={formData.destinataire}
                            onChange={(e) => {
                                const dest = e.target.value;
                                const newCategorie = dest ? 'communication' : 'progression';
                                setFormData({...formData, destinataire: dest, categorie: newCategorie});
                            }}
                            onKeyDown={(e) => { if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); refEquipe.current?.focus(); } }}
                            className="w-full px-2 py-2 border rounded text-sm bg-green-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-green-400"
                            placeholder="Nom..."
                        />
                        <datalist id="destinataires-list">
                            <option value="PC" />
                            <option value="PCA" />
                            {[...sauveteursSurSiteNoms].sort((a, b) => a.localeCompare(b)).map((a, i) => <option key={i} value={a} />)}
                        </datalist>
                    </div>
                    <div className="col-span-2">
                        <label className="block text-xs font-semibold mb-1">👔 Équipe</label>
                        <input
                            ref={refEquipe}
                            list="equipe-list"
                            value={formData.equipe}
                            onChange={(e) => setFormData({...formData, equipe: e.target.value})}
                            onKeyDown={(e) => { if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); refVenantDe.current?.focus(); } }}
                            className="w-full px-2 py-2 border rounded text-sm bg-green-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-green-400"
                            placeholder="T1..."
                        />
                        {afficherCiviereMC && (
                            <ChoixCiviere civieres={civieresMC} equipe={formData.equipe} valeur={civiereMC} setValeur={setCiviereMC} className="mt-1" peutCreer />
                        )}
                        {alerteBrancardageMC && (
                            <div data-alerte-brancardage className="mt-1 p-2 rounded border-2 border-red-500 bg-red-50 text-xs text-red-800 font-semibold">
                                {alerteBrancardageMC}
                                <div className="flex gap-1 mt-1">
                                    <button type="button" data-victime-dans-civiere onClick={() => setCiviereMC({ choix: 'victime', id: civiereEquipeMC ? civiereEquipeMC.r.id : (civiereChoisieMC ? civiereChoisieMC.r.id : ID_NOUVELLE_CIVIERE) })}
                                        className="flex-1 px-2 py-1 rounded bg-red-600 text-white font-bold">🆘 La victime est dans la civière</button>
                                    <button type="button" data-civiere-vraiment-vide onClick={() => setAlerteBrancIgnoree(formData.equipe)}
                                        className="px-2 py-1 rounded border border-red-500 bg-white text-red-700">Non, vide</button>
                                </div>
                            </div>
                        )}
                        <datalist id="equipe-list">
                             {teams.filter(function(t){ return t.status !== 'dissolved'; }).map(function(team, idx2) {
                                 var mission2 = team.mission ? (team.mission.length > 30 ? team.mission.substring(0,30)+'...' : team.mission) : '';
                                 // Dernier point phone connu
                                 var lastPP = events.filter(function(e){ return e.equipe === team.name && e.pointPhone; }).sort(function(a,b){ return new Date(b.isoTimestamp||0)-new Date(a.isoTimestamp||0); })[0];
                                 var lettreLastPP = lastPP ? (typeof lastPP.pointPhone === 'object' ? lastPP.pointPhone.lettre : (lastPP.pointPhone||'').split(' - ')[0].trim()) : '';
                                 var ppLabel = lastPP ? (' | 📍' + lettreLastPP + (demontagePP(lettreLastPP) ? ' (démonté)' : '')) : '';
                                 var label2 = team.name + (mission2 ? ' : ' + mission2 : '') + ppLabel;
                                 return <option key={idx2} value={team.name} label={label2} />;
                             })}
                        </datalist>
                    </div>
                    <div className="col-span-2">
                        <label className="block text-xs font-semibold mb-1">Message venant de :</label>
                        <input
                            list="expediteurs-list"
                            value={formData.expediteur}
                             onChange={(e) => {
                                const nom = e.target.value;
                                // Auto-remplir l'équipe si pas déjà renseignée
                                let newEquipe = formData.equipe;
                                if (!formData.equipe) {
                                    const sauv = masterSauveteursList.find(s => s.name === nom);
                                    if (sauv) {
                                        const teamId = sauveteurToTeamMap[sauv.id];
                                        if (teamId) {
                                            const team = teams.find(t => t.id === teamId);
                                            if (team) newEquipe = team.name;
                                        }
                                    }
                                }
                                setFormData({...formData, expediteur: nom, equipe: newEquipe});
                            }}
                            ref={refVenantDe}
                            onKeyDown={(e) => { if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); refPointPhone.current?.focus(); } }}
                            className="w-full px-2 py-2 border rounded text-sm bg-green-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-green-400"
                            placeholder="Nom..."
                        />
                        <datalist id="expediteurs-list">
                            {(() => {
                                // Si une équipe est sélectionnée, filtrer les noms par équipe
                                if (formData.equipe) {
                                    const selectedTeam = teams.find(t => t.name === formData.equipe);
                                    if (selectedTeam) {
                                        const teamMemberNames = sauveteursSurSite
                                            .filter(s => selectedTeam.members.includes(s.id))
                                            .map(s => s.nom)
                                            .sort((a, b) => a.localeCompare(b));
                                        return teamMemberNames.map((a, i) => <option key={i} value={a} />);
                                    }
                                }
                                // Sinon, afficher tous les noms
                                return [...sauveteursSurSiteNoms].sort((a, b) => a.localeCompare(b)).map((a, i) => <option key={i} value={a} />);
                            })()}
                        </datalist>
                    </div>
                    <div className="col-span-2">
                        <label className="block text-xs font-semibold mb-1">S'agissant d'une progression choisir un point phone</label>
                        <div className="flex items-center pb-1" style={{flexWrap:'wrap',gap:'4px'}}>
                        <label style={{cursor:"pointer",padding:"4px 8px",borderRadius:"4px",fontSize:"12px",fontWeight:"600",border:"1px solid",backgroundColor:formData.departDuPC?"#16a34a":"#fff",color:formData.departDuPC?"#fff":"#4b5563",borderColor:formData.departDuPC?"#16a34a":"#d1d5db",whiteSpace:"nowrap",display:"flex",alignItems:"center",gap:"4px"}}><input type="checkbox" checked={formData.departDuPC} onChange={(e) => {
                                const checked = e.target.checked;
                                const pcPP = pointsPhone.find(function(pp){ return (typeof pp === 'object' ? pp.lettre : pp) === 'PC'; });
                                const pcLabel = pcPP ? 'PC - ' + pcPP.nom : 'PC - Poste de Commandement';
                                setFormData(Object.assign({}, formData, {
                                    departDuPC: checked,
                                    retourPC: checked ? false : formData.retourPC,
                                    pointPhone: checked ? pcLabel : (formData.pointPhone === pcLabel ? '' : formData.pointPhone),
                                    destinataire: checked ? '' : formData.destinataire,
                                    categorie: checked ? 'progression' : (formData.destinataire ? 'communication' : 'progression')
                                }));
                            }} style={{display:"none"}} />🚀 Départ PC</label>
                        {formData.departDuPC && (
                            <div style={{display:'flex',gap:'4px',marginLeft:'4px'}}>
                                {[
                                    {val:'souterre', label:'🕳️', title:'Sous terre → Approche'},
                                    {val:'surface', label:'🌿', title:'Surface → Mission surface'},
                                    {val:'horssite', label:'🚗', title:'Hors site → Mission hors site'}
                                ].map(function(opt) {
                                    return (
                                        <label key={opt.val} title={opt.title} style={{cursor:'pointer',padding:'2px 5px',borderRadius:'3px',fontSize:'11px',fontWeight:'700',border:'1px solid',backgroundColor:(formData.lieuDepart||'souterre')===opt.val?'#15803d':'#fff',color:(formData.lieuDepart||'souterre')===opt.val?'#fff':'#4b5563',borderColor:(formData.lieuDepart||'souterre')===opt.val?'#15803d':'#d1d5db'}}>
                                            <input type="radio" name="lieu-depart" checked={(formData.lieuDepart||'souterre')===opt.val} onChange={function(){setFormData(Object.assign({},formData,{lieuDepart:opt.val}));}} style={{display:'none'}} />
                                            {opt.label}
                                        </label>
                                    );
                                })}
                            </div>
                        )}
                        {/* Retour PC : membres de l'équipe revenus au PC (choisis après l'enregistrement) ;
                            ils quittent l'équipe, dissoute si tous sont revenus */}
                        <label title="Retour au PC des membres de l'équipe : ils deviennent disponibles et quittent l'équipe (dissoute s'ils sont tous revenus)" style={{cursor:"pointer",padding:"4px 8px",borderRadius:"4px",fontSize:"12px",fontWeight:"600",border:"1px solid",backgroundColor:formData.retourPC?"#0369a1":"#fff",color:formData.retourPC?"#fff":"#4b5563",borderColor:formData.retourPC?"#0369a1":"#d1d5db",whiteSpace:"nowrap",display:"flex",alignItems:"center",gap:"4px"}}><input type="checkbox" checked={!!formData.retourPC} onChange={(e) => {
                                const checked = e.target.checked;
                                const pcPP = pointsPhone.find(function(pp){ return (typeof pp === 'object' ? pp.lettre : pp) === 'PC'; });
                                const pcLabel = pcPP ? 'PC - ' + pcPP.nom : 'PC - Poste de Commandement';
                                setFormData(Object.assign({}, formData, {
                                    retourPC: checked,
                                    departDuPC: checked ? false : formData.departDuPC,
                                    pointPhone: checked ? pcLabel : (formData.pointPhone === pcLabel ? '' : formData.pointPhone),
                                    categorie: checked ? 'progression' : formData.categorie
                                }));
                            }} style={{display:"none"}} />🏠 Retour PC</label>
                        </div>
                    </div>
                    <div className="col-span-4">
                        <div className="flex items-center justify-between mb-1">
                            <label className="block text-xs font-semibold">📍 Point Phone</label>
                            <button
                                type="button"
                                onClick={(e) => { e.preventDefault(); e.stopPropagation(); setShowGestionPointsPhone(true); }}
                                className="text-xs bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded hover:bg-blue-200"
                                title="Gérer les points phone"
                            >
                                ⚙️
                            </button>
                        </div>
                        <input 
                            list="pointsphone-list"
                            value={formData.pointPhone} 
                            onChange={(e) => setFormData({...formData, pointPhone: e.target.value})} 
                            ref={refPointPhone}
                            onKeyDown={(e) => { if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); refEvenement.current?.focus(); } }}
                            className="w-full px-2 py-2 border rounded text-sm bg-green-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-green-400"
                            placeholder="A, B..."
                        />
                        <datalist id="pointsphone-list">
                            {[...pointsPhone].sort((a, b) => { const oa = typeof a === 'object' && a.ordre !== undefined ? parseFloat(a.ordre) : 999; const ob = typeof b === 'object' && b.ordre !== undefined ? parseFloat(b.ordre) : 999; return oa - ob; })
                                // Points phone démontés : plus proposés (transmissions coupées)
                                .filter(pp => !(typeof pp === 'object' && pp && pp.demonte))
                                // Le point phone où se trouve l'équipe de la ligne vient en tête, avec la mention « est ici »
                                .sort((a, b) => (lettrePP(b) === ppEquipeMC.lettre) - (lettrePP(a) === ppEquipeMC.lettre))
                                .map((pp, i) => { const value = typeof pp === 'object' ? `${pp.lettre} - ${pp.nom}` : pp;
                                    return <option key={i} value={value} label={ppEquipeMC.lettre && lettrePP(pp) === ppEquipeMC.lettre ? `📍 ${formData.equipe} est ici` : undefined} />; })}
                        </datalist>
                        {/* Point phone où se trouve l'équipe : en couleur, un clic le reprend (communication sans déplacement) */}
                        {ppEquipeMC.lettre && !mcRecopie && demontagePP(ppEquipeMC.lettre) && (
                            <div data-pp-equipe-demonte={ppEquipeMC.lettre} className="mt-1 px-2 py-1 rounded text-xs font-semibold border bg-red-50 text-red-800 border-red-500">
                                📵 {formData.equipe} : dernier contact au point phone {ppEquipeMC.valeur}{ppEquipeMC.heure ? ` (${ppEquipeMC.heure})` : ''}, démonté{heureCourte(demontagePP(ppEquipeMC.lettre).heure) ? ' à ' + heureCourte(demontagePP(ppEquipeMC.lettre).heure) : ''} — plus de transmission
                            </div>
                        )}
                        {ppEquipeMC.lettre && !mcRecopie && !demontagePP(ppEquipeMC.lettre) && (
                            <button type="button" data-pp-equipe={ppEquipeMC.lettre}
                                onClick={() => setFormData({ ...formData, pointPhone: ppEquipeMC.valeur })}
                                title="Reprendre ce point phone (communication sans déplacement)"
                                className={`mt-1 w-full text-left px-2 py-1 rounded text-xs font-semibold border ${lettrePP(formData.pointPhone) === ppEquipeMC.lettre ? 'bg-green-600 text-white border-green-600' : 'bg-yellow-100 text-yellow-800 border-yellow-500 hover:bg-yellow-200'}`}>
                                📍 {formData.equipe} est au point phone {ppEquipeMC.valeur}{ppEquipeMC.heure ? ` (depuis ${ppEquipeMC.heure})` : ''}
                                {lettrePP(formData.pointPhone) === ppEquipeMC.lettre ? ' ✓' : ' — cliquer pour le reprendre'}
                            </button>
                        )}
                        {/* Démontage du point phone de la ligne (l'équipe coupe les transmissions), ou remise en service */}
                        {(() => {
                            const l = lettrePP(formData.pointPhone);
                            if (mcRecopie || !l || l === 'PC' || !pointsPhone.some(p => lettrePP(p) === l)) return null;
                            const dm = demontagePP(l);
                            const coche = !!demontageMC && demontageMC.lettre === l;
                            return (
                                <div className="mt-1">
                                    {dm && <p data-pp-demonte={l} className="text-xs font-semibold text-red-700">📵 Point phone {l} démonté{heureCourte(dm.heure) ? ' à ' + heureCourte(dm.heure) : ''}{dm.equipe ? ' par ' + dm.equipe : ''}</p>}
                                    <button type="button" data-demonter-pp={dm ? 'remettre' : 'demonter'}
                                        onClick={() => setDemontageMC(coche ? null : { lettre: l, demonte: !dm })}
                                        title={dm ? "Le point phone est réinstallé : il revient dans la liste" : "L'équipe démonte ce point phone et coupe les transmissions : il ne sera plus proposé"}
                                        className={`mt-1 w-full text-left px-2 py-1 rounded text-xs font-semibold border ${coche ? (dm ? 'bg-green-600 text-white border-green-600' : 'bg-red-600 text-white border-red-600') : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-100'}`}>
                                        {dm ? '🔁 Remis en service avec cette ligne' : '📵 Démonté avec cette ligne (transmissions coupées)'}{coche ? ' ✓' : ''}
                                    </button>
                                </div>
                            );
                        })()}
                        {/* Boutons radio Entre/Sort si PP est entrée/sortie cavité */}
                        {(() => {
                            if (!formData.pointPhone) return null;
                            const ppId3 = formData.pointPhone.indexOf(' - ') >= 0 ? formData.pointPhone.split(' - ')[0].trim() : formData.pointPhone.trim();
                            const ppObj3 = pointsPhone.find(function(pp) { return (typeof pp === 'object' ? pp.lettre : pp) === ppId3; });
                            // Détecter entrée/sortie par typePP OU par le nom du point phone
                            var nomPP3 = (ppObj3 ? (ppObj3.nom || '') : formData.pointPhone || '').toLowerCase();
                            var isEntreeSortie = ppObj3 && (ppObj3.typePP === 'entree' || ppObj3.typePP === 'sortie' || ppObj3.estEntree ||
                                nomPP3.includes('entr') || nomPP3.includes('sorti') || nomPP3.includes('cavit'));
                            if (!isEntreeSortie) return null;
                            return (
                                 <div className="flex gap-1 mt-1 flex-wrap">
                                     <label style={{cursor:'pointer',padding:'4px 8px',borderRadius:'5px',fontSize:'11px',fontWeight:'700',border:'1px solid',backgroundColor:formData.sensEntree===null?'#6b7280':'#fff',color:formData.sensEntree===null?'#fff':'#4b5563',borderColor:formData.sensEntree===null?'#6b7280':'#d1d5db'}} title="Passage au point phone — aucune modification du planning">
                                         <input type="radio" checked={formData.sensEntree===null} onChange={function(){setFormData(Object.assign({},formData,{sensEntree:null}));}} style={{display:'none'}} />
                                         📍 Au point phone
                                     </label>
                                     <label style={{cursor:'pointer',padding:'4px 8px',borderRadius:'5px',fontSize:'11px',fontWeight:'700',border:'1px solid',backgroundColor:formData.sensEntree===true?'#8b4513':'#fff',color:formData.sensEntree===true?'#fff':'#4b5563',borderColor:formData.sensEntree===true?'#8b4513':'#d1d5db'}} title="Planning → Sous terre">
                                         <input type="radio" checked={formData.sensEntree===true} onChange={function(){setFormData(Object.assign({},formData,{sensEntree:true}));}} style={{display:'none'}} />
                                         🕳️ Entre sous terre
                                     </label>
                                     <label style={{cursor:'pointer',padding:'4px 8px',borderRadius:'5px',fontSize:'11px',fontWeight:'700',border:'1px solid',backgroundColor:formData.sensEntree==='surface'?'#15803d':'#fff',color:formData.sensEntree==='surface'?'#fff':'#4b5563',borderColor:formData.sensEntree==='surface'?'#15803d':'#d1d5db'}} title="Arrive ou ressort, et reste à l'entrée de la cavité — Planning → Mission de surface">
                                         <input type="radio" checked={formData.sensEntree==='surface'} onChange={function(){setFormData(Object.assign({},formData,{sensEntree:'surface'}));}} style={{display:'none'}} />
                                         🌿 Reste à l'entrée
                                     </label>
                                     <label style={{cursor:'pointer',padding:'4px 8px',borderRadius:'5px',fontSize:'11px',fontWeight:'700',border:'1px solid',backgroundColor:formData.sensEntree==='retourPC'?'#0369a1':'#fff',color:formData.sensEntree==='retourPC'?'#fff':'#4b5563',borderColor:formData.sensEntree==='retourPC'?'#0369a1':'#d1d5db'}} title="Sort et remonte vers le PC — Planning → Approche">
                                         <input type="radio" checked={formData.sensEntree==='retourPC'} onChange={function(){setFormData(Object.assign({},formData,{sensEntree:'retourPC'}));}} style={{display:'none'}} />
                                         🏠 Sort — rentre au PC
                                     </label>
                                 </div>
                            );
                        })()}
                    </div>
                </div>
                {/* Recherche en cavité labyrinthique : mission au départ, résultat au retour (tableau SSF 035) */}
                {afficherMissionRechMC && (
                    <div>
                        <MissionRechercheMC valeur={{ type: typeRechMC, zone: missionRechMC.zone, precedente: missionRechMC.precedente }}
                            setValeur={(v) => setMissionRechMC({ type: v.type, zone: v.zone, precedente: v.precedente })}
                            recherches={recherches} phase={phaseLabyMC} equipe={formData.equipe} teams={teams} masterSauveteursList={masterSauveteursList} />
                    </div>
                )}
                {afficherResultatRechMC && (
                    <div>
                        <ResultatRechercheMC ligne={ligneRechEnCoursMC} valeur={resultatRechMC} setValeur={setResultatRechMC} />
                    </div>
                )}

                {/* Modal sélection membres pour mise à jour planning */}
    {modalSelectionMembres && (
        <div style={{position:'fixed',inset:0,background:'rgba(0,0,0,0.5)',zIndex:9999,display:'flex',alignItems:'center',justifyContent:'center'}}>
            <div style={{background:'#fff',borderRadius:'10px',padding:'24px',minWidth:'320px',maxWidth:'480px',width:'90%',boxShadow:'0 10px 40px rgba(0,0,0,0.3)'}}>
                <h3 style={{fontWeight:'700',fontSize:'16px',marginBottom:'8px'}}>
                    {modalSelectionMembres.retourPC
                        ? `🏠 Retour au PC — ${modalSelectionMembres.team.name}`
                        : modalSelectionMembres.pointPhoneOnly
                        ? `📍 Qui est au point phone ? (${modalSelectionMembres.team?.name || ''})`
                        : `Mise à jour planning — ${(ACTIVITIES.find(a => a.id === modalSelectionMembres.activite) || {}).name || modalSelectionMembres.activite}`}
                </h3>
                <p style={{fontSize:'12px',color:'#6b7280',marginBottom:'12px'}}>
                    {modalSelectionMembres.retourPC
                        ? 'Cochez les membres revenus au PC : ils deviennent disponibles et quittent l\'équipe. S\'ils sont tous revenus, l\'équipe est dissoute (fin de mission).'
                        : 'Sélectionnez les membres à mettre à jour :'}
                </p>
                {/* Case "Toute l'équipe" */}
                {modalSelectionMembres.team && (
                    <label style={{display:'flex',alignItems:'center',gap:'8px',padding:'6px 8px',borderRadius:'6px',background:'#eff6ff',marginBottom:'8px',cursor:'pointer',fontWeight:'700',fontSize:'13px'}}>
                        <input type="checkbox"
                            checked={membresSelectionnes.length === modalSelectionMembres.team.members.length}
                            onChange={function(e) {
                                setMembresSelectionnes(e.target.checked ? modalSelectionMembres.team.members.slice() : []);
                            }}
                            style={{width:'16px',height:'16px'}}
                        />
                        Toute l'équipe ({modalSelectionMembres.team.name})
                    </label>
                )}
                {/* Liste des membres */}
                <div style={{maxHeight:'240px',overflowY:'auto',marginBottom:'12px'}}>
                    {(modalSelectionMembres.team ? modalSelectionMembres.team.members : (modalSelectionMembres.sauveteurCible ? [modalSelectionMembres.sauveteurCible.id] : [])).map(function(memberId) {
                        var sv = masterSauveteursList.find(function(s){ return s.id === memberId; });
                        if (!sv) return null;
                        var checked = membresSelectionnes.indexOf(memberId) >= 0;
                        return (
                            <label key={memberId} style={{display:'flex',alignItems:'center',gap:'8px',padding:'5px 8px',borderRadius:'4px',cursor:'pointer',background:checked?'#f0fdf4':'transparent',marginBottom:'2px'}}>
                                <input type="checkbox"
                                    checked={checked}
                                    onChange={function() {
                                        setMembresSelectionnes(function(prev) {
                                            return checked ? prev.filter(function(id){ return id !== memberId; }) : [...prev, memberId];
                                        });
                                    }}
                                    style={{width:'15px',height:'15px'}}
                                />
                                <span style={{fontSize:'13px',fontWeight:checked?'600':'400'}}>{sv.name}</span>
                            </label>
                        );
                    })}
                </div>
                {/* Boutons */}
                <div style={{display:'flex',gap:'8px',justifyContent:'flex-end'}}>
                    <button onClick={function(){ setModalSelectionMembres(null); setMembresSelectionnes([]); }}
                        style={{padding:'7px 16px',borderRadius:'6px',border:'1px solid #d1d5db',background:'#fff',cursor:'pointer',fontSize:'13px'}}>
                        Annuler
                    </button>
                    <button onClick={function(){
                        if (membresSelectionnes.length === 0) { alert('Sélectionnez au moins un membre'); return; }
                        var modal = modalSelectionMembres;
                        var ids = membresSelectionnes.slice();
                        var act = modal.activite;
                        var slot = modal.slotP;
                        // Noms des membres sélectionnés pour le libellé
                        var nomsSelec = ids.map(function(id){
                            var sv2 = masterSauveteursList.find(function(s){ return s.id === id; });
                            return sv2 ? sv2.name : id;
                        }).join(', ');
                        // Détecter si toute l'équipe est sélectionnée
                        var touteEquipe = modal.team && ids.length === modal.team.members.length;
                        var mentionEquipe = touteEquipe
                            ? 'Toute l\'équipe (' + modal.team.name + ')'
                            : nomsSelec;

                        // Cas point phone only : mettre à jour le libellé de l'événement MC existant
                        if (modal.pointPhoneOnly && modal.eventId) {
                            // Ajouter la mention des membres présents au point phone
                            actions.ajouterPresentsPointPhone(modal.eventId, mentionEquipe);
                            setModalSelectionMembres(null);
                            setMembresSelectionnes([]);
                            return;
                        }
                        // Créer l'événement MC
                        var ACTIVITES_PLANNING = [
                            { id: 'souterre', name: 'Sous Terre' }, { id: 'approche', name: 'Approche' },
                            { id: 'mission_surface', name: 'Mission de surface' }, { id: 'mission_hors_site', name: 'Mission hors site' },
                            { id: 'disponible', name: 'Disponible' }, { id: 'engage', name: 'Engagé' },
                            { id: 'repos_site', name: 'Repos sur site' }, { id: 'repos_domicile', name: 'Repos au domicile' },
                            { id: 'repas_dejeuner', name: 'Repas / Déjeuner' }, { id: 'quitter_secours', name: 'Quitter le secours' },
                            { id: 'gestion_pc', name: 'Gestion PC' }, { id: 'brancardage', name: 'Brancardage' },
                            { id: 'plongee', name: 'Plongée' }
                        ];
                        var actLabel = (ACTIVITES_PLANNING.find(function(a){ return a.id === act; }) || {name: act}).name;
                        var mcNum = NUMERO_AUTO; // attribué à l'application de l'action
                        var newMcEvent = {
                            id: nouvelId(),
                            isoTimestamp: new Date().toISOString(),
                            secretaire: 'Système',
                            dateHeure: new Date().toLocaleString('fr-FR'),
                            messageImportant: false,
                            categorie: 'planning',
                            evenement: '📋 Planning — Activité "' + actLabel + '" affectée à : ' + mentionEquipe,
                            numero: mcNum,
                            equipe: modal.team ? modal.team.name : '',
                            fait: false
                        };
                        // Ligne de main courante + planning des membres (créneaux vides précédents complétés) ;
                        // pas de ligne quand l'activité ne change pour aucun d'eux (demande du 04/12/2026)
                        var inchangee = ids.every(function(id){ return activiteAuCreneau(planning[id], slot) === act; });
                        actions.affecterPlanningDepuisMC(inchangee ? null : newMcEvent, ids, act, slot);
                        // Retour PC : les membres revenus quittent l'équipe ; tous revenus → fin de mission
                        // (mêmes lignes de main courante que dans la gestion des équipes)
                        var equipeRetour = modal.retourPC && teams.find(function(t){ return t.id === modal.team.id && t.status !== 'dissolved'; });
                        if (equipeRetour) {
                            var horodatageR = new Date().toISOString();
                            var ppPC = pointsPhone.find(function(pp){ return (typeof pp === 'object' ? pp.lettre : pp) === 'PC'; });
                            var libellePC = ppPC && typeof ppPC === 'object' ? 'PC - ' + (ppPC.nom || 'Poste de Commandement') : 'PC - Poste de Commandement';
                            var ligneR = function(texte) {
                                if (mcMode && mcMode !== 'principale') return null;
                                return { id: nouvelId(), isoTimestamp: horodatageR, secretaire: 'Système', dateHeure: new Date(horodatageR).toLocaleString('fr-FR'), messageImportant: false, categorie: 'equipe', evenement: texte, pointPhone: libellePC, equipe: equipeRetour.name, numero: NUMERO_AUTO_SANS_PREFIXE, fait: false };
                            };
                            var restants = equipeRetour.members.filter(function(id){ return ids.indexOf(id) < 0; });
                            if (restants.length === 0) {
                                var nomsMembres = equipeRetour.members.map(function(id){ var s = masterSauveteursList.find(function(x){ return x.id === id; }); return s ? s.name : id; }).join(', ');
                                actions.dissoudreEquipe(equipeRetour.id, horodatageR, ligneR('🔚 Dissolution ' + equipeRetour.name + '\nMembres: ' + nomsMembres));
                            } else {
                                ids.forEach(function(id) {
                                    var s = masterSauveteursList.find(function(x){ return x.id === id; });
                                    if (equipeRetour.members.indexOf(id) >= 0) actions.libererMembre(equipeRetour.id, id, horodatageR, ligneR('↩️ ' + (s ? s.name : id) + ' libéré de ' + equipeRetour.name + ' vers PC'));
                                });
                            }
                        }
                        setModalSelectionMembres(null);
                        setMembresSelectionnes([]);
                    }}
                        style={{padding:'7px 16px',borderRadius:'6px',border:'none',background:'#16a34a',color:'#fff',cursor:'pointer',fontSize:'13px',fontWeight:'700'}}
                        disabled={membresSelectionnes.length === 0}>
                        ✓ Valider ({membresSelectionnes.length} membre(s))
                    </button>
                </div>
            </div>
        </div>
    )}

    {showCategorieAlert && (
                    <div className="bg-yellow-100 border-l-4 border-yellow-500 text-yellow-800 p-4 mb-4 rounded-lg shadow-lg relative animate-pulse">
                        <button 
                            onClick={() => setShowCategorieAlert(false)}
                            className="absolute top-2 right-2 text-yellow-800 hover:text-yellow-900 font-bold text-xl"
                        >
                            ×
                        </button>
                        <div className="flex items-start">
                            <span className="text-2xl mr-3">💡</span>
                            <div>
                                <p className="font-bold text-lg mb-1">Pensez à choisir une catégorie appropriée !</p>
                                <p className="text-sm mb-1">La catégorie <span className="font-semibold">"🎯 Autre"</span> est actuellement sélectionnée par défaut.</p>
                                <p className="text-sm">Vous pouvez la changer dans le menu déroulant à gauche.</p>
                            </div>
                        </div>
                    </div>
                )}

                <div className="grid grid-cols-12 gap-3">
                    <div className="col-span-3">
                        <label className="block text-sm font-semibold mb-2">
                            🏷️ Catégorie 
                            {formData.categorie !== 'autre' && (
                                <span className="ml-1 text-xs text-green-600 font-normal">✨ Auto</span>
                            )}
                        </label>
                        <select
                            value={formData.categorie}
                            onChange={(e) => {
                                const nouvelleCategorie = e.target.value;
                                setFormData({...formData, categorie: nouvelleCategorie});
                                if (nouvelleCategorie !== 'autre') {
                                    setShowCategorieAlert(false);
                                }
                                // Progression → ouvrir directement la liste des points phone,
                                // sauf si "Départ PC" est déjà coché (le point PC est alors déjà choisi).
                                if (nouvelleCategorie === 'progression' && !formData.departDuPC) {
                                    setTimeout(() => {
                                        const el = refPointPhone.current;
                                        if (!el) return;
                                        el.focus();
                                        if (typeof el.showPicker === 'function') {
                                            try { el.showPicker(); } catch (err) {}
                                        }
                                    }, 50);
                                }
                            }}
                            className={`w-full px-3 py-2 border rounded-lg bg-green-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-green-400 ${formData.categorie !== 'autre' ? 'border-green-500' : 'border-gray-300'}`}
                        >
                            {categories.map((cat, i) => <option key={i} value={cat.id}>{cat.nom}</option>)}
                        </select>
                        {/* Exception au partage avec les partenaires (hors de l'ordre de tabulation : la saisie
                            au clavier reste celle apprise) */}
                        {(() => {
                            const partagee = categoriesPartagees({ missionInfo }).includes(formData.categorie || 'autre');
                            return (
                                <select
                                    tabIndex={-1}
                                    value={formData.transmission || ''}
                                    onChange={(e) => setFormData({...formData, transmission: e.target.value})}
                                    title="Transmission de cette ligne aux partenaires (PC pompiers…) : selon la catégorie, ou exception"
                                    className={`w-full mt-2 px-2 py-1 border rounded text-xs ${formData.transmission === 'non' ? 'bg-gray-200 border-gray-500 font-semibold' : formData.transmission === 'oui' ? 'bg-red-50 border-red-400 font-semibold' : 'bg-white border-gray-300 text-gray-600'}`}
                                >
                                    <option value="">🤝 Partenaires : {partagee ? 'transmise (catégorie)' : 'non transmise (catégorie)'}</option>
                                    <option value="non">🔒 Ne pas transmettre</option>
                                    <option value="oui">📤 Transmettre</option>
                                </select>
                            );
                        })()}
                    </div>
                    <div className="col-span-9">
                        <label className="block text-sm font-semibold mb-2">Événement</label>
                        <textarea 
                            value={formData.evenement} 
                            onChange={(e) => setFormData({...formData, evenement: e.target.value})} 
                            onFocus={(e) => {
                                if (formData.categorie === 'autre' && !showCategorieAlert) {
                                    setShowCategorieAlert(true);
                                    setTimeout(() => setShowCategorieAlert(false), 5000); // Disparaît après 5 secondes
                                }
                            }}
                            ref={refEvenement}
                            onKeyDown={(e) => { if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); refEnregistrer.current?.focus(); } }}
                            className="w-full px-4 py-2 border rounded-lg bg-green-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-green-400"
                            rows="4"
                            placeholder="Description..."
                        />
                        {suggestionPointPhone && !suggestionPPIgnoree && (() => {
                            const label = typeof suggestionPointPhone === 'object'
                                ? `${suggestionPointPhone.lettre} - ${suggestionPointPhone.nom}`
                                : suggestionPointPhone;
                            return (
                                <div className="mt-2 flex items-center gap-2 bg-amber-50 border border-amber-300 rounded-lg px-3 py-2 text-xs">
                                    <span className="flex-1">💡 Vous semblez mentionner le point phone <strong>{label}</strong> — le sélectionner dans 📍 Point Phone au lieu de le taper ici ?</span>
                                    <button
                                        type="button"
                                        onClick={() => setFormData({...formData, pointPhone: label})}
                                        className="bg-amber-500 text-white px-2 py-1 rounded hover:bg-amber-600 font-semibold whitespace-nowrap"
                                    >
                                        Sélectionner
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setSuggestionPPIgnoree(true)}
                                        className="text-gray-500 hover:text-gray-700 px-1"
                                        title="Ignorer cette suggestion"
                                    >
                                        ✕
                                    </button>
                                </div>
                            );
                        })()}
                    </div>
                </div>

                <div className="flex gap-4 items-center justify-between mt-6">
                    <div className="flex gap-4 items-center">
                        <button 
                            onClick={handlePrintMainCourante}
                            className="bg-purple-600 text-white px-6 py-3 rounded-lg hover:bg-purple-700 font-semibold flex items-center gap-2"
                            title="Imprimer la main courante"
                        >
                            🖨️ Imprimer main courante
                        </button>
                        <button
                            onClick={() => setShowPartage(true)}
                            className="bg-red-700 text-white px-4 py-3 rounded-lg hover:bg-red-800 font-semibold flex items-center gap-2"
                            title="Lignes transmises aux partenaires (PC pompiers…) : réglage et document"
                        >
                            🤝 Extrait pour un partenaire
                        </button>
                        <button
                            onClick={() => setShowCopieCRON(true)}
                            className="bg-blue-900 text-white px-4 py-3 rounded-lg hover:bg-blue-800 font-semibold flex items-center gap-2"
                            title="Document interne SSF pour les conseillers techniques nationaux : renforts, effectifs, équipes, main courante, topos"
                        >
                            🧭 Copie pour la CRON
                        </button>
                        <span>Prochain numéro : <strong className="text-blue-600 text-xl">{nextEventNumber}</strong></span>
                    </div>
                    <button
                        ref={refEnregistrer}
                        onClick={handleSubmit}
                        className="bg-green-600 text-white px-16 py-4 rounded-lg hover:bg-green-700 font-bold text-xl shadow-lg focus:outline-none focus:ring-4 focus:ring-green-300"
                    >
                        ✓ ENREGISTRER
                    </button>
                </div>
            </div>

            {/* Modal de recherche */}
            {showSearchModal && (
                <ModalErrorBoundary onClose={() => setShowSearchModal(false)}>
                    <RechercheMainCouranteModal
                        events={events}
                        onClose={() => setShowSearchModal(false)}
                    />
                </ModalErrorBoundary>
            )}

            {/* Barre de recherche rapide */}
            <div className="bg-white rounded-lg shadow-lg p-4 mb-4">
                <div className="flex gap-3 items-center">
                    <div className="flex-1 relative">
                        <span className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400">🔍</span>
                        <input
                            type="text"
                            value={rechercheRapide}
                            onChange={(e) => setRechercheRapide(e.target.value)}
                            placeholder="Recherche rapide... (secrétaire, événement, équipe, point phone)"
                            className="w-full pl-10 pr-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        />
                    </div>
                    {rechercheRapide && (
                        <>
                            <span className="text-sm text-gray-600 font-semibold">
                                {events.filter(e => 
                                    e.secretaire?.toLowerCase().includes(rechercheRapide.toLowerCase()) ||
                                    e.evenement?.toLowerCase().includes(rechercheRapide.toLowerCase()) ||
                                    e.equipe?.toLowerCase().includes(rechercheRapide.toLowerCase()) ||
                                    e.pointPhone?.toLowerCase().includes(rechercheRapide.toLowerCase()) ||
                                    e.personneConcernee?.toLowerCase().includes(rechercheRapide.toLowerCase())
                                ).length} résultat(s)
                            </span>
                            <button
                                onClick={() => setRechercheRapide('')}
                                className="bg-gray-500 text-white px-4 py-2 rounded-lg hover:bg-gray-600 font-semibold text-sm"
                            >
                                Effacer
                            </button>
                        </>
                    )}
                </div>
            </div>

            {/* Fonction de tri des événements */}
            {(() => {
                const handleSort = (column) => {
                    if (sortColumn === column) {
                        setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
                    } else {
                        setSortColumn(column);
                        setSortDirection('desc');
                    }
                };

                const getSortedEvents = (eventsToSort) => {
                    const ordre = ordreMainCourante(events);
                    return [...eventsToSort].sort((a, b) => {
                        let compareA, compareB;

                        switch (sortColumn) {
                            case 'numero':
                                compareA = ordre.get(a.id);
                                compareB = ordre.get(b.id);
                                break;
                            case 'secretaire':
                                compareA = (a.secretaire || '').toLowerCase();
                                compareB = (b.secretaire || '').toLowerCase();
                                break;
                            case 'timestamp':
                                compareA = heureLigne(a);
                                compareB = heureLigne(b);
                                break;
                            case 'categorie':
                                compareA = (a.categorie || 'autre').toLowerCase();
                                compareB = (b.categorie || 'autre').toLowerCase();
                                break;
                            default:
                                compareA = a.id;
                                compareB = b.id;
                        }

                        if (sortDirection === 'asc') {
                            return compareA > compareB ? 1 : compareA < compareB ? -1 : 0;
                        } else {
                            return compareA < compareB ? 1 : compareA > compareB ? -1 : 0;
                        }
                    });
                };

                // Filtrer et trier les événements
                const filteredEvents = events.filter(e => 
                    !rechercheRapide || 
                    e.secretaire?.toLowerCase().includes(rechercheRapide.toLowerCase()) ||
                    e.evenement?.toLowerCase().includes(rechercheRapide.toLowerCase()) ||
                    e.equipe?.toLowerCase().includes(rechercheRapide.toLowerCase()) ||
                    e.pointPhone?.toLowerCase().includes(rechercheRapide.toLowerCase()) ||
                    e.personneConcernee?.toLowerCase().includes(rechercheRapide.toLowerCase())
                );
                
                const sortedEvents = getSortedEvents(filteredEvents);

                return null; // Cette partie ne rend rien, c'est juste pour définir les fonctions
            })()}

            {/* Modal d'édition d'événement */}
            {showPartage && (
                <PartagePartenairesModal events={events} pointsPhone={pointsPhone} missionInfo={missionInfo} clotureInfo={clotureInfo} topos={topos} teams={teams} recherches={recherches}
                    actions={actions} peutRegler={roleConnexion === 'principal'} onClose={() => setShowPartage(false)} />
            )}
            {showCopieCRON && (
                <CopieCRONModal etat={{ events, pointsPhone, missionInfo, clotureInfo, topos, teams, masterSauveteursList, activeSauveteurIds, planning, startHour, recherches }}
                    onClose={() => setShowCopieCRON(false)} />
            )}
            {editingEvent && (
                <ModalErrorBoundary onClose={handleCancelEdit}>
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 modal-overlay">
                    <div className="bg-white rounded-lg shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-auto">
                        <div className="p-6">
                            <div className="flex justify-between items-center mb-6">
                                <h2 className="text-2xl font-bold">✏️ Modifier l'événement N°{editingEvent.numero}</h2>
                                <button onClick={handleCancelEdit} className="text-gray-500 hover:text-gray-700 text-2xl">×</button>
                            </div>

                            <div className="space-y-4">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-sm font-semibold mb-2">Secrétaire *</label>
                                        <input
                                            type="text"
                                            value={editFormData.secretaire}
                                            onChange={(e) => setEditFormData({...editFormData, secretaire: e.target.value})}
                                            className="w-full px-4 py-2 border rounded-lg"
                                        />
                                    </div>
                                    <div className="flex items-end pb-2">
                                        <label className="flex items-center gap-2">
                                            <input 
                                                type="checkbox" 
                                                checked={editFormData.messageImportant} 
                                                onChange={(e) => setEditFormData({...editFormData, messageImportant: e.target.checked})} 
                                                className="w-5 h-5" 
                                            />
                                            <span className="font-semibold">⚠️ Message Important</span>
                                        </label>
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-sm font-semibold mb-2">🏷️ Catégorie</label>
                                    <select
                                        value={editFormData.categorie}
                                        onChange={(e) => setEditFormData({...editFormData, categorie: e.target.value})}
                                        className="w-full px-4 py-2 border rounded-lg"
                                    >
                                        {categories.map(cat => (
                                            <option key={cat.id} value={cat.id}>{cat.nom}</option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-sm font-semibold mb-2">🤝 Transmission aux partenaires</label>
                                    <select
                                        value={editFormData.transmission || ''}
                                        onChange={(e) => setEditFormData({...editFormData, transmission: e.target.value})}
                                        className="w-full px-4 py-2 border rounded-lg"
                                    >
                                        <option value="">Selon la catégorie ({categoriesPartagees({ missionInfo }).includes(editFormData.categorie || 'autre') ? 'transmise' : 'non transmise'})</option>
                                        <option value="non">🔒 Ne pas transmettre</option>
                                        <option value="oui">📤 Transmettre</option>
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-sm font-semibold mb-2">📝 Événement</label>
                                    <textarea
                                        value={editFormData.evenement}
                                        onChange={(e) => setEditFormData({...editFormData, evenement: e.target.value})}
                                        className="w-full px-4 py-2 border rounded-lg"
                                        rows="4"
                                        placeholder="Décrivez l'événement..."
                                    />
                                </div>

                                <div className="grid grid-cols-12 gap-2">
                                    <div className="col-span-3">
                                        <label className="block text-xs font-semibold mb-1">Message venant de :</label>
                                        <input 
                                            list="edit-expediteurs-list"
                                            value={editFormData.expediteur} 
                                            onChange={(e) => setEditFormData({...editFormData, expediteur: e.target.value})} 
                                            className="w-full px-2 py-2 border rounded text-sm"
                                            placeholder="Nom..."
                                        />
                                        <datalist id="edit-expediteurs-list">
                                            {[...sauveteursSurSiteNoms].sort((a, b) => a.localeCompare(b)).map((a, i) => <option key={i} value={a} />)}
                                        </datalist>
                                    </div>
                                    <div className="col-span-3">
                                        <label className="block text-xs font-semibold mb-1">Message à destination de :</label>
                                        <input 
                                            list="edit-destinataires-list"
                                            value={editFormData.destinataire} 
                                            onChange={(e) => setEditFormData({...editFormData, destinataire: e.target.value})} 
                                            className="w-full px-2 py-2 border rounded text-sm"
                                            placeholder="Nom..."
                                        />
                                        <datalist id="edit-destinataires-list">
                                            {[...sauveteursSurSiteNoms].sort((a, b) => a.localeCompare(b)).map((a, i) => <option key={i} value={a} />)}
                                        </datalist>
                                    </div>
                                    <div className="col-span-2">
                                        <label className="block text-xs font-semibold mb-1">📍 Point Phone</label>
                                        <input 
                                            list="edit-pointsphone-list"
                                            value={editFormData.pointPhone} 
                                            onChange={(e) => setEditFormData({...editFormData, pointPhone: e.target.value})} 
                                            className="w-full px-2 py-2 border rounded text-sm"
                                            placeholder="A, B..."
                                        />
                                        <datalist id="edit-pointsphone-list">
                                            {[...pointsPhone].sort((a, b) => { const oa = typeof a === 'object' && a.ordre !== undefined ? parseFloat(a.ordre) : 999; const ob = typeof b === 'object' && b.ordre !== undefined ? parseFloat(b.ordre) : 999; return oa - ob; }).map((pp, i) => { const value = typeof pp === 'object' ? `${pp.lettre} - ${pp.nom}` : pp; return <option key={i} value={value} /> })}
                                        </datalist>
                                    </div>
                                    {/* Départ PC + Lieu */}
                                    <div className="col-span-3" style={{display:'flex', flexDirection:'column', gap:'6px', justifyContent:'center'}}>
                                        <label className="flex items-center gap-2 cursor-pointer" style={{fontWeight:'700', fontSize:'13px'}}>
                                            <input type="checkbox" checked={editFormData.departDuPC||false}
                                                onChange={(e) => {
                                                    const checked = e.target.checked;
                                                    const pcPP = pointsPhone.find(pp => (typeof pp==='object'?pp.lettre:pp)==='PC');
                                                    const pcLabel = pcPP ? 'PC - '+(pcPP.nom||'Poste de Commandement') : 'PC - Poste de Commandement';
                                                    setEditFormData({...editFormData, departDuPC: checked, pointPhone: checked ? pcLabel : editFormData.pointPhone});
                                                }}
                                                style={{width:'16px', height:'16px'}}
                                            />
                                            🚀 Départ PC
                                        </label>
                                        {editFormData.departDuPC && (
                                            <div style={{display:'flex', gap:'6px', flexWrap:'wrap'}}>
                                                {[
                                                    {val:'souterre', label:'🕳️ Sous terre', bg:'#8b4513', color:'white'},
                                                    {val:'surface', label:'🌿 Surface', bg:'#16a34a', color:'white'},
                                                    {val:'horssite', label:'🚗 Hors site', bg:'#6b7280', color:'white'}
                                                ].map(opt => (
                                                    <button key={opt.val} type="button"
                                                        onClick={() => setEditFormData({...editFormData, lieuDepart: opt.val})}
                                                        style={{
                                                            padding:'3px 10px', borderRadius:'12px', fontSize:'12px', fontWeight:'600',
                                                            background: editFormData.lieuDepart===opt.val ? opt.bg : '#e5e7eb',
                                                            color: editFormData.lieuDepart===opt.val ? opt.color : '#374151',
                                                            border: editFormData.lieuDepart===opt.val ? '2px solid '+opt.bg : '2px solid #d1d5db',
                                                            cursor:'pointer'
                                                        }}
                                                    >{opt.label}</button>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                    <div className="col-span-2">
                                        <label className="block text-xs font-semibold mb-1">👤 Personne</label>
                                        <input 
                                            list="edit-personne-list"
                                            value={editFormData.personneConcernee} 
                                            onChange={(e) => {
                                                const nom = e.target.value;
                                                setEditFormData({...editFormData, personneConcernee: nom});
                                                
                                                // Auto-remplir l'équipe
                                                const sauv = masterSauveteursList.find(s => s.name === nom);
                                                if (sauv) {
                                                    const teamId = sauveteurToTeamMap[sauv.id];
                                                    if (teamId) {
                                                        const team = teams.find(t => t.id === teamId);
                                                        if (team) {
                                                            setEditFormData({...editFormData, personneConcernee: nom, equipe: team.name});
                                                        }
                                                    }
                                                }
                                            }}
                                            className="w-full px-2 py-2 border rounded text-sm"
                                            placeholder="Nom..."
                                        />
                                        <datalist id="edit-personne-list">
                                            {sauveteursSurSiteNoms.map((nom, i) => <option key={i} value={nom} />)}
                                        </datalist>
                                    </div>
                                    <div className="col-span-2">
                                        <label className="block text-xs font-semibold mb-1">👔 Équipe</label>
                                        <input 
                                            list="edit-equipe-list"
                                            value={editFormData.equipe} 
                                            onChange={(e) => setEditFormData({...editFormData, equipe: e.target.value})} 
                                            className="w-full px-2 py-2 border rounded text-sm"
                                            placeholder="T1..."
                                        />
                                        <datalist id="edit-equipe-list">
                                            {teams.filter(t => t.status !== 'dissolved').map((team, i) => {
                                                const lastPP = events.filter(e => e.equipe === team.name && e.pointPhone).sort((a,b) => new Date(b.isoTimestamp||0)-new Date(a.isoTimestamp||0))[0];
                                                const ppLabel = lastPP ? ` | 📍${(typeof lastPP.pointPhone === 'object' ? lastPP.pointPhone.lettre : (lastPP.pointPhone||'').split(' - ')[0].trim())}` : '';
                                                const mission2 = team.mission ? (team.mission.length > 30 ? team.mission.substring(0,30)+'...' : team.mission) : '';
                                                return <option key={i} value={team.name} label={team.name + (mission2 ? ' : '+mission2 : '') + ppLabel} />;
                                            })}
                                        </datalist>
                                    </div>
                                </div>

                                {editingEvent.recopie && (
                                    <div className="bg-amber-50 border-2 border-amber-300 rounded-lg p-3">
                                        <div className="text-sm font-semibold text-amber-900 mb-2">📝 Date et heure écrites sur le papier</div>
                                        <div className="flex gap-3 items-center flex-wrap">
                                            <input type="date" value={editFormData.recopieDate || ''}
                                                onChange={(e) => setEditFormData({...editFormData, recopieDate: e.target.value})}
                                                className="px-3 py-2 border rounded-lg" />
                                            <input type="time" value={editFormData.recopieHeure || ''}
                                                onChange={(e) => setEditFormData({...editFormData, recopieHeure: e.target.value})}
                                                className="px-3 py-2 border rounded-lg" />
                                            <span className="text-xs text-amber-800">Recopiée par {editingEvent.recopie.par} le {new Date(editingEvent.recopie.le).toLocaleString('fr-FR')}</span>
                                        </div>
                                    </div>
                                )}
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-sm font-semibold mb-2">📅 Date de rappel</label>
                                        <input
                                            type="date"
                                            value={editFormData.dateRappel}
                                            onChange={(e) => setEditFormData({...editFormData, dateRappel: e.target.value})}
                                            className="w-full px-4 py-2 border rounded-lg"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-semibold mb-2">⏰ Heure de rappel</label>
                                        <input
                                            type="time"
                                            value={editFormData.heureRappel}
                                            onChange={(e) => setEditFormData({...editFormData, heureRappel: e.target.value})}
                                            className="w-full px-4 py-2 border rounded-lg"
                                        />
                                    </div>
                                </div>

                                {editFormData.fichier ? (
                                    <div className="bg-gray-100 p-3 rounded-lg">
                                        <div className="flex items-center justify-between">
                                            <span className="text-sm">📎 {editFormData.fichier.nom}</span>
                                            <button 
                                                onClick={() => setEditFormData({...editFormData, fichier: null})}
                                                className="text-red-600 hover:text-red-800 font-bold"
                                            >Supprimer</button>
                                        </div>
                                    </div>
                                ) : (
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">📎 Pièce jointe</label>
                                        <input
                                            type="file"
                                            onChange={(e) => {
                                                const file = e.target.files[0];
                                                if (!file) return;
                                                const reader = new FileReader();
                                                reader.onload = (ev) => {
                                                    setEditFormData({...editFormData, fichier: {
                                                        nom: file.name,
                                                        type: file.type,
                                                        data: ev.target.result
                                                    }});
                                                };
                                                reader.readAsDataURL(file);
                                            }}
                                            className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                                        />
                                    </div>
                                )}

                                <AvertissementModifieAilleurs avant={editingEvent} actuel={editingEvent && events.find(e => e.id === editingEvent.id)} quoi="Cette ligne" />
                                <div className="flex justify-end gap-3 pt-4 border-t">
                                    <button
                                        onClick={handleCancelEdit}
                                        className="px-6 py-2 border border-gray-300 rounded-lg hover:bg-gray-100 font-semibold"
                                    >
                                        Annuler
                                    </button>
                                    <button
                                        onClick={handleSaveEdit}
                                        className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-semibold"
                                    >
                                        💾 Enregistrer
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
                </ModalErrorBoundary>
            )}


            {/* Tableau des événements */}
            <div className="bg-white rounded-lg shadow-lg overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full">
                        <thead className="bg-blue-600 text-white">
                            <tr>
                                <th 
                                    onClick={() => {
                                        if (sortColumn === 'numero') {
                                            setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
                                        } else {
                                            setSortColumn('numero');
                                            setSortDirection('desc');
                                        }
                                    }}
                                    className="px-4 py-3 text-left text-sm cursor-pointer hover:bg-blue-700"
                                >
                                    N° {sortColumn === 'numero' && (sortDirection === 'asc' ? '↑' : '↓')}
                                </th>
                                <th 
                                    onClick={() => {
                                        if (sortColumn === 'secretaire') {
                                            setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
                                        } else {
                                            setSortColumn('secretaire');
                                            setSortDirection('desc');
                                        }
                                    }}
                                    className="px-4 py-3 text-left text-sm cursor-pointer hover:bg-blue-700"
                                >
                                    Secrétaire {sortColumn === 'secretaire' && (sortDirection === 'asc' ? '↑' : '↓')}
                                </th>
                                <th 
                                    onClick={() => {
                                        if (sortColumn === 'timestamp') {
                                            setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
                                        } else {
                                            setSortColumn('timestamp');
                                            setSortDirection('desc');
                                        }
                                    }}
                                    className="px-4 py-3 text-left text-sm cursor-pointer hover:bg-blue-700"
                                >
                                    Date/Heure {sortColumn === 'timestamp' && (sortDirection === 'asc' ? '↑' : '↓')}
                                </th>
                                <th className="px-4 py-3 text-center text-sm">Important</th>
                                <th 
                                    onClick={() => {
                                        if (sortColumn === 'categorie') {
                                            setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
                                        } else {
                                            setSortColumn('categorie');
                                            setSortDirection('desc');
                                        }
                                    }}
                                    className="px-4 py-3 text-left text-sm cursor-pointer hover:bg-blue-700"
                                >
                                    🏷️ Catégorie {sortColumn === 'categorie' && (sortDirection === 'asc' ? '↑' : '↓')}
                                </th>
                                <th className="px-4 py-3 text-left text-sm">Événement</th>
                                <th className="px-4 py-3 text-left text-sm">📍 Localisation</th>
                                <th className="px-4 py-3 text-center text-sm">📎 Fichier</th>
                                <th className="px-4 py-3 text-left text-sm">Rappel</th>
                                <th className="px-4 py-3 text-center text-sm">Action</th>
                            </tr>
                        </thead>
                        <tbody>
                            {events.filter(e => 
                                !rechercheRapide || 
                                e.secretaire?.toLowerCase().includes(rechercheRapide.toLowerCase()) ||
                                e.evenement?.toLowerCase().includes(rechercheRapide.toLowerCase()) ||
                                e.equipe?.toLowerCase().includes(rechercheRapide.toLowerCase()) ||
                                e.pointPhone?.toLowerCase().includes(rechercheRapide.toLowerCase()) ||
                                e.personneConcernee?.toLowerCase().includes(rechercheRapide.toLowerCase())
                            ).sort((a, b) => {
                                // Tri selon la colonne et direction sélectionnées
                                let compareA, compareB;
                                
                                switch (sortColumn) {
                                    case 'numero':
                                        compareA = ordreLignes.get(a.id);
                                        compareB = ordreLignes.get(b.id);
                                        break;
                                    case 'secretaire':
                                        compareA = (a.secretaire || '').toLowerCase();
                                        compareB = (b.secretaire || '').toLowerCase();
                                        break;
                                    case 'timestamp':
                                        compareA = heureLigne(a);
                                        compareB = heureLigne(b);
                                        break;
                                    case 'categorie':
                                        compareA = (a.categorie || 'autre').toLowerCase();
                                        compareB = (b.categorie || 'autre').toLowerCase();
                                        break;
                                    default:
                                        compareA = a.id;
                                        compareB = b.id;
                                }
                                
                                if (sortDirection === 'asc') {
                                    return compareA > compareB ? 1 : compareA < compareB ? -1 : 0;
                                } else {
                                    return compareA < compareB ? 1 : compareA > compareB ? -1 : 0;
                                }
                            }).map((event) => {
                                // Calculer le numéro maximum (sans suffixe) pour déterminer si on peut insérer
                                const getBaseNumeric = (num) => {
                                    const match = (num || '').match(/(\d+)/);
                                    return match ? parseInt(match[1]) : 0;
                                };
                                
                                const maxNumeric = Math.max(...events.map(e => getBaseNumeric(e.numero)));
                                const eventNumeric = getBaseNumeric(event.numero);
                                const canInsert = eventNumeric < maxNumeric; // Ne peut insérer que si ce n'est pas le numéro max
                                
                                const alertStatus = getAlertStatus(event);
                                const rowClass = alertStatus === 'urgent' ? 'bg-orange-50 border-l-4 border-orange-600' :
                                                alertStatus === 'passed' ? 'bg-red-50 border-l-4 border-red-600' :
                                                alertStatus === 'done' ? 'bg-green-50' :
                                                '';
                                return (
                                    <tr key={event.id} className={`border-b hover:bg-blue-50 ${rowClass}`}>
                                        <td className="px-4 py-3">
                                            <div className="flex items-center gap-2">
                                                <span className="font-bold text-blue-700 whitespace-nowrap">{event.numero}</span>
                                                {event.recopie && (
                                                    <span className="text-xs bg-amber-100 text-amber-800 border border-amber-300 rounded px-1 whitespace-nowrap"
                                                        title={`Recopiée d'une main courante papier par ${event.recopie.par} le ${new Date(event.recopie.le).toLocaleString('fr-FR')} — date et heure écrites sur le papier`}>
                                                        📝 papier
                                                    </span>
                                                )}
                                                {events.length > 0 && event.id === events[0].id && (
                                                    <button
                                                        onClick={() => openInsertModal(event, 'before')}
                                                        className="text-teal-600 hover:text-teal-800 hover:bg-teal-100 rounded p-1"
                                                        title="Insérer un événement avant celui-ci (le tout premier événement)"
                                                    >
                                                        ⬆️➕
                                                    </button>
                                                )}
                                                {canInsert && (
                                                    <button
                                                        onClick={() => openInsertModal(event)}
                                                        className="text-green-600 hover:text-green-800 hover:bg-green-100 rounded p-1"
                                                        title="Insérer un événement après celui-ci"
                                                    >
                                                        ➕
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                        <td className="px-4 py-3">{event.secretaire}</td>
                                        <td className="px-4 py-3 text-sm">{event.dateHeure}</td>
                                        <td className="px-4 py-3 text-center">
                                            {event.messageImportant && (
                                                <span className="inline-flex items-center justify-center w-7 h-7 bg-red-600 text-white rounded-full font-bold">!</span>
                                            )}
                                        </td>
                                        <td className="px-4 py-3 text-sm">
                                            {event.categorie && (
                                                <span className={`inline-flex items-center px-2 py-1 rounded text-xs font-semibold ${
                                                    categories.find(c => c.id === event.categorie)?.couleur === 'red' ? 'bg-red-100 text-red-800' :
                                                    categories.find(c => c.id === event.categorie)?.couleur === 'blue' ? 'bg-blue-100 text-blue-800' :
                                                    categories.find(c => c.id === event.categorie)?.couleur === 'green' ? 'bg-green-100 text-green-800' :
                                                    categories.find(c => c.id === event.categorie)?.couleur === 'purple' ? 'bg-purple-100 text-purple-800' :
                                                    categories.find(c => c.id === event.categorie)?.couleur === 'indigo' ? 'bg-indigo-100 text-indigo-800' :
                                                    categories.find(c => c.id === event.categorie)?.couleur === 'orange' ? 'bg-orange-100 text-orange-800' :
                                                    categories.find(c => c.id === event.categorie)?.couleur === 'yellow' ? 'bg-yellow-100 text-yellow-800' :
                                                    categories.find(c => c.id === event.categorie)?.couleur === 'gray' ? 'bg-gray-100 text-gray-800' :
                                                    categories.find(c => c.id === event.categorie)?.couleur === 'cyan' ? 'bg-cyan-100 text-cyan-800' :
                                                    'bg-pink-100 text-pink-800'
                                                }`}>
                                                    {categories.find(c => c.id === event.categorie)?.nom}
                                                </span>
                                            )}
                                            {event.transmission === 'non' && (
                                                <span className="block mt-1 text-xs font-semibold text-gray-700" title="Exception : cette ligne n'est jamais transmise aux partenaires">🔒 non transmise</span>
                                            )}
                                            {event.transmission === 'oui' && (
                                                <span className="block mt-1 text-xs font-semibold text-red-700" title="Exception : cette ligne est transmise aux partenaires quelle que soit sa catégorie">📤 transmise</span>
                                            )}
                                        </td>
                                        <td className="px-4 py-3 whitespace-pre-line max-w-md">{event.evenement}<HistoriqueCorrections event={event} /></td>
                                        <td className="px-4 py-3 text-sm">
                                            <div className="flex flex-col gap-1">
                                                {event.pointPhone && (
                                                    <span className="inline-flex items-center px-2 py-1 bg-blue-100 text-blue-800 rounded text-xs font-semibold">
                                                        📍 {event.pointPhone}
                                                    </span>
                                                )}
                                                {event.personneConcernee && (
                                                    <span className="inline-flex items-center px-2 py-1 bg-green-100 text-green-800 rounded text-xs font-semibold">
                                                        👤 {event.personneConcernee}
                                                    </span>
                                                )}
                                                {event.equipe && (
                                                    <span className="inline-flex items-center px-2 py-1 bg-purple-100 text-purple-800 rounded text-xs font-semibold">
                                                        👔 {event.equipe}
                                                    </span>
                                                )}
                                                {(() => {
                                                    // L'équipe portait la civière à l'heure de la ligne
                                                    const civ = civieresMC.length && event.equipe ? civiereDeLEquipe(civieresMC, event.equipe, Date.parse(event.isoTimestamp) || 0) : null;
                                                    return civ ? (
                                                        <span data-civiere-ligne className={`inline-flex items-center px-2 py-1 rounded text-xs font-semibold ${civ.avecVictime ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'}`}>
                                                            + 🛏️ civière{civ.avecVictime ? ' 🆘' : ' vide'}
                                                        </span>
                                                    ) : null;
                                                })()}
                                            </div>
                                        </td>
                                        <td className="px-4 py-3 text-center">
                                            {event.fichier && (
                                                <button
                                                    onClick={() => {
                                                        const link = document.createElement('a');
                                                        link.href = event.fichier.data;
                                                        link.download = event.fichier.nom;
                                                        link.click();
                                                    }}
                                                    className="text-blue-600 hover:text-blue-800 font-semibold text-sm"
                                                    title={`Télécharger ${event.fichier.nom}`}
                                                >
                                                    📎 {event.fichier.nom.length > 15 ? event.fichier.nom.substring(0, 12) + '...' : event.fichier.nom}
                                                </button>
                                            )}
                                        </td>
                                        <td className="px-4 py-3 text-sm">
                                            {event.dateRappel && (
                                                <div className="flex flex-col gap-1">
                                                    <div>{new Date(event.dateRappel).toLocaleDateString('fr-FR')}</div>
                                                    <div>{event.heureRappel}</div>
                                                    {alertStatus && (
                                                        <span className={`text-xs font-bold px-2 py-1 rounded ${
                                                            alertStatus === 'urgent' ? 'bg-orange-600 text-white' :
                                                            alertStatus === 'passed' ? 'bg-red-600 text-white' :
                                                            alertStatus === 'done' ? 'bg-green-600 text-white' :
                                                            'bg-blue-600 text-white'
                                                        }`}>
                                                            {alertStatus === 'urgent' ? '🔥 URGENT' :
                                                             alertStatus === 'passed' ? '⚠️ DÉPASSÉE' :
                                                             alertStatus === 'done' ? '✓ RÉALISÉE' :
                                                             '📅 PROGRAMMÉE'}
                                                        </span>
                                                    )}
                                                </div>
                                            )}
                                        </td>
                                        <td className="px-4 py-3 text-center">
                                            <div className="flex items-center justify-center gap-2">
                                                <button
                                                    onClick={() => handleEditEvent(event)}
                                                    className="text-blue-600 hover:text-blue-800 hover:bg-blue-100 rounded p-2 transition-all"
                                                    title="Modifier cet événement"
                                                >
                                                    ✏️
                                                </button>
                                                {event.dateRappel && !event.fait && (
                                                    <button
                                                        onClick={() => handleValidateAlert(event)}
                                                        className="bg-green-600 text-white px-3 py-1 rounded hover:bg-green-700 text-sm font-semibold"
                                                        title="Marquer comme réalisée"
                                                    >
                                                        ✓ Valider
                                                    </button>
                                                )}
                                                {event.fait && (
                                                    <span className="text-green-600 font-bold">✓</span>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                    {events.length === 0 && (
                        <div className="text-center py-16 text-gray-500">
                            <p className="text-lg font-semibold">Aucun événement</p>
                            <p className="text-sm">Créez votre premier événement</p>
                        </div>
                    )}
                </div>
            </div>

            {/* Statistiques */}
            <div className="mt-6 bg-white rounded-lg shadow-lg p-4">
                <div className="flex justify-between text-sm text-gray-600 flex-wrap gap-4">
                    <div>Total événements : <strong className="text-blue-600">{events.length}</strong></div>
                    <div>Messages importants : <strong className="text-red-600">{events.filter(e => e.messageImportant).length}</strong></div>
                    <div>Sauveteurs sur site : <strong className="text-purple-600">{sauveteursSurSite.length}</strong></div>
                    <div>Équipes actives : <strong className="text-amber-600">{teams.length}</strong></div>
                </div>
            </div>
        </div>
    );
};
MainCouranteTab = React.memo(MainCouranteTab);