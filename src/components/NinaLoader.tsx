/**
 * Écran de chargement unique de l'application : fond beige Nina + tête de Nina qui vibre.
 * Le même rendu est posé en HTML statique dans `index.html` (avant le démarrage de React),
 * pour qu'aucun écran d'une autre couleur n'apparaisse entre les deux.
 */
export const NinaLoader = (): JSX.Element => (
  <div className="flex min-h-screen items-center justify-center bg-nina-bg" style={{ minHeight: "100dvh" }} role="status" aria-label="Chargement">
    <img src="/icons/ninalogo-head.png" alt="" className="mx-auto h-auto w-[140px] object-contain animate-vibrate" />
  </div>
);
