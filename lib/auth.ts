import { NextAuthOptions } from "next-auth";
import { PrismaAdapter } from "@next-auth/prisma-adapter";
import CredentialsProvider from "next-auth/providers/credentials";
import { prisma } from "@/lib/db";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { UserRole, SubscriptionTier, SubscriptionStatus } from "@prisma/client";

export const authOptions: NextAuthOptions = {
  adapter: PrismaAdapter(prisma),

  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password)
          throw new Error("Missing credentials");

        const user = await prisma.user.findUnique({
          where: { email: credentials.email },
          include: {
            subscription: true,
            enterprise: {
              include: {
                subscription: true,
              },
            },
          },
        });
        if (!user || !user.password) throw new Error("User not found");

        const valid = await bcrypt.compare(credentials.password, user.password);
        if (!valid) throw new Error("Invalid password");

        // If user is in an enterprise, use the enterprise's subscription
        let subscription = undefined;
        if (user.enterprise && user.enterprise.subscription) {
          subscription = {
            tier: user.enterprise.subscription.tier as SubscriptionTier,
            status: user.enterprise.subscription.status as SubscriptionStatus,
            currentPeriodEnd: user.enterprise.subscription.currentPeriodEnd ?? null,
          };
        } else if (user.subscription) {
          subscription = {
            tier: user.subscription.tier as SubscriptionTier,
            status: user.subscription.status as SubscriptionStatus,
            currentPeriodEnd: user.subscription.currentPeriodEnd ?? null,
          };
        }

        // Compute enterprise membership and admin status
        const enterpriseId = user.enterpriseId ?? null;
        const isEnterpriseAdmin = Boolean(user.enterprise && user.enterprise.administratorId === user.id);

        // Return exactly what NextAuth expects as a "User" object
        return {
          id: user.id,
          email: user.email,
          name: user.name || null,
          role: user.role as UserRole,
          subscription,
          enterpriseId,
          isEnterpriseAdmin,
        };
      },
    }),
  ],

  session: { strategy: "jwt" },

  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.userId = user.id;
        token.email = user.email;
        token.role = user.role;
        token.subscription = user.subscription;
        // propagate enterprise info
        ;(token as any).enterpriseId = (user as any).enterpriseId ?? null;
        ;(token as any).isEnterpriseAdmin = (user as any).isEnterpriseAdmin ?? false;

        // Always issue a fresh JWT
        token.accessToken = jwt.sign(
          {
            userId: user.id,
            email: user.email,
            role: user.role,
          },
          process.env.NEXTAUTH_SECRET!,
          { expiresIn: "1h" }
        );
      }
      return token;
    },

    async session({ session, token }) {
      if (token) {
        session.user = {
          id: token.userId as string,
          email: token.email as string,
          name: session.user?.name || null,
          role: token.role as UserRole,
          subscription: token.subscription as any,
          enterpriseId: (token as any).enterpriseId ?? null,
          isEnterpriseAdmin: (token as any).isEnterpriseAdmin ?? false,
        };
        session.accessToken = token.accessToken as string;
      }
      return session;
    },
  },

  pages: {
    signIn: "/auth/login",
  },

  secret: process.env.NEXTAUTH_SECRET,
};
