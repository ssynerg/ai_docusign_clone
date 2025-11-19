import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';

export async function POST(request: NextRequest) {
    const session = await getServerSession(authOptions);

    if (!session || !session.user.id) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const enterprise = await prisma.enterpriseAccount.findFirst({
        where: {
            administratorId: session.user.id,
        },
    });

    if (!enterprise) {
        return NextResponse.json({ error: 'Enterprise account not found' }, { status: 404 });
    }

    const { userId } = await request.json();

    if (!userId) {
        return NextResponse.json({ error: 'User ID is required' }, { status: 400 });
    }

    const user = await prisma.user.findUnique({
        where: { id: userId },
    });

    if (!user || user.enterpriseId !== enterprise.id) {
        return NextResponse.json({ error: 'User not found in this enterprise' }, { status: 404 });
    }

    await prisma.user.update({
        where: { id: userId },
        data: {
            enterpriseId: null,
            pricingOverride: false,
            subscription: {
                disconnect: true,
            },
        },
    });

    await prisma.enterpriseAccount.update({
        where: { id: enterprise.id },
        data: {
            currentUserCount: { decrement: 1 },
        },
    });

    return NextResponse.json({ message: 'User removed from enterprise' });
}