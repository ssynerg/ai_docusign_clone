import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

// ✅ Update a single document field (e.g. assign signer, change label, etc.)
export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string; fieldId: string }>}
) {
  try {
    const body = await req.json();
    const { assignedTo, assignedToId, label, fieldType, required, x, y, width, height, value } = body;

    // Handle both assignedTo and assignedToId for compatibility
    const signerAssignment = assignedToId !== undefined ? assignedToId : assignedTo;

    const field = await prisma.documentField.update({
      where: { id: ((await context.params).fieldId) },
      data: {
        ...(signerAssignment !== undefined && { assignedToId: signerAssignment || null }),
        ...(label !== undefined && { label }),
        ...(fieldType !== undefined && { fieldType }),
        ...(required !== undefined && { required }),
        ...(x !== undefined && { x }),
        ...(y !== undefined && { y }),
        ...(width !== undefined && { width }),
        ...(height !== undefined && { height }),
        ...(value !== undefined && { value }),
      },
    });

    return NextResponse.json({ success: true, field });
  } catch (error) {
    console.error('Error updating field:', error);
    return NextResponse.json({ error: 'Failed to update field' }, { status: 500 });
  }
}

// ✅ Delete a specific field
export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string; fieldId: string }>}
) {
  try {
    await prisma.documentField.delete({
      where: { id: ((await context.params).fieldId) },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting field:', error);
    return NextResponse.json({ error: 'Failed to delete field' }, { status: 500 });
  }
}
