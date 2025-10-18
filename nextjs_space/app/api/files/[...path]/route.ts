
import { NextRequest, NextResponse } from "next/server";
import { getFileBuffer } from "@/lib/storage";
import * as path from 'path';

export const dynamic = "force-dynamic";

/**
 * Serve files from local storage
 * GET /api/files/documents/123456-filename.pdf
 */
export async function GET(
  request: NextRequest,
  { params }: { params: { path: string[] } }
) {
  try {
    const filePath = params.path.join('/');
    
    // Security: prevent directory traversal
    if (filePath.includes('..') || filePath.includes('~')) {
      return NextResponse.json({ error: "Invalid file path" }, { status: 400 });
    }

    // Get file buffer
    const buffer = await getFileBuffer(filePath);
    
    // Determine content type
    const ext = path.extname(filePath).toLowerCase();
    const contentTypes: Record<string, string> = {
      '.pdf': 'application/pdf',
      '.doc': 'application/msword',
      '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      '.txt': 'text/plain',
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg'
    };
    
    const contentType = contentTypes[ext] || 'application/octet-stream';

    // Return file
    return new NextResponse(buffer, {
      headers: {
        'Content-Type': contentType,
        'Content-Disposition': `inline; filename="${path.basename(filePath)}"`,
        'Cache-Control': 'private, max-age=3600'
      }
    });

  } catch (error) {
    console.error("File serve error:", error);
    return NextResponse.json(
      { error: "File not found" },
      { status: 404 }
    );
  }
}
