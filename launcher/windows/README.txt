ALCHEMY LAUNCHER FOR WINDOWS (beta)
===================================

Starts the Alchemy desktop app with A-Translator. The app itself is not modified.

Requirements: the Alchemy desktop app and Node.js 22 or later (https://nodejs.org).

INSTALL
1. Before unzipping: right-click the zip > Properties > tick "Unblock" if it is there > OK.
2. Extract the whole zip to a folder you will keep (not Downloads).
3. Right-click installer-windows.ps1 > Run with PowerShell. It creates the shortcut "Alchemy (traduit)" on the desktop and in the Start menu.
4. Always open Alchemy with this shortcut. With its usual icon, Alchemy opens without the translation.
5. The first time: Alt+Shift+T > Import (GitHub), choose your language, then Save.

If Alchemy is not found: create the file %APPDATA%\Alchemy Launcher\alchemy-path.txt with one line, the full path of Alchemy.exe.
Log: %APPDATA%\Alchemy Launcher\launcher.log (it can contain your Windows user name).
To uninstall: delete this folder, the two shortcuts and %APPDATA%\Alchemy Launcher.
The launcher's messages are in French for now.


ALCHEMY LAUNCHER POUR WINDOWS (bêta)
====================================

Ouvre l'application de bureau Alchemy avec A-Translator. L'application elle-même n'est pas modifiée.

Prérequis : l'application de bureau Alchemy et Node.js 22 ou plus récent (https://nodejs.org).

INSTALLATION
1. Avant d'extraire : clic droit sur le zip > Propriétés > cocher « Débloquer » si la case est là > OK.
2. Extraire tout le zip dans un dossier à garder (pas Téléchargements).
3. Clic droit sur installer-windows.ps1 > Exécuter avec PowerShell. Le raccourci « Alchemy (traduit) » est créé sur le bureau et dans le menu Démarrer.
4. Toujours ouvrir Alchemy avec ce raccourci. Avec son icône habituelle, Alchemy s'ouvre sans la traduction.
5. La première fois : Alt+Maj+T > Import (GitHub), choisir sa langue, puis enregistrer.

Si Alchemy est introuvable : créer le fichier %APPDATA%\Alchemy Launcher\alchemy-path.txt avec une seule ligne, le chemin complet d'Alchemy.exe.
Journal : %APPDATA%\Alchemy Launcher\launcher.log (il peut contenir votre nom d'utilisateur Windows).
Désinstaller : supprimer ce dossier, les deux raccourcis et %APPDATA%\Alchemy Launcher.
