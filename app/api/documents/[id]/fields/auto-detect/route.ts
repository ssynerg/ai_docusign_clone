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
  context: { params: Promise<{ id: string }>}
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const documentId = ((await context.params).id);

    // Fetch document with signers
    const document = await prisma.document.findUnique({
      where: { id: documentId },
      include: {
        sender: true,
        signers: true, // Include signers for auto-assignment
      },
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

    // 🎯 Build party-to-signer mapping for auto-assignment
    const partyToSignerMap: Record<string, string> = {};
    for (const signer of document.signers) {
      const signerName = signer.name.toLowerCase();
      // Match "Employee", "Employer", etc. to signer names
      if (/employee|worker|staff/i.test(signerName)) {
        partyToSignerMap["Employee"] = signer.id;
      } else if (/employer|company|organization|business/i.test(signerName)) {
        partyToSignerMap["Employer"] = signer.id;
      }
      // You can add more mappings here (e.g., "Contractor", "Witness", etc.)
    }

    console.log(`🎯 Party-to-Signer mapping:`, partyToSignerMap);

    let fullText = "";
    const fieldsToCreate: Prisma.DocumentFieldCreateInput[] = [];

    // OCR each page & detect fields
    console.log(`📄 Processing ${images.length} pages...`);
    for (const { pageNumber, imagePath } of images) {
      try {
        const ocrBlocks = await runOcrOnImage(imagePath);
        const detectedFields = detectFieldsFromOcr(ocrBlocks);

        // Collect fields with page info and auto-assign to parties
        for (const field of detectedFields) {
          // 🎯 Auto-assign field to signer based on suggestedParty
          let assignedToId: string | null = null;
          if (field.suggestedParty && partyToSignerMap[field.suggestedParty]) {
            assignedToId = partyToSignerMap[field.suggestedParty];
            console.log(`✅ Auto-assigning "${field.label}" to ${field.suggestedParty} (${assignedToId})`);
          }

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
            options: {},
            // 🎯 AUTO-ASSIGN to party/signer
            ...(assignedToId && {
              document_signers: { connect: { id: assignedToId } }
            }),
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

    // Count auto-assigned fields
    const autoAssignedCount = fieldsToCreate.filter(f => f.document_signers).length;

    console.log(
      `✅ Auto-detected ${fieldsToCreate.length} fields across ${images.length} pages (${autoAssignedCount} auto-assigned to parties)`
    );

    return NextResponse.json({
      success: true,
      message: `Detected ${fieldsToCreate.length} fields and generated summary. ${autoAssignedCount} fields auto-assigned to parties.`,
      fieldsDetected: fieldsToCreate.length,
      fieldsAutoAssigned: autoAssignedCount,
      pagesProcessed: images.length,
      partyMappings: partyToSignerMap,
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
