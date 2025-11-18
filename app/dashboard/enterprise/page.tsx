"use client";

import { useEffect } from "react";

export default function EnterpriseDashboardPage() {
	useEffect(() => {
		function enterpriseInfo() {
			fetch("/api/enterprise/info")
				.then((response) => response.json())
				.then((data) => {
					console.log("Enterprise Info:", data);
				})
				.catch((error) => {
					console.error("Error fetching enterprise info:", error);
				});
		}

		enterpriseInfo();
	}, []);

	return (
		<div className="p-6">
			<h1 className="text-2xl font-bold mb-4">Enterprise Dashboard</h1>
			<p>
				Welcome to the Enterprise Dashboard. Here you can manage your
				enterprise account and view relevant statistics.
			</p>
		</div>
	);
}
