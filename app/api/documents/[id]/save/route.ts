import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const documentId = params.id;
    const body = await request.json();

    const { title, aiSummary, suggestedFields } = body;

    // Update document in DB
    const updatedDocument = await prisma.document.update({
      where: { id: documentId },
      data: {
        title,
        aiSummary,
        suggestedFields,
      },
    });

    console.log("Document updated:", updatedDocument.id);
    return NextResponse.json({ success: true, document: updatedDocument });
  } catch (error) {
    console.error("Error updating document:", error);
    return NextResponse.json(
      { success: false, error: "Failed to update document" },
      { status: 500 }
    );
  }
}
