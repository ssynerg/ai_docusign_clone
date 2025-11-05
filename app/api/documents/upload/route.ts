import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getSubscriptionLimits, canPerformAction } from "@/lib/subscription-limits";
import { analyzeDocumentHeuristically } from "@/lib/heuristic/document-analyzer";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { verify } from "jsonwebtoken";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    // 1️⃣ Auth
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
          console.warn("⚠️ Invalid or expired JWT");
        }
      }
    }

    if (!userId)
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    // 2️⃣ User + subscription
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

   // 3️⃣ Limit check
    // const limits = getSubscriptionLimits(user.subscription.tier);
    // if (
    //   !canPerformAction(
    //     user.subscription.tier,
    //     user.documentsThisMonth,
    //     limits.documentsPerMonth
    //   )
    // ) {
    //   return NextResponse.json(
    //     { error: "Document limit reached for your tier." },
    //     { status: 403 }
    //   );
    // }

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

    if (file.name.includes("..") || file.name.includes("/")) {
      return NextResponse.json({ error: "Invalid file name" }, { status: 400 });
    }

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

    // 6️⃣ Save locally (skip S3 for now)
    const buffer = Buffer.from(await file.arrayBuffer());

    const localRoot =
      process.env.LOCAL_STORAGE_PATH || path.resolve(process.cwd(), "uploads");
    const localDir = path.join(localRoot, "documents");
    await fs.promises.mkdir(localDir, { recursive: true });

    // Secure, unique filename
    const sanitizedFileName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const uniqueId = crypto.randomBytes(6).toString("hex");
    const localFileName = `${Date.now()}-${uniqueId}-${sanitizedFileName}`;
    const localPath = path.join(localDir, localFileName);

    await fs.promises.writeFile(localPath, buffer);
    console.log(`✅ Local file saved: ${localPath}`);

    // Public API-accessible path
    const cloudStoragePath = path.join("api", "files", "documents", localFileName);
    console.log("📦 Stored cloudStoragePath:", cloudStoragePath);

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
        cloudProvider: "LOCAL",
      },
    });

    // 8️⃣ Heuristic analysis (Python worker)
    let analysis = { summary: null, fields: [] };
    try {
      analysis = await analyzeDocumentHeuristically(localPath);
      console.log("✅ PDF analysis complete");
    } catch (err) {
      console.error("❌ PDF Analyzer failed:", err);
    }

    await prisma.document.update({
      where: { id: document.id },
      data: {
        aiSummary: analysis.summary,
        suggestedFields: analysis.fields,
        aiAnalyzedAt: new Date(),
      },
    });

    // 9️⃣ Usage + audit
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

    // ✅ Clean JSON response
    return NextResponse.json({
      success: true,
      document: {
        ...document,
        cloudStoragePath,
        suggestedFields: analysis.fields,
      },
    });

  } catch (error) {
    console.error("❌ Upload error:", error);
    return NextResponse.json(
      { error: "Failed to upload document" },
      { status: 500 }
    );
  }
}
