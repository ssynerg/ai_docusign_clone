import { NextResponse } from 'next/server';
import { prisma as db } from '@/lib/db';
import Stripe from 'stripe';

// Helper function to get Stripe instance
function getStripeClient() {
  if (!process.env.STRIPE_SECRET_KEY) {
    throw new Error('STRIPE_SECRET_KEY not configured');
  }
  return new Stripe(process.env.STRIPE_SECRET_KEY, {
    apiVersion: '2025-09-30.clover', // ✅ latest strict version
  });
}

// Helper function to get week boundaries
function getWeekBoundaries(date: Date) {
  const weekStart = new Date(date);
  weekStart.setDate(date.getDate() - date.getDay()); // Start of week (Sunday)
  weekStart.setHours(0, 0, 0, 0);

  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekStart.getDate() + 6); // End of week (Saturday)
  weekEnd.setHours(23, 59, 59, 999);

  return { weekStart, weekEnd };
}

// This endpoint runs automatically via cron job every Monday
export async function POST(req: Request) {
  try {
    // Verify cron secret
    const authHeader = req.headers.get('authorization');
    if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const lastWeek = new Date();
    lastWeek.setDate(lastWeek.getDate() - 7);
    const { weekStart, weekEnd } = getWeekBoundaries(lastWeek);

    console.log(`Processing payouts for week: ${weekStart.toISOString()} → ${weekEnd.toISOString()}`);

    // Step 1: Get affiliates with active referrals
    const affiliates = await db.user.findMany({
      where: {
        referrals: {
          some: {
            subscription: {
              status: 'ACTIVE',
              tier: { not: 'FREE' },
            },
          },
        },
      },
      include: {
        referrals: {
          where: {
            subscription: {
              status: 'ACTIVE',
              tier: { not: 'FREE' },
            },
          },
          include: { subscription: true },
        },
      },
    });

    let totalPayoutsProcessed = 0;
    let totalAmount = 0;

    // Step 2: Process each affiliate
    for (const affiliate of affiliates) {
      const earningsAmount = affiliate.referrals.length * 2; // $2 per active referral per week
      if (earningsAmount === 0) continue;

      // Create earnings records
      const earningRecords = await Promise.all(
        affiliate.referrals.map((referral: any) =>
          db.affiliateEarning.create({
            data: {
              affiliateId: affiliate.id, // ✅ FIXED
              referredUserId: referral.id,
              amount: 2,
              weekStart,
              weekEnd,
              isPaid: false,
            },
          })
        )
      );

      // Create payout record
      const payout = await db.affiliatePayout.create({
        data: {
          userId: affiliate.id,
          amount: earningsAmount,
          weekStart,
          weekEnd,
          status: 'PROCESSING',
          payoutMethod: affiliate.payoutMethod || 'stripe',
        },
      });

      // Stripe processing
      let payoutSuccess = false;
      let transactionId: string | null = null;
      let failureReason: string | null = null;

      try {
        if (!affiliate.stripeAccountId && !affiliate.payoutEmail) {
          failureReason = 'No payment information configured';
          throw new Error(failureReason);
        }

        if (affiliate.payoutMethod === 'stripe' && affiliate.stripeAccountId) {
          const stripe = getStripeClient();
          const transfer = await stripe.transfers.create({
            amount: Math.round(earningsAmount * 100), // cents
            currency: 'usd',
            destination: affiliate.stripeAccountId,
            description: `SynergySign affiliate payout (${weekStart.toLocaleDateString()} → ${weekEnd.toLocaleDateString()})`,
          });
          transactionId = transfer.id;
          payoutSuccess = true;
        } else {
          failureReason = 'Manual payout required for non-Stripe methods';
          throw new Error(failureReason);
        }

        // Update payout → COMPLETED
        await db.affiliatePayout.update({
          where: { id: payout.id },
          data: {
            status: 'COMPLETED',
            transactionId,
            processedAt: new Date(),
          },
        });

        // Mark earnings paid
        await db.affiliateEarning.updateMany({
          where: {
            id: { in: earningRecords.map(e => e.id) },
          },
          data: {
            isPaid: true,
            payoutId: payout.id,
          },
        });

        // Increment total earnings
        await db.user.update({
          where: { id: affiliate.id },
          data: {
            totalEarnings: { increment: earningsAmount },
          },
        });

        totalPayoutsProcessed++;
        totalAmount += earningsAmount;

        console.log(`✓ Processed payout for ${affiliate.email}: $${earningsAmount}`);
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        await db.affiliatePayout.update({
          where: { id: payout.id },
          data: {
            status: 'FAILED',
            failureReason: failureReason || errorMessage,
          },
        });
        console.error(`✗ Failed payout for ${affiliate.email}: ${errorMessage}`);
      }
    }

    return NextResponse.json({
      success: true,
      message: `Processed ${totalPayoutsProcessed} payouts totaling $${totalAmount}`,
      totalPayoutsProcessed,
      totalAmount,
      weekStart,
      weekEnd,
    });
  } catch (error: any) {
    console.error('Error in weekly payout processing:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// Manual test endpoint
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const secret = searchParams.get('secret');
  if (secret !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  return POST(req);
}
