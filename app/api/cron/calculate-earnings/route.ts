
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

// This endpoint should be called monthly (via a cron job) to calculate affiliate earnings
export async function GET(request: Request) {
  try {
    // Verify this is being called from a cron job or admin
    const authHeader = request.headers.get("authorization");
    if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const now = new Date();
    const currentMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    // Get all users who have active referrals
    const usersWithReferrals = await prisma.user.findMany({
      where: {
        referrals: {
          some: {
            subscription: {
              status: "ACTIVE",
              tier: {
                not: "FREE",
              },
            },
          },
        },
      },
      include: {
        referrals: {
          where: {
            subscription: {
              status: "ACTIVE",
              tier: {
                not: "FREE",
              },
            },
          },
          include: {
            subscription: true,
          },
        },
      },
    });

    let totalEarningsCreated = 0;
    let totalAmount = 0;

    for (const user of usersWithReferrals) {
      for (const referral of user.referrals) {
        // Check if we already created an earning for this referral this month
        const existingEarning = await prisma.affiliateEarning.findUnique({
          where: {
            affiliateId_referredUserId_month: {
              affiliateId: user.id,
              referredUserId: referral.id,
              month: currentMonth,
            },
          },
        });

        if (!existingEarning) {
          // Create earning record ($2 per referral per month)
          await prisma.affiliateEarning.create({
            data: {
              affiliateId: user.id,
              referredUserId: referral.id,
              amount: 2.0,
              month: currentMonth,
              isPaid: false,
            },
          });

          // Update user's pending and total earnings
          await prisma.user.update({
            where: { id: user.id },
            data: {
              pendingEarnings: { increment: 2.0 },
              totalEarnings: { increment: 2.0 },
            },
          });

          totalEarningsCreated++;
          totalAmount += 2.0;
        }
      }
    }

    return NextResponse.json({
      success: true,
      message: `Created ${totalEarningsCreated} earnings totaling $${totalAmount.toFixed(2)}`,
      month: currentMonth.toISOString(),
    });
  } catch (error) {
    console.error("Error calculating earnings:", error);
    return NextResponse.json(
      { error: "Failed to calculate earnings" },
      { status: 500 }
    );
  }
}

// Allow manual triggering by admins
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { adminSecret } = body;

    if (adminSecret !== process.env.ADMIN_SECRET) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Call the GET handler with a fake request that has the correct auth
    const fakeRequest = new Request(request.url, {
      headers: {
        authorization: `Bearer ${process.env.CRON_SECRET}`,
      },
    });

    return GET(fakeRequest);
  } catch (error) {
    console.error("Error in manual calculation:", error);
    return NextResponse.json(
      { error: "Failed to calculate earnings" },
      { status: 500 }
    );
  }
}
