import { NextRequest, NextResponse } from "next/server";
import { hash } from "bcryptjs";
import { prisma } from "@/lib/db";
import { UserRole, SubscriptionTier, SubscriptionStatus } from "@prisma/client";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { email, password, firstName, lastName, companyName, referralCode, invitationToken } = body;

    // Validation
    if (!email || !password) {
      return NextResponse.json(
        { message: "Email and password are required" },
        { status: 400 }
      );
    }

    // Check if user already exists
    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      return NextResponse.json(
        { message: "User with this email already exists" },
        { status: 409 }
      );
    }

    // Check for invitation token
    let invitation = null;
    if (invitationToken) {
      invitation = await prisma.enterpriseInvitation.findUnique({
        where: { 
          token: invitationToken,
        },
        include: {
          enterprise: true,
        },
      });

      // Validate invitation
      if (!invitation) {
        return NextResponse.json(
          { message: "Invalid invitation token" },
          { status: 400 }
        );
      }

      if (invitation.usedAt) {
        return NextResponse.json(
          { message: "This invitation has already been used" },
          { status: 400 }
        );
      }

      if (invitation.expiresAt < new Date()) {
        return NextResponse.json(
          { message: "This invitation has expired" },
          { status: 400 }
        );
      }

      if (invitation.email.toLowerCase() !== email.toLowerCase()) {
        return NextResponse.json(
          { message: "This invitation was sent to a different email address" },
          { status: 400 }
        );
      }
    }

    // Hash password
    const hashedPassword = await hash(password, 10);

    // Extract domain from email
    const emailDomain = email.split("@")[1];

    // Check if email domain matches any enterprise account (if no invitation)
    let enterpriseAccount = invitation?.enterprise || null;
    if (!enterpriseAccount) {
      enterpriseAccount = await prisma.enterpriseAccount.findUnique({
        where: { domain: emailDomain },
      });
    }

    let referredBy = null;
    if (referralCode) {
      referredBy = await prisma.user.findUnique({
        where: { referralCode },
      });
    }

    // Create user
    const user = await prisma.user.create({
      data: {
        email,
        password: hashedPassword,
        firstName,
        lastName,
        name: `${firstName || ""} ${lastName || ""}`.trim() || email,
        companyName,
        role: UserRole.SENDER,
        emailVerified: new Date(),
        enterpriseId: enterpriseAccount?.id,
        pricingOverride: !!enterpriseAccount, // Enterprise users don't get charged
        referredById: referredBy?.id,
      },
    });

    // Calculate trial end date (7 days from now)
    const trialEndsAt = new Date();
    trialEndsAt.setDate(trialEndsAt.getDate() + 7);

    // Create subscription (with trial for Basic tier)
    await prisma.subscription.create({
      data: {
        userId: user.id,
        tier: enterpriseAccount ? SubscriptionTier.ENTERPRISE : SubscriptionTier.BASIC,
        status: enterpriseAccount ? SubscriptionStatus.ACTIVE : SubscriptionStatus.TRIAL,
        trialEndsAt: enterpriseAccount ? null : trialEndsAt,
      },
    });

    // Update enterprise user count if applicable
    if (enterpriseAccount) {
      await prisma.enterpriseAccount.update({
        where: { id: enterpriseAccount.id },
        data: {
          currentUserCount: { increment: 1 },
        },
      });
    }

    // Mark invitation as used if applicable
    if (invitation) {
      await prisma.enterpriseInvitation.update({
        where: { id: invitation.id },
        data: {
          usedAt: new Date(),
          userId: user.id,
        },
      });
    }

    return NextResponse.json(
      {
        message: "User created successfully",
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Signup error:", error);
    return NextResponse.json(
      { message: "An error occurred during signup" },
      { status: 500 }
    );
  }
}
