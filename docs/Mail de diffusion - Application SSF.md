**Objet :** Application SSF : installation, films et kits de formation

**Pièce jointe :** Exceptions Avast - Application SSF.txt

Bonjour à tous,

Voici comment installer l'application SSF de gestion des secours sur votre ordinateur, où trouver les films de formation, et comment récupérer les kits d'essai et de formation.

**1. Installer l'application**

Il faut une connexion Internet. Un petit programme d'installation télécharge puis installe automatiquement la dernière version de l'application (aujourd'hui la 14.3.0).

**Sur un PC Windows**
1. Téléchargez le programme d'installation : https://github.com/piga25-blip/ssf-app/releases/download/bootstrap/SSF-Bootstrap.exe
2. Double-cliquez sur « SSF-Bootstrap.exe ». Si Windows affiche « Windows a protégé votre ordinateur », cliquez sur « Informations complémentaires », puis sur « Exécuter quand même ». Le programme n'est pas signé, c'est normal.
3. Une seconde fenêtre s'ouvre : choisissez « Pour tous les utilisateurs », cliquez sur « Installer » et acceptez la demande d'autorisation de Windows. Allez jusqu'au bouton « Fermer », sans fermer la fenêtre avant la fin.
4. Le message « Installation réussie » confirme que l'application est en place.

**Sur un Mac**
1. Téléchargez le programme d'installation : https://github.com/piga25-blip/ssf-app/releases/download/bootstrap/SSF-Bootstrap-app-mac.zip
2. Double-cliquez sur le fichier .zip : « SSF-Bootstrap » apparaît à côté.
3. Double-cliquez sur « SSF-Bootstrap ». La première fois, macOS refuse de l'ouvrir, car l'application n'est pas signée par Apple. C'est normal :
   - macOS 14 ou plus ancien : faites un clic droit sur « SSF-Bootstrap », puis « Ouvrir » et encore « Ouvrir » ;
   - macOS 15 ou plus récent : cliquez sur « Terminé ». Ouvrez ensuite le menu Pomme, puis Réglages Système, puis Confidentialité et sécurité. Tout en bas, cliquez sur « Ouvrir quand même » et saisissez le mot de passe du Mac.
4. Suivez les fenêtres. Le bon installateur, pour puce Apple ou Intel, est choisi automatiquement.

**Ensuite**, l'application se met à jour d'elle-même : à chaque nouvelle version, elle propose la mise à jour au démarrage.

Si le programme d'installation ne fonctionne pas, vous pouvez télécharger directement l'installateur : https://github.com/piga25-blip/ssf-app/releases/latest
- Windows : « Application-SSF-Setup-14.3.0.exe »
- Mac à puce Apple : « Application-SSF-14.3.0-arm64.dmg »
- Mac Intel : « Application-SSF-14.3.0.dmg »

**Si votre antivirus bloque l'installation ou la mise à jour**

L'application n'est pas signée numériquement : certains antivirus la prennent donc pour un programme inconnu. Ils peuvent alors bloquer le programme d'installation, le mettre en quarantaine ou empêcher les mises à jour automatiques. Elle n'est pas dangereuse ; il suffit d'indiquer à l'antivirus qu'elle est autorisée.

- **Avast et AVG** (ils fonctionnent de la même façon) : il faut créer 5 exceptions, une par fichier. La marche à suivre et les chemins à copier sont dans le fichier joint « Exceptions Avast - Application SSF.txt ». En résumé : menu ☰, puis Paramètres, Général, Exceptions, « Ajouter une exception ». Collez le chemin, ouvrez « Avancé », cochez tous les boucliers et validez. Remplacez « Admin » par le nom de votre compte Windows s'il est différent. Avast refuse les dossiers entiers : il faut indiquer chaque fichier.
- **Autres antivirus** (Norton, Bitdefender, Kaspersky, ESET, McAfee…) :
  1. Si l'antivirus a mis un fichier en quarantaine, restaurez-le depuis la quarantaine.
  2. Ajoutez ensuite une exception, appelée selon les logiciels « exclusion », « élément de confiance » ou « liste blanche ». Elle doit viser le dossier de l'application, C:\Program Files\Application SSF\, et le dossier des mises à jour, C:\Users\<votre compte>\AppData\Local\ssf-app-updater\.
  3. Relancez ensuite l'installation ou la mise à jour.
- **Windows Defender** (l'antivirus intégré à Windows) : en général, il suffit de cliquer sur « Informations complémentaires », puis « Exécuter quand même », comme indiqué plus haut.

En cas de doute, envoyez-moi une capture d'écran du message de l'antivirus.

**2. Les films de formation**

Tous les films sont sur cette page : **https://piga25-blip.github.io/ssf-films/**

Ils sont classés en trois séries : le logiciel, le mode réseau, et un scénario de formation complet en 8 phases. Pour chaque film, vous pouvez :
- le regarder directement dans la page (« ▶ Regarder ») ;
- le télécharger (« ⬇ Télécharger ») ;
- choisir la version avec voix ou sans voix. La version sans voix sert à commenter soi-même en formation ;
- cocher plusieurs films pour les télécharger en une fois.

Les films avec voix sont aussi sur YouTube, dans la playlist « Application SSF Unifiée : films de formation » : **https://www.youtube.com/playlist?list=PLDh0eSLxAPZM**. C'est le plus simple pour les regarder sur un téléphone ou une tablette, ou pour envoyer le lien d'un seul film : sur la page des films, chaque film a aussi son bouton « YouTube ».

**3. Les kits d'essai et de formation**

Pour essayer l'application sur le terrain ou former des gestionnaires, chaque kit réunit tout dans un seul fichier .zip, à décompresser :
- **Windows** (94 Mo) : https://github.com/piga25-blip/ssf-app/releases/download/kits/Kit-essai-terrain-14.zip
- **Mac** (216 Mo) : https://github.com/piga25-blip/ssf-app/releases/download/kits/Kit-essai-Mac-14.zip

Chaque kit contient l'installateur de la version 14.3.0, une fiche d'essai à imprimer, la notice de la version 14 et le mode d'emploi détaillé (42 pages). Il contient aussi deux scénarios de formation :
- le scénario général des gestionnaires (exercice dicté de 2 h à 4 h, qui fait utiliser toutes les fonctions) ;
- le scénario de recherche en cavité labyrinthique (2 h, méthode SSF 034), avec le plan de la mine, la liste des sauveteurs, et le plan du formateur.

Pour que les kits restent légers, les films n'y sont pas : ils sont sur la page des films ci-dessus (un lien est dans chaque kit).

N'hésitez pas à me faire part de vos remarques ou des difficultés rencontrées.

Bien amicalement,

Patrick
