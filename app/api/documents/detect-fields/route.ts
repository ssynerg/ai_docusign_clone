import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { verify } from "jsonwebtoken";

export const dynamic = "force-dynamic";

// pdf-parse safe loader
async function getPdfParse() {
  const mod = await import("pdf-parse");
  return typeof mod === "function" ? mod : mod.default ?? mod;
}

// 🔥 OLLAMA CLIENT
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
      model: "llama3.1",   // 🔥 change to your preferred model
      prompt,
      stream: false,
    }),
  });

  if (!response.ok) {
    throw new Error(`Ollama error: ${await response.text()}`);
  }

  const data = await response.json();
  return data.response?.trim() ?? "";
}

export async function POST(request: NextRequest) {
  try {
    //
    // 1️⃣ AUTHENTICATION (unchanged)
    //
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
          console.warn("Invalid or expired JWT:", err);
        }
      }
    }

    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    //
    // 2️⃣ Parse input
    //
    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    const documentId = formData.get("documentId") as string | null;

    if (!file && !documentId) {
      return NextResponse.json(
        { error: "Provide either a file or a documentId." },
        { status: 400 }
      );
    }

    //
    // 3️⃣ Extract text (same logic)
    //
    let text = "";

    if (file) {
      const buffer = Buffer.from(await file.arrayBuffer());
      const pdfParse = await getPdfParse();
      const pdfData = await pdfParse(buffer);
      text = pdfData.text.slice(0, 12000);
    } else if (documentId) {
      const doc = await prisma.document.findUnique({
        where: { id: documentId },
      });
      if (!doc) {
        return NextResponse.json(
          { error: "Document not found" },
          { status: 404 }
        );
      }

      text = `Document metadata:
Title: ${doc.title}
Description: ${doc.description ?? ""}
Content preview unavailable (stored metadata only).`;
    }

    //
    // 4️⃣ Build field detection prompt for OLLAMA
    //
    const prompt = `
You are an AI trained in document structure analysis.
Identify all fields a user may need to fill out in a PDF (signature, date, initials, printed name, email, checkboxes).

Return ONLY VALID JSON:
[
  {
    "label": "Signature",
    "type": "signature",
    "page": 1,
    "x": 120,
    "y": 720,
    "width": 200,
    "height": 40
  }
]

Rules:
- Return plain JSON ONLY.
- No markdown.
- No extra text.
- If positions are unknown, estimate based on order in text.
- Detect things like: signature, printed name, date, initials, address, email, phone.

Document text:
${text}
`;

    //
    // 5️⃣ OLLAMA — generate JSON
    //
    const raw = await runOllama(prompt);

    let fields = [];
    try {
      fields = JSON.parse(raw);
    } catch (err) {
      console.warn("Ollama returned non-JSON:", raw);
      fields = [];
    }

    //
    // 6️⃣ Save to DB
    //
    let updatedDoc = null;
    if (documentId) {
      updatedDoc = await prisma.document.update({
        where: { id: documentId },
        data: {
          suggestedFields: fields,
          aiDetectedAt: new Date(),
        },
      });
    }

    //
    // 7️⃣ RETURN
    //
    return NextResponse.json({
      success: true,
      fields,
      document: updatedDoc,
    });
  } catch (err) {
    console.error("Field detection failed:", err);
    return NextResponse.json(
      {
        error: "Field detection failed",
        details: err instanceof Error ? err.message : String(err),
      },
      { status: 500 }
    );
  }
}
