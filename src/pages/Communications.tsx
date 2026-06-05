import { useTheme } from "../contexts/ThemeContext";
import { Card, CardContent } from "../components/ui/card";

/**
 * Affiche la page "Communications clients" (placeholder SMS/email) sans le bloc "WhatsApp Order".
 *
 * @returns Le composant React de la page Communications.
 *
 * @throws Ne lève pas d'erreur intentionnellement ; peut échouer si le `ThemeContext` n'est pas fourni.
 *
 * @example
 * import { Communications } from "./pages/Communications";
 *
 * export function App() {
 *   return <Communications />;
 * }
 */
export const Communications = (): JSX.Element => {
  const { currentTheme } = useTheme();

  return (
    <div
      className="w-full bg-theme-gradient rounded-[25px] shadow-xl p-6"
      style={{ background: currentTheme.colors.backgroundGradient }}
    >
      <Card className="rounded-[22px] border-0" style={{ backgroundColor: currentTheme.colors.cardBackground }}>
        <CardContent className="p-6">
          <h2 className="text-[#2d2d2d] text-[20px] font-semibold">Communications clients</h2>
          <p className="text-[#6b7280] text-[12px] mt-2">
            Cette section est prête pour intégrer SMS / email / campagnes. Indique-moi le canal prioritaire (SMS ou email) pour le brancher ensuite.
          </p>
        </CardContent>
      </Card>
    </div>
  );
};
