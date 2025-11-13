/**
 * Secure endpoint to create a Stripe Checkout Session for subscription upgrades
 * 
 * Security measures:
 * - User authentication required
 * - No card data handled by our server (PCI compliance)
 * - Uses Stripe Checkout for secure payment processing
 * - Creates or retrieves Stripe customer
 * - Returns checkout session URL for redirect
 */

//TODO LIST
//X Refresh session after successful checkout to reflect new subscription status
//X Remove previous plan subscription if upgrading (Refund prorated amount if applicable)
//Add multiple price tiers in Stripe and handle accordingly
//X Email receipt and confirmation with account notifications after successful payment
//Block downgrade to lower tier if user is on higher tier

import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createCheckoutSession, createOrGetCustomer, getPriceId, BillingCycle, SubscriptionTier, stripe } from "@/lib/stripe";

export async function POST(req: Request) {
  try {
    // 1. Authenticate the user
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }
    
    const { plan, billingCycle } = await req.json();
        
    // 2. Validate plan parameter
    if (!plan || (plan !== "basic" && plan !== "pro")) {
      return NextResponse.json(
        { error: "Invalid plan. Must be 'basic' or 'pro'" },
        { status: 400 }
      );
    }
    
    // 2a. Validate billing cycle parameter
    if (billingCycle && !["monthly", "quarterly", "annual"].includes(billingCycle)) {
      return NextResponse.json(
        { error: "Invalid billing cycle. Must be 'monthly', 'quarterly', or 'annual'" },
        { status: 400 }
      );
    }
    
    // 3. Get user from database
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: {
        id: true,
        email: true,
        name: true,
        stripeCustomerId: true,
      },
    });
    
    if (!user || !user.email) {
      return NextResponse.json(
        { error: "User not found" },
        { status: 404 }
      );
    }
    
    // 4. Create or get Stripe customer
    let customerId = user.stripeCustomerId;
    
    if (!customerId) {
      const customer = await createOrGetCustomer(
        user.email,
        user.name || user.email,
        user.id
      );
      customerId = customer.id;

      // Update user with Stripe customer ID
      await prisma.user.update({
        where: { id: user.id },
        data: { stripeCustomerId: customerId },
      });
    }

    // 5. Get the correct price ID based on tier and billing cycle
    const tier = plan.toUpperCase() as SubscriptionTier;
    const priceId = getPriceId(tier, billingCycle as BillingCycle);

    // 6. Create Stripe Checkout Session
    const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
    const checkoutSession = await createCheckoutSession(
      customerId,
      priceId,
      user.id,
      `${baseUrl}/dashboard/billing/upgrade/success?session_id={CHECKOUT_SESSION_ID}`,
      `${baseUrl}/dashboard/billing/upgrade/cancel`
    );

    // Update the user's subscription status in the database upon successful checkout
    if (!session) {
      throw new Error("Failed to create Stripe Checkout session");
    }    
    
    // 8. Return the checkout URL to frontend
    return NextResponse.json({
      success: true,
      checkoutUrl: checkoutSession.url,
      sessionId: checkoutSession.id,
    });

  } catch (error) {
    console.error("Error creating checkout session:", error);
    return NextResponse.json(
      { error: "Failed to create checkout session" },
      { status: 500 }
    );
  }
}