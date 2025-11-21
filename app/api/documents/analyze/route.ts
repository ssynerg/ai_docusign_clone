import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { verify } from "jsonwebtoken";

export const dynamic = "force-dynamic";

async function getPdfParse() {
  const mod = await import("pdf-parse");
  return typeof mod === "function" ? mod : mod.default ?? mod;
}

async function runOllama(prompt: string) {
  const url = process.env.OLLAMA_API_URL || "http://localhost:11434";

  const response = await fetch(`${url}/api/generate`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(process.env.OLLAMA_API_KEY
        ? { Authorization: `Bearer ${process.env.OLLAMA_API_KEY}` }
        : {}),
    },
    body: JSON.stringify({
      model: "llama3.1",   // change to your desired model
      prompt,
      stream: false,
    }),
  });

  if (!response.ok) {
    throw new Error(`Ollama error: ${await response.text()}`);
  }

  const data = await response.json();
  return data.response || "";
}

export async function POST(request: NextRequest) {
  try {
    let userId: string | null = null;

    // 1️⃣ Session auth
    const session = await getServerSession(authOptions);
    userId = session?.user?.id ?? null;

    // 2️⃣ Bearer token auth fallback
    if (!userId) {
      const header = request.headers.get("authorization");
      if (header?.startsWith("Bearer ")) {
        try {
          const token = header.split(" ")[1];
          const decoded: any = verify(token, process.env.NEXTAUTH_SECRET!);
          userId = decoded.userId || decoded.id || null;
        } catch {}
      }
    }

    if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    // 3️⃣ Parse inputs
    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    const documentId = formData.get("documentId") as string | null;

    if (!file && !documentId)
      return NextResponse.json({ error: "Provide file or documentId" }, { status: 400 });

    let text = "";

    if (file) {
      const buffer = Buffer.from(await file.arrayBuffer());
      const pdfParse = await getPdfParse();
      const pdfData = await pdfParse(buffer);
      text = pdfData.text.slice(0, 12000);
    } else if (documentId) {
      const doc = await prisma.document.findUnique({ where: { id: documentId } });
      if (!doc)
        return NextResponse.json({ error: "Document not found" }, { status: 404 });

      text = `Title: ${doc.title}\nDescription: ${doc.description ?? ""}`;
    }

    // 4️⃣ Build prompt
    const prompt = `
Analyze the following document.
Return:
- Title or Subject
- Summary
- Key entities/signers
- Important dates/clauses
- Document type
- Recommended next actions

Document text:
${text}
`;

    // 5️⃣ Call Ollama
    const result = await runOllama(`
System: You are a precise, clear document analysis assistant.
User: ${prompt}
`);

    // 6️⃣ Save result (if docId provided)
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

    return NextResponse.json({
      success: true,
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
