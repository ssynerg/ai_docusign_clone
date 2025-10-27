import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next"; // ✅ Correct import for App Router
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { uploadFile } from "@/lib/storage";
import { getSubscriptionLimits, canPerformAction } from "@/lib/subscription-limits";
import { verify } from "jsonwebtoken";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    // 1️⃣ Get session from NextAuth cookies
    const session = await getServerSession(authOptions);
    let userId: string | null = session?.user?.id || null;

    // Debugging (optional)
    console.log("Upload request - Session user:", session?.user?.email || "none");

    // 2️⃣ Fallback: Bearer JWT for API or mobile clients
    if (!userId) {
      const authHeader = request.headers.get("authorization");
      if (authHeader?.startsWith("Bearer ")) {
        try {
          const token = authHeader.split(" ")[1];
          const decoded: any = verify(token, process.env.NEXTAUTH_SECRET!);
          userId = decoded.userId || decoded.id || null;
          console.log("JWT fallback user:", userId);
        } catch (err) {
          console.warn("Invalid or expired JWT:", err);
        }
      }
    }

    // 3️⃣ Reject if unauthenticated
    if (!userId) {
      console.warn("❌ Unauthorized upload attempt — no valid session or JWT");
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // 4️⃣ Fetch user + subscription
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { subscription: true },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    if (!user.subscription) {
      return NextResponse.json(
        { error: "No subscription found. Please start a plan before uploading." },
        { status: 400 }
      );
    }

    // 5️⃣ Enforce subscription limits
    const limits = getSubscriptionLimits(user.subscription.tier);
    const allowed = canPerformAction(
      user.subscription.tier,
      user.documentsThisMonth,
      limits.documentsPerMonth
    );

    if (!allowed) {
      return NextResponse.json(
        {
          error:
            "Document limit reached for your subscription tier. Upgrade to continue uploading.",
        },
        { status: 403 }
      );
    }

    // 6️⃣ Parse multipart FormData
    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    const title = formData.get("title") as string | null;
    const description = (formData.get("description") as string) || undefined;

    if (!file || !title) {
      return NextResponse.json({ error: "Missing file or title" }, { status: 400 });
    }

    // 7️⃣ Validate file type
    const allowedTypes = [
      "application/pdf",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "text/plain",
    ];
    if (!allowedTypes.includes(file.type)) {
      return NextResponse.json(
        {
          error:
            "Invalid file type. Only PDF, DOC, DOCX, and TXT files are allowed.",
        },
        { status: 400 }
      );
    }

    // 8️⃣ Upload to storage (S3, local, etc.)
    const buffer = Buffer.from(await file.arrayBuffer());
    const cloudStoragePath = await uploadFile(buffer, file.name);

    // 9️⃣ Create document record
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
      include: {
        sender: true,
        signers: true,
        fields: true,
      },
    });

    // 🔟 Increment document counter
    await prisma.user.update({
      where: { id: userId },
      data: { documentsThisMonth: { increment: 1 } },
    });

    // 11️⃣ Audit log
    await prisma.auditLog.create({
      data: {
        documentId: document.id,
        userId,
        action: "DOCUMENT_CREATED",
        details: { title, originalFileName: file.name },
      },
    });

    // ✅ Return success
    return NextResponse.json({ document });
  } catch (error: any) {
    console.error("❌ Document upload error:", error);
    return NextResponse.json(
      { error: "Failed to upload document" },
      { status: 500 }
    );
  }
}
