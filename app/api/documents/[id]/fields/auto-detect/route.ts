// app/api/documents/[id]/fields/auto-detect/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { FieldType, Prisma } from "@prisma/client";
import {
  convertPdfToImages,
  runOcrOnImage,
  detectFieldsFromOcr,
  summarizeText,
} from "@/lib/ocr-utils";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const documentId = params.id;

    // Fetch document
    const document = await prisma.document.findUnique({
      where: { id: documentId },
      include: { sender: true },
    });

    if (!document) {
      return NextResponse.json({ error: "Document not found" }, { status: 404 });
    }

    // Ensure only sender or admin can auto-detect
    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      select: { id: true, role: true },
    });

    if (document.senderId !== user?.id && user?.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // Convert PDF → images
    console.log(`🔍 Converting PDF to images for document ${documentId}...`);
    let images;
    try {
      images = await convertPdfToImages(document.cloudStoragePath);
    } catch (error) {
      console.error("PDF conversion failed:", error);
      return NextResponse.json(
        { error: "Failed to process PDF file" },
        { status: 500 }
      );
    }

    if (!images || images.length === 0) {
      return NextResponse.json(
        { error: "No pages extracted from PDF" },
        { status: 400 }
      );
    }

    let fullText = "";
    const fieldsToCreate: Prisma.DocumentFieldCreateInput[] = [];

    // OCR each page & detect fields
    console.log(`📄 Processing ${images.length} pages...`);
    for (const { pageNumber, imagePath } of images) {
      try {
        const ocrBlocks = await runOcrOnImage(imagePath);
        const detectedFields = detectFieldsFromOcr(ocrBlocks);

        // Collect fields with page info
        for (const field of detectedFields) {
          fieldsToCreate.push({
            document: { connect: { id: document.id } },
            fieldType: field.fieldType as FieldType,
            label: field.label,
            required: field.required ?? true,
            pageNumber,
            x: field.x,
            y: field.y,
            width: field.width,
            height: field.height,
            value: null,
            options: {}, // ✅ add default empty JSON if schema requires it
          });
        }

        // Accumulate text for summary
        fullText += ocrBlocks.map((b: any) => b.text).join(" ") + "\n";
      } catch (pageError) {
        console.error(`Error processing page ${pageNumber}:`, pageError);
        // Continue with other pages
      }
    }

    // Delete existing auto-detected fields (unassigned ones)
    await prisma.documentField.deleteMany({
      where: {
        documentId,
        assignedToId: null, // ✅ Fixed from assignedTo: ""
      },
    });

    // Generate summary
    console.log(`📝 Generating summary...`);
    let summary = "";
    try {
      summary = await summarizeText(fullText.trim(), 600);
    } catch (summaryError) {
      console.error("Summary generation failed:", summaryError);
      summary = fullText.substring(0, 500) + "...";
    }

    // Create fields and update document in transaction
    const operations: Prisma.PrismaPromise<any>[] = [];

    // Add document update with summary
    operations.push(
      prisma.document.update({
        where: { id: documentId },
        data: { summary },
      })
    );

    // Add field creation operations
    for (const fieldData of fieldsToCreate) {
      operations.push(prisma.documentField.create({ data: fieldData }));
    }

    await prisma.$transaction(operations);

    // Create audit log
    await prisma.auditLog.create({
      data: {
        documentId,
        userId: user!.id,
        action: "FIELDS_AUTO_DETECTED" as any, // ✅ Cast if not in enum
        details: {
          fieldsDetected: fieldsToCreate.length,
          pagesProcessed: images.length,
        },
      },
    });

    console.log(
      `✅ Auto-detected ${fieldsToCreate.length} fields across ${images.length} pages`
    );

    return NextResponse.json({
      success: true,
      message: `Detected ${fieldsToCreate.length} fields and generated summary.`,
      fieldsDetected: fieldsToCreate.length,
      pagesProcessed: images.length,
      summary,
    });
  } catch (error) {
    console.error("Auto-detect failed:", error);
    return NextResponse.json(
      {
        error: "Failed to auto-detect fields",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
