
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '10');
    const skip = (page - 1) * limit;

    let whereClause: any = {};

    if (session.user.role === 'ADMIN') {
      // Admin can see all documents
      if (status) whereClause.status = status;
    } else if (session.user.role === 'SENDER') {
      // Senders can see documents they sent
      whereClause.senderId = session.user.id;
      if (status) whereClause.status = status;
    } else {
      // Signers can see documents they need to sign
      whereClause = {
        signers: {
          some: {
            OR: [
              { userId: session.user.id },
              { email: session.user.email }
            ]
          }
        }
      };
      if (status) whereClause.status = status;
    }

    const documents = await prisma.document.findMany({
      where: whereClause,
      include: {
        sender: {
          select: { id: true, name: true, email: true }
        },
        signers: {
          select: { id: true, email: true, name: true, status: true }
        },
        _count: {
          select: { fields: true }
        }
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit
    });

    const total = await prisma.document.count({
      where: whereClause
    });

    return NextResponse.json({
      documents,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    });

  } catch (error) {
    console.error("Documents fetch error:", error);
    return NextResponse.json(
      { error: "Failed to fetch documents" },
      { status: 500 }
    );
  }
}

