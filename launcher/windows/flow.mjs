// The launcher's logic (same behaviour as the macOS launcher.sh), independent of the operating system:
//   find Alchemy -> if it already runs, ask before closing it -> start it with a local debugging port -> inject the translator
//   -> if Alchemy restarts by itself without the option (update), ask before relaunching it (at most 3 times).
// `a` is an adapter (see platform.mjs); `runInjector(port)` resolves when the injector ends (i.e. Alchemy was closed).

export async function runLauncher({ a, runInjector, log = () => {}, randomPort = () => 20000 + Math.floor(Math.random() * 20000), graceSeconds = 15, maxRelaunches = 3, sleep = (ms) => new Promise((r) => setTimeout(r, ms)) }) {
  const bin = a.findBin();
  if (!bin) {
    log("Alchemy introuvable");
    await a.alert("Alchemy Launcher", "Alchemy est introuvable. Indiquez son emplacement dans le fichier « alchemy-path.txt » du dossier " + a.dataDir + " (une ligne : le chemin complet du programme), ou avec la variable ATX_ALCHEMY_BIN.");
    return 1;
  }
  log("programme : " + bin);

  if (await a.isRunning()) {
    const yes = await a.ask("Alchemy Launcher", "Alchemy est déjà ouvert sans la traduction. Pour l'activer, il doit être fermé puis relancé par ce lanceur. Le fermer maintenant ? (Un message en cours de saisie serait perdu.)", "Fermer Alchemy et relancer", "Annuler");
    if (!yes) { log("annulé par l'utilisateur"); return 0; }
    if (!(await a.quit())) {
      log("Alchemy ne s'est pas fermé");
      await a.alert("Alchemy Launcher", "Alchemy ne s'est pas fermé. Fermez-le vous-même, puis rouvrez le lanceur.");
      return 1;
    }
  }

  const restartedWithoutOption = async () => {
    for (let i = 0, seen = 0; ; i++) {
      seen = (await a.isRunning()) && (await a.runningWithoutDebug()) ? seen + 1 : 0;
      if (seen >= 3) return true;
      if (i >= graceSeconds && seen === 0) return false;
      await sleep(1000);
    }
  };

  let relaunches = 0;
  for (;;) {
    const port = randomPort();
    log("port " + port);
    try { await a.start(bin, port); } catch (e) {
      log("impossible de lancer Alchemy : " + e.message);
      await a.alert("Alchemy Launcher", "Impossible de lancer Alchemy (" + e.message + ").");
      return 1;
    }
    // Not awaited: on Windows the notification command lasts about 6 seconds, the translation must not wait for it.
    if (relaunches === 0) a.notify("Alchemy Launcher", "Alchemy démarre avec la traduction.").catch(() => {});

    const code = await runInjector(port);
    log("injecteur terminé (code " + code + ")");

    // If Alchemy updated itself it restarts a few seconds later without the option: watch for it. A normal close leaves processes that
    // take a moment to disappear, so it must be seen on several checks in a row.
    if (!(await restartedWithoutOption())) { log("fermeture normale"); return 0; }

    if (relaunches >= maxRelaunches) {
      log("trop de relances (" + relaunches + ") : abandon");
      await a.notify("Alchemy Launcher", "Alchemy continue de redémarrer sans la traduction. Fermez-le puis rouvrez le lanceur.");
      return 0;
    }
    const yes = await a.ask("Alchemy Launcher", "Alchemy a redémarré sans la traduction (probablement après une mise à jour). Le relancer avec la traduction ? Il sera fermé puis rouvert.", "Relancer avec la traduction", "Pas maintenant");
    if (!yes) { log("relance refusée ou sans réponse"); return 0; }
    relaunches++;
    log("relance " + relaunches + " : fermeture d'Alchemy puis nouveau départ");
    if (!(await a.quit())) {
      log("Alchemy ne s'est pas fermé");
      await a.alert("Alchemy Launcher", "Alchemy ne s'est pas fermé. Fermez-le vous-même, puis rouvrez le lanceur.");
      return 0;
    }
  }
}
