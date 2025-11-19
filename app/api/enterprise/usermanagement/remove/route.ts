import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { createNotification } from '@/lib/notifications';
import { sendEmail } from '@/lib/email';
import { NotificationType } from '@prisma/client';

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

    // Reassign user's documents and templates to the enterprise administrator
    const adminId = enterprise.administratorId;
    await prisma.document.updateMany({
        where: { senderId: userId },
        data: { senderId: adminId ?? session.user.id },
    });

    await prisma.template.updateMany({
        where: { creatorId: userId },
        data: { creatorId: adminId ?? session.user.id },
    });

    // Create a new subscription for the user if they don't have one
    const currentSubscription = await prisma.subscription.findFirst({
        where: { userId: user.id },
    });

    if (!currentSubscription) {
        await prisma.subscription.create({
            data: {
                userId: user.id,
                status: 'INACTIVE',
                tier: 'FREE',
                currentPeriodStart: new Date(),
                currentPeriodEnd: new Date(), // Make it automatically expired
            },
        });
    }

    await prisma.user.update({
        where: { id: userId },
        data: {
            enterpriseId: null,
            pricingOverride: false,
        },
    });

    await prisma.enterpriseAccount.update({
        where: { id: enterprise.id },
        data: {
            currentUserCount: { decrement: 1 },
        },
    });

    await createNotification(
        user.email,
        "Removed from Enterprise",
        `You have been removed from the ${enterprise.name} enterprise account.`,
        NotificationType.OTHER,
    );

    await sendEmail(
        user.email,
        'You have been removed from your enterprise account',
        `Hello ${user.name || 'user'},<br><br>You have been removed from the ${enterprise.name} enterprise account. If you believe this is a mistake, please contact your enterprise administrator.<br><br>Best regards,<br>SynergySign Team`
    );

    return NextResponse.json({ message: 'User removed from enterprise' });
}