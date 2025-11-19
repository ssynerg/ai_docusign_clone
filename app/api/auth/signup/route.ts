import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { UserRole, SubscriptionTier } from "@prisma/client";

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
          error:
            "Password must be at least 8 characters and include uppercase, lowercase, number, and special character",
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
        { error: "User already exists" },
        { status: 400 }
      );
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    // Enterprise domain check using your REAL composite unique constraint
    const emailDomain = email.split("@")[1];

    const enterprise = await prisma.enterpriseAccount.findUnique({
      where: {
        domain_isActive: {
          domain: emailDomain,
          isActive: true,
        },
      },
    });

    // Referral_code check
    let referrerId: string | null = null;

    if (referralCode) {
      const referrer = await prisma.user.findUnique({
        where: { referralCode },
      });
      if (referrer) referrerId = referrer.id;
    }

    // Determine subscription tier
    let defaultTier: SubscriptionTier = "FREE";
    let trialDays = 7;

    if (enterprise) {
      defaultTier = "ENTERPRISE";
      trialDays = 0;
    } else if (role === "ADMIN") {
      defaultTier = "ENTERPRISE";
      trialDays = 0;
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
        tier: defaultTier,
        enterpriseId: enterprise?.id ?? null,
        referredById: referrerId,
        referralCode: newReferralCode,
        subscription: {
          create: {
            tier: defaultTier,
            status: trialDays > 0 ? "TRIAL" : "ACTIVE",
            trialEndsAt:
              trialDays > 0
                ? new Date(
                    Date.now() + trialDays * 24 * 60 * 60 * 1000
                  )
                : null,
          },
        },
      },
      include: {
        subscription: true,
        enterprise: true,
      },
    });

    // Remove sensitive data
    const { password: _pw, ...userSafe } = user;

    // Audit log
    await prisma.accountAuditLog.create({
      data: {
        userId: user.id,
        event: "REGISTERED",
      },
    });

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
