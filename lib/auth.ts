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
              select: {
                id: true,
                subscription: true,
                administratorId: true,
              },
            },
          },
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
          verified: user.emailVerified ? true : false,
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
      // On sign-in, seed token from user object
      if (user) {
        token.userId = (user as any).id;
        token.email = (user as any).email;
        token.role = (user as any).role;
        token.verified = ((user as any).emailVerified) ? true : false;
        token.subscription = (user as any).subscription;
        token.enterpriseId = (user as any).enterpriseId ?? null;
        token.isEnterpriseAdmin = (user as any).isEnterpriseAdmin ?? false;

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
            include: {
              subscription: true,
              enterprise: {
                select: {
                  id: true,
                  subscription: true,
                  administratorId: true,
                },
              },
            },
          });
          if (dbUser) {
            token.email = dbUser.email;
            token.role = dbUser.role as UserRole;
            token.verified = dbUser.emailVerified ? true : false;
            token.enterpriseId = dbUser.enterpriseId ?? null;
            // Note: isEnterpriseAdmin cannot be changed without re-login

            // If user is in an enterprise, use the enterprise's subscription
            if (dbUser.enterprise && dbUser.enterprise.subscription) {
              token.subscription = {
                tier: dbUser.enterprise.subscription.tier as SubscriptionTier,
                status: dbUser.enterprise.subscription.status as SubscriptionStatus,
                currentPeriodEnd: dbUser.enterprise.subscription.currentPeriodEnd ?? null,
              };
            } else if (dbUser.subscription) {
              token.subscription = {
                tier: dbUser.subscription.tier as SubscriptionTier,
                status: dbUser.subscription.status as SubscriptionStatus,
                currentPeriodEnd: dbUser.subscription.currentPeriodEnd ?? null,
              };
            } else {
              token.subscription = undefined;
            }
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
          enterpriseId: token.enterpriseId ?? null,
          isEnterpriseAdmin: token.isEnterpriseAdmin ?? false,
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
