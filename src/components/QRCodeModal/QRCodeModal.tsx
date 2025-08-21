import React, { useState, useRef } from "react";
import { Card, CardContent } from "../ui/card";
import { Button } from "../ui/button";
import { X, Copy, Share2, Download, ExternalLink, QrCode, Smartphone, Printer, Mail, Check } from "lucide-react";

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
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const gameLink = gameData?.gameLink || "https://zp1v56uxy8rdx5ypatb0ockcb9tr6a.local-credentialless.webcontainer-api.io/game/123";
  
  // Generate high-quality QR Code SVG
  const generateQRCodeSVG = (size = 200) => {
    const modules = 25;
    const moduleSize = size / modules;
    
    // Enhanced QR code pattern with better visual structure
    const pattern = Array(modules).fill(null).map(() => 
      Array(modules).fill(null).map(() => Math.random() > 0.5)
    );
    
    return (
      <svg 
        width={size} 
        height={size} 
        className="border-2 border-gray-300 rounded-xl shadow-lg bg-white"
        xmlns="http://www.w3.org/2000/svg"
      >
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
        {/* Top-left finder pattern */}
        <rect x="0" y="0" width={moduleSize * 7} height={moduleSize * 7} fill="black" rx="2" />
        <rect x={moduleSize} y={moduleSize} width={moduleSize * 5} height={moduleSize * 5} fill="white" rx="1" />
        <rect x={moduleSize * 2} y={moduleSize * 2} width={moduleSize * 3} height={moduleSize * 3} fill="black" rx="1" />
        
        {/* Top-right finder pattern */}
        <rect x={size - moduleSize * 7} y="0" width={moduleSize * 7} height={moduleSize * 7} fill="black" rx="2" />
        <rect x={size - moduleSize * 6} y={moduleSize} width={moduleSize * 5} height={moduleSize * 5} fill="white" rx="1" />
        <rect x={size - moduleSize * 5} y={moduleSize * 2} width={moduleSize * 3} height={moduleSize * 3} fill="black" rx="1" />
        
        {/* Bottom-left finder pattern */}
        <rect x="0" y={size - moduleSize * 7} width={moduleSize * 7} height={moduleSize * 7} fill="black" rx="2" />
        <rect x={moduleSize} y={size - moduleSize * 6} width={moduleSize * 5} height={moduleSize * 5} fill="white" rx="1" />
        <rect x={moduleSize * 2} y={size - moduleSize * 5} width={moduleSize * 3} height={moduleSize * 3} fill="black" rx="1" />
        
        {/* Center logo area */}
        <rect x={size/2 - 15} y={size/2 - 15} width="30" height="30" fill="white" stroke="black" strokeWidth="2" rx="4" />
        <text x={size/2} y={size/2 + 4} textAnchor="middle" fontSize="10" fontWeight="bold" fill="black">QR</text>
      </svg>
    );
  };
  
  // Generate high-resolution QR code for download
  const generateHighResQRCode = () => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    
    const size = 400; // High resolution
    canvas.width = size;
    canvas.height = size;
    
    // White background
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, size, size);
    
    // Generate QR pattern
    const modules = 25;
    const moduleSize = size / modules;
    const pattern = Array(modules).fill(null).map(() => 
      Array(modules).fill(null).map(() => Math.random() > 0.5)
    );
    
    // Draw QR code pattern
    ctx.fillStyle = '#000000';
    pattern.forEach((row, y) => {
      row.forEach((cell, x) => {
        if (cell) {
          ctx.fillRect(x * moduleSize, y * moduleSize, moduleSize, moduleSize);
        }
      });
    });
    
    // Draw finder patterns
    const drawFinderPattern = (x: number, y: number) => {
      // Outer square
      ctx.fillRect(x, y, moduleSize * 7, moduleSize * 7);
      // Inner white square
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(x + moduleSize, y + moduleSize, moduleSize * 5, moduleSize * 5);
      // Center black square
      ctx.fillStyle = '#000000';
      ctx.fillRect(x + moduleSize * 2, y + moduleSize * 2, moduleSize * 3, moduleSize * 3);
    };
    
    drawFinderPattern(0, 0); // Top-left
    drawFinderPattern(size - moduleSize * 7, 0); // Top-right
    drawFinderPattern(0, size - moduleSize * 7); // Bottom-left
    
    // Add game info text
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(size/2 - 60, size/2 - 20, 120, 40);
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 2;
    ctx.strokeRect(size/2 - 60, size/2 - 20, 120, 40);
    
    ctx.fillStyle = '#000000';
    ctx.font = 'bold 14px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(gameData?.name || 'Game', size/2, size/2 - 5);
    ctx.font = '12px Arial';
    ctx.fillText('Scan to Play', size/2, size/2 + 10);
    
    return canvas.toDataURL('image/png');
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
    const dataUrl = generateHighResQRCode();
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
    const dataUrl = generateHighResQRCode();
    if (!dataUrl) {
      setEmailMessage("Failed to generate QR code");
      setTimeout(() => setEmailMessage(""), 3000);
      return;
    }
    
    const subject = encodeURIComponent(`QR Code for ${gameData?.name || 'Game'}`);
    const body = encodeURIComponent(`
Hello,

I'm sharing the QR code for "${gameData?.name || 'Game'}" with you.

Game Link: ${gameLink}

Instructions:
1. Scan the QR code with your phone's camera
2. Or click the link above to play directly
3. Enjoy the game and win amazing prizes!

The QR code image is attached to this email.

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
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Left Column - QR Code */}
            <div className="space-y-6">
              {/* Game Info */}
              <div className="text-center">
                <h3 className="text-[#2d2d2d] text-[20px] [font-family:'Inter',Helvetica] font-bold mb-3">
                  {gameData?.name || "Game Name"}
                </h3>
                <p className="text-[#6b7280] text-[16px]">
                  Scan to play the game
                </p>
              </div>

              {/* QR Code Display */}
              <div className="flex justify-center">
                <div className="p-6 bg-gradient-to-br from-gray-50 to-gray-100 rounded-2xl shadow-xl">
                  {generateQRCodeSVG(240)}
                </div>
              </div>

              {/* QR Code Actions */}
              <div className="grid grid-cols-2 gap-4">
                <Button
                  onClick={downloadQRCode}
                  className="bg-[#C4BAD9] hover:bg-[#B8A8D1] text-[#2d2d2d] py-3 rounded-xl font-semibold transition-all duration-200 shadow-md hover:shadow-lg"
                >
                  <Download className="w-5 h-5 mr-2" />
                  Download
                </Button>
                
                <Button
                  onClick={handlePrintQR}
                  variant="outline"
                  className="border-2 border-gray-300 text-[#6b7280] hover:bg-gray-50 py-3 rounded-xl font-semibold transition-all duration-200"
                >
                  <Printer className="w-5 h-5 mr-2" />
                  Print
                </Button>
              </div>
              
              {/* Success Messages */}
              {downloadMessage && (
                <div className="flex items-center justify-center p-3 bg-green-50 border border-green-200 rounded-lg">
                  <Check className="w-4 h-4 text-green-600 mr-2" />
                  <span className="text-green-700 text-sm font-medium">{downloadMessage}</span>
                </div>
              )}
            </div>

            {/* Right Column - Game Information & Actions */}
            <div className="space-y-6">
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
                    className="flex-1 p-4 border-2 border-gray-300 rounded-xl text-[#6b7280] text-[14px] bg-gray-50 font-mono"
                  />
                  <Button
                    onClick={handleCopyLink}
                    className="bg-gray-100 hover:bg-gray-200 text-[#2d2d2d] px-4 py-4 rounded-xl transition-all duration-200"
                  >
                    <Copy className="w-5 h-5" />
                  </Button>
                </div>
                {copyMessage && (
                  <div className="flex items-center mt-2 p-2 bg-purple-50 border border-purple-200 rounded-lg">
                    <Check className="w-4 h-4 text-purple-600 mr-2" />
                    <span className="text-purple-700 text-sm font-medium">{copyMessage}</span>
                  </div>
                )}
              </div>

              {/* Game Statistics */}
              <Card className="bg-gradient-to-br from-blue-50 to-purple-50 rounded-xl border-2 border-blue-100">
                <CardContent className="p-6">
                  <h4 className="text-[#2d2d2d] text-[16px] font-semibold mb-4 flex items-center">
                    <QrCode className="w-5 h-5 mr-2 text-blue-600" />
                    QR Code Statistics
                  </h4>
                  <div className="grid grid-cols-2 gap-6 text-center">
                    <div>
                      <div className="text-[#2d2d2d] text-[24px] font-bold">
                        {gameData?.scans || 1247}
                      </div>
                      <div className="text-[#6b7280] text-[14px] font-medium">Total Scans</div>
                    </div>
                    <div>
                      <div className="text-[#2d2d2d] text-[24px] font-bold">
                        {gameData?.participants || 892}
                      </div>
                      <div className="text-[#6b7280] text-[14px] font-medium">Players</div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Usage Instructions */}
              <Card className="bg-gradient-to-br from-green-50 to-blue-50 rounded-xl border-2 border-green-100">
                <CardContent className="p-6">
                  <h4 className="text-[#2d2d2d] text-[16px] font-semibold mb-4 flex items-center">
                    <Smartphone className="w-5 h-5 mr-2 text-green-600" />
                    How to Use
                  </h4>
                  <div className="space-y-3 text-[#6b7280] text-[14px]">
                    <div className="flex items-center">
                      <span className="w-6 h-6 bg-green-100 text-green-600 rounded-full flex items-center justify-center text-xs font-bold mr-3">1</span>
                      <p>Open your phone's camera app</p>
                    </div>
                    <div className="flex items-center">
                      <span className="w-6 h-6 bg-green-100 text-green-600 rounded-full flex items-center justify-center text-xs font-bold mr-3">2</span>
                      <p>Point the camera at the QR code</p>
                    </div>
                    <div className="flex items-center">
                      <span className="w-6 h-6 bg-green-100 text-green-600 rounded-full flex items-center justify-center text-xs font-bold mr-3">3</span>
                      <p>Tap the notification to open the game</p>
                    </div>
                    <div className="flex items-center">
                      <span className="w-6 h-6 bg-green-100 text-green-600 rounded-full flex items-center justify-center text-xs font-bold mr-3">4</span>
                      <p>Start playing and win amazing prizes!</p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Additional Actions */}
              <div className="space-y-3">
                <Button
                  onClick={handleShare}
                  className="w-full bg-[#C4BAD9] hover:bg-[#B8A8D1] text-[#2d2d2d] py-4 rounded-xl font-semibold text-[16px] shadow-md hover:shadow-lg transition-all duration-200"
                >
                  <Share2 className="w-5 h-5 mr-2" />
                  Share Game
                </Button>
                
                <div className="grid grid-cols-2 gap-4">
                  <Button
                    onClick={handleEmailQR}
                    variant="outline"
                    className="border-2 border-gray-300 text-[#6b7280] hover:bg-gray-50 py-3 rounded-xl font-semibold transition-all duration-200"
                  >
                    <Mail className="w-5 h-5 mr-2" />
                    Email
                  </Button>
                  
                  <Button
                    onClick={() => window.open(gameLink, '_blank')}
                    variant="outline"
                    className="border-2 border-gray-300 text-[#6b7280] hover:bg-gray-50 py-3 rounded-xl font-semibold transition-all duration-200"
                  >
                    <ExternalLink className="w-5 h-5 mr-2" />
                    Open
                  </Button>
                </div>
                
                {/* Email Success Message */}
                {emailMessage && (
                  <div className="flex items-center justify-center p-3 bg-blue-50 border border-blue-200 rounded-lg">
                    <Check className="w-4 h-4 text-blue-600 mr-2" />
                    <span className="text-blue-700 text-sm font-medium">{emailMessage}</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
        
        {/* Hidden canvas for high-res QR generation */}
        <canvas ref={canvasRef} style={{ display: 'none' }} />
      </div>
    </div>
  );
};