import { NextRequest, NextResponse } from "next/server";
import { getFileBuffer } from "@/lib/storage";
import * as path from "path";

export const dynamic = "force-dynamic";

/**
 * 📄 File Server Endpoint
 * Handles:
 *   GET /api/files/documents/<filename>
 *   GET /api/files/templates/<filename>
 *
 * Supports:
 *   - Local + Hybrid + S3 storage via getFileBuffer()
 *   - PDF.js range + inline rendering
 *   - CORS for embedded viewers
 */
export async function GET(
  request: NextRequest,
  { params }: { params: { path: string[] } }
) {
  try {
    if (!params?.path?.length) {
      return NextResponse.json({ error: "Missing file path" }, { status: 400 });
    }

    const filePath = params.path.join("/");
    console.log("📁 Requested file path:", filePath);

    // 🧱 Security: block directory traversal
    if (filePath.includes("..") || filePath.includes("~") || filePath.startsWith("/")) {
      console.error("⚠️ Path traversal attempt:", filePath);
      return NextResponse.json({ error: "Invalid file path" }, { status: 400 });
    }

    // 🧩 Normalize path (default to documents/)
    let resolvedPath = filePath;
    if (
      !filePath.startsWith("documents/") &&
      !filePath.startsWith("templates/")
    ) {
      resolvedPath = `documents/${filePath}`;
    }

    console.log("📂 Resolved storage path:", resolvedPath);

    // 🧠 Retrieve file buffer
    const buffer = await getFileBuffer(resolvedPath);
    if (!buffer || buffer.byteLength === 0) {
      console.error("❌ Empty or invalid buffer for:", resolvedPath);
      return NextResponse.json({ error: "File not found or empty" }, { status: 404 });
    }

    // 🧾 Detect MIME type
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

    console.log(`✅ Serving ${resolvedPath} (${contentType}, ${buffer.byteLength} bytes)`);

    // ✅ Return file for inline viewing (supports PDF.js)
    return new NextResponse(buffer, {
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `inline; filename="${path.basename(resolvedPath)}"`,
        "Cache-Control": "private, max-age=3600",
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, OPTIONS",
        "Access-Control-Allow-Headers": "Range, Content-Type, Authorization",
        "Accept-Ranges": "bytes",
        "Cross-Origin-Resource-Policy": "cross-origin",
        "Content-Length": buffer.byteLength.toString(),
      },
    });
  } catch (error) {
    console.error("❌ File serve error:", error);
    return NextResponse.json(
      {
        error: "File not found",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 404 }
    );
  }
}

/**
 * ✅ Handle CORS preflight requests
 */
export async function OPTIONS() {
  return new NextResponse(null, {
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Range, Content-Type, Authorization",
      "Access-Control-Max-Age": "86400",
    },
  });
}
