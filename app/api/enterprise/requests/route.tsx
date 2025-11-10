// API endpoint to get enterprise contact requests
// Handles GET requests to retrieve contact information for admin use

// REQUIRES ADMIN OR CORPORATE ROLE

import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getServerSession } from "next-auth";
import { UserRole } from "@prisma/client";

export const dynamic = "force-dynamic";

const DEFAULT_LOOKBACK_DAYS = 30;

export async function GET(request: Request) {
    try {
        const session = await getServerSession(authOptions);
        
        if (!session?.user?.id) {
            return new Response(
                JSON.stringify({ error: "Unauthorized" }),
                { status: 401 }
            );
        }

        // Check if user has ADMIN or CORPORATE role
        const user = await prisma.user.findUnique({
            where: { id: session.user.id },
            select: { role: true }
        });

        if (!user || (user.role !== UserRole.ADMIN && user.role !== UserRole.CORPORATE)) {
            return new Response(
                JSON.stringify({ error: "Forbidden - Admin or Corporate access required" }),
                { status: 403 }
            );
        }

        // Get optional days parameter from URL, default to DEFAULT_LOOKBACK_DAYS
        const { searchParams } = new URL(request.url);
        const daysParam = searchParams.get('days');
        const lookbackDays = daysParam ? parseInt(daysParam, 10) : DEFAULT_LOOKBACK_DAYS;
        
        // Validate days parameter
        const validLookbackDays = isNaN(lookbackDays) || lookbackDays < 1 ? DEFAULT_LOOKBACK_DAYS : lookbackDays;

        // Calculate lookback date
        const lookbackDate = new Date();
        lookbackDate.setDate(lookbackDate.getDate() - validLookbackDays);

        // Get requests that are pending/discussion OR created within lookback period
        const requests = await prisma.enterpriseRequests.findMany({
            where: {
                OR: [
                    {
                        status: {
                            in: ["PENDING", "DISCUSSION"]
                        }
                    },
                    {
                        createdAt: {
                            gte: lookbackDate
                        }
                    }
                ]
            },
            select: {
                id: true,
                companyName: true,
                contactName: true,
                contactEmail: true,
                teamSize: true,
                message: true,
                status: true,
                createdAt: true,
                submitter: true
            },
            orderBy: [
                { status: "asc" },
                { createdAt: "desc" }
            ]
        });

        return new Response(
            JSON.stringify({ requests }),
            { status: 200 }
        );
    } catch (error) {
        console.error("Error fetching enterprise requests:", error);
        return new Response(
            JSON.stringify({ error: "Internal Server Error" }),
            { status: 500 }
        );
    }
}