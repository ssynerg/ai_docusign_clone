import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

/**
 * This endpoint should be called weekly (via a cron job)
 * to calculate affiliate earnings for all active referrals.
 */
export async function GET(request: Request) {
  try {
    // Verify authorization (cron or admin)
    const authHeader = request.headers.get("authorization");
    if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const now = new Date();
    const weekStart = getStartOfWeek(now);
    const weekEnd = getEndOfWeek(now);

    // Get all users who have active referrals with active paid subscriptions
    const usersWithReferrals = await prisma.user.findMany({
      where: {
        referrals: {
          some: {
            subscription: {
              status: "ACTIVE",
              tier: { not: "FREE" },
            },
          },
        },
      },
      include: {
        referrals: {
          where: {
            subscription: {
              status: "ACTIVE",
              tier: { not: "FREE" },
            },
          },
          include: { subscription: true },
        },
      },
    });

    let totalEarningsCreated = 0;
    let totalAmount = 0;

    for (const user of usersWithReferrals) {
      for (const referral of user.referrals) {
        // Check if earning already exists for this referral this week
        const existingEarning = await prisma.affiliateEarning.findUnique({
          where: {
            affiliateId_referredUserId_weekStart: {
              affiliateId: user.id,
              referredUserId: referral.id,
              weekStart,
            },
          },
        });

        if (!existingEarning) {
          // Create new earning ($2 per active referral per week)
          await prisma.affiliateEarning.create({
            data: {
              affiliateId: user.id,
              referredUserId: referral.id,
              amount: 2.0,
              weekStart,
              weekEnd,
              isPaid: false,
            },
          });

          // Update totals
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
      weekStart: weekStart.toISOString(),
      weekEnd: weekEnd.toISOString(),
    });
  } catch (error) {
    console.error("Error calculating affiliate earnings:", error);
    return NextResponse.json(
      { error: "Failed to calculate earnings" },
      { status: 500 }
    );
  }
}

/**
 * Manual trigger (admin override)
 */
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { adminSecret } = body;

    if (adminSecret !== process.env.ADMIN_SECRET) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Fake a cron request
    const fakeRequest = new Request(request.url, {
      headers: { authorization: `Bearer ${process.env.CRON_SECRET}` },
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

/**
 * Helpers
 */
function getStartOfWeek(date: Date) {
  const d = new Date(date);
  const day = d.getUTCDay();
  const diff = d.getUTCDate() - day + (day === 0 ? -6 : 1);
  const start = new Date(d.setUTCDate(diff));
  start.setUTCHours(0, 0, 0, 0);
  return start;
}

function getEndOfWeek(date: Date) {
  const start = getStartOfWeek(date);
  const end = new Date(start);
  end.setUTCDate(start.getUTCDate() + 6);
  end.setUTCHours(23, 59, 59, 999);
  return end;
}
