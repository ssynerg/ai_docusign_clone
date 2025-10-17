
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { prisma } from "@/lib/db";
import { getFileDownloadUrl } from "@/lib/s3";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const document = await prisma.document.findUnique({
      where: { id: params.id },
      include: { signers: true }
    });

    if (!document) {
      return NextResponse.json({ error: "Document not found" }, { status: 404 });
    }

    // Check if user has access to this document
    const hasAccess = 
      document.senderId === session.user.id || // User is sender
      document.signers.some(signer => signer.userId === session.user.id || signer.email === session.user.email) || // User is signer
      session.user.role === 'ADMIN'; // User is admin

    if (!hasAccess) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    // Generate signed URL
    const downloadUrl = await getFileDownloadUrl(document.cloudStoragePath);

    return NextResponse.json({ downloadUrl });

  } catch (error) {
    console.error("Document download error:", error);
    return NextResponse.json(
      { error: "Failed to generate download URL" },
      { status: 500 }
    );
  }
}

