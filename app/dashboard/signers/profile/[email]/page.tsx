'use client';

import Link from "next/link";
import { Mail } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useEffect, useState } from "react";

interface IndividualSignerStats {
	id: string | null;
	name: string;
	email: string;
	companyName: string | null;
	image: string | null;
	documentsCount: number;
	completedCount: number;
	pendingCount: number;
	documentIds: string[];
}

export default function SignerProfile({
	params,
}: {
	params: { email: string };
}) {
	const [signer, setSigner] = useState<IndividualSignerStats>();
	const [loading, setLoading] = useState(true);

	useEffect(() => {
		const fetchSigners = async () => {
			try {
				// Ensure email is properly encoded for URL
				const cleanEmail = decodeURIComponent(params.email); // First decode any encoded params
				const response = await fetch(
					`/api/signers/${encodeURIComponent(cleanEmail)}/profile`
				);
				if (response.ok) {
					const data = await response.json();
					setSigner(data); // Remove .signers as the API returns the data directly
				}
			} catch (error) {
				console.error("Failed to fetch signers:", error);
			} finally {
				setLoading(false);
			}
		};

		fetchSigners();
	}, []);

	if (loading) {
		return <div>Loading...</div>;
	}

	if (!signer) {
		return <div>Signer not found.</div>;
	}

	return (
		<Card key={signer.id + signer.email}>
			<CardContent className="p-6">
				<div className="flex items-center justify-between">
					<div className="flex items-center space-x-4">
						<Avatar className="h-12 w-12">
							<AvatarFallback className="bg-blue-100 text-blue-600 font-semibold">
								{signer.name
									.split(" ")
									.map((n: string) => n[0].toUpperCase())
									.join("")}
							</AvatarFallback>
						</Avatar>
						<div>
							<h3 className="font-semibold text-gray-900">
								{signer.name}
							</h3>
							<p className="text-sm text-gray-600 flex items-center space-x-1">
								<Mail className="w-3 h-3" />
								<span>{signer.email}</span>
							</p>
						</div>
					</div>
					<div className="flex items-center space-x-6">
						<div className="text-center">
							<p className="text-2xl font-bold text-gray-900">
								{signer.documentsCount}
							</p>
							<p className="text-sm text-gray-600">Total</p>
						</div>
						<div className="text-center">
							<p className="text-2xl font-bold text-yellow-600">
								{signer.pendingCount}
							</p>
							<p className="text-sm text-gray-600">Pending</p>
						</div>
						<div className="text-center">
							<p className="text-2xl font-bold text-green-600">
								{signer.completedCount}
							</p>
							<p className="text-sm text-gray-600">Completed</p>
						</div>
						<Link
							href="/dashboard/signers/profile/[email]"
							as={`/dashboard/signers/profile/${encodeURIComponent(
								signer.email
							)}`}
						>
							<Button variant="outline">View Documents</Button>
						</Link>
					</div>
				</div>
			</CardContent>
		</Card>
	);
}
