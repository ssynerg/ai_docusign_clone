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

// ✅ Safe dynamic import shim for pdf-parse under ESM + Next.js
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
          console.warn("Invalid or expired JWT:", err);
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

    // 3️⃣ Extract text
    let text = "";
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
      text = `Analyze and detect signature or input fields from existing document metadata:
Title: ${doc.title}
Description: ${doc.description ?? ""}
`;
    }

    // 4️⃣ Use OpenAI to heuristically detect fields
    const prompt = `
You are a document layout AI assistant.
Your task: Identify all fields a user might need to sign or fill out.

Return JSON with the following structure:
[
  { "label": "Signature", "type": "signature", "page": 1, "x": 120, "y": 720, "width": 200, "height": 40 },
  { "label": "Date", "type": "date", "page": 1, "x": 350, "y": 720, "width": 120, "height": 30 }
]

Rules:
- Use plain JSON (no markdown)
- Infer approximate layout positions based on order in text
- Include fields like signature, initials, printed name, date, email, etc.

Document text:
${text}
`;

    const openai = await getOpenAIClient();
    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      temperature: 0.1,
      messages: [
        { role: "system", content: "You are a precise field-detection assistant for documents." },
        { role: "user", content: prompt },
      ],
    });

    const raw = completion.choices[0].message?.content?.trim() || "[]";

    // 5️⃣ Parse JSON safely
    let fields = [];
    try {
      fields = JSON.parse(raw);
    } catch {
      console.warn("AI returned non-JSON response:", raw);
      fields = [];
    }

    // 6️⃣ Store results in DB (optional)
    let documentUpdate = null;
    if (documentId) {
      documentUpdate = await prisma.document.update({
        where: { id: documentId },
        data: {
          suggestedFields: fields,
          aiDetectedAt: new Date(),
        },
      });
    }

    // ✅ Done
    return NextResponse.json({
      success: true,
      fields,
      document: documentUpdate,
    });
  } catch (err) {
    console.error("Field detection failed:", err);
    return NextResponse.json(
      { error: "Field detection failed", details: String(err) },
      { status: 500 }
    );
  }
}
