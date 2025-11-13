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

      // Get all ids of documents created by this user
      const documentIds = await prisma.document.findMany({
        where: { senderId: userId },
        select: { id: true },
      }).then(docs => docs.map(doc => doc.id));

      // Get all instances of document signers linked to these documents
      const documentSigners = await prisma.documentSigner.findMany({
        where: { documentId: { in: documentIds } },
        select: { status: true }
      });

      // Aggregate stats
      
      
      return NextResponse.json({
      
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