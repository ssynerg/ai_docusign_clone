"use client";

import { useEffect, useState } from "react";
import DocumentViewer from "@/components/document/viewer";
import { Button } from "@/components/ui/button";
import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import SignersForm from "@/components/documents/SignersForm";
import type { Signer } from "@/lib/types";
import { useToast } from "@/hooks/use-toast";

interface TemplateDetails {
	id: string;
	name: string;
	description: string;
	content: string;
	createdAt: string;
	updatedAt: string;
	cloudStoragePath: string;
	cloudProvider: string;
}

export default function TemplatePage({ params }: { params: { id: string } }) {
	const [template, setTemplate] = useState<TemplateDetails | null>(null);
	const [signers, setSigners] = useState<Signer[]>([{ email: "", name: "" }]);
	const [loading, setLoading] = useState(true);
	const [pdfUrl, setPdfUrl] = useState<string>("");
	const { toast } = useToast();
	const { id } = params;

	useEffect(() => {
		const fetchTemplate = async () => {
			try {
				setLoading(true);
				const response = await fetch(`/api/templates/${id}`);
				if (!response.ok) {
					const errorData = await response.json().catch(() => ({}));
					throw new Error(errorData.error || "Failed to fetch template");
				}
				const data = await response.json();
				setTemplate(data);
			} catch (error) {
				const errorMessage = error instanceof Error ? error.message : "Failed to load template";
				toast({
					title: "Error",
					description: errorMessage,
					variant: "destructive",
				});
			} finally {
				setLoading(false);
			}
		};

		fetchTemplate();
	}, [id, toast]);

	// Fetch secure URL when template changes
	useEffect(() => {
		let interval: NodeJS.Timeout | null = null;

		const fetchSecureUrl = async () => {
			if (!id) {
				setPdfUrl("");
				return;
			}

			try {
				const res = await fetch(`/api/templates/${id}/secure-url`, {
					credentials: "include",
				});

				if (!res.ok) {
					console.error("Failed to fetch secure URL");
					return;
				}

				const data = await res.json();
				setPdfUrl(data.url);

				// Refresh URL every 4 minutes (before 5 min expiry)
				interval = setInterval(async () => {
					const refreshRes = await fetch(`/api/templates/${id}/secure-url`, {
						credentials: "include",
					});
					if (refreshRes.ok) {
						const refreshData = await refreshRes.json();
						setPdfUrl(refreshData.url);
					}
				}, 4 * 60 * 1000);
			} catch (err) {
				console.error("Error fetching secure URL:", err);
			}
		};

		fetchSecureUrl();

		return () => {
			if (interval) {
				clearInterval(interval);
			}
		};
	}, [id]);

	if (loading) {
		return (
			<div className="flex items-center justify-center min-h-screen">
				<div className="animate-spin h-12 w-12 border-b-2 border-blue-600 rounded-full" />
			</div>
		);
	}

	if (!template) {
		return (
			<div className="p-6 text-center">
				<h3 className="text-lg font-medium text-gray-900 mb-2">Template not found</h3>
				<Link href="/dashboard/templates">
					<Button variant="outline">Back to Templates</Button>
				</Link>
			</div>
		);
	}

	if (!pdfUrl) {
		return (
			<div className="flex items-center justify-center min-h-screen">
				<div className="animate-spin h-12 w-12 border-b-2 border-blue-600 rounded-full" />
			</div>
		);
	}

	return (
        <div className="p-6">
            <div className="flex items-center space-x-2 mb-4">
                <Link href="/dashboard/templates">
                    <Button variant="ghost" size="lg">
                        <ChevronLeft />
                    </Button>
                </Link>
                <div className="flex flex-col space-y-1">
                    <h1 className="text-2xl font-bold">Template: {template.name}</h1>
                    <p className="ms-1 text-sm text-gray-600">{template.description}</p>
                </div>
            </div>
            <div className="flex flex-col lg:flex-row gap-6 h-[calc(100vh-180px)]">
                {/* Left side - Document Viewer */}
                <div className="flex-1 min-w-0">
                    <div className="w-full h-full">
                        <DocumentViewer
                            location={pdfUrl}
                            provider={template.cloudProvider}
                        />
                    </div>
                </div>
                {/* Right side - Signers Form */}
                <div className="w-full lg:w-96 flex-shrink-0">
                    <SignersForm
                        signers={signers}
                        onSignersChange={setSigners}
                        title="Template Signers"
                        description="People who will sign documents created from this template"
                    />
                </div>
            </div>
        </div>
	);
}
