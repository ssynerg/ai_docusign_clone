
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { prisma } from "@/lib/db";
import { uploadFile } from "@/lib/s3";
import { getSubscriptionLimits, canPerformAction } from "@/lib/subscription-limits";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Get user with subscription
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      include: { subscription: true }
    });

    if (!user?.subscription) {
      return NextResponse.json({ error: "No subscription found" }, { status: 400 });
    }

    // Check subscription limits
    const limits = getSubscriptionLimits(user.subscription.tier);
    if (!canPerformAction(user.subscription.tier, user.documentsThisMonth, limits.documentsPerMonth)) {
      return NextResponse.json({ 
        error: "Document limit reached for your subscription tier" 
      }, { status: 403 });
    }

    const formData = await request.formData();
    const file = formData.get('file') as File;
    const title = formData.get('title') as string;
    const description = formData.get('description') as string || undefined;

    if (!file || !title) {
      return NextResponse.json({ error: "Missing file or title" }, { status: 400 });
    }

    // Validate file type
    const allowedTypes = ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'text/plain'];
    if (!allowedTypes.includes(file.type)) {
      return NextResponse.json({ 
        error: "Invalid file type. Only PDF, DOC, DOCX, and TXT files are allowed." 
      }, { status: 400 });
    }

    // Upload file to S3
    const buffer = Buffer.from(await file.arrayBuffer());
    const cloudStoragePath = await uploadFile(buffer, file.name);

    // Create document record
    const document = await prisma.document.create({
      data: {
        title,
        description,
        cloudStoragePath,
        originalFileName: file.name,
        fileType: file.type,
        fileSize: file.size,
        senderId: session.user.id,
        status: 'DRAFT'
      },
      include: {
        sender: true,
        signers: true,
        fields: true
      }
    });

    // Update user's document count
    await prisma.user.update({
      where: { id: session.user.id },
      data: { documentsThisMonth: { increment: 1 } }
    });

    // Create audit log
    await prisma.auditLog.create({
      data: {
        documentId: document.id,
        userId: session.user.id,
        action: 'DOCUMENT_CREATED',
        details: { title, originalFileName: file.name }
      }
    });

    return NextResponse.json({ document });

  } catch (error) {
    console.error("Document upload error:", error);
    return NextResponse.json(
      { error: "Failed to upload document" },
      { status: 500 }
    );
  }
}

