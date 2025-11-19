import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { sendEmail } from "@/lib/email";
import { createNotification } from "@/lib/notifications";
import { generateInvitationToken } from "@/lib/invitation-tokens";
import { NotificationType } from "@prisma/client";

export async function PUT(request: Request) {
	const session = await getServerSession(authOptions);
	if (!session) {
		return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
	}

	const enterprise = await prisma.enterpriseAccount.findFirst({
		where: {
			administratorId: session.user?.id,
		},
	});

	if (!enterprise) {
		return NextResponse.json({ error: "Enterprise account not found" }, { status: 404 });
	}

	const { email } = await request.json();

	if (!email || !email.includes("@")) {
		return NextResponse.json({ error: "Valid email is required" }, { status: 400 });
	}

	// Check if user already exists
	const existingUser = await prisma.user.findUnique({
		where: { email },
	});

	if (existingUser) {
		// User exists, add them to enterprise directly
		if (existingUser.enterpriseId === enterprise.id) {
			return NextResponse.json(
				{ error: "User is already a member of this enterprise" },
				{ status: 409 }
			);
		}

		// Add user to enterprise
        // Need to get other user to update subscription status
		await prisma.user.update({
			where: { id: existingUser.id },
			data: {
				enterpriseId: enterprise.id,
				pricingOverride: true,
			},
		});

        await prisma.subscription.updateMany({
            where: { userId: existingUser.id },
            data: {
                status: "INACTIVE",
            },
        });

		await prisma.enterpriseAccount.update({
			where: { id: enterprise.id },
			data: {
				currentUserCount: { increment: 1 },
			},
		});

		// Send notification email
		await sendEmail(
			email,
			`Welcome to ${enterprise.name}`,
			`
			<h2>You've been added to ${enterprise.name}</h2>
			<p>You've been added to the ${enterprise.name} enterprise account.</p>
			<p>You can now log in and start using all enterprise features.</p>
			<p><a href="${process.env.NEXTAUTH_URL}/auth/login">Log in to your account</a></p>
            <p><small>If the changes don't take effect immediately, please log out and back in.</small></p>
			`
		);

		// Create notification
		await createNotification(
			existingUser.email,
			"Welcome to your new enterprise",
			`You've been added to the ${enterprise.name} enterprise account.`,
			NotificationType.OTHER,
		);

		return NextResponse.json({
			message: "User added to enterprise successfully",
			userId: existingUser.id,
		});
	}

	// User doesn't exist, create invitation
	// Check if there's already a pending invitation
	const existingInvitation = await prisma.enterpriseInvitation.findFirst({
		where: {
			email,
			enterpriseId: enterprise.id,
			usedAt: null,
			expiresAt: { gt: new Date() },
		},
	});

	if (existingInvitation) {
		return NextResponse.json(
			{ error: "An invitation has already been sent to this email" },
			{ status: 409 }
		);
	}

	// Generate invitation token
	const token = generateInvitationToken();
	const expiresAt = new Date();
	expiresAt.setDate(expiresAt.getDate() + 7); // Token expires in 7 days

	// Create invitation record
	await prisma.enterpriseInvitation.create({
		data: {
			token,
			email,
			enterpriseId: enterprise.id,
			invitedBy: session.user.id,
			expiresAt,
		},
	});

	// Send invitation email
	const invitationUrl = `${process.env.NEXTAUTH_URL}/auth/signup?invitation=${token}`;

	await sendEmail(
		email,
		`You're invited to join ${enterprise.name}`,
		`
		<h2>You've been invited to join ${enterprise.name}</h2>
		<p>You've been invited to join ${enterprise.name} on SynergySign.</p>
		<p>Click the link below to create your account and join the team:</p>
		<p><a href="${invitationUrl}" style="display: inline-block; padding: 12px 24px; background-color: #0070f3; color: white; text-decoration: none; border-radius: 5px;">Accept Invitation</a></p>
		<p>Or copy this link: ${invitationUrl}</p>
		<p><small>This invitation expires in 7 days.</small></p>
		`
	);

	await createNotification(
		email,
		"Welcome to your new enterprise",
		`You've been added to the ${enterprise.name} enterprise account.`,
		NotificationType.OTHER,
	);

	return NextResponse.json({
		message: "Invitation sent successfully",
		invitationToken: token,
	});
}