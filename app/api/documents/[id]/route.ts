import { NextRequest, NextResponse } from "next/server";
import { getFileBuffer } from "@/lib/storage";
import * as path from "path";

export const dynamic = "force-dynamic";

/**
 * Serve files from local/hybrid storage
 * Example: GET /api/files/1761655843592-SynergyTech_EmploymentAgreement_MichaelUtz.pdf
 */
export async function GET(
  request: NextRequest,
  { params }: { params: { path: string[] } }
) {
  try {
    const filePath = params.path.join("/");
    
    console.log("📁 Requested file path:", filePath);

    // 🧱 Security: prevent path traversal
    if (filePath.includes("..") || filePath.includes("~")) {
      console.error("⚠️ Path traversal attempt:", filePath);
      return NextResponse.json({ error: "Invalid file path" }, { status: 400 });
    }

    // 🧩 Resolve to the documents directory if no prefix provided
    let resolvedPath = filePath;
    if (
      !filePath.startsWith("documents/") &&
      !filePath.startsWith("templates/")
    ) {
      resolvedPath = `documents/${filePath}`;
    }

    console.log("📂 Resolved path:", resolvedPath);

    // 🧠 Retrieve file buffer from local or hybrid storage
    const buffer = await getFileBuffer(resolvedPath);
    
    // Ensure buffer is valid
    if (!buffer || buffer.byteLength === 0) {
      console.error("❌ Empty or invalid buffer");
      return NextResponse.json({ error: "File is empty" }, { status: 404 });
    }

    console.log("✅ Buffer size:", buffer.byteLength, "bytes");

    // 🧾 Determine MIME type
    const ext = path.extname(resolvedPath).toLowerCase();
    const contentTypes: Record<string, string> = {
      ".pdf": "application/pdf",
      ".doc": "application/msword",
      ".docx":
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      ".txt": "text/plain",
      ".png": "image/png",
      ".jpg": "image/jpeg",
      ".jpeg": "image/jpeg",
    };
    const contentType = contentTypes[ext] || "application/octet-stream";

    // ✅ Return file inline (for PDF renderers)
    return new NextResponse(buffer, {
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `inline; filename="${path.basename(resolvedPath)}"`,
        "Cache-Control": "private, max-age=3600",
        // Add CORS headers if needed
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET",
        "Accept-Ranges": "bytes", // Important for PDF range requests
        "Content-Length": buffer.byteLength.toString(),
      },
    });
  } catch (error) {
    console.error("❌ File serve error:", error);
    return NextResponse.json(
      { 
        error: "File not found",
        details: error instanceof Error ? error.message : "Unknown error"
      }, 
      { status: 404 }
    );
  }
}
