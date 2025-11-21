import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { UserRole, SubscriptionTier, AccountEvent } from "@prisma/client";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      email,
      password,
      firstName,
      lastName,
      companyName,
      role = "SENDER",
      referralCode,
      invitationToken,
    } = body;

    // Basic validation
    if (!email || !password || !firstName || !lastName) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    if (firstName.match(/[^a-zA-Z'-]/) || lastName.match(/[^a-zA-Z'-]/)) {
      return NextResponse.json(
        { error: "Name contains invalid characters" },
        { status: 400 }
      );
    }

    if (!email.match(/^[^\s@]+@[^\s@]+\.[^\s@]+$/)) {
      return NextResponse.json(
        { error: "Please enter a valid email address" },
        { status: 400 }
      );
    }

    if (
      password.length < 8 ||
      !/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/.test(
        password
      )
    ) {
      return NextResponse.json(
        {
          error: "Password must be at least 8 characters and include uppercase, lowercase, number, and special character",
        },
        { status: 400 }
      );
    }

    // Check if user exists
    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      return NextResponse.json(
        { message: "User with this email already exists" },
        { status: 400 }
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
      // Enterprise invitation is now including invalid fields because why not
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

    const hashedPassword = await bcrypt.hash(password, 10);

    // Enterprise domain check
    const emailDomain = email.split("@")[1];

    // Check if email domain matches any enterprise account (if no invitation)
    let enterpriseAccount = invitation?.enterprise || null;
    if (!enterpriseAccount) {
      enterpriseAccount = await prisma.enterpriseAccount.findUnique({
        where: { domain: emailDomain, isActive: true },
      });
    }

    // Referral_code check
    let referrerId: string | null = null;

    if (referralCode) {
      const referrer = await prisma.user.findUnique({
        where: { referralCode },
      });
      if (referrer) referrerId = referrer.id;
    }

    // Generate new referral code
    const newReferralCode = `${email
      .split("@")[0]
      .toUpperCase()}_${Math.random()
      .toString(36)
      .substring(2, 8)
      .toUpperCase()}`;

    // Create user + subscription
    const user = await prisma.user.create({
      data: {
        email,
        password: hashedPassword,
        firstName,
        lastName,
        name: `${firstName} ${lastName}`,
        companyName,
        role: role as UserRole,
        enterpriseId: enterpriseAccount?.id ?? null,
        referredById: referrerId,
        referralCode: newReferralCode,
      },
      include: {
        enterprise: true,
      },
    });

    // Remove sensitive data
    const { password: _pw, ...userSafe } = user;

    // Audit log
    await prisma.accountAuditLog.create({
      data: {
        userId: user.id,
        event: AccountEvent.REGISTERED,
      },
    });

    // Update enterprise user count if applicable
    if (enterpriseAccount) {
      await prisma.enterpriseAccount.update({
        where: { id: enterpriseAccount.id },
        data: { currentUserCount: { increment: 1 } },
      });

      await prisma.enterpriseInvitation.updateMany({
        where: {
          email,
          enterpriseId: enterpriseAccount.id,
        },
        data: {
          usedAt: new Date(),
          userId: user.id,
        },
      });

      await prisma.user.update({
        where: { id: user.id },
        data: {
          companyName: enterpriseAccount.name,
        }
      });

      // Not making individual subscription for enterprise users, should be covered if they are removed later
    } else {
      await prisma.subscription.create({
        data: {
          userId: user.id,
          tier: 'BASIC',
          status: 'TRIAL',
          trialEndsAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
        }
      });
    }

    return NextResponse.json(
      {
        message: "User created successfully",
        user: userSafe,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Signup error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
