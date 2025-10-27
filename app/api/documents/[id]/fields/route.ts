import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import * as fs from 'fs';
import * as path from 'path';
import Tesseract from 'tesseract.js';
import { getSummary } from '@/lib/ocr-utils'; // CPU summarizer helper

// ✅ Return all detected or manually added fields for a document
export async function GET(
  req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const fields = await prisma.documentField.findMany({
      where: { documentId: params.id },
    });
    return NextResponse.json({ fields });
  } catch (error) {
    console.error('Error fetching fields:', error);
    return NextResponse.json({ error: 'Failed to fetch fields' }, { status: 500 });
  }
}

// ✅ Run OCR + summarization + naive auto-field detection
export async function POST(
  req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const document = await prisma.document.findUnique({
      where: { id: params.id },
    });

    if (!document) {
      return NextResponse.json({ error: 'Document not found' }, { status: 404 });
    }

    // Resolve local file path (works for local uploads and hybrid S3)
    const filePath = document.cloudStoragePath.startsWith('/')
      ? document.cloudStoragePath
      : path.join(process.cwd(), 'uploads', path.basename(document.cloudStoragePath));

    if (!fs.existsSync(filePath)) {
      return NextResponse.json({ error: 'File not found on server' }, { status: 404 });
    }

    console.log('🔍 Running OCR on', filePath);
    const ocrResult = await Tesseract.recognize(filePath, 'eng', {
      logger: m => console.log(m),
    });

    const text = ocrResult.data.text || '';
    const summary = await getSummary(text);

    // ✅ Generate placeholder fields
    const suggestedFields = [
      {
        fieldType: 'SIGNATURE',
        label: 'Signature',
        assignedToId: null, // leave blank until sender assigns
        pageNumber: 1,
        x: 100,
        y: 600,
        width: 200,
        height: 40,
      },
      {
        fieldType: 'DATE',
        label: 'Date',
        assignedToId: null,
        pageNumber: 1,
        x: 350,
        y: 600,
        width: 100,
        height: 40,
      },
    ];

    // ✅ Save detected fields to DB (use assignedToId instead of assignedTo)
    const createdFields = await Promise.all(
      suggestedFields.map(f =>
        prisma.documentField.create({
          data: {
            documentId: params.id,
            assignedToId: f.assignedToId,
            fieldType: f.fieldType as any,
            label: f.label,
            pageNumber: f.pageNumber,
            x: f.x,
            y: f.y,
            width: f.width,
            height: f.height,
            value: null,
          },
        })
      )
    );

    // ✅ Store OCR summary on the document
    await prisma.document.update({
      where: { id: params.id },
      data: { summary },
    });

    return NextResponse.json({
      success: true,
      summary,
      createdFields,
    });
  } catch (error) {
    console.error('❌ Error during field detection:', error);
    return NextResponse.json(
      { error: 'Field detection failed' },
      { status: 500 }
    );
  }
}
