import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { UserRole, SubscriptionTier } from "@prisma/client";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { email, password, firstName, lastName, companyName, role = 'SENDER', referralCode, invitationToken } = body;

    if (!email || !password || !firstName || !lastName) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    // Check if user already exists
    const existingUser = await prisma.user.findUnique({
      where: { email }
    });

    if (existingUser) {
      return NextResponse.json(
        { error: "User already exists" },
        { status: 400 }
      );
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 12);

    // Determine if signing up via enterprise invitation
    let enterpriseAccount = null;
    if (invitationToken) {
      const invitation = await prisma.enterpriseInvitation.findUnique({
        where: { token: invitationToken },
        include: { enterprise: true }
      });

      if (invitation && !invitation.usedAt && invitation.expiresAt > new Date()) {
        enterpriseAccount = invitation.enterprise;
      } else {
        console.warn("Invalid or expired invitation token");
      }
    } else {
      // Check if email domain matches any enterprise
      const emailDomain = email.split('@')[1];
      enterpriseAccount = await prisma.enterpriseAccount.findUnique({
        where: { domain: emailDomain, isActive: true }
      });
    }

    // Check referral code
    let referrerId = null;
    if (referralCode) {
      const referrer = await prisma.user.findUnique({
        where: { referralCode }
      });
      
      if (referrer) {
        referrerId = referrer.id;
      }
    }

    // Generate referral code for new user
    const newReferralCode = `${email.split('@')[0]}_${Math.random().toString(36).substring(2, 8)}`.toUpperCase();

    // Create user with subscription
    const user = await prisma.user.create({
      data: {
        email,
        password: hashedPassword,
        firstName,
        lastName,
        name: `${firstName} ${lastName}`,
        companyName,
        role: role as UserRole,
        enterpriseId: enterpriseAccount?.id,
        referredById: referrerId,
        referralCode: newReferralCode,
      }
    });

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

    // Remove password from response
    const { password: _, ...userWithoutPassword } = user;

    return NextResponse.json({
      message: "User created successfully",
      user: userWithoutPassword
    });

  } catch (error) {
    console.error("Signup error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

