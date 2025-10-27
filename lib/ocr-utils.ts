import { execFile } from "child_process";
import { promisify } from "util";
import fs from "fs/promises";
import path from "path";
import os from "os";
const exec = promisify(execFile);

// ------------------------------
// CONFIGURATION
// ------------------------------
const OCR_TEMP_DIR = "/tmp/ocr_pages";
const OCR_LANG = "eng";

// Ensure temp dir exists
async function ensureTempDir() {
  await fs.mkdir(OCR_TEMP_DIR, { recursive: true });
}

// ------------------------------
// 1️⃣ Convert PDF → Images (using Poppler or ImageMagick)
// ------------------------------
export async function convertPdfToImages(pdfPath: string): Promise<{ pageNumber: number; imagePath: string }[]> {
  await ensureTempDir();
  const outputPrefix = path.join(OCR_TEMP_DIR, `page_${Date.now()}`);

let resolvedPdfPath = pdfPath;
if (!path.isAbsolute(pdfPath)) {
  // handle both /root and /home/ubuntu cases
  const cwd = process.cwd();
  const homeDir = os.homedir();

  const candidates = [
    path.join(cwd, "uploads", "documents", path.basename(pdfPath)),
    path.join(cwd, "documents", path.basename(pdfPath)),
    path.join(homeDir, "ai_docusign_clone", "uploads", "documents", path.basename(pdfPath))
  ];

  for (const p of candidates) {
    try {
      await fs.access(p);
      resolvedPdfPath = p;
      break;
    } catch {}
  }

  if (!resolvedPdfPath || resolvedPdfPath === pdfPath) {
    throw new Error(`❌ PDF not found at any expected path: ${candidates.join(", ")}`);
  }
}
  try {
    // Prefer Poppler if installed
    await exec("pdftoppm", [resolvedPdfPath, outputPrefix, "-png"]);
  } catch (err) {
    console.warn("pdftoppm not found, trying ImageMagick convert");
    await exec("convert", ["-density", "200", resolvedPdfPath, `${outputPrefix}-%03d.png`]);
  }

  // Collect generated images
  const files = await fs.readdir(OCR_TEMP_DIR);
  const images = files
    .filter((f) => f.startsWith(path.basename(outputPrefix)))
    .map((f) => ({
      pageNumber: parseInt(f.match(/(\d+)/)?.[0] ?? "1", 10),
      imagePath: path.join(OCR_TEMP_DIR, f),
    }));

  return images.sort((a, b) => a.pageNumber - b.pageNumber);
}

// Helper to check if a file exists
async function fileExists(filePath: string): Promise<boolean> {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

// ------------------------------
// 2️⃣ Run OCR and return bounding boxes
// ------------------------------
export interface OCRBlock {
  text: string;
  bbox: { x0: number; y0: number; x1: number; y1: number };
  confidence: number;
}

export async function runOcrOnImage(imagePath: string): Promise<OCRBlock[]> {
  const tsvOutput = path.join(OCR_TEMP_DIR, `ocr_${Date.now()}.tsv`);

  try {
    await exec("tesseract", [imagePath, tsvOutput.replace(".tsv", ""), "-l", OCR_LANG, "--psm", "3", "tsv"]);
  } catch (err) {
    console.error("Tesseract OCR failed:", err);
    return [];
  }

  const tsvData = await fs.readFile(tsvOutput, "utf-8");
  const lines = tsvData.split("\n").slice(1); // skip header

  const blocks: OCRBlock[] = lines
    .map((line) => line.split("\t"))
    .filter((cols) => cols.length >= 12 && cols[11]?.trim())
    .map((cols) => ({
      text: cols[11].trim(),
      confidence: parseFloat(cols[10]) || 0,
      bbox: {
        x0: parseFloat(cols[6]),
        y0: parseFloat(cols[7]),
        x1: parseFloat(cols[8]),
        y1: parseFloat(cols[9]),
      },
    }));

  return blocks;
}

// ------------------------------
// 3️⃣ Heuristic auto-field detection
// ------------------------------
export interface DetectedField {
  label: string;
  fieldType: "SIGNATURE" | "DATE" | "TEXT";
  x: number;
  y: number;
  width: number;
  height: number;
  required?: boolean;
}

export function detectFieldsFromOcr(blocks: OCRBlock[]): DetectedField[] {
  const detected: DetectedField[] = [];

  for (const block of blocks) {
    const text = block.text.toLowerCase();
    if (/signature|signed by|sign here/.test(text)) {
      detected.push({
        label: "Signature",
        fieldType: "SIGNATURE",
        x: block.bbox.x0,
        y: block.bbox.y0,
        width: block.bbox.x1 - block.bbox.x0,
        height: block.bbox.y1 - block.bbox.y0,
      });
    } else if (/date|day|month|year/.test(text)) {
      detected.push({
        label: "Date",
        fieldType: "DATE",
        x: block.bbox.x0,
        y: block.bbox.y0,
        width: block.bbox.x1 - block.bbox.x0,
        height: block.bbox.y1 - block.bbox.y0,
      });
    } else if (/name|print|full name/.test(text)) {
      detected.push({
        label: "Name",
        fieldType: "TEXT",
        x: block.bbox.x0,
        y: block.bbox.y0,
        width: block.bbox.x1 - block.bbox.x0,
        height: block.bbox.y1 - block.bbox.y0,
      });
    }
  }

  return detected;
}

// ------------------------------
// 4️⃣ Extractive summarizer
// ------------------------------
export async function summarizeText(fullText: string, maxChars = 600): Promise<string> {
  if (!fullText) return "";

  const sentences = fullText.split(/(?<=[.?!])\s+/);
  const wordFreq: Record<string, number> = {};

  for (const s of sentences) {
    for (const w of s.toLowerCase().split(/\W+/)) {
      if (w.length > 3) wordFreq[w] = (wordFreq[w] || 0) + 1;
    }
  }

  const sentenceScores = sentences.map((s) => ({
    s,
    score: s
      .toLowerCase()
      .split(/\W+/)
      .reduce((acc, w) => acc + (wordFreq[w] || 0), 0),
  }));

  sentenceScores.sort((a, b) => b.score - a.score);

  let summary = "";
  for (const { s } of sentenceScores) {
    if ((summary + " " + s).length > maxChars) break;
    summary += " " + s;
  }

  return summary.trim();
}
export async function getSummary(text: string): Promise<string> {
  try {
    if (!text) return 'No readable text found.';

    // Simple extractive summarizer: take top sentences by length / keyword density
    const sentences = text
      .replace(/\s+/g, ' ')
      .split(/[.!?]/)
      .map(s => s.trim())
      .filter(Boolean);

    if (sentences.length <= 3) return text.slice(0, 500);

    // Pick top 3 sentences that contain common key terms
    const keywords = ['agreement', 'name', 'date', 'signature', 'party', 'terms'];
    const ranked = sentences
      .map(s => ({
        sentence: s,
        score: keywords.reduce(
          (sum, k) => (s.toLowerCase().includes(k) ? sum + 1 : sum),
          0
        ),
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .map(r => r.sentence);

    return ranked.join('. ') + '.';
  } catch (err) {
    console.error('Summarization failed:', err);
    return 'Summary unavailable.';
  }
}
