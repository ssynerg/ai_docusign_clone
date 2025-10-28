import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { uploadFile } from "@/lib/storage";
import { getSubscriptionLimits, canPerformAction } from "@/lib/subscription-limits";
import { verify } from "jsonwebtoken";
import { analyzeDocumentHeuristically } from "@/lib/heuristic/document-analyzer";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    // 1️⃣ Get session from NextAuth
    const session = await getServerSession(authOptions);
    let userId: string | null = session?.user?.id || null;

    if (!userId) {
      const authHeader = request.headers.get("authorization");
      if (authHeader?.startsWith("Bearer ")) {
        try {
          const token = authHeader.split(" ")[1];
          const decoded: any = verify(token, process.env.NEXTAUTH_SECRET!);
          userId = decoded.userId || decoded.id || null;
        } catch {
          console.warn("Invalid or expired JWT");
        }
      }
    }

    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // 2️⃣ Get user + subscription
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { subscription: true },
    });
    if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

    if (!user.subscription)
      return NextResponse.json(
        { error: "No active subscription found." },
        { status: 400 }
      );

    // 3️⃣ Check subscription limits
    const limits = getSubscriptionLimits(user.subscription.tier);
    if (
      !canPerformAction(
        user.subscription.tier,
        user.documentsThisMonth,
        limits.documentsPerMonth
      )
    ) {
      return NextResponse.json(
        { error: "Document limit reached for your tier." },
        { status: 403 }
      );
    }

    // 4️⃣ Parse FormData
    const formData = await request.formData();
    const file = formData.get("file") as File;
    const title = formData.get("title") as string;
    const description = (formData.get("description") as string) || undefined;

    if (!file || !title)
      return NextResponse.json(
        { error: "Missing required fields: file or title" },
        { status: 400 }
      );

    // 5️⃣ Validate file type
    const allowedTypes = [
      "application/pdf",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "text/plain",
    ];
    if (!allowedTypes.includes(file.type)) {
      return NextResponse.json(
        { error: "Only PDF, DOC, DOCX, or TXT files allowed." },
        { status: 400 }
      );
    }

    // 6️⃣ Upload to storage
    const buffer = Buffer.from(await file.arrayBuffer());
    const cloudStoragePath = await uploadFile(buffer, file.name);

    // 7️⃣ Create DB record
    const document = await prisma.document.create({
      data: {
        title,
        description,
        cloudStoragePath,
        originalFileName: file.name,
        fileType: file.type,
        fileSize: file.size,
        senderId: userId,
        status: "DRAFT",
      },
    });

    // 8️⃣ Heuristic analysis for immediate field detection
    const localPath = process.env.LOCAL_STORAGE_PATH
      ? `${process.env.LOCAL_STORAGE_PATH}/${file.name}`
      : `/tmp/${file.name}`;

    const analysis = await analyzeDocumentHeuristically(localPath);

    // Update with suggested fields and summary
    await prisma.document.update({
      where: { id: document.id },
      data: {
        aiSummary: analysis.summary,
        suggestedFields: analysis.fields,
        aiAnalyzedAt: new Date(),
      },
    });

    // 9️⃣ Increment usage + log audit
    await prisma.user.update({
      where: { id: userId },
      data: { documentsThisMonth: { increment: 1 } },
    });

    await prisma.auditLog.create({
      data: {
        documentId: document.id,
        userId,
        action: "DOCUMENT_CREATED",
        details: { title, originalFileName: file.name },
      },
    });

    // ✅ Return document with fields for immediate rendering
    return NextResponse.json({
      success: true,
      document: {
        ...document,
        suggestedFields: analysis.fields,
      },
    });
  } catch (error) {
    console.error("❌ Upload error:", error);
    return NextResponse.json({ error: "Failed to upload document" }, { status: 500 });
  }
}
