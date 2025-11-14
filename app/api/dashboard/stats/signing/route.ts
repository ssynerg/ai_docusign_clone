import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = session.user.id;
    const userRole = session.user.role;

    if (userRole === 'SENDER' || userRole === 'ADMIN') {
      // Fetch stats for SENDER roles

      // Get all ids of documents created by this user and aggregate number of signers and their statuses
      const documents = await prisma.document.findMany({
        where: { senderId: userId },
        select: { id: true, title: true, createdAt: true, completedAt: true, deadline: true, status: true },
      });

      const documentIds = documents.map(doc => doc.id);

      // Separate query: Get documents with signers joined and aggregate their statuses
      const documentsWithSigners = await prisma.document.findMany({
        where: { senderId: userId },
        select: {
          id: true,
          status: true,
          signers: {
            select: {
              status: true,
            }
          }
        }
      });

      // Aggregate signer statuses from the joined query
      const signerStatusAggregation = documentsWithSigners.reduce((acc, doc) => {
        doc.signers.forEach(signer => {
          acc[doc.id] = acc[doc.id] || {};
          acc[doc.id][signer.status] = (acc[doc.id][signer.status] || 0) + 1;
          acc[doc.id]["total"] = (acc[doc.id]["total"] || 0) + 1;
        });
        return acc;
      }, {} as Record<string, Record<string, number>>);

      // Get all instances of document signers linked to these documents
      const documentSigners = await prisma.documentSigner.findMany({
        where: { documentId: { in: documentIds } },
        select: {
          status: true,
          documentId: true,
          email: true,
          name: true,
          signedAt: true,
          declinedAt: true,
          createdAt: true,
        }
      });

      // Aggregate stats
      const aggregatedStats = {
        totalDocuments: documentIds.length,
        pendingSignatures: documentSigners.filter(signer => signer.status === 'PENDING').length,
        completedDocuments: documentSigners.filter(signer => signer.status === 'COMPLETED').length,
        activeSigners: documentSigners.filter(signer => signer.status === 'PENDING').length,
      };

      return NextResponse.json({
        aggregatedStats,
        documentSigners,
        signerStatusAggregation,
        documents
      });
    }
} catch (error) {
    console.error("Error fetching dashboard stats:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}