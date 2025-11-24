/**
 * OCR endpoint using OpenCV preprocessing for better accuracy
 * POST /api/documents/[id]/ocr
 */

import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { FieldType } from "@prisma/client";
import { runOCRWithOpenCV } from "@/lib/ocr-utils-opencv";
import path from "path";
import fs from "fs/promises";
import os from "os";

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

// Background OCR processing function
async function processOCRInBackground(
  documentId: string,
  pdfPath: string,
  userId: string
) {
  try {
    console.log(`📄 Background OCR processing started for ${documentId}`);

    // Run OCR with OpenCV preprocessing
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

    // Update document with summary
    await prisma.document.update({
      where: { id: documentId },
      data: {
        summary: result.text.slice(0, 500),
        aiDetectedAt: new Date(),
      },
    });

    // Create audit log
    await prisma.auditLog.create({
      data: {
        documentId,
        userId,
        action: "FIELD_ADDED",
        details: {
          source: "OCR_OPENCV",
          fieldsDetected: createdFields.length,
          pagesProcessed: result.pageCount,
        },
      },
    });

    console.log(`✅ Background OCR complete: ${createdFields.length} fields detected`);
  } catch (error: any) {
    console.error("❌ Background OCR error:", error);

    // Update document to indicate OCR failed
    await prisma.document.update({
      where: { id: documentId },
      data: {
        summary: `OCR processing failed: ${error.message}`,
      },
    });
  }
}

/**
 * GET /api/documents/[id]/ocr
 * Check OCR processing status
 */
export async function GET(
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
      include: {
        fields: true,
      },
    });

    if (!document) {
      return NextResponse.json({ error: "Document not found" }, { status: 404 });
    }

    const hasFields = document.fields.length > 0;
    const isProcessed = !!document.aiDetectedAt;

    return NextResponse.json({
      success: true,
      status: isProcessed ? "completed" : "processing",
      fieldsDetected: document.fields.length,
      aiDetectedAt: document.aiDetectedAt,
      hasFields,
    });
  } catch (error: any) {
    console.error("OCR status check error:", error);
    return NextResponse.json(
      { error: "Failed to check OCR status", details: error.message },
      { status: 500 }
    );
  }
}

/**
 * POST /api/documents/[id]/ocr
 * Start OpenCV-enhanced OCR on document (async)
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

    console.log(`🔍 Starting async OpenCV OCR for document ${documentId}...`);

    // Resolve PDF path
    const pdfPath = await resolvePdfPath(document.cloudStoragePath);

    // Start OCR processing in background (don't await)
    processOCRInBackground(documentId, pdfPath, user!.id).catch((err) => {
      console.error(`Background OCR failed for ${documentId}:`, err);
    });

    // Return immediately
    return NextResponse.json({
      success: true,
      status: "processing",
      message: "OCR processing started. This may take 30-60 seconds.",
      documentId,
    });
  } catch (error: any) {
    console.error("OCR initialization error:", error);
    return NextResponse.json(
      { error: "Failed to start OCR processing", details: error.message },
      { status: 500 }
    );
  }
}
