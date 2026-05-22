import { useTheme } from "../contexts/ThemeContext";
import { Card, CardContent } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { PlusIcon } from "lucide-react";

export const Users = (): JSX.Element => {
  const { currentTheme } = useTheme();

  return (
    <div
      className="w-full bg-theme-gradient rounded-[25px] shadow-xl p-6"
      style={{ background: currentTheme.colors.backgroundGradient }}
    >
      <div className="flex items-center justify-between gap-4 mb-6">
        <div>
          <h2 className="text-[#2d2d2d] text-[20px] font-semibold">Mes utilisateurs</h2>
          <p className="text-[#6b7280] text-[12px] mt-1">Gérez les accès et les rôles (stub UI).</p>
        </div>
        <Button className="bg-[#3d5afe] hover:bg-[#2f46d9] text-white rounded-[18px] px-4 py-2 h-auto text-[12px]">
          <PlusIcon className="w-4 h-4 mr-2" />
          Inviter
        </Button>
      </div>

      <Card className="rounded-[22px] border-0" style={{ backgroundColor: currentTheme.colors.cardBackground }}>
        <CardContent className="p-6">
          <div className="text-[12px] text-[#6b7280]">Aucun utilisateur additionnel pour le moment.</div>
        </CardContent>
      </Card>
    </div>
  );
};
