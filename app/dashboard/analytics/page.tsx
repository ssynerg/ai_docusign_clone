"use client";

import { DashboardStats } from "@/components/dashboard/dashboard-stats";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useEffect, useState, useRef } from "react";
import { SignerStatus } from "@prisma/client";
import { Pie } from "react-chartjs-2";
import { ArcElement } from "chart.js";
import {
	Chart as ChartJS,
	LineController,
	LinearScale,
	CategoryScale,
	BarController,
	BarElement,
	PointElement,
	LineElement,
	Legend,
	Tooltip,
} from "chart.js";
import { Chart } from "react-chartjs-2";

type AggregatedStats = {
	totalDocuments: number;
	pendingSignatures: number;
	completedDocuments: number;
	activeSigners: number;
};

type Stats = {
	aggregatedStats: AggregatedStats;
	documentSigners: Array<{
		status: SignerStatus;
		documentId: string;
		email: string;
		name: string;
		signedAt: Date | null;
		declinedAt: Date | null;
		createdAt: Date;
	}>;
  signerStatusAggregation: Record<string, Record<string, number>>;
};

export default function AnalyticsPage() {
	const [stats, setStats] = useState<Stats>();
	const [loading, setLoading] = useState(true);

	const chartRef = useRef(null);

	ChartJS.register(ArcElement);

	useEffect(() => {
		// Fetch stats from API
		async function fetchStats() {
			try {
				const res = await fetch("/api/dashboard/stats/signing");
				const data = await res.json();
				setStats(data);
				setLoading(false);
			} catch (error) {
				console.error("Failed to fetch stats:", error);
			}
		}

		function triggerTooltip(chart: ChartJS | null) {
			const tooltip = chart?.tooltip;

			if (!tooltip) {
				return;
			}

			if (tooltip.getActiveElements().length > 0) {
				tooltip.setActiveElements([], { x: 0, y: 0 });
			} else {
				const { chartArea } = chart;

				tooltip.setActiveElements(
					[
						{
							datasetIndex: 0,
							index: 2,
						},
						{
							datasetIndex: 1,
							index: 2,
						},
					],
					{
						x: (chartArea.left + chartArea.right) / 2,
						y: (chartArea.top + chartArea.bottom) / 2,
					}
				);
			}

			chart.update();
		}

		const chart = chartRef.current;

		triggerTooltip(chart);

		fetchStats();
	}, []);

	console.log("Analytics stats:", stats);

	return (
		<div className="p-6 space-y-6">
			<div>
				<h1 className="text-3xl font-bold text-gray-900">Analytics</h1>
				<p className="text-gray-600 mt-1">
					Track your document signing performance
				</p>
			</div>

			{/* Stats Overview */}
			{loading ? (
				<div className="p-6 space-y-6">
					<div className="animate-pulse">
						<div className="h-8 bg-gray-200 rounded w-1/4 mb-4"></div>
						<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
							{Array.from({ length: 4 }).map((_, index) => (
								<div
									key={index}
									className="bg-white rounded-lg shadow p-6"
								>
									<div className="h-6 bg-gray-200 rounded w-3/4 mb-4"></div>
									<div className="h-8 bg-gray-200 rounded w-full"></div>
								</div>
							))}
						</div>
					</div>
				</div>
			) : (
				<DashboardStats stats={stats?.aggregatedStats} />
			)}

			{/* Charts */}
			<Tabs defaultValue="overview" className="space-y-6">
				<TabsList>
					<TabsTrigger value="overview">Overview</TabsTrigger>
					<TabsTrigger value="documents">Documents</TabsTrigger>
					<TabsTrigger value="signers">Signers</TabsTrigger>
				</TabsList>

				<TabsContent value="overview" className="space-y-6">
					<Card>
						<CardHeader>
							<CardTitle>Document Status Distribution</CardTitle>
							<CardDescription>
								Overview of all document statuses
							</CardDescription>
						</CardHeader>
						<CardContent>
							<div className="h-80 flex items-center justify-center text-gray-500">
								<Pie
                  ref={chartRef}
									data={{
										labels: [
											"Pending",
                      "In Progress",
											"Completed",
											"Declined",
										],
										datasets: [
											{
												data: [
                          // Consider a document in "Pending" if all signers are pending
                          Object.values(stats?.signerStatusAggregation || {}).filter(
                            (signerStats) => signerStats["PENDING"] === signerStats["total"]
                          ).length,
                          // Count documents where at least one signer is pending
                          Object.values(stats?.signerStatusAggregation || {}).filter(
                            (signerStats) => signerStats["PENDING"] < signerStats["total"]
                          ).length,
                          // Count documents where all signers are completed
                          Object.values(stats?.signerStatusAggregation || {}).filter(
                            (signerStats) => signerStats["COMPLETED"] === signerStats["total"]
                          ).length,
                          // Count documents where at least one signer has declined
                          Object.values(stats?.signerStatusAggregation || {}).filter(
                            (signerStats) => signerStats["DECLINED"] > 0
                          ).length,
                        ],
												backgroundColor: [
													"#4c4f66ff",
                          "#fdbe2cff",
													"#10b981",
													"#ef4444",
												],
											},
										],
									}}
								/>
							</div>
						</CardContent>
					</Card>

					<div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
						<Card>
							<CardHeader>
								<CardTitle>Signing Trends</CardTitle>
								<CardDescription>
									Documents signed over time
								</CardDescription>
							</CardHeader>
							<CardContent>
								<div className="h-64 flex items-center justify-center text-gray-500">
									Line chart would go here
								</div>
							</CardContent>
						</Card>

						<Card>
							<CardHeader>
								<CardTitle>Average Completion Time</CardTitle>
								<CardDescription>
									Time taken to complete documents
								</CardDescription>
							</CardHeader>
							<CardContent>
								<div className="h-64 flex items-center justify-center text-gray-500">
									Bar chart would go here
								</div>
							</CardContent>
						</Card>
					</div>
				</TabsContent>

				<TabsContent value="documents">
					<Card>
						<CardHeader>
							<CardTitle>Document Analytics</CardTitle>
							<CardDescription>
								Detailed document metrics and insights
							</CardDescription>
						</CardHeader>
						<CardContent>
							<div className="h-96 flex items-center justify-center text-gray-500">
								Document analytics charts would go here
							</div>
						</CardContent>
					</Card>
				</TabsContent>

				<TabsContent value="signers">
					<Card>
						<CardHeader>
							<CardTitle>Signer Analytics</CardTitle>
							<CardDescription>
								Insights about signer behavior and activity
							</CardDescription>
						</CardHeader>
						<CardContent>
							<div className="h-96 flex items-center justify-center text-gray-500">
								Signer analytics charts would go here
							</div>
						</CardContent>
					</Card>
				</TabsContent>
			</Tabs>
		</div>
	);
}
