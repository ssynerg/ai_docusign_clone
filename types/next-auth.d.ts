
import NextAuth from "next-auth";
import { UserRole, SubscriptionTier } from "@prisma/client";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      email: string;
      name?: string;
      role: UserRole;
      subscription?: {
        tier: SubscriptionTier;
        status: string;
        currentPeriodEnd?: Date;
      };
    };
  }

  interface User {
    id: string;
    email: string;
    name?: string;
    role: UserRole;
    subscription?: {
      tier: SubscriptionTier;
      status: string;
      currentPeriodEnd?: Date;
    };
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    role: UserRole;
    subscription?: {
      tier: SubscriptionTier;
      status: string;
      currentPeriodEnd?: Date;
    };
  }
}

