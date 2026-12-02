const usePlanning = ({
    activeSauveteurIds,
    planning, actions, startHour, totalDays, clotureInfo,
    onAutoPropagate
}) => {
    const [selectedActivityId, setSelectedActivityId] = useState('nondef');
    const [selectedCells, setSelectedCells] = useState(new Set());
    const [lastSelectedCell, setLastSelectedCell] = useState(null);
    const [isDragging, setIsDragging] = useState(false);
    const [isFilling, setIsFilling] = useState(false);
    const [fillStartCell, setFillStartCell] = useState(null);
    const [fillPreviewCells, setFillPreviewCells] = useState(new Set());
    const intervalRef = useRef(null);
    // Réglage local (par poste) : recopie auto du planning toutes les 15 min
    // sans fenêtre de confirmation bloquante. Coché par défaut depuis le 02/12/2026 (l'onglet
    // Synthèse compte l'activité du quart d'heure précédent : il doit être rempli) ; un poste
    // où la case a été décochée le reste.
    const [planningAutoPropagate, setPlanningAutoPropagate] = useState(
        () => storageGet('ssf_planning_auto_propagate', 'true') === 'true'
    );
    useEffect(() => {
        storageSet('ssf_planning_auto_propagate', planningAutoPropagate ? 'true' : 'false');
    }, [planningAutoPropagate]);
    const onAutoPropagateRef = useRef(onAutoPropagate);
    useEffect(() => { onAutoPropagateRef.current = onAutoPropagate; }, [onAutoPropagate]);

    const verifierEtPropagerAvantAction = function() {
        if (clotureInfo) return; // secours clôturé : le planning ne bouge plus
        const now = new Date();
        let minutesSinceStart = (now.getHours() * 60 + now.getMinutes()) - (startHour * 60);
        if (minutesSinceStart < 0) minutesSinceStart += 24 * 60;
        const slotEcoule = Math.floor(minutesSinceStart / 15) - 1;
        const totalSlots = getTotalSlots(totalDays, startHour);
        if (slotEcoule < 1 || slotEcoule >= totalSlots) return;

        const aCombler = [];
        activeSauveteurIds.forEach(function(id) {
            const row = planning[id];
            if (!row) return;
            if (row[slotEcoule] && row[slotEcoule] !== 'nondef' && row[slotEcoule] !== 'effacer') return;
            let premierVide = slotEcoule;
            for (let i = slotEcoule - 1; i >= 0; i--) {
                if (!row[i] || row[i] === 'nondef' || row[i] === 'effacer') { premierVide = i; } else { break; }
            }
            let activite = null, slotSource = -1;
            for (let i = premierVide - 1; i >= 0; i--) {
                if (row[i] && row[i] !== 'nondef' && row[i] !== 'effacer') { activite = row[i]; slotSource = i; break; }
            }
            if (!activite) return;
            aCombler.push({ id, activite, slotDebut: slotSource + 1, slotFin: slotEcoule });
        });

        if (aCombler.length === 0) return;

        const duree = Math.max.apply(null, aCombler.map(function(s) { return s.slotFin - s.slotDebut + 1; })) * 15;
        const confirmer = window.confirm(
            aCombler.length + ' sauveteur(s) ont des creneaux vides (jusqu a ' + duree + ' min).\n\nMettre a jour le planning avant de continuer ?'
        );
        if (!confirmer) return;

        actions.comblerCreneaux(aCombler); // cases encore vides seulement
    };


    // Créneaux vides à combler jusqu'au quart d'heure écoulé (le précédent) avec la dernière
    // activité connue de chacun. Renvoie { aCombler, duree (min), noms (activités), heure } ou null
    // si aucun quart d'heure écoulé n'est dans la plage du planning.
    const calculerRecopie = function(now) {
        let minutesSinceStart = (now.getHours() * 60 + now.getMinutes()) - (startHour * 60);
        if (minutesSinceStart < 0) minutesSinceStart += 24 * 60;
        const slotEcoule = Math.floor(minutesSinceStart / 15) - 1;
        const totalSlots = getTotalSlots(totalDays, startHour);
        if (slotEcoule < 0 || slotEcoule >= totalSlots) return null;
        const aCombler = [];
        activeSauveteurIds.forEach(function(id) {
            const row = planning[id];
            if (!row) return;
            if (row[slotEcoule] && row[slotEcoule] !== 'nondef' && row[slotEcoule] !== 'effacer') return;
            let premierVide = slotEcoule;
            for (let i = slotEcoule - 1; i >= 0; i--) {
                if (!row[i] || row[i] === 'nondef' || row[i] === 'effacer') { premierVide = i; } else { break; }
            }
            let activite = null, slotSource = -1;
            for (let i = premierVide - 1; i >= 0; i--) {
                if (row[i] && row[i] !== 'nondef' && row[i] !== 'effacer') { activite = row[i]; slotSource = i; break; }
            }
            if (!activite) return;
            aCombler.push({ id, activite, slotDebut: slotSource + 1, slotFin: slotEcoule });
        });
        const noms = [...new Set(aCombler.map(function(s) { const a = ACTIVITIES.find(function(act) { return act.id === s.activite; }); return a ? a.name : s.activite; }))];
        const duree = aCombler.length ? Math.max.apply(null, aCombler.map(function(s) { return s.slotFin - s.slotDebut + 1; })) * 15 : 0;
        return { aCombler, duree, noms, heure: now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) };
    };

    // Recopie demandée depuis l'onglet Synthèse (clic explicite : pas de fenêtre de confirmation).
    // Renvoie le nombre de sauveteurs complétés.
    const recopierPlanningMaintenant = function() {
        if (clotureInfo) return 0;
        const r = calculerRecopie(new Date());
        if (!r || r.aCombler.length === 0) return 0;
        actions.comblerCreneaux(r.aCombler); // cases encore vides seulement
        return r.aCombler.length;
    };

    const sauveursAyantQuitte = useMemo(() => {
        return activeSauveteurIds.filter(function(id) {
            const row = planning[id];
            if (!row) return false;
            for (var i = row.length - 1; i >= 0; i--) {
                if (row[i] && row[i] !== 'nondef' && row[i] !== 'effacer') {
                    return row[i] === 'quitter_secours';
                }
            }
            return false;
        });
    }, [activeSauveteurIds, planning]);

    // Propagation automatique du planning (toutes les 15 minutes)
    useEffect(() => {
        if (activeSauveteurIds.length === 0) return;
        if (clotureInfo) return; // secours clôturé : plus de recopie automatique
        const propagerAuto = () => {
            const r = calculerRecopie(new Date());
            if (!r || r.aCombler.length === 0) return;
            const sauveteursPropager = r.aCombler, noms = r.noms, duree = r.duree, heure = r.heure;
            if (!planningAutoPropagate) {
                const msg = 'Mise a jour automatique - ' + heure + '\n\n' + sauveteursPropager.length + ' sauveteur(s), ' + duree + ' min max.\nActivi: ' + noms.join(', ') + '\n\nConfirmer ?';
                if (!window.confirm(msg)) return;
            }
            actions.comblerCreneaux(sauveteursPropager); // cases encore vides seulement
            if (planningAutoPropagate && onAutoPropagateRef.current) {
                onAutoPropagateRef.current({ count: sauveteursPropager.length, duree, noms, heure });
            }
        };
        // Recopie automatique : faite par le poste principal seulement
        if (!EST_POSTE_PRINCIPAL) return;
        const now = new Date();
        const msEcoules = (now.getMinutes() % 15) * 60000 + now.getSeconds() * 1000 + now.getMilliseconds();
        const msJusquAuProchain = 15 * 60000 - msEcoules;
        const t = setTimeout(() => {
            propagerAuto();
            intervalRef.current = setInterval(propagerAuto, 15 * 60000);
        }, msJusquAuProchain);
        return () => { clearTimeout(t); if (intervalRef.current) clearInterval(intervalRef.current); };
    }, [activeSauveteurIds, planning, startHour, totalDays, planningAutoPropagate, clotureInfo]);

    return {
        selectedActivityId, setSelectedActivityId,
        selectedCells, setSelectedCells,
        lastSelectedCell, setLastSelectedCell,
        isDragging, setIsDragging,
        isFilling, setIsFilling,
        fillStartCell, setFillStartCell,
        fillPreviewCells, setFillPreviewCells,
        sauveursAyantQuitte,
        verifierEtPropagerAvantAction,
        recopierPlanningMaintenant,
        planningAutoPropagate, setPlanningAutoPropagate
    };
};
