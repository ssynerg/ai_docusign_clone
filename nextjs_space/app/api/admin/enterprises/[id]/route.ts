
import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions);

    if (!session || session.user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { isActive, customPricing, notes, contactEmail } = body;

    const enterprise = await prisma.enterprise.update({
      where: { id: params.id },
      data: {
        ...(isActive !== undefined && { isActive }),
        ...(customPricing !== undefined && { customPricing: parseFloat(customPricing) }),
        ...(notes !== undefined && { notes }),
        ...(contactEmail !== undefined && { contactEmail }),
      },
    });

    return NextResponse.json(enterprise);
  } catch (error) {
    console.error('Error updating enterprise:', error);
    return NextResponse.json(
      { error: 'Failed to update enterprise' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions);

    if (!session || session.user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Remove enterprise association from users
    await prisma.user.updateMany({
      where: { enterpriseId: params.id },
      data: { enterpriseId: null },
    });

    // Delete the enterprise
    await prisma.enterprise.delete({
      where: { id: params.id },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting enterprise:', error);
    return NextResponse.json(
      { error: 'Failed to delete enterprise' },
      { status: 500 }
    );
  }
}
