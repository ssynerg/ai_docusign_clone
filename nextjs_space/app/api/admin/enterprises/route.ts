
import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions);

    if (!session || session.user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { name, domain, contactEmail, customPricing, notes } = body;

    // Check if domain already exists
    const existing = await prisma.enterprise.findUnique({
      where: { domain },
    });

    if (existing) {
      return NextResponse.json(
        { error: 'An enterprise with this domain already exists' },
        { status: 400 }
      );
    }

    const enterprise = await prisma.enterprise.create({
      data: {
        name,
        domain,
        contactEmail,
        customPricing: customPricing ? parseFloat(customPricing) : null,
        notes,
      },
    });

    return NextResponse.json(enterprise);
  } catch (error) {
    console.error('Error creating enterprise:', error);
    return NextResponse.json(
      { error: 'Failed to create enterprise' },
      { status: 500 }
    );
  }
}

export async function GET(request: Request) {
  try {
    const session = await getServerSession(authOptions);

    if (!session || session.user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const enterprises = await prisma.enterprise.findMany({
      include: {
        _count: {
          select: { users: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json(enterprises);
  } catch (error) {
    console.error('Error fetching enterprises:', error);
    return NextResponse.json(
      { error: 'Failed to fetch enterprises' },
      { status: 500 }
    );
  }
}
