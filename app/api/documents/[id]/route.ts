import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";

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
      include: {
        sender: { select: { id: true, name: true, email: true } },
        signers: {
          include: {
            user: { select: { id: true, name: true, email: true } },
          },
        },
        fields: true,
        template: true,
      },
    });

    if (!document) {
      return NextResponse.json({ error: "Document not found" }, { status: 404 });
    }

    // ✅ NO ADMIN OVERRIDE — strict ownership enforcement
    const hasAccess =
      document.senderId === session.user.id ||
      document.signers.some(
        (signer: any) =>
          signer.userId === session.user.id ||
          signer.email === session.user.email
      );

    if (!hasAccess) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    // 🧾 Create audit log entry
    await prisma.auditLog.create({
      data: {
        documentId: document.id,
        userId: session.user.id,
        action: "DOCUMENT_VIEWED",
        details: { viewedBy: session.user.email },
      },
    });

    return NextResponse.json({ document });
  } catch (error) {
    console.error("Document fetch error:", error);
    return NextResponse.json(
      { error: "Failed to fetch document" },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { title, description, status, deadline, signingOrder } = body;

    const document = await prisma.document.findUnique({
      where: { id: params.id },
      include: { sender: true },
    });

    if (!document) {
      return NextResponse.json({ error: "Document not found" }, { status: 404 });
    }

    // ✅ Restrict edits to sender only
    if (document.senderId !== session.user.id) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    const updatedDocument = await prisma.document.update({
      where: { id: params.id },
      data: {
        ...(title && { title }),
        ...(description !== undefined && { description }),
        ...(status && { status }),
        ...(deadline && { deadline: new Date(deadline) }),
        ...(signingOrder && { signingOrder }),
      },
      include: {
        sender: true,
        signers: true,
        fields: true,
      },
    });

    // 🧾 Audit edit
    await prisma.auditLog.create({
      data: {
        documentId: document.id,
        userId: session.user.id,
        action: "DOCUMENT_UPDATED",
        details: { updatedBy: session.user.email },
      },
    });

    return NextResponse.json({ document: updatedDocument });
  } catch (error) {
    console.error("Document update error:", error);
    return NextResponse.json(
      { error: "Failed to update document" },
      { status: 500 }
    );
  }
}
