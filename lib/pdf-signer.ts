/**
 * PDF signing utilities
 * Creates final signed PDF with all signatures burned in
 */

import { PDFDocument, rgb } from 'pdf-lib';
import fs from 'fs/promises';
import path from 'path';

export interface SignatureData {
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
  imageData: string; // base64 signature image
  signerName: string;
  signedAt: Date;
}

/**
 * Create final signed PDF with all signatures burned in
 */
export async function createSignedPDF(
  originalPdfPath: string,
  signatures: SignatureData[],
  outputPath: string
): Promise<void> {
  // Load the original PDF
  const pdfBytes = await fs.readFile(originalPdfPath);
  const pdfDoc = await PDFDocument.load(pdfBytes);

  // Get all pages
  const pages = pdfDoc.getPages();

  // Add each signature to the PDF
  for (const sig of signatures) {
    if (sig.page < 0 || sig.page >= pages.length) {
      console.warn(`Invalid page number ${sig.page}, skipping signature`);
      continue;
    }

    const page = pages[sig.page];
    const pageHeight = page.getHeight();

    try {
      // Convert base64 signature to image
      const imageData = sig.imageData.replace(/^data:image\/\w+;base64,/, '');
      const imageBytes = Buffer.from(imageData, 'base64');

      // Embed image (try PNG first, fallback to JPEG)
      let image;
      try {
        image = await pdfDoc.embedPng(imageBytes);
      } catch {
        try {
          image = await pdfDoc.embedJpg(imageBytes);
        } catch {
          console.error(`Failed to embed signature image for ${sig.signerName}`);
          continue;
        }
      }

      // Calculate position (convert from top-left to bottom-left coordinates)
      const yPosition = pageHeight - sig.y - sig.height;

      // Draw signature image
      page.drawImage(image, {
        x: sig.x,
        y: yPosition,
        width: sig.width,
        height: sig.height,
      });

      // Add signed date below signature (small text)
      const fontSize = 8;
      const dateText = `Signed: ${sig.signedAt.toLocaleDateString()}`;

      page.drawText(dateText, {
        x: sig.x,
        y: yPosition - 12,
        size: fontSize,
        color: rgb(0.5, 0.5, 0.5),
      });
    } catch (err) {
      console.error(`Error adding signature for ${sig.signerName}:`, err);
    }
  }

  // Add metadata
  pdfDoc.setTitle('Signed Document');
  pdfDoc.setProducer('SynergySign - Document Signing Platform');
  pdfDoc.setCreationDate(new Date());
  pdfDoc.setModificationDate(new Date());

  // Save the signed PDF
  const signedPdfBytes = await pdfDoc.save();
  await fs.writeFile(outputPath, signedPdfBytes);
}

/**
 * Generate filename for signed document
 */
export function generateSignedFilename(originalFilename: string): string {
  const ext = path.extname(originalFilename);
  const nameWithoutExt = path.basename(originalFilename, ext);
  const timestamp = Date.now();

  return `${nameWithoutExt}_signed_${timestamp}${ext}`;
}
