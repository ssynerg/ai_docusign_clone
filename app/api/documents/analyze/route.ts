import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { verify } from "jsonwebtoken";

export const dynamic = "force-dynamic";

async function getOpenAIClient() {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error("OPENAI_API_KEY is not set");
  }
  const { default: OpenAI } = await import("openai");
  return new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
  });
}

// ✅ Safe dynamic import for pdf-parse (handles CJS / ESM mismatch cleanly)
async function getPdfParse() {
  const mod = await import("pdf-parse");
  return typeof mod === "function" ? mod : (mod as any).default ?? (mod as any);
}

export async function POST(request: NextRequest) {
  try {
    // 1️⃣ Authenticate user
    const session = await getServerSession(authOptions);
    let userId: string | null = session?.user?.id || null;

    if (!userId) {
      const authHeader = request.headers.get("authorization");
      if (authHeader?.startsWith("Bearer ")) {
        try {
          const token = authHeader.split(" ")[1];
          const decoded: any = verify(token, process.env.NEXTAUTH_SECRET!);
          userId = decoded.userId || decoded.id || null;
        } catch (err) {
          console.warn("Invalid JWT:", err);
        }
      }
    }

    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // 2️⃣ Parse form data
    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    const documentId = formData.get("documentId") as string | null;

    if (!file && !documentId) {
      return NextResponse.json(
        { error: "Provide either a file or a documentId." },
        { status: 400 }
      );
    }

    let text = "";

    // 3️⃣ Extract text from PDF or use metadata
    if (file) {
      const buffer = Buffer.from(await file.arrayBuffer());
      const pdfParse = await getPdfParse();
      const pdfData = await pdfParse(buffer);
      text = pdfData.text.slice(0, 12000);
    } else if (documentId) {
      const doc = await prisma.document.findUnique({ where: { id: documentId } });
      if (!doc) {
        return NextResponse.json(
          { error: "Document not found" },
          { status: 404 }
        );
      }
      text = `Analyze existing document metadata:
Title: ${doc.title}
Description: ${doc.description ?? ""}
`;
    }

    // 4️⃣ Build prompt for OpenAI
    const prompt = `
You are an AI document analyst.
Analyze the document below and provide a clear, structured summary.

Include:
- Title or Subject
- Summary of contents
- Key entities or signers
- Important dates or clauses
- Type of document (e.g., contract, invoice, NDA, policy)
- Recommended next actions if any

Document text:
${text}
`;

    // 5️⃣ Run analysis
    const openai = await getOpenAIClient();
    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      temperature: 0.2,
      messages: [
        { role: "system", content: "You are a precise, clear document analysis assistant." },
        { role: "user", content: prompt },
      ],
    });

    const result = completion.choices[0].message?.content?.trim() || "No content.";

    // 6️⃣ Save AI analysis results
    let updatedDoc = null;
    if (documentId) {
      updatedDoc = await prisma.document.update({
        where: { id: documentId },
        data: {
          aiFullAnalysis: result,
          aiSummary: result.slice(0, 500),
          aiAnalyzedAt: new Date(),
        },
      });
    }

    // ✅ Return response
    return NextResponse.json({
      success: true,
      message: "AI analysis complete",
      result,
      document: updatedDoc,
    });
  } catch (err) {
    console.error("AI analysis failed:", err);
    return NextResponse.json(
      { error: "Document analysis failed", details: String(err) },
      { status: 500 }
    );
  }
}
