/**
 * Génère un PDF d'une page (A5) contenant le QR code du jeu, sans dépendance externe.
 *
 * Le QR code (data URL PNG) est redessiné sur un canvas puis encodé en JPEG, que le PDF
 * embarque tel quel (filtre DCTDecode).
 */

const encoder = new TextEncoder();

function dataUrlToBytes(dataUrl: string): Uint8Array {
  const base64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function pngToJpeg(pngDataUrl: string, size: number): Promise<{ bytes: Uint8Array; width: number; height: number }> {
  const image = new Image();
  image.src = pngDataUrl;
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas indisponible");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, size, size);
  context.imageSmoothingEnabled = false;
  context.drawImage(image, 0, 0, size, size);
  return { bytes: dataUrlToBytes(canvas.toDataURL("image/jpeg", 0.95)), width: size, height: size };
}

/** Échappe une chaîne ASCII pour un littéral PDF. */
function pdfString(value: string): string {
  return value.replace(/[^\x20-\x7e]/g, "").replace(/([()\\])/g, "\\$1");
}

/**
 * Construit le PDF du QR code.
 *
 * @param qrPngDataUrl QR code au format data URL PNG.
 * @param caption Texte (ASCII) affiché sous le QR code.
 * @returns Le PDF sous forme de Blob.
 */
export async function buildQrCodePdf(qrPngDataUrl: string, caption = "Scannez pour jouer"): Promise<Blob> {
  const jpeg = await pngToJpeg(qrPngDataUrl, 1024);
  const pageWidth = 420;
  const pageHeight = 595;
  const imageSize = 300;
  const x = (pageWidth - imageSize) / 2;
  const y = (pageHeight - imageSize) / 2 + 20;
  const fontSize = 18;
  const text = pdfString(caption);
  const textX = pageWidth / 2 - (text.length * fontSize * 0.5) / 2;

  const content = `q ${imageSize} 0 0 ${imageSize} ${x} ${y} cm /Im0 Do Q BT /F1 ${fontSize} Tf ${textX.toFixed(1)} ${y - 40} Td (${text}) Tj ET`;

  const chunks: Uint8Array[] = [];
  const offsets: number[] = [];
  let length = 0;
  const push = (part: string | Uint8Array) => {
    const bytes = typeof part === "string" ? encoder.encode(part) : part;
    chunks.push(bytes);
    length += bytes.length;
  };
  const startObject = () => offsets.push(length);

  push("%PDF-1.4\n");
  startObject();
  push("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");
  startObject();
  push("2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n");
  startObject();
  push(
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] ` +
      "/Resources << /XObject << /Im0 4 0 R >> /Font << /F1 6 0 R >> >> /Contents 5 0 R >>\nendobj\n",
  );
  startObject();
  push(
    `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${jpeg.width} /Height ${jpeg.height} ` +
      `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.bytes.length} >>\nstream\n`,
  );
  push(jpeg.bytes);
  push("\nendstream\nendobj\n");
  startObject();
  push(`5 0 obj\n<< /Length ${encoder.encode(content).length} >>\nstream\n${content}\nendstream\nendobj\n`);
  startObject();
  push("6 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n");

  const xrefOffset = length;
  push(`xref\n0 ${offsets.length + 1}\n0000000000 65535 f \n`);
  for (const offset of offsets) push(`${String(offset).padStart(10, "0")} 00000 n \n`);
  push(`trailer\n<< /Size ${offsets.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`);

  return new Blob(chunks as BlobPart[], { type: "application/pdf" });
}
