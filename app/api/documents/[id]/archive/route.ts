import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const id = params?.id;

    if (!id) {
      return NextResponse.json({ error: 'Missing document id' }, { status: 400 });
    }

    const updated = await prisma.document.update({
      where: { id },
      data: { archived: true },
    });

    return NextResponse.json({ document: updated }, { status: 200 });
  } catch (error: any) {
    // Prisma throws P2025 when a record to update is not found
    if (error?.code === 'P2025') {
      return NextResponse.json({ error: 'Document not found' }, { status: 404 });
    }

    console.error('Failed to archive document:', error);
    return NextResponse.json({ error: 'Failed to archive document' }, { status: 500 });
  }
}