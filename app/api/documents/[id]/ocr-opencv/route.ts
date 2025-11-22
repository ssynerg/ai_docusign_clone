/**
 * Alternative OCR endpoint using OpenCV preprocessing
 * This is a separate endpoint so it doesn't interfere with the main build
 */

import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { FieldType } from "@prisma/client";
import { execFile } from "child_process";
import { promisify } from "util";
import path from "path";
import fs from "fs/promises";
import os from "os";

const exec = promisify(execFile);

export const dynamic = "force-dynamic";

// Helper to resolve PDF path
async function resolvePdfPath(cloudStoragePath: string): Promise<string> {
  if (path.isAbsolute(cloudStoragePath)) {
    return cloudStoragePath;
  }

  const cwd = process.cwd();
  const homeDir = os.homedir();

  const candidates = [
    path.join(cwd, "uploads", "documents", path.basename(cloudStoragePath)),
    path.join(cwd, "documents", path.basename(cloudStoragePath)),
    path.join(homeDir, "ai_docusign_clone", "uploads", "documents", path.basename(cloudStoragePath)),
  ];

  for (const p of candidates) {
    try {
      await fs.access(p);
      return p;
    } catch {}
  }

  throw new Error(`PDF not found`);
}

/**
 * POST /api/documents/[id]/ocr-opencv
 * Run OpenCV-enhanced OCR (alternative endpoint)
 */
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id: documentId } = await context.params;

    const document = await prisma.document.findUnique({
      where: { id: documentId },
    });

    if (!document) {
      return NextResponse.json({ error: "Document not found" }, { status: 404 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      select: { id: true, role: true },
    });

    if (document.senderId !== user?.id && user?.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    console.log(`🔍 Starting OpenCV-enhanced OCR for document ${documentId}...`);

    // Dynamically import the OpenCV utilities (avoids webpack bundling issues)
    const { runOCRWithOpenCV } = await import("@/lib/ocr-utils-opencv");

    const pdfPath = await resolvePdfPath(document.cloudStoragePath);
    const result = await runOCRWithOpenCV(pdfPath);

    // Delete existing fields
    await prisma.documentField.deleteMany({
      where: { documentId },
    });

    // Create new fields
    const createdFields = [];
    for (const field of result.fields) {
      const created = await prisma.documentField.create({
        data: {
          documentId,
          fieldType: field.fieldType as FieldType,
          label: field.label,
          required: field.fieldType === "SIGNATURE" || field.fieldType === "INITIALS",
          pageNumber: field.pageNumber || 1,
          x: field.x,
          y: field.y,
          width: field.width,
          height: field.height,
          value: null,
          assignedToId: null,
        },
      });
      createdFields.push(created);
    }

    await prisma.document.update({
      where: { id: documentId },
      data: {
        summary: result.text.slice(0, 500),
      },
    });

    console.log(`✅ OpenCV OCR complete: ${createdFields.length} fields detected`);

    return NextResponse.json({
      success: true,
      method: "opencv",
      fieldsDetected: createdFields.length,
      pageCount: result.pageCount,
      avgConfidence: result.fields.reduce((sum, f) => sum + f.confidence, 0) / result.fields.length,
      fields: createdFields,
    });
  } catch (error: any) {
    console.error("OpenCV OCR error:", error);
    return NextResponse.json(
      { error: "OCR processing failed", details: error.message },
      { status: 500 }
    );
  }
}
