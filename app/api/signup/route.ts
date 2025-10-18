
import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { UserRole, SubscriptionTier } from "@prisma/client";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { email, password, firstName, lastName, companyName, role = 'SENDER' } = body;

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

    // Check if email domain matches any enterprise account
    const emailDomain = email.split('@')[1];
    const enterprise = await prisma.enterpriseAccount.findUnique({
      where: { 
        domain: emailDomain,
        isActive: true 
      }
    });

    let userRole: UserRole = role as UserRole;
    let enterpriseId: string | undefined = undefined;
    let pricingOverride = false;
    let defaultTier: SubscriptionTier = 'FREE';

    // If email matches an enterprise domain
    if (enterprise) {
      // Check if enterprise has reached user limit
      if (enterprise.currentUserCount >= enterprise.userLimit) {
        return NextResponse.json(
          { error: `Enterprise has reached maximum user limit of ${enterprise.userLimit}` },
          { status: 400 }
        );
      }

      // Assign to enterprise
      userRole = 'CORPORATE';
      enterpriseId = enterprise.id;
      pricingOverride = true; // Enterprise users don't get charged
      defaultTier = 'ENTERPRISE';

      // Increment enterprise user count
      await prisma.enterpriseAccount.update({
        where: { id: enterprise.id },
        data: {
          currentUserCount: enterprise.currentUserCount + 1
        }
      });
    } else {
      // Regular user - determine tier based on role
      if (role === 'ADMIN') defaultTier = 'ENTERPRISE';
    }

    // Create user with subscription
    const user = await prisma.user.create({
      data: {
        email,
        password: hashedPassword,
        firstName,
        lastName,
        name: `${firstName} ${lastName}`,
        companyName: enterprise?.name || companyName,
        role: userRole,
        enterpriseId,
        pricingOverride,
        subscription: {
          create: {
            tier: defaultTier,
            status: enterprise ? 'ACTIVE' : 'TRIAL',
            trialEndsAt: enterprise ? null : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 days trial for non-enterprise
          }
        }
      },
      include: {
        subscription: true,
        enterprise: true
      }
    });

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

