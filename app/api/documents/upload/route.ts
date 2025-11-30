import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { verify } from "jsonwebtoken";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { getStorageDir } from "@/lib/storage";
import { scanPDFSecurity, getSecurityRecommendations } from "@/lib/pdf-security";
import FormData from "form-data";
import fetch from "node-fetch";

export const dynamic = "force-dynamic";

const INFERENCE_URL = process.env.INFERENCE_API_URL || "http://localhost:8000";

// ----------------------------------------
// GPU OCR (FastAPI) — Using form-data with node-fetch
// ----------------------------------------
async function runOCR(buffer: Buffer, filename: string) {
  const form = new FormData();
  form.append("file", buffer, {
    filename: filename,
    contentType: "application/pdf",
    knownLength: buffer.length,
  });

  const res = await fetch(`${INFERENCE_URL}/ocr`, {
    method: "POST",
    body: form,
    headers: form.getHeaders(),
  });

  if (!res.ok) {
    const errorText = await res.text();
    console.error("OCR Error Response:", errorText);
    throw new Error(`OCR Error: ${errorText}`);
  }

  return res.json(); // { text: "..." }
}

// ----------------------------------------
// GPU SUMMARY (phi-3 via FastAPI)
// ----------------------------------------
async function runSummary(content: string) {
  const res = await fetch(`${INFERENCE_URL}/summarize`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ content }),
  });

  if (!res.ok) {
    throw new Error(`Summary Error: ${await res.text()}`);
  }

  const data = await res.json();
  return data.response || data.text || "";
}

// ----------------------------------------
// Field Detection (FastAPI with improved detection)
// ----------------------------------------
async function runFieldDetection(buffer: Buffer, filename: string) {
  const form = new FormData();
  form.append("file", buffer, {
    filename: filename,
    contentType: "application/pdf",
    knownLength: buffer.length,
  });

  const res = await fetch(`${INFERENCE_URL}/detect-fields`, {
    method: "POST",
    body: form,
    headers: form.getHeaders(),
  });

  if (!res.ok) {
    const errorText = await res.text();
    console.warn("Field detection failed:", errorText);
    return [];
  }

  const data: any = await res.json();
  // Returns: { success: true, pages: [...], total_fields: N }

  // Flatten all pages into single array
  const allFields = [];
  for (const page of (data.pages || [])) {
    for (const field of (page.fields || [])) {
      allFields.push({
        ...field,
        pageNumber: page.page,
      });
    }
  }

  return allFields;
}

// ----------------------------------------
// MAIN UPLOAD ROUTE
// ----------------------------------------
export async function POST(request: NextRequest) {
  try {
    // 1) AUTH
    let userId: string | null = null;
    const session = await getServerSession(authOptions);
    userId = session?.user?.id || null;

    if (!userId) {
      const header = request.headers.get("authorization");
      if (header?.startsWith("Bearer ")) {
        try {
          const decoded: any = verify(
            header.split(" ")[1],
            process.env.NEXTAUTH_SECRET!
          );
          userId = decoded.userId || decoded.id || null;
        } catch {}
      }
    }

    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // 2) PARSE FORM
    const form = await request.formData();
    const file = form.get("file") as File;
    const title = form.get("title") as string;
    const description = (form.get("description") as string) || null;

    if (!file || !title) {
      return NextResponse.json(
        { error: "Missing file or title" },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());

    // 3) PDF SECURITY SCAN
    if (file.type === "application/pdf") {
      const scan = await scanPDFSecurity(buffer);
      if (!scan.safe) {
        return NextResponse.json(
          {
            error: "Document blocked due to security threats",
            threats: scan.threats,
            recommendations: getSecurityRecommendations(scan),
          },
          { status: 400 }
        );
      }
    }

    // 4) LOCAL STORAGE
    const sanitized = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const uid = crypto.randomBytes(6).toString("hex");
    const filename = `${Date.now()}-${uid}-${sanitized}`;

    const key = path.join("documents", filename);
    const { path: localPath } = await getStorageDir(key, "LOCAL");

    await fs.promises.mkdir(path.dirname(localPath), { recursive: true });
    await fs.promises.writeFile(localPath, buffer);

    // 5) DB RECORD
    const doc = await prisma.document.create({
      data: {
        title,
        description,
        cloudStoragePath: key,
        originalFileName: file.name,
        fileType: file.type,
        fileSize: file.size,
        senderId: userId,
        status: "DRAFT",
        cloudProvider: "LOCAL",
      },
    });

    // 6) OCR TEXT (GPU) - gracefully handle failures
    let text = "";
    try {
      const ocr = await runOCR(buffer, file.name);
      text = ocr.text || "";
    } catch (ocrError) {
      console.warn("OCR failed, continuing without OCR:", ocrError);
    }

    // 7) SUMMARY (Phi-3 GPU) - gracefully handle failures
    let summary = "";
    try {
      if (text) {
        summary = await runSummary(text);
      }
    } catch (summaryError) {
      console.warn("Summary generation failed, continuing without summary:", summaryError);
    }

    // 8) FIELD DETECTION (FastAPI GPU - improved detection) - gracefully handle failures
    let fields: any[] = [];
    try {
      fields = await runFieldDetection(buffer, file.name);
    } catch (fieldError) {
      console.warn("Field detection failed, continuing without auto-detection:", fieldError);
    }

    // 9) CREATE DOCUMENT FIELDS IN DATABASE
    console.log(`Creating ${fields.length} fields in database...`);

    // Map FastAPI field types to Prisma FieldType enum
    const mapFieldType = (type: string): string => {
      const typeMap: Record<string, string> = {
        'SIGNATURE': 'SIGNATURE',
        'INITIALS': 'INITIALS',
        'DATE': 'DATE',
        'CHECKBOX': 'CHECKBOX',
        'DROPDOWN': 'DROPDOWN',
        'TEXT': 'TEXT',
        // Map other types to TEXT
        'NAME': 'TEXT',
        'EMAIL': 'TEXT',
        'PHONE': 'TEXT',
      };
      return typeMap[type] || 'TEXT';
    };

    for (const field of fields) {
      await prisma.documentField.create({
        data: {
          documentId: doc.id,
          fieldType: mapFieldType(field.fieldType || "TEXT"),
          label: field.label || field.fieldType || "Unknown",
          required: field.required || false,
          pageNumber: field.pageNumber || 1,
          x: field.x || 0,
          y: field.y || 0,
          width: field.width || 100,
          height: field.height || 30,
          value: null,
          assignedToId: null,
        },
      });
    }

    // 10) UPDATE DOC
    await prisma.document.update({
      where: { id: doc.id },
      data: {
        aiSummary: summary,
        suggestedFields: fields,
        aiAnalyzedAt: new Date(),
      },
    });

    // DONE
    return NextResponse.json({
      success: true,
      document: { ...doc, ocr: text, summary, fields },
    });
  } catch (err) {
    console.error("UPLOAD FAILED:", err);
    return NextResponse.json(
      { error: "Upload failed", details: String(err) },
      { status: 500 }
    );
  }
}
