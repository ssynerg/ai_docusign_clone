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
          include: { subscription: true },
        });
        if (!user || !user.password) throw new Error("User not found");

        const valid = await bcrypt.compare(credentials.password, user.password);
        if (!valid) throw new Error("Invalid password");

        // Return exactly what NextAuth expects as a "User" object
        return {
          id: user.id,
          email: user.email,
          name: user.name || null,
          role: user.role as UserRole,
          subscription: user.subscription
            ? {
                tier: user.subscription.tier as SubscriptionTier,
                status: user.subscription.status as SubscriptionStatus,
                currentPeriodEnd: user.subscription.currentPeriodEnd ?? null,
              }
            : undefined, // ✅ not null
        };
      },
    }),
  ],

  session: { strategy: "jwt" },

  callbacks: {
    async jwt({ token, user }) {
      // On sign-in, seed token from user object
      if (user) {
        token.userId = user.id;
        token.email = user.email;
        token.role = user.role;
        token.subscription = user.subscription;

        token.accessToken = jwt.sign(
          {
            userId: user.id,
            email: user.email,
            role: user.role,
          },
          process.env.NEXTAUTH_SECRET!,
          { expiresIn: "1h" }
        );
        return token;
      }

      // For subsequent calls, refresh subscription from DB so webhooks/updates reflect in session
      if (token?.userId) {
        try {
          const refreshed = await prisma.user.findUnique({
            where: { id: token.userId as string },
            include: { subscription: true },
          });
          if (refreshed) {
            token.role = refreshed.role;
            token.subscription = refreshed.subscription
              ? {
                  tier: refreshed.subscription.tier,
                  status: refreshed.subscription.status,
                  currentPeriodEnd: refreshed.subscription.currentPeriodEnd ?? null,
                }
              : undefined;
          }
        } catch (e) {
          // Non-fatal: keep prior token content
        }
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
