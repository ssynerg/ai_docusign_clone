import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { stripe } from "@/lib/stripe";

const ENTERPRISE_INITIAL_PAYMENT_AMOUNT = 4999; // $49.99 in cents

export async function POST(request: NextRequest) {
	try {
		const { token, requestId } = await request.json();

		if (!token || !requestId) {
			return NextResponse.json(
				{ error: "Token and request ID are required" },
				{ status: 400 }
			);
		}

		// Validate the payment token
		const enterpriseRequest = await prisma.enterpriseRequests.findUnique({
			where: { id: requestId },
		});

		if (!enterpriseRequest) {
			return NextResponse.json(
				{ error: "Enterprise request not found" },
				{ status: 404 }
			);
		}

		if (enterpriseRequest.paymentToken !== token) {
			return NextResponse.json(
				{ error: "Invalid payment token" },
				{ status: 400 }
			);
		}

		if (
			enterpriseRequest.paymentTokenExpiresAt &&
			enterpriseRequest.paymentTokenExpiresAt < new Date()
		) {
			return NextResponse.json(
				{ error: "Payment link has expired" },
				{ status: 400 }
			);
		}

		// Get or create Stripe customer
		let stripeCustomerId = enterpriseRequest.stripeCustomerId;

		if (!stripeCustomerId) {
			// Create Stripe customer
			const customer = await stripe.customers.create({
				email: enterpriseRequest.contactEmail,
				name: enterpriseRequest.contactName,
				metadata: {
					requestId: enterpriseRequest.id,
					companyName: enterpriseRequest.companyName,
				},
			});

			stripeCustomerId = customer.id;

			// Update request with Stripe customer ID
			await prisma.enterpriseRequests.update({
				where: { id: requestId },
				data: { stripeCustomerId },
			});
		}

		// Create Stripe Checkout Session
		const baseUrl = process.env.NEXTAUTH_URL || "http://localhost:3000";
		const successUrl = `${baseUrl}/enterprise/payment/success?session_id={CHECKOUT_SESSION_ID}&requestId=${requestId}`;
		const cancelUrl = `${baseUrl}/enterprise/payment?token=${token}&requestId=${requestId}`;

		const session = await stripe.checkout.sessions.create({
			customer: stripeCustomerId,
			payment_method_types: ["card"],
			line_items: [
				{
					price_data: {
						currency: "usd",
						product_data: {
							name: "Enterprise Plan - Initial Payment",
							description: `Enterprise account activation for ${enterpriseRequest.companyName}`,
						},
						unit_amount: ENTERPRISE_INITIAL_PAYMENT_AMOUNT,
					},
					quantity: 1,
				},
			],
			mode: "payment",
			success_url: successUrl,
			cancel_url: cancelUrl,
			metadata: {
				requestId: requestId,
				type: "enterprise_initial_payment",
				companyName: enterpriseRequest.companyName,
			},
			// Stripe requires expires_at to be less than 24 hours from creation
			// Set to 23 hours to be safe
			expires_at: Math.floor(Date.now() / 1000) + (23 * 60 * 60),
		});

		return NextResponse.json({
			checkoutUrl: session.url,
			sessionId: session.id,
		});
	} catch (error: any) {
		console.error("Checkout creation error:", error);
		return NextResponse.json(
			{ error: error.message || "Failed to create checkout session" },
			{ status: 500 }
		);
	}
}

