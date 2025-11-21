import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { stripe } from '@/lib/stripe';

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session || session.user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { 
      name, 
      domain, 
      contactName, 
      contactEmail, 
      customPricing, 
      notes,
      requestId, // Optional: Link to an enterprise request
      stripeCustomerId, // Optional: Use existing Stripe customer
      priceId, // Required: Stripe price ID for the subscription
      licenses, // Number of licenses/seats
    } = body;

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

    // Get or validate the contact user
    const contactUser = await prisma.user.findFirst({
      where: { email: contactEmail },
    });

    if (!contactUser) {
      return NextResponse.json(
        { error: 'Contact user not found. User must have an account before creating enterprise.' },
        { status: 400 }
      );
    }

    let finalStripeCustomerId = stripeCustomerId;
    let stripeSubscriptionId: string | undefined;

    // If we have a requestId, get the Stripe customer from the request
    if (requestId && !stripeCustomerId) {
      const enterpriseRequest = await prisma.enterpriseRequests.findUnique({
        where: { id: requestId },
      });

      if (enterpriseRequest?.stripeCustomerId) {
        finalStripeCustomerId = enterpriseRequest.stripeCustomerId;
      }
    }

    // Create Stripe subscription if we have customer and price
    if (finalStripeCustomerId && priceId) {
      try {
        const subscription = await stripe.subscriptions.create({
          customer: finalStripeCustomerId,
          items: [
            {
              price: priceId,
              quantity: licenses || 1,
            },
          ],
          metadata: {
            userId: contactUser.id,
            enterpriseName: name,
            domain: domain,
            licenses: licenses?.toString() || "1",
          },
          // Don't charge immediately - will be billed at period end
          proration_behavior: "none",
        });

        stripeSubscriptionId = subscription.id;
      } catch (stripeError: any) {
        console.error("Stripe subscription creation failed:", stripeError);
        return NextResponse.json(
          { error: `Failed to create Stripe subscription: ${stripeError.message}` },
          { status: 400 }
        );
      }
    }

    // Create the enterprise account
    const enterprise = await prisma.enterpriseAccount.create({
      data: {
        name,
        domain,
        contactName: contactName || "N/A",
        contactEmail,
        customPricing: customPricing ? String(customPricing) : null,
        notes,
        currentUserCount: 1,
        userLimit: licenses || 25,
        contractStartDate: new Date(),
        contractEndDate: new Date(new Date().setFullYear(new Date().getFullYear() + 1)),
      },
    });

    // Create or update subscription record
    await prisma.subscription.upsert({
      where: { userId: contactUser.id },
      create: {
        userId: contactUser.id,
        enterprise: { connect: { id: enterprise.id } },
        tier: 'ENTERPRISE',
        status: 'ACTIVE',
        stripeSubscriptionId: stripeSubscriptionId || null,
        currentPeriodStart: new Date(),
        currentPeriodEnd: new Date(new Date().setFullYear(new Date().getFullYear() + 1)),
      },
      update: {
        enterprise: { connect: { id: enterprise.id } },
        tier: 'ENTERPRISE',
        status: 'ACTIVE',
        stripeSubscriptionId: stripeSubscriptionId || null,
        currentPeriodStart: new Date(),
        currentPeriodEnd: new Date(new Date().setFullYear(new Date().getFullYear() + 1)),
      }
    });

    // Link the enterprise account to the subscription
    const subscription = await prisma.subscription.findUnique({
      where: { userId: contactUser.id },
    });

    if (subscription) {
      await prisma.enterpriseAccount.update({
        where: { id: enterprise.id },
        data: {
          subscriptionId: subscription.id,
          users: { connect: { id: contactUser.id } },
          administratorId: contactUser.id,
        },
      });
    }

    // Update the contact user's Stripe customer ID if we have one
    if (finalStripeCustomerId && !contactUser.stripeAccountId) {
      await prisma.user.update({
        where: { id: contactUser.id },
        data: { stripeAccountId: finalStripeCustomerId },
      });
    }

    // Update enterprise request status if linked
    if (requestId) {
      await prisma.enterpriseRequests.update({
        where: { id: requestId },
        data: { status: 'ACTIVATED' },
      });
    }

    return NextResponse.json({
      ...enterprise,
      stripeSubscriptionId,
      message: stripeSubscriptionId 
        ? 'Enterprise created with active Stripe subscription'
        : 'Enterprise created (manual billing)',
    });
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
