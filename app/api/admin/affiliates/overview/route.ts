
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET() {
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

    // Get all users with their referral stats
    const users = await prisma.user.findMany({
      include: {
        referrals: {
          include: {
            subscription: true,
          },
        },
      },
    });

    const affiliates = users.map((user) => {
      const totalReferrals = user.referrals.length;
      const activeReferrals = user.referrals.filter(
        (ref) =>
          ref.subscription?.status === "ACTIVE" &&
          ref.subscription?.tier !== "FREE"
      ).length;

      return {
        id: user.id,
        name: user.name || user.email,
        email: user.email,
        totalEarnings: user.totalEarnings,
        pendingEarnings: user.pendingEarnings,
        totalReferrals,
        activeReferrals,
      };
    });

    // Get users with pending payouts
    const pendingPayouts = affiliates
      .filter((a) => a.pendingEarnings > 0)
      .map((a) => ({
        userId: a.id,
        userName: a.name,
        userEmail: a.email,
        amount: a.pendingEarnings,
      }));

    return NextResponse.json({
      affiliates,
      pendingPayouts,
    });
  } catch (error) {
    console.error("Error fetching affiliate overview:", error);
    return NextResponse.json(
      { error: "Failed to fetch data" },
      { status: 500 }
    );
  }
}
