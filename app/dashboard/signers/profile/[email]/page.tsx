"use client";

import { Mail, Clock, CheckCircle, Eye } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import Link from "next/link";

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
	documents: Array<{
		id: string;
		title: string;
		status: string;
	}>;
}

export default function SignerProfile({
	params,
}: {
	params: { email: string };
}) {
	const [signer, setSigner] = useState<IndividualSignerStats>();
	const [loading, setLoading] = useState(true);

    //TODO: Handle wrapping, comment, and import more data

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
		<>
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
								<p className="text-sm text-gray-600">
									Completed
								</p>
							</div>
						</div>
					</div>
				</CardContent>
			</Card>

			<Card className="mt-6">
				<CardHeader>
					<CardTitle>
                        <div className="flex items-center gap-2">
                            <div className={`p-3 rounded-lg bg-orange-100 flex-initial`}>
                                <Clock className={`w-6 h-6 text-orange-600`} />
                            </div>
                            Pending Documents
                        </div>
					</CardTitle>
					<CardDescription>
						These documents shared that are pending their signature.
					</CardDescription>
				</CardHeader>
				<CardContent className="p-6">
                    {signer.pendingCount === 0 ? (
                        <p className="text-gray-600">No pending documents.</p>
                    ) : (
                        <div className="flex flex-wrap gap-2">
                            {
                            signer.documents
                                .filter(doc => doc.status === 'PENDING')
                                .map(doc => (
                                    <div key={doc.id} className="mb-4 p-4 border rounded-lg basis-1/6 flex-grow-0">
                                        <div className="flex flex-col items-center">
                                            <h3 className="font-semibold text-gray-900">{(doc.title.length > 21) ? doc.title.slice(0, 20) + '...' : doc.title}</h3>
                                            <Link href={`/dashboard/documents/${doc.id}`}>
                                                <Button variant="outline" size="sm">
                                                    <Eye className="w-4 h-4 mr-2" />
                                                    View
                                                </Button>
                                            </Link>
                                        </div>
                                    </div>
                                ))
                            }
                        </div>
                        )
                    }
                </CardContent>
			</Card>

            			<Card className="mt-6">
				<CardHeader>
					<CardTitle>
                        <div className="flex items-center gap-2">
                            <div className={`p-3 rounded-lg bg-green-100 flex-initial`}>
                                <CheckCircle className={`w-6 h-6 text-green-600`} />
                            </div>
                            Completed Documents
                        </div>
					</CardTitle>
					<CardDescription>
						These documents shared that have their signature.
					</CardDescription>
				</CardHeader>
				<CardContent className="p-6">
                    {signer.completedCount === 0 ? (
                        <p className="text-gray-600">No completed documents.</p>
                    ) : (
                        <div className="flex flex-wrap gap-2">
                            {
                            signer.documents
                                .filter(doc => doc.status === 'COMPLETED')
                                .map(doc => (
                                    <div key={doc.id} className="mb-4 p-4 border rounded-lg basis-1/6 flex-grow-0">
                                        <div className="flex flex-col items-center">
                                            <h3 className="font-semibold text-gray-900">{(doc.title.length > 21) ? doc.title.slice(0, 20) + '...' : doc.title}</h3>
                                            <Link href={`/dashboard/documents/${doc.id}`}>
                                                <Button variant="outline" size="sm">
                                                    <Eye className="w-4 h-4 mr-2" />
                                                    View
                                                </Button>
                                            </Link>
                                        </div>
                                    </div>
                                ))
                            }
                        </div>
                        )
                    }
                </CardContent>
			</Card>
		</>
	);
}
