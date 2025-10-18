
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

    // Check if email domain matches any enterprise
    const emailDomain = email.split('@')[1];
    const enterprise = await prisma.enterprise.findUnique({
      where: { domain: emailDomain, isActive: true }
    });

    // Determine subscription tier based on role and enterprise
    let defaultTier: SubscriptionTier = 'FREE';
    let trialDays = 7; // 7 days for BASIC tier
    
    if (enterprise) {
      defaultTier = 'ENTERPRISE';
      trialDays = 0; // No trial for enterprise users
    } else if (role === 'ADMIN') {
      defaultTier = 'ENTERPRISE';
      trialDays = 0;
    }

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
        tier: defaultTier,
        enterpriseId: enterprise?.id,
        subscription: {
          create: {
            tier: defaultTier,
            status: trialDays > 0 ? 'TRIAL' : 'ACTIVE',
            trialEndsAt: trialDays > 0 ? new Date(Date.now() + trialDays * 24 * 60 * 60 * 1000) : null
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

