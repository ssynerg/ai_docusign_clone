import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session || session.user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { name, domain, contactName, contactEmail, customPricing, notes } = body; // ✅ added contactName

    // Check if domain already exists
    const existing = await prisma.enterpriseAccount.findUnique({
      where: { domain },
    });

    if (existing) {
      return NextResponse.json(
        { error: 'An enterprise with this domain already exists' },
        { status: 400 }
      );
    }

    const enterprise = await prisma.enterpriseAccount.create({
      data: {
        name,
        domain,
        contactName: contactName || "N/A", // ✅ corrected spelling
        contactEmail,
        customPricing: customPricing ? String(customPricing) : null, // ✅ matches schema type
        notes,
        currentUserCount: 1,
      },
    });

    // Make default admin the contact for the enterprise
    const contactUser = await prisma.user.findFirst({
      where: { email: contactEmail },
    })

    if (!contactUser) {
      throw new Error('Contact user not found');
    }

    await prisma.subscription.upsert({
      where: { userId: contactUser.id },
      create: {
        userId: contactUser.id,
        enterprise: { connect: { id: enterprise.id } },
        tier: 'ENTERPRISE',
        status: 'ACTIVE',
        currentPeriodStart: new Date(),
        currentPeriodEnd: new Date(new Date().setFullYear(new Date().getFullYear() + 1)),
      },
      update: {
        enterprise: { connect: { id: enterprise.id } },
        tier: 'ENTERPRISE',
        status: 'ACTIVE',
        currentPeriodStart: new Date(),
        currentPeriodEnd: new Date(new Date().setFullYear(new Date().getFullYear() + 1)),
      }
    });

    await prisma.enterpriseAccount.update({
      where: { id: enterprise.id },
      data: {
        users: { connect: { id: contactUser.id } },
        administratorId: contactUser.id,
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

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session || session.user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const enterprises = await prisma.enterpriseAccount.findMany({
      include: {
        _count: { select: { users: true } },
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
