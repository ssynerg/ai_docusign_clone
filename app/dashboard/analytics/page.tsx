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
import { Doughnut, Line, Pie, Bar, PolarArea } from "react-chartjs-2";
import { ArcElement, RadialLinearScale } from "chart.js";
import {
	Chart as ChartJS,
	CategoryScale,
	LineController,
	LinearScale,
	BarController,
	BarElement,
	PointElement,
	LineElement,
	Legend,
	Tooltip,
  Filler,
  Title,
} from "chart.js";
import { Chart } from "react-chartjs-2";
import { Button } from "@/components/ui/button";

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
	documents: Array<{
		id: string;
		title: string;
		createdAt: Date;
		completedAt: Date | null;
		deadline: Date | null;
		status: string;
	}>;
};

export default function AnalyticsPage() {
	const [stats, setStats] = useState<Stats>();
	const [loading, setLoading] = useState(true);
  const [chartDays, setChartDays] = useState(7);

	const chartRef = useRef(null);

	ChartJS.register(
		ArcElement,
		CategoryScale,
		LineController,
		LinearScale,
		BarController,
		BarElement,
		PointElement,
		LineElement,
    Legend,
    Tooltip,
    CategoryScale,
    Title,
    Filler,
    RadialLinearScale
  );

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

	const getRandomHexColor = (len : number = 6) => {
		// Define an array of hexadecimal digits
		const hexChars = [
			'0',
			'1',
			'2',
			'3',
			'4',
			'5',
			'6',
			'7',
			'8',
			'9',
			'A',
			'B',
			'C',
			'D',
			'E',
			'F',
		];

		let res = [];

		for (let i = 0; i < len; i++) {
			const hexIndices = Array.from({ length: 6 }, () =>
				Math.floor(Math.random() * 16)
			);

			const hexCode = hexIndices.map((i) => hexChars[i]).join('');

			res.push(`#${hexCode}`);
		}
		return res;
	};

	const dates = (days : number = chartDays) => {
		return Array.from({length: days}, (_, i) => i + 1).map((day) => {
			let targetDate = new Date();
			targetDate.setDate(targetDate.getDate() - (days - day));
			return targetDate;
		});
	};

	let uniqueSigners = new Map<string, { name: string, signed: number, declined: number, total: number }>();
	if (stats?.documentSigners) {
		stats.documentSigners.forEach((signer) => {
			if (!uniqueSigners.has(signer.email)) {
				uniqueSigners.set(signer.email, {
					name: signer.name,
					signed: signer.status === "COMPLETED" ? 1 : 0,
					declined: signer.status === "DECLINED" ? 1 : 0,
					total: 1
				});
			} else {
				const existing = uniqueSigners.get(signer.email);
				if (existing) {
					existing.total += 1;
					if (signer.status === "COMPLETED") existing.signed += 1;
					if (signer.status === "DECLINED") existing.declined += 1;
				}
			}
		});
	}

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
								<Doughnut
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
													Object.values(
														stats?.signerStatusAggregation ||
															{}
													).filter(
														(signerStats) =>
															signerStats[
																"PENDING"
															] ===
															signerStats["total"]
													).length,
													// Count documents where at least one signer is pending
													Object.values(
														stats?.signerStatusAggregation ||
															{}
													).filter(
														(signerStats) =>
															signerStats[
																"PENDING"
															] <
															signerStats["total"]
													).length,
													// Count documents where all signers are completed
													Object.values(
														stats?.signerStatusAggregation ||
															{}
													).filter(
														(signerStats) =>
															signerStats[
																"COMPLETED"
															] ===
															signerStats["total"]
													).length,
													// Count documents where at least one signer has declined
													Object.values(
														stats?.signerStatusAggregation ||
															{}
													).filter(
														(signerStats) =>
															signerStats[
																"DECLINED"
															] > 0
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
                  options={{
                    responsive: true,
                    plugins: {
                      legend: {
                        position: 'right' as const,
                      },
                    },
                  }}
								/>
							</div>
						</CardContent>
					</Card>

					<div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
						<Card>
							<CardHeader>
								<div className="flex justify-between items-center w-full">
									<CardTitle>Signing Trends</CardTitle>
									<div className="flex space-x-2">
										<Button variant={chartDays === 7 ? "default" : "outline"} size="sm" onClick={() => setChartDays(7)}>
											Last 7 Days
										</Button>
										<Button variant={chartDays === 30 ? "default" : "outline"} size="sm" onClick={() => setChartDays(30)}>
											Last 30 Days
										</Button>
									</div>
								</div>
								<CardDescription>
									Documents signed over time
								</CardDescription>
							</CardHeader>
							<CardContent>
								<div className="h-64 flex items-center justify-center text-gray-500">
									<Line
										ref={chartRef}
										data={{
											labels: dates().map((date) =>
												date.toLocaleDateString()
											),
											datasets: [
                        {
													label: "Signers Declined",
													data: dates().map(
														(date) => {
															return stats?.documentSigners.filter(
																(signer) => {
																	if (
																		!signer.declinedAt
																	)
																		return false;
																	return (
																		new Date(
																			signer.declinedAt
																		) <=
																		date
																	);
																}
															).length;
														}
													),

													borderColor: "#ef4444",
													backgroundColor: "#ef4444",
													fill: false,
												},
												{
													label: "Signers Signed",
													data: dates().map(
														(date) => {
															return stats?.documentSigners.filter(
																(signer) => {
																	if (
																		!signer.signedAt
																	)
																		return false;
																	return (
																		new Date(
																			signer.signedAt
																		) <=
																		date
																	);
																}
															).length;
														}
													),

													borderColor: "#10b981",
													backgroundColor: "#10b981",
													fill: false,
												},
												{
													label: "Signers Invited",
													data: dates().map(
														(date) => {
															return stats?.documentSigners.filter(
																(signer) => {
																	if (
																		!signer.createdAt
																	)
																		return false;
																	return (
																		new Date(
																			signer.createdAt
																		) <=
																		date
																	);
																}
															).length;
														}
													),

													borderColor: "#275bdfee",
													backgroundColor: "#c5d2f7ff",
													fill: true,
												},
												
											],
										}}
										options={{
                      responsive: true,
                      plugins: {
                        legend: {
                          position: 'top' as const,
                        },
                      },
                    }}
									/>
								</div>
							</CardContent>
						</Card>

						<Card>
							<CardHeader>
								<CardTitle>Completion Time</CardTitle>
								<CardDescription>
									Time taken to complete documents
								</CardDescription>
							</CardHeader>
							<CardContent>
								<div className="h-64 flex items-center justify-center text-gray-500">
									<PolarArea
										data={{
                      labels: ["Day of", "<3 Days", "<7 Days", "<14 Days", "14+ Days", "No Action"],
                      datasets: [
                        {
                          label: "Completion Time",
                          data: (() => {
                            let res = [0, 0, 0, 0, 0, 0];
                            stats?.documentSigners.forEach((signer) => {
                              const actionDate = signer.signedAt ?? signer.declinedAt ?? null;
                              if (!actionDate) {
                                res[5] += 1;
                                return;
                              }
                              
                              const timeDiff = Math.abs(
                                new Date(actionDate).getTime() -
                                new Date(signer.createdAt).getTime()
                              );
  
                              const daysAgo = Math.ceil(timeDiff / (1000 * 3600 * 24));
                              if (daysAgo === 0) res[0] += 1;
                              else if (daysAgo < 3) res[1] += 1;
                              else if (daysAgo < 7) res[2] += 1;
                              else if (daysAgo < 14) res[3] += 1;
                              else res[4] += 1;
                            })
                            return res;
                          })(),
                          backgroundColor: [
                            'rgba(75, 192, 192, 0.5)',
                            'rgba(54, 162, 235, 0.5)',
                            'rgba(153, 102, 255, 0.5)',
                            'rgba(255, 206, 86, 0.5)',
                            'rgba(255, 159, 64, 0.5)',
                            'rgba(255, 99, 132, 0.5)',
                            'rgba(55, 55, 55, 0.5)',
                          ],
                        },
                      ],
                    }}
                  />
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
								<PolarArea
									ref={chartRef}
									data={{
										labels: ["Day of", "<3 Days", "<7 Days", "<14 Days", "14+ Days", "Pending", "Expired"],
										datasets: [
											{
												label: "Completion Time",
												data: (() => {
													let res = [0, 0, 0, 0, 0, 0, 0];
													stats?.documents.forEach((doc) => {
														const actionDate = doc.completedAt ?? doc.deadline ?? null;
														if (actionDate === doc.deadline && doc.deadline && new Date(doc.deadline) < new Date()) {
															res[6] += 1;
														} else if (!actionDate) {
															res[5] += 1;
														} else {
															const timeDiff = Math.abs(
																new Date(actionDate).getTime() -
																new Date(doc.createdAt).getTime()
															);

															const daysAgo = Math.floor(timeDiff / (1000 * 3600 * 24));
															console.log("Doc:", doc.title, "Days Ago:", daysAgo);
															if (daysAgo === 0) res[0] += 1;
															else if (daysAgo < 3) res[1] += 1;
															else if (daysAgo < 7) res[2] += 1;
															else if (daysAgo < 14) res[3] += 1;
															else res[4] += 1;
														}
													});
													return res;
												})(),
												backgroundColor: [
													'rgba(75, 192, 192, 0.5)',
													'rgba(54, 162, 235, 0.5)',
													'rgba(153, 102, 255, 0.5)',
													'rgba(255, 206, 86, 0.5)',
													'rgba(255, 159, 64, 0.5)',
													'rgba(55, 55, 55, 0.5)',
													'rgba(255, 99, 132, 0.5)',
												],
											},
										],
									}}
								/>
							</div>
						</CardContent>
					</Card>
				</TabsContent>

				<TabsContent value="signers">
					<Card>
						<CardHeader>
							<CardTitle>Signer Analytics</CardTitle>
							<CardDescription>
								Insights into individual signer behaviors
							</CardDescription>
						</CardHeader>
						<CardContent>
							<div className="h-96 flex items-center justify-center text-gray-500">
								<Doughnut
									ref={chartRef}
									options={{
										responsive: true,
										plugins: {
											legend: {
												display: false,
											},
										},
									}}
									data={{
										labels: Array.from(uniqueSigners.keys().map((key) => uniqueSigners.get(key)?.name || "Unknown")),
										datasets: [
											{
												data: (() => {
													let res : number[] = [];
													uniqueSigners.forEach((signer) => {
														res.push(signer.signed);
														res.push(signer.declined);
														res.push(signer.total - signer.signed - signer.declined);
													});
													return res;
												})(),
												backgroundColor: [
													"#10b981",
													"#ef4444",
													"#4c4f66ff",
												],
												label: 'Signer Actions - Signed / Declined / Pending',
											},
											{
												data: (() => {
													let res : number[] = [];
													uniqueSigners.forEach((signer) => {
														res.push(signer.total);
													});
													return res;
												})(),
												backgroundColor: getRandomHexColor(uniqueSigners.size),
											},
										],
									}}
								/>
							</div>
						</CardContent>
					</Card>
				</TabsContent>
			</Tabs>
		</div>
	);
}
