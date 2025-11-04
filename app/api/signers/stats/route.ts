import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";

export async function GET() {
	const session = await getServerSession(authOptions);
	const user = session?.user;

	if (!user?.id) {
		return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
	}
	try {
        BigInt.prototype.toJSON = function () {
            const int = Number.parseInt(this.toString());
            return int ?? this.toString();
        };
        // TODO: Add pagination support for large datasets
		// Get grouped signer statistics with user data when available
		const signerStats = await prisma.$queryRaw`
        WITH owned_documents AS (
        SELECT id
        FROM documents
        WHERE "senderId" = ${user.id}
        ), grouped_signers AS (
        SELECT 
        email,
        "userId",
        MIN(name) as users_name,
        COUNT(DISTINCT ds."documentId") as documents_count,
        COUNT(CASE WHEN status = 'PENDING' THEN 1 END) as pending_count,
        COUNT(CASE WHEN status = 'COMPLETED' THEN 1 END) as completed_count
        FROM document_signers ds
        INNER JOIN owned_documents od ON ds."documentId" = od.id
        GROUP BY email, "userId"
        )
        SELECT 
        gs.email,
        COALESCE(u.name, gs.users_name) as name,
        u."companyName" as "companyName",
        u.image,
        gs.documents_count as "documentsCount",
        gs.pending_count as "pendingCount",
        gs.completed_count as "completedCount"
        FROM grouped_signers gs
        LEFT JOIN users u ON gs."userId" = u.id
        ORDER BY gs.documents_count DESC;
        `;

		return NextResponse.json({ signers: signerStats });
	} catch (error: any) {
		console.error("Error fetching signer stats:", error);
		return NextResponse.json(
			{ error: "Failed to fetch signer statistics" },
			{ status: 500 }
		);
	}
}
