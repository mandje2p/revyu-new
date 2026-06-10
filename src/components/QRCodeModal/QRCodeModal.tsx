import React, { useEffect, useMemo, useState } from "react";
import { Button } from "../ui/button";
import { X, Copy, Download, ExternalLink, Check } from "lucide-react";
import QRCode from "qrcode";
import { buildPlayLink } from "../../lib/playLink";

interface QRCodeModalProps {
  isOpen: boolean;
  onClose: () => void;
  gameData?: any;
}

export const QRCodeModal: React.FC<QRCodeModalProps> = ({ 
  isOpen, 
  onClose, 
  gameData 
}) => {
  const [copyMessage, setCopyMessage] = useState("");
  const [downloadMessage, setDownloadMessage] = useState("");
  const [emailMessage, setEmailMessage] = useState("");
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState<string | null>(null);
  const [qrCodeError, setQrCodeError] = useState<string | null>(null);

  const gameId = useMemo(() => {
    const raw = (gameData?.id ?? gameData?.gameId ?? gameData?.game_id) as unknown;
    return typeof raw === "string" && raw.trim() ? raw.trim() : null;
  }, [gameData?.gameId, gameData?.game_id, gameData?.id]);

  const gameLink = useMemo(() => {
    if (typeof window === "undefined") return "/play";
    return buildPlayLink({
      origin: window.location.origin,
      gameId,
      sbUrl: (import.meta.env.VITE_SUPABASE_URL as string | undefined) ?? null,
      sbAnonKey: (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) ?? null,
    });
  }, [gameId]);
  
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setQrCodeDataUrl(null);
    setQrCodeError(null);

    QRCode.toDataURL(gameLink, {
      errorCorrectionLevel: "M",
      margin: 1,
      width: 240,
      color: { dark: "#000000", light: "#ffffff" },
    })
      .then((dataUrl) => {
        if (cancelled) return;
        setQrCodeDataUrl(dataUrl);
      })
      .catch(() => {
        if (cancelled) return;
        setQrCodeError("Impossible de générer le QR code.");
      });

    return () => {
      cancelled = true;
    };
  }, [gameLink, isOpen]);

  /**
   * Génère un QR code PNG haute résolution (data URL) pour le lien du jeu.
   *
   * @returns {Promise<string | null>} Data URL (`data:image/png;base64,...`) ou `null` si génération impossible.
   * @throws {never} Ne lève pas d'erreur ; retourne `null` en cas d'échec.
   * @example
   * const dataUrl = await generateHighResQRCodeDataUrl();
   */
  const generateHighResQRCodeDataUrl = async (): Promise<string | null> => {
    try {
      return await QRCode.toDataURL(gameLink, {
        errorCorrectionLevel: "M",
        margin: 1,
        width: 800,
        color: { dark: "#000000", light: "#ffffff" },
      });
    } catch {
      return null;
    }
  };
  
  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(gameLink);
      setCopyMessage("Link copied to clipboard!");
      setTimeout(() => setCopyMessage(""), 3000);
    } catch (err) {
      setCopyMessage("Failed to copy link");
      setTimeout(() => setCopyMessage(""), 3000);
    }
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Play ${gameData?.name || 'our game'}!`,
          text: 'Spin the wheel and win amazing prizes!',
          url: gameLink,
        });
      } catch (err) {
        // ignore (annulation utilisateur, permission refusée, etc.)
      }
    } else {
      handleCopyLink();
    }
  };

  const downloadQRCode = async () => {
    const dataUrl = await generateHighResQRCodeDataUrl();
    if (!dataUrl) {
      setDownloadMessage("Failed to generate QR code");
      setTimeout(() => setDownloadMessage(""), 3000);
      return;
    }
    
    const link = document.createElement('a');
    link.download = `${gameData?.name || 'game'}-qr-code.png`;
    link.href = dataUrl;
    link.click();
    
    setDownloadMessage("QR code downloaded!");
    setTimeout(() => setDownloadMessage(""), 3000);
  };

  const handlePrintQR = () => {
    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.document.write(`
        <html>
          <head>
            <title>QR Code - ${gameData?.name}</title>
            <style>
              body { font-family: Arial, sans-serif; text-align: center; padding: 20px; }
              .qr-container { margin: 20px auto; }
              h1 { color: #333; margin-bottom: 10px; }
              p { color: #666; margin: 5px 0; }
            </style>
          </head>
          <body>
            <h1>${gameData?.name || 'Game'}</h1>
            <div class="qr-container">
              <div style="width: 200px; height: 200px; border: 2px solid #333; margin: 0 auto; display: flex; align-items: center; justify-content: center; background: white;">
                <div style="text-align: center;">
                  <div style="font-weight: bold; margin-bottom: 10px;">QR CODE</div>
                  <div style="font-size: 12px;">${gameData?.name || 'Game'}</div>
                </div>
              </div>
            </div>
            <p>Scan to play the game</p>
            <p style="font-size: 12px; word-break: break-all;">${gameLink}</p>
          </body>
        </html>
      `);
      printWindow.document.close();
      printWindow.print();
    }
  };

  const handleEmailQR = async () => {
    const subject = encodeURIComponent(`QR Code for ${gameData?.name || 'Game'}`);
    const body = encodeURIComponent(`
Hello,

I'm sharing the QR code for "${gameData?.name || 'Game'}" with you.

Game Link: ${gameLink}

Instructions:
1. Scan the QR code with your phone's camera
2. Or click the link above to play directly
3. Enjoy the game and win amazing prizes!

Best regards,
Revyu Team
    `);
    
    window.open(`mailto:?subject=${subject}&body=${body}`);
    setEmailMessage("Email client opened!");
    setTimeout(() => setEmailMessage(""), 3000);
  };
  
  // Handle click outside modal to close
  const handleBackdropClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };
  
  // Handle keyboard navigation
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div 
        className="fixed inset-0 bg-black bg-opacity-60 backdrop-blur-sm"
        onClick={handleBackdropClick}
        onKeyDown={handleKeyDown}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="qr-modal-title"
      />
      <div className="bg-white rounded-[20px] w-full max-w-3xl shadow-2xl animate-fade-in transform transition-all duration-300 scale-100">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div>
            <h2 
              id="qr-modal-title"
              className="text-[#2d2d2d] text-[24px] [font-family:'Inter',Helvetica] font-bold"
            >
              QR Code & Game Link
            </h2>
            <p className="text-[#6b7280] text-[16px] mt-2">
              Share your game with customers using this QR code
            </p>
          </div>
          <Button 
            variant="ghost" 
            onClick={onClose} 
            className="p-3 hover:bg-gray-100 rounded-full transition-colors"
            aria-label="Close modal"
          >
            <X className="w-6 h-6 text-gray-500" />
          </Button>
        </div>

        {/* Content */}
        <div className="p-8 max-h-[75vh] overflow-y-auto">
          <div className="max-w-md mx-auto space-y-6">
            {/* Game Title */}
            <div className="text-center">
              <h3 className="text-[#2d2d2d] text-[20px] [font-family:'Inter',Helvetica] font-bold mb-3">
                {gameData?.name || "Game Name"}
              </h3>
            </div>

            {/* QR Code Display */}
            <div className="flex justify-center">
              <div className="p-6 bg-gradient-to-br from-gray-50 to-gray-100 rounded-[25px] shadow-xl">
                {qrCodeDataUrl ? (
                  <img
                    src={qrCodeDataUrl}
                    alt="QR code du jeu"
                    className="border-2 border-gray-300 rounded-xl shadow-lg bg-white"
                    width={240}
                    height={240}
                  />
                ) : (
                  <div className="w-[240px] h-[240px] border-2 border-gray-300 rounded-xl bg-white flex items-center justify-center">
                    <span className="text-sm text-gray-500">{qrCodeError ?? "Génération..."}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Download Button */}
            <div className="w-full">
              <Button
                onClick={downloadQRCode}
                className="w-full bg-[#C4BAD9] hover:bg-[#B8A8D1] text-[#2d2d2d] py-3 rounded-[25px] font-semibold transition-all duration-200 shadow-md hover:shadow-lg"
              >
                <Download className="w-5 h-5 mr-2" />
                Download
              </Button>
            </div>
            
            {/* Success Messages */}
            {downloadMessage && (
              <div className="flex items-center justify-center p-3 bg-green-50 border border-green-200 rounded-[25px]">
                <Check className="w-4 h-4 text-green-600 mr-2" />
                <span className="text-green-700 text-sm font-medium">{downloadMessage}</span>
              </div>
            )}

            {/* Game Link */}
            <div>
              <label className="text-[#2d2d2d] text-[16px] font-semibold block mb-3">
                Game Link
              </label>
              <div className="flex items-center space-x-3">
                <input
                  type="text"
                  value={gameLink}
                  readOnly
                  className="flex-1 p-4 border-2 border-gray-300 rounded-[25px] text-[#6b7280] text-[14px] bg-gray-50 font-mono"
                />
                <Button
                  onClick={handleCopyLink}
                  className="bg-gray-100 hover:bg-gray-200 text-[#2d2d2d] px-4 py-4 rounded-[25px] transition-all duration-200"
                >
                  <Copy className="w-5 h-5" />
                </Button>
              </div>
              {copyMessage && (
                <div className="flex items-center mt-2 p-2 bg-purple-50 border border-purple-200 rounded-[25px]">
                  <Check className="w-4 h-4 text-purple-600 mr-2" />
                  <span className="text-purple-700 text-sm font-medium">{copyMessage}</span>
                </div>
              )}
            </div>

            {/* Open Button */}
            <div className="w-full">
              <Button
                onClick={() => window.open(gameLink, '_blank')}
                variant="outline"
                className="w-full border-2 border-gray-300 text-[#6b7280] hover:bg-gray-50 py-3 rounded-[25px] font-semibold transition-all duration-200"
              >
                <ExternalLink className="w-5 h-5 mr-2" />
                Open
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
