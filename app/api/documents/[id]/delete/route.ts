import { NextRequest } from 'next/server';

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
    // Delete document
    return new Response('Delete endpoint not implemented', { status: 200 });
}