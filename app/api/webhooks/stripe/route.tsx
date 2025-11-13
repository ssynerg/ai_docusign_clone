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
import { stripe, STRIPE_PRICING } from "@/lib/stripe";
import { prisma } from "@/lib/prisma";
import Stripe from "stripe";
import {
	NotificationType,
	SubscriptionStatus,
	SubscriptionTier,
} from "@prisma/client";
import { sendEmail } from "@/lib/email";
import { createNotification } from "@/lib/notifications";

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
		// Handle different event types
		switch (event.type) {
			case "invoice.payment_succeeded": {
				const invoice = event.data.object as Stripe.Invoice; // Cast to any to access all invoice properties
				const invoiceData = invoice.lines.data[0];

				// Get the Stripe customer ID
				const customerId =
					typeof invoice.customer === "string"
						? invoice.customer
						: invoice.customer?.id;

				if (!customerId) {
					console.error("❌ No customer ID in invoice");
					break;
				}

				// Find the user by Stripe customer ID
				const user = await prisma.user.findUnique({
					where: { stripeCustomerId: customerId },
					include: { subscription: true },
				});

				if (!user) {
					console.error(
						"❌ User not found for customer:",
						customerId
					);
					break;
				}

				const productId = invoiceData.pricing?.price_details
					?.product as string;
				const priceId = invoiceData.pricing?.price_details
					?.price as string;
				const period = invoiceData.period;

				// Fetch full subscription details from Stripe
				const stripeProduct = await stripe.products.retrieve(productId);
				const stripePrice = await stripe.prices.retrieve(priceId);

				// Determine the tier based on the price ID by checking all pricing options
				let tier: "BASIC" | "PRO" = "BASIC";

				// Check against all pricing tiers and cycles
				for (const [tierName, cycles] of Object.entries(
					STRIPE_PRICING
				)) {
					if (Object.values(cycles).includes(stripePrice.id)) {
						tier = tierName as "BASIC" | "PRO";
						break;
					}
				}

				let latestActiveSubscription: Stripe.Subscription;
				// Keep only the most recently created active subscription; cancel older ones with proration
				try {
					const existingSubscriptions =
						await stripe.subscriptions.list({
							customer: customerId,
							status: "active",
							limit: 100,
						});

					if (existingSubscriptions.data.length > 0) {
						// Determine most recent by created timestamp
						latestActiveSubscription =
							existingSubscriptions.data[0];
						for (const sub of existingSubscriptions.data) {
							if (
								sub.created > latestActiveSubscription.created
							) {
								latestActiveSubscription = sub;
							}
						}

						for (const subscription of existingSubscriptions.data) {
							if (
								subscription.id === latestActiveSubscription.id
							) {
								continue;
							}

							await stripe.subscriptions.cancel(subscription.id, {
								prorate: true,
								invoice_now: true,
							});
						}

						// Reflect cancellations in DB
						await prisma.subscription.updateMany({
							where: {
								userId: user.id,
								status: "ACTIVE",
								NOT: {
									stripeSubscriptionId:
										latestActiveSubscription.id,
								},
							},
							data: {
								status: "CANCELLED",
								cancelAtPeriodEnd: true,
							},
						});

						// Update or create the subscription record
						const res = await prisma.subscription.upsert({
							where: { userId: user.id },
							update: {
								tier: tier as SubscriptionTier,
								status: "ACTIVE" as SubscriptionStatus,
								stripeSubscriptionId:
									latestActiveSubscription.id,
								stripePriceId: priceId,
								currentPeriodStart: new Date(
									period.start * 1000
								),
								currentPeriodEnd: new Date(period.end * 1000),
							},
							create: {
								userId: user.id,
								tier: tier as SubscriptionTier,
								status: "ACTIVE" as SubscriptionStatus,
								stripeSubscriptionId:
									latestActiveSubscription.id,
								stripePriceId: priceId,
								currentPeriodStart: new Date(
									period.start * 1000
								),
								currentPeriodEnd: new Date(period.end * 1000),
							},
						});
					}
				} catch (error) {
					console.error("Error reconciling subscriptions:", error);
				}

				// Update the user's subscription status in the database
				await prisma.user.update({
					where: { id: user.id },
					data: {
						tier: tier as SubscriptionTier,
						stripeCustomerId: customerId,
					},
				});

				// Notify the user via email and account notifications upon successful payment
				await sendEmail(
					user.email,
					"Subscription Successful to SynergySign",
					`
					<p>Thank you for subscribing to SynergySign! Your subscription is now active. You can start using your benefits right away. If you have any questions, feel free to reach out to our support team. We're excited to have you on board!</p>
					<h3>Your Subscription Details:</h3>
					<ul>
						<li><strong>Subscription Tier:</strong> ${tier}</li>
					</ul>
					<p>Thank you for choosing SynergySign!</p>
					<p>This is an automated email. If you have any questions, feel free to reach out to our support team.</p>
					`
				);
				await createNotification(
					user.email,
					"Subscription Successful",
					"Your subscription has been successfully processed.",
					NotificationType.OTHER,
					user.id
				);

				console.log(
					"✅ Subscription updated for user:",
					user.id + " to " + tier
				);
				break;
			}

			default:
				// console.warn(`Unhandled event type: ${event.type}`);
				break;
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
