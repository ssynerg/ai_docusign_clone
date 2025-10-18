
import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';

export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user || session.user.role !== 'SYSTEM_ADMIN') {
      return NextResponse.json(
        { message: 'Unauthorized' },
        { status: 401 }
      );
    }

    const data = await request.json();

    const enterprise = await prisma.enterpriseAccount.update({
      where: { id: params.id },
      data: {
        name: data.name,
        domain: data.domain,
        contactName: data.contactName,
        contactEmail: data.contactEmail,
        contactPhone: data.contactPhone || null,
        userLimit: data.userLimit,
        contractStartDate: data.contractStartDate || null,
        contractEndDate: data.contractEndDate || null,
        notes: data.notes || null,
        customPricing: data.customPricing || null,
        isActive: data.isActive,
      },
    });

    return NextResponse.json(enterprise);
  } catch (error: any) {
    console.error('Error updating enterprise:', error);
    return NextResponse.json(
      { message: error.message || 'Failed to update enterprise' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user || session.user.role !== 'SYSTEM_ADMIN') {
      return NextResponse.json(
        { message: 'Unauthorized' },
        { status: 401 }
      );
    }

    await prisma.enterpriseAccount.delete({
      where: { id: params.id },
    });

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Error deleting enterprise:', error);
    return NextResponse.json(
      { message: error.message || 'Failed to delete enterprise' },
      { status: 500 }
    );
  }
}
