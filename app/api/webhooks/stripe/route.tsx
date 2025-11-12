/**
 * Stripe Webhook Handler
 *
 * Processes Stripe webhook events to keep subscription status in sync
 * Critical for handling:
 * - checkout.session.completed - Initial subscription creation
 * - customer.subscription.updated - Plan changes, renewals
 * - customer.subscription.deleted - Cancellations
 * - invoice.payment_succeeded - Successful recurring payments
 * - invoice.payment_failed - Failed payments
 */
import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { stripe } from "@/lib/stripe";
import { prisma } from "@/lib/prisma";
import Stripe from "stripe";

// Disable body parsing, need raw body for webhook signature verification
export const runtime = "nodejs";

export async function POST(req: Request) {
	const body = await req.text();
	const signature = headers().get("stripe-signature");

	if (!signature) {
		console.error("❌ No signature in request headers");
		return NextResponse.json(
			{ error: "No signature provided" },
			{ status: 400 }
		);
	}

	let event: Stripe.Event;

	try {
		// Verify webhook signature
		event = stripe.webhooks.constructEvent(
			body,
			signature,
			process.env.STRIPE_WEBHOOK_SECRET!
		);
	} catch (err) {
		console.error("❌ Webhook signature verification failed:", err);
		return NextResponse.json(
			{ error: "Invalid signature" },
			{ status: 400 }
		);
	}

	try {
		// Helper to resolve our internal userId from Stripe metadata or customerId
		const resolveUserId = async (
			customerId?: string | null,
			metaUserId?: string | null
		): Promise<string | null> => {
			if (metaUserId) return metaUserId;
			if (customerId) {
				const user = await prisma.user.findUnique({
					where: { stripeCustomerId: customerId },
					select: { id: true },
				});
				return user?.id ?? null;
			}
			return null;
		};

    console.log(`🔔 Received event: ${event.type}`);
		// Handle different event types
		switch (event.type) {
			case "invoice_payment.paid":
				try {
					const invoice = event.data.object;
					const invoiceDetails = await stripe.invoices.retrieve(
						invoice.id
					);
					const customerEmail = invoiceDetails.customer_email;
					const user = await prisma.user.findUnique({
						where: { email: customerEmail || undefined },
						select: { id: true },
					});
					const userId = user?.id;
					if (!userId) {
						console.error("No userId in invoice metadata");
						break;
					}

					const subscription = await stripe.subscriptions.list({
						customer: invoiceDetails.customer as string,
						status: "active",
						limit: 1,
					});

					if (subscription.data.length === 0) {
						console.error(
							"No active subscription found for customer:",
							invoiceDetails.customer
						);
						break;
					}

					const sub = subscription.data[0].items.data[0];

					// Determine tier from price ID
					const priceId = sub.price.id;
					let tier: "BASIC" | "PRO" = "BASIC";
					if (priceId === process.env.STRIPE_PRO_PRICE_ID)
						tier = "PRO";
					if (priceId === process.env.STRIPE_BASIC_PRICE_ID)
						tier = "BASIC";

					// Update or create subscription in database
					await prisma.subscription.upsert({
						where: { userId },
						update: {
							tier,
							status: "ACTIVE",
							stripeSubscriptionId: sub.id,
							stripePriceId: priceId,
							currentPeriodStart: new Date(
								sub.current_period_start * 1000
							),
							currentPeriodEnd: new Date(
								sub.current_period_end * 1000
							),
							cancelAtPeriodEnd: false,
						},
						create: {
							userId,
							tier,
							status: "ACTIVE",
							stripeSubscriptionId: sub.id,
							stripePriceId: priceId,
							currentPeriodStart: new Date(
								sub.current_period_start * 1000
							),
							currentPeriodEnd: new Date(
								sub.current_period_end * 1000
							),
							cancelAtPeriodEnd: false,
						},
					});

					console.log(
						`✅ Subscription created/updated for user ${userId}`
					);
				} catch (error) {
					console.error(
						"Error processing invoice.payment.paid:",
						error
					);
				}
				break;
			// case "customer.subscription.updated":
			//   const subscription = event.data.object as any;

			//   // Find user by subscription ID
			//   const existingSubscription = await prisma.subscription.findUnique({
			//     where: { stripeSubscriptionId: subscription.id },
			//   });

			//   if (!existingSubscription) {
			//     console.error("Subscription not found:", subscription.id);
			//     break;
			//   }

			//   // Determine tier from price ID
			//   const priceId = subscription.items.data[0]?.price.id;
			//   let tier: "BASIC" | "PRO" = existingSubscription.tier as "BASIC" | "PRO";

			//   if (priceId === process.env.STRIPE_PRO_PRICE_ID) {
			//     tier = "PRO";
			//   } else if (priceId === process.env.STRIPE_BASIC_PRICE_ID) {
			//     tier = "BASIC";
			//   }

			//   // Map Stripe status to our status
			//   let status: "ACTIVE" | "INACTIVE" | "CANCELLED" = "ACTIVE";
			//   if (subscription.status === "canceled" || subscription.status === "incomplete_expired") {
			//     status = "CANCELLED";
			//   } else if (subscription.status === "past_due" || subscription.status === "unpaid") {
			//     status = "INACTIVE";
			//   }

			//   await prisma.subscription.update({
			//     where: { stripeSubscriptionId: subscription.id },
			//     data: {
			//       tier,
			//       status,
			//       stripePriceId: priceId,
			//       currentPeriodStart: new Date(subscription.current_period_start * 1000),
			//       currentPeriodEnd: new Date(subscription.current_period_end * 1000),
			//       cancelAtPeriodEnd: subscription.cancel_at_period_end || false,
			//     },
			//   });

			//   console.log(`Subscription updated: ${subscription.id}`);
			//   break;
			// case "customer.subscription.deleted": {
			//   const subscription = event.data.object as any;

			//   await prisma.subscription.updateMany({
			//     where: { stripeSubscriptionId: subscription.id },
			//     data: {
			//       status: "CANCELLED",
			//       cancelAtPeriodEnd: false,
			//     },
			//   });

			//   console.log(`Subscription cancelled: ${subscription.id}`);
			//   break;
			// }

			// case "invoice.payment_succeeded": {
			//   const invoice = event.data.object as any;

			//   if (invoice.subscription) {
			//     // Payment successful, ensure subscription is active
			//     await prisma.subscription.updateMany({
			//       where: { stripeSubscriptionId: invoice.subscription as string },
			//       data: {
			//         status: "ACTIVE",
			//       },
			//     });

			//     console.log(`Payment succeeded for subscription: ${invoice.subscription}`);
			//   }
			//   break;
			// }

			// case "invoice.payment_failed": {
			//   const invoice = event.data.object as any;

			//   if (invoice.subscription) {
			//     // Payment failed, mark subscription as inactive
			//     await prisma.subscription.updateMany({
			//       where: { stripeSubscriptionId: invoice.subscription as string },
			//       data: {
			//         status: "INACTIVE",
			//       },
			//     });

			//     console.log(`Payment failed for subscription: ${invoice.subscription}`);
			//     // TODO: Send notification to user about failed payment
			//   }
			//   break;
			// }
			default:
				console.warn(`Unhandled event type: ${event.type}`);
		}

		return NextResponse.json({ received: true });
	} catch (error) {
		console.error("Error processing webhook:", error);
		return NextResponse.json(
			{ error: "Webhook processing failed" },
			{ status: 500 }
		);
	}
}
