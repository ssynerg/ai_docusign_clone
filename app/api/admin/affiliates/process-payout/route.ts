
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { PayoutStatus } from "@prisma/client";

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const currentUser = await prisma.user.findUnique({
      where: { email: session.user.email },
    });

    if (currentUser?.role !== "SYSTEM_ADMIN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();
    const { userId, amount, paymentMethod, transactionId, notes } = body;

    // Get all unpaid earnings for this user
    const unpaidEarnings = await prisma.affiliateEarning.findMany({
      where: {
        affiliateId: userId,
        isPaid: false,
      },
    });

    // Create payout record
    const payout = await prisma.affiliatePayout.create({
      data: {
        userId,
        amount,
        status: PayoutStatus.COMPLETED,
        paymentMethod,
        transactionId,
        notes,
        processedAt: new Date(),
      },
    });

    // Mark all unpaid earnings as paid and link to payout
    await prisma.affiliateEarning.updateMany({
      where: {
        affiliateId: userId,
        isPaid: false,
      },
      data: {
        isPaid: true,
        payoutId: payout.id,
      },
    });

    // Update user's earnings
    await prisma.user.update({
      where: { id: userId },
      data: {
        pendingEarnings: 0,
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error processing payout:", error);
    return NextResponse.json(
      { error: "Failed to process payout" },
      { status: 500 }
    );
  }
}
