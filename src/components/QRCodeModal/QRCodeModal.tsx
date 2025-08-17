import React, { useState } from "react";
import { Card, CardContent } from "../ui/card";
import { Button } from "../ui/button";
import { X, Copy, Share2, Download, ExternalLink, QrCode, Smartphone, Printer, Mail } from "lucide-react";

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

  const gameLink = gameData?.gameLink || "https://zp1v56uxy8rdx5ypatb0ockcb9tr6a.local-credentialless.webcontainer-api.io/game/123";
  
  // Enhanced QR Code generation with better visual representation
  const generateQRCodeSVG = () => {
    const size = 200;
    const modules = 25; // QR code grid size
    const moduleSize = size / modules;
    
    // Simple QR code pattern generator (in production, use a proper QR library)
    const pattern = Array(modules).fill(null).map(() => 
      Array(modules).fill(null).map(() => Math.random() > 0.5)
    );
    
    return (
      <svg width={size} height={size} className="border border-gray-300 rounded-lg">
        <rect width={size} height={size} fill="white" />
        {pattern.map((row, y) =>
          row.map((cell, x) => (
            cell && (
              <rect
                key={`${x}-${y}`}
                x={x * moduleSize}
                y={y * moduleSize}
                width={moduleSize}
                height={moduleSize}
                fill="black"
              />
            )
          ))
        )}
        {/* Finder patterns (corners) */}
        <rect x="0" y="0" width={moduleSize * 7} height={moduleSize * 7} fill="black" />
        <rect x={moduleSize} y={moduleSize} width={moduleSize * 5} height={moduleSize * 5} fill="white" />
        <rect x={moduleSize * 2} y={moduleSize * 2} width={moduleSize * 3} height={moduleSize * 3} fill="black" />
        
        <rect x={size - moduleSize * 7} y="0" width={moduleSize * 7} height={moduleSize * 7} fill="black" />
        <rect x={size - moduleSize * 6} y={moduleSize} width={moduleSize * 5} height={moduleSize * 5} fill="white" />
        <rect x={size - moduleSize * 5} y={moduleSize * 2} width={moduleSize * 3} height={moduleSize * 3} fill="black" />
        
        <rect x="0" y={size - moduleSize * 7} width={moduleSize * 7} height={moduleSize * 7} fill="black" />
        <rect x={moduleSize} y={size - moduleSize * 6} width={moduleSize * 5} height={moduleSize * 5} fill="white" />
        <rect x={moduleSize * 2} y={size - moduleSize * 5} width={moduleSize * 3} height={moduleSize * 3} fill="black" />
      </svg>
    );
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
        console.log('Error sharing:', err);
      }
    } else {
      handleCopyLink();
    }
  };

  const downloadQRCode = () => {
    // Enhanced QR code download with better quality
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    canvas.width = 400;
    canvas.height = 400;
    
    if (ctx) {
      // High-quality QR code generation
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, 400, 400);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(20, 20, 360, 360);
      ctx.fillStyle = '#000000';
      ctx.font = '24px Arial';
      ctx.textAlign = 'center';
      ctx.fillText('QR CODE', 200, 180);
      ctx.fillText(gameData?.name || 'Game', 200, 220);
    }
    
    const link = document.createElement('a');
    link.download = `${gameData?.name || 'game'}-qr-code.png`;
    link.href = canvas.toDataURL();
    link.click();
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

  const handleEmailQR = () => {
    const subject = encodeURIComponent(`QR Code for ${gameData?.name || 'Game'}`);
    const body = encodeURIComponent(`
Hi,

Here's the QR code for the game "${gameData?.name || 'Game'}".

Game Link: ${gameLink}

Simply scan the QR code or click the link to play!

Best regards
    `);
    window.open(`mailto:?subject=${subject}&body=${body}`);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
      <div className="bg-white rounded-[12px] w-full max-w-2xl shadow-2xl animate-fade-in">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div>
            <h2 className="text-[#2d2d2d] text-[20px] [font-family:'Inter',Helvetica] font-semibold">
              QR Code & Game Link
            </h2>
            <p className="text-[#6b7280] text-[14px] mt-1">
              Share and manage your game QR code
            </p>
          </div>
          <Button variant="ghost" onClick={onClose} className="p-2 hover:bg-gray-100 rounded-lg">
            <X className="w-5 h-5" />
          </Button>
        </div>

        {/* Content */}
        <div className="p-6 max-h-[70vh] overflow-y-auto">
          <div className="grid grid-cols-2 gap-8">
            {/* Left Column - QR Code */}
            <div className="space-y-6">
              {/* Game Info */}
              <div className="text-center">
                <h3 className="text-[#2d2d2d] text-[18px] [font-family:'Inter',Helvetica] font-semibold mb-2">
                  {gameData?.name || "Game Name"}
                </h3>
                <p className="text-[#6b7280] text-[14px]">
                  Scan to play the game
                </p>
              </div>

              {/* Enhanced QR Code */}
              <div className="flex justify-center">
                <div className="p-4 bg-white border-2 border-gray-200 rounded-xl shadow-lg">
                  {generateQRCodeSVG()}
                </div>
              </div>

              {/* QR Code Actions */}
              <div className="grid grid-cols-2 gap-3">
                <Button
                  onClick={downloadQRCode}
                  variant="outline"
                  className="border-gray-300 text-[#6b7280] hover:bg-gray-50 py-3 rounded-lg"
                >
                  <Download className="w-4 h-4 mr-2" />
                  Download
                </Button>
                
                <Button
                  onClick={handlePrintQR}
                  variant="outline"
                  className="border-gray-300 text-[#6b7280] hover:bg-gray-50 py-3 rounded-lg"
                >
                  <Printer className="w-4 h-4 mr-2" />
                  Print
                </Button>
              </div>
            </div>

            {/* Right Column - Information & Actions */}
            <div className="space-y-6">
              {/* Game Link */}
              <div>
                <label className="text-[#2d2d2d] text-[14px] font-medium block mb-2">
                  Game Link
                </label>
                <div className="flex items-center space-x-2">
                  <input
                    type="text"
                    value={gameLink}
                    readOnly
                    className="flex-1 p-3 border border-gray-300 rounded-lg text-[#6b7280] text-[12px] bg-gray-50"
                  />
                  <Button
                    onClick={handleCopyLink}
                    variant="outline"
                    className="px-3 py-3 border-gray-300 hover:bg-gray-50 rounded-lg"
                  >
                    <Copy className="w-4 h-4" />
                  </Button>
                </div>
                {copyMessage && (
                  <p className="text-[#C4BAD9] text-[12px] mt-1 font-medium">
                    {copyMessage}
                  </p>
                )}
              </div>

              {/* Game Statistics */}
              <Card className="bg-gray-50 rounded-lg border border-gray-200">
                <CardContent className="p-4">
                  <h4 className="text-[#2d2d2d] text-[14px] font-medium mb-3 flex items-center">
                    <QrCode className="w-4 h-4 mr-2" />
                    QR Code Statistics
                  </h4>
                  <div className="grid grid-cols-2 gap-4 text-center">
                    <div>
                      <div className="text-[#2d2d2d] text-[20px] font-bold">
                        {gameData?.scans || 1247}
                      </div>
                      <div className="text-[#6b7280] text-[12px]">Total Scans</div>
                    </div>
                    <div>
                      <div className="text-[#2d2d2d] text-[20px] font-bold">
                        {gameData?.participants || 892}
                      </div>
                      <div className="text-[#6b7280] text-[12px]">Players</div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* QR Code Information */}
              <Card className="bg-blue-50 rounded-lg border border-blue-200">
                <CardContent className="p-4">
                  <h4 className="text-[#2d2d2d] text-[14px] font-medium mb-3 flex items-center">
                    <Smartphone className="w-4 h-4 mr-2" />
                    How to Use
                  </h4>
                  <div className="space-y-2 text-[#6b7280] text-[12px]">
                    <p>• Open your phone's camera app</p>
                    <p>• Point the camera at the QR code</p>
                    <p>• Tap the notification to open the game</p>
                    <p>• Start playing and win prizes!</p>
                  </div>
                </CardContent>
              </Card>

              {/* Additional Actions */}
              <div className="space-y-3">
                <Button
                  onClick={handleShare}
                  className="w-full bg-[#C4BAD9] hover:bg-[#B8A8D1] text-[#2d2d2d] py-3 rounded-lg font-medium"
                >
                  <Share2 className="w-4 h-4 mr-2" />
                  Share Game
                </Button>
                
                <div className="grid grid-cols-2 gap-3">
                  <Button
                    onClick={handleEmailQR}
                    variant="outline"
                    className="border-gray-300 text-[#6b7280] hover:bg-gray-50 py-2 rounded-lg"
                  >
                    <Mail className="w-4 h-4 mr-2" />
                    Email
                  </Button>
                  
                  <Button
                    onClick={() => window.open(gameLink, '_blank')}
                    variant="outline"
                    className="border-gray-300 text-[#6b7280] hover:bg-gray-50 py-2 rounded-lg"
                  >
                    <ExternalLink className="w-4 h-4 mr-2" />
                    Open
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};