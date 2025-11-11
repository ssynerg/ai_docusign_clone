import { NextRequest, NextResponse } from "next/server";
// API endpoint to get enterprise contact requests
// Handles GET requests to retrieve contact information for admin use

// REQUIRES ADMIN OR CORPORATE ROLE

import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getServerSession } from "next-auth";
import { UserRole } from "@prisma/client";

export const dynamic = "force-dynamic";

const DEFAULT_LOOKBACK_DAYS = 30;

export async function GET(request: NextRequest) {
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

        // Get optional parameters from URL
        const { searchParams } = new URL(request.url);
        const daysParam = searchParams.get('days');
        const companyNameFilter = searchParams.get('companyName');
        const statusFilter = searchParams.get('status');
        
        //Removed for now - always show all requests
        
        // const lookbackDays = daysParam ? parseInt(daysParam, 10) : DEFAULT_LOOKBACK_DAYS;
        
        // // Validate days parameter
        // const validLookbackDays = isNaN(lookbackDays) || lookbackDays < 1 ? DEFAULT_LOOKBACK_DAYS : lookbackDays;

        // // Calculate lookback date
        // const lookbackDate = new Date();
        // lookbackDate.setDate(lookbackDate.getDate() - validLookbackDays);

        // Build where clause
        const whereClause: any = {
            // OR: [
            //     {
            //         status: {
            //             in: ["PENDING", "DISCUSSION"]
            //         }
            //     },
            //     {
            //         createdAt: {
            //             gte: lookbackDate
            //         }
            //     }
            // ]
        };

        // Add company name filter if provided
        if (companyNameFilter && companyNameFilter.trim() !== '') {
            whereClause.companyName = {
                contains: companyNameFilter,
                mode: 'insensitive'
            };
        }

        // Add status filter if provided (and not "ALL")
        if (statusFilter && statusFilter !== 'ALL') {
            whereClause.status = statusFilter;
        }

        // Get requests with filters applied
        const requests = await prisma.enterpriseRequests.findMany({
            where: whereClause,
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