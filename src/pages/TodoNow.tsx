import { useMemo } from "react";
import { useTheme } from "../contexts/ThemeContext";
import { Card, CardContent } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Progress } from "../components/ui/progress";
import { ClockIcon, MessageSquareIcon } from "lucide-react";

type DoneItem = {
  title: string;
  subtitle: string;
};

export const TodoNow = (): JSX.Element => {
  const { currentTheme } = useTheme();

  const progressDone = 4;
  const progressTotal = 5;
  const progressValue = Math.round((progressDone / progressTotal) * 100);

  const doneItems = useMemo<DoneItem[]>(
    () => [
      { title: "Compte configuré avec succès", subtitle: "Votre espace est prêt à être utilisé." },
      { title: "Enseigne configurée", subtitle: "Votre première enseigne a été ajoutée." },
    ],
    [],
  );

  return (
    <div
      className="w-full bg-theme-gradient rounded-[25px] shadow-xl p-6"
      style={{ background: currentTheme.colors.backgroundGradient }}
    >
      <div className="max-w-[980px] space-y-6">
        <div>
          <h2 className="text-[#2d2d2d] text-[22px] font-semibold">À faire maintenant</h2>
        </div>

        <Card className="rounded-[18px] border-0" style={{ backgroundColor: currentTheme.colors.cardBackground }}>
          <CardContent className="p-6">
            <div className="text-[12px] font-semibold text-[#2d2d2d]">Votre progression</div>
            <div className="flex items-center gap-3 mt-3">
              <span className="text-[12px] font-semibold text-white bg-[#3d5afe] rounded-[10px] px-2 py-1">
                {progressDone}/{progressTotal}
              </span>
              <span className="text-[12px] text-[#6b7280]">actions complétées</span>
            </div>
            <div className="mt-4">
              <Progress value={progressValue} className="h-3 bg-gray-100" />
            </div>
            <div className="mt-4 text-[12px] text-[#6b7280]">
              Plus vous complétez ces actions, plus votre compte génère de résultats automatiquement.
            </div>
          </CardContent>
        </Card>

        <div>
          <div className="text-[12px] font-semibold text-[#2d2d2d] mb-3">Mes actions</div>
          <Card className="rounded-[18px] border-0" style={{ backgroundColor: currentTheme.colors.cardBackground }}>
            <CardContent className="p-0 overflow-hidden">
              <div className="h-[92px] bg-gradient-to-r from-orange-400 to-orange-300 relative">
                <img src="/Backgroundblog.png" alt="" className="absolute inset-0 w-full h-full object-cover opacity-40" />
              </div>
              <div className="p-6">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-2 text-[11px] text-[#6b7280]">
                    <ClockIcon className="w-4 h-4" />
                    <span>5 minutes</span>
                  </div>
                  <span className="text-[10px] font-medium px-2 py-1 rounded-full bg-red-100 text-red-700">
                    Non lancée
                  </span>
                </div>

                <div className="mt-3 text-[13px] font-semibold text-[#2d2d2d]">Lancer une campagne SMS</div>
                <div className="mt-2 text-[12px] text-[#6b7280]">
                  Envoyez un message ciblé à vos clients pour générer des visites et des ventes.
                </div>

                <div className="mt-4 text-[12px] font-semibold text-[#2d2d2d]">Ce que vous gagnez :</div>
                <ul className="mt-2 space-y-1 text-[12px] text-[#2d2d2d]">
                  <li className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-[#f1f4ff] text-[#3d5afe] inline-flex items-center justify-center text-[11px]">
                      ✓
                    </span>
                    Contact direct avec vos clients
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-[#f1f4ff] text-[#3d5afe] inline-flex items-center justify-center text-[11px]">
                      ✓
                    </span>
                    Résultats le jour même
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-[#f1f4ff] text-[#3d5afe] inline-flex items-center justify-center text-[11px]">
                      ✓
                    </span>
                    Boostez votre chiffre d’affaires
                  </li>
                </ul>

                <Button className="mt-5 w-full bg-[#3d5afe] hover:bg-[#2f46d9] text-white rounded-[14px] px-6 py-3 h-auto">
                  <MessageSquareIcon className="w-4 h-4 mr-2" />
                  LANCER MA CAMPAGNE SMS
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        <div>
          <div className="text-[12px] font-semibold text-[#2d2d2d] mb-3">Action faite</div>
          <div className="space-y-3">
            {doneItems.map((item) => (
              <Card
                key={item.title}
                className="rounded-[18px] border-0"
                style={{ backgroundColor: currentTheme.colors.cardBackground }}
              >
                <CardContent className="p-5 flex items-start justify-between gap-4">
                  <div>
                    <div className="text-[13px] font-semibold text-[#2d2d2d]">{item.title}</div>
                    <div className="text-[12px] text-[#6b7280] mt-1">{item.subtitle}</div>
                  </div>
                  <span className="text-[10px] font-medium px-2 py-1 rounded-full bg-green-100 text-green-700">
                    Terminé
                  </span>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
