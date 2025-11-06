import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { deleteFile } from '@/lib/storage';

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
    try {
      const id = params?.id;
  
      if (!id) {
        return NextResponse.json({ error: 'Missing document id' }, { status: 400 });
      }

      const document = await prisma.document.findUnique({
        where: { id },
        select: { cloudStoragePath: true, cloudProvider: true },
      });

      if (!document) {
        return NextResponse.json({ error: 'Document not found' }, { status: 404 });
      }

      deleteFile(document.cloudStoragePath, document.cloudProvider);
  
      const updated = await prisma.document.delete({
        where: { id },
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