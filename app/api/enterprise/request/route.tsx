import { NextRequest, NextResponse } from "next/server";
// API endpoint for enterprise contact requests
// Handles POST requests to submit contact information

import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { NotificationType } from "@prisma/client";
import { createNotification } from "@/lib/notifications";
import { sendEmail } from "@/lib/email";
import { getServerSession } from "next-auth";


export async function POST(request: Request) {
	try {
		const session = await getServerSession(authOptions);
		let userId: string | null = session?.user?.id || null;

		if (!userId) {
			return new Response(JSON.stringify({ error: "Unauthorized" }), {
				status: 401,
			});
		}

		const userEmail = session?.user?.email || null;

		if (!userEmail) {
			return new Response(
				JSON.stringify({ error: "User email not found in session" }),
				{ status: 400 }
			);
		}

		const { companyName, contactName, email, teamSizeRange, message } =
			await request.json();

		const entReq = await prisma.enterpriseRequests.create({
			data: {
				companyName: companyName,
				contactName: contactName,
				contactEmail: email,
				teamSize: teamSizeRange,
				message: message,
				submitter: userId,
			},
		});

		if (!entReq) {
			return new Response(
				JSON.stringify({ error: "Failed to create request" }),
				{ status: 500 }
			);
		}

		// Create audit log entry
		const auditLog = await prisma.enterpriseAuditLog.create({
			data: {
				requestId: entReq.id,
				action: "SUBMITTED",
				userId: userId,
			},
		});

		if (!auditLog) {
			return new Response(
				JSON.stringify({
					error: "Failed to create audit log but request was created",
				}),
				{ status: 500 }
			);
		}

		// Create notification entry
		// In app notification to user
		await createNotification(
			userEmail,
			"Enterprise Contact Request Submitted",
			"Your enterprise contact request has been received. We will get back to you shortly.",
			NotificationType.OTHER
		);

		// In app notification to used email if different from session email
		if (email !== userEmail) {
			await createNotification(
				email,
				"Enterprise Contact Request Submitted",
				"Your enterprise contact request has been received. We will get back to you shortly.",
				NotificationType.OTHER
			);
		}

		// In app notification to admin users
		if (process.env.REPLY_EMAIL) {
			await createNotification(
				process.env.REPLY_EMAIL,
				"Enterprise Contact Request Received",
				"A new enterprise contact request has been submitted. Please review it in the admin panel.",
				NotificationType.OTHER,
				undefined, // userId (optional)
				undefined, // documentId (optional)
				(process.env.NEXTAUTH_URL ?? "") + "/admin/enterprises/requests"
			);
		}

		// Create emails (non-blocking best effort)
		try {
			// Email to user confirming receipt
			await sendEmail(
				email,
				"We received your enterprise inquiry",
				`
                                <div style="font-family: Arial, sans-serif; font-size:14px; color:#111;">
                                    <p>Hi ${contactName || "there"},</p>
                                    <p>Thanks for contacting us about enterprise access for <strong>${companyName}</strong>.</p>
                                    <p>Our team will review your request and reach out shortly.</p>
                                    <hr/>
                                    <p style="margin:0;">Submitted details:</p>
                                    <ul>
                                        <li>Company: ${companyName}</li>
                                        <li>Contact: ${contactName}</li>
                                        <li>Email: ${email}</li>
                                        <li>Team size: ${teamSizeRange}</li>
                                    </ul>
                                    <p>Message:</p>
                                    <blockquote style="border-left:4px solid #e5e7eb; margin:0; padding-left:12px; color:#444;">${
										message || "(no message)"
									}</blockquote>
                                </div>
                                `
			);
		} catch (e) {
			console.error("Failed to send confirmation email to user:", e);
		}

		try {
			// Email to admin team notifying of new request
			if (process.env.REPLY_EMAIL) {
				await sendEmail(
					process.env.REPLY_EMAIL,
					"New Enterprise Contact Request",
					`
                                        <div style="font-family: Arial, sans-serif; font-size:14px; color:#111;">
                                            <p>A new enterprise request was submitted.</p>
                                            <ul>
                                                <li>Company: ${companyName}</li>
                                                <li>Contact: ${contactName}</li>
                                                <li>Email: ${email}</li>
                                                <li>Team size: ${teamSizeRange}</li>
                                            </ul>
                                            <p>Message:</p>
                                            <blockquote style="border-left:4px solid #e5e7eb; margin:0; padding-left:12px; color:#444;">${
												message || "(no message)"
											}</blockquote>
                                            <p style="margin-top:12px;">
                                                <a href="${
													(process.env.NEXTAUTH_URL ??
														"") +
													"/admin/enterprises/requests"
												}" target="_blank">View requests in admin</a>
                                            </p>
                                        </div>
                                        `
				);
			}
		} catch (e) {
			console.error("Failed to send admin notification email:", e);
		}

		return new Response(JSON.stringify({ success: true }), { status: 200 });
	} catch (error) {
		console.error("Error processing enterprise contact request:", error);
		return new Response(
			JSON.stringify({ error: "Internal Server Error" }),
			{ status: 500 }
		);
	}
}

export async function POST(request: NextRequest) {
    try {
        const session = await getServerSession(authOptions);
        let userId: string | null = session?.user?.id || null;

        if (!userId) {
            return new Response(
                JSON.stringify({ error: "Unauthorized" }),
                { status: 401 }
            );
        }
        
        const data = await request.json();
        const { 
            companyName,
            contactName,
            email,
            teamSizeRange,
            message
         } = data;

        const entReq = await prisma.enterpriseRequests.create({
            data: {
                companyName: companyName,
                contactName: contactName,
                contactEmail: email,
                teamSize: teamSizeRange,
                message: message,
                submitter: userId,
            },
        });

        if (!entReq) {
            return new Response(
                JSON.stringify({ error: "Failed to create request" }),
                { status: 500 }
            );
        }

        const auditLog = await prisma.enterpriseAuditLog.create({
            data: {
                requestId: entReq.id,
                action: "SUBMITTED",
                userId: userId,
            },
        });

        if (!auditLog) {
            return new Response(
                JSON.stringify({ error: "Failed to create audit log but request was created" }),
                { status: 500 }
            );
        }

        return new Response(
            JSON.stringify({ success: true }),
            { status: 200 }
        );
    } catch (error) {
        console.error("Error processing enterprise contact request:", error);
        return new Response(
            JSON.stringify({ error: "Internal Server Error" }),
            { status: 500 }
        );
    }
}

