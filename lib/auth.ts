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
        if (!valid) {
          await prisma.accountAuditLog.create({
            data: {
              userId: user.id,
              event: "FAILED_LOG_IN",
            },
          });
          throw new Error("Invalid password");
        }

        await prisma.accountAuditLog.create({
          data: {
            userId: user.id,
            event: "LOGGED_IN",
          },
        });

        // Return exactly what NextAuth expects as a "User" object
        return {
          id: user.id,
          email: user.email,
          name: user.name || null,
          role: user.role as UserRole,
          verified: user.emailVerified ? true : false,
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
        token.userId = (user as any).id;
        token.email = (user as any).email;
        token.role = (user as any).role;
        token.verified = ((user as any).emailVerified) ? true : false;
        token.subscription = (user as any).subscription;

        token.accessToken = jwt.sign(
          {
            userId: (user as any).id,
            email: (user as any).email,
            role: (user as any).role,
          },
          process.env.NEXTAUTH_SECRET!,
          { expiresIn: "1h" }
        );
        return token;
      }

      // No `user` provided (subsequent requests). Refresh critical fields from DB.
      if (token?.userId) {
        try {
          const dbUser = await prisma.user.findUnique({
            where: { id: token.userId as string },
            include: { subscription: true },
          });
          if (dbUser) {
            token.email = dbUser.email;
            token.role = dbUser.role as UserRole;
            token.verified = dbUser.emailVerified ? true : false;
            token.subscription = dbUser.subscription
              ? {
                  tier: dbUser.subscription.tier as SubscriptionTier,
                  status: dbUser.subscription.status as SubscriptionStatus,
                  currentPeriodEnd: dbUser.subscription.currentPeriodEnd ?? null,
                }
              : undefined;
          }
        } catch (e) {
          // Swallow errors to avoid breaking auth; token remains unchanged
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
          verified: token.verified as boolean,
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
