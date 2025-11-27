import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET(request: NextRequest) {
	try {
		const searchParams = request.nextUrl.searchParams;
		const token = searchParams.get("token");
		const requestId = searchParams.get("requestId");

		if (!token || !requestId) {
			return NextResponse.json(
				{ valid: false, message: "Token and request ID are required" },
				{ status: 400 }
			);
		}

		const enterpriseRequest = await prisma.enterpriseRequests.findUnique({
			where: { id: requestId },
		});

		if (!enterpriseRequest) {
			return NextResponse.json(
				{ valid: false, message: "Enterprise request not found" },
				{ status: 404 }
			);
		}

		// Check if token matches
		if (enterpriseRequest.paymentToken !== token) {
			return NextResponse.json(
				{ valid: false, message: "Invalid payment token" },
				{ status: 400 }
			);
		}

		// Check if token has expired
		if (
			enterpriseRequest.paymentTokenExpiresAt &&
			enterpriseRequest.paymentTokenExpiresAt < new Date()
		) {
			return NextResponse.json(
				{ valid: false, message: "Payment link has expired" },
				{ status: 400 }
			);
		}

		// Check if request is already activated
		if (enterpriseRequest.status === "ACTIVATED") {
			return NextResponse.json(
				{ valid: false, message: "This request has already been activated" },
				{ status: 400 }
			);
		}

		// Return payment data
		return NextResponse.json({
			valid: true,
			requestId: enterpriseRequest.id,
			companyName: enterpriseRequest.companyName,
			contactName: enterpriseRequest.contactName,
			teamSize: enterpriseRequest.teamSize,
			amount: 49.99, // Initial payment amount
		});
	} catch (error) {
		console.error("Payment validation error:", error);
		return NextResponse.json(
			{ valid: false, message: "An error occurred while validating the payment link" },
			{ status: 500 }
		);
	}
}

