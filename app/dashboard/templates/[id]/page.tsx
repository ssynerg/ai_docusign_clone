"use client";

import { useEffect, useState } from "react";
import DocumentViewer from "@/components/document/viewer";
import { Button } from "@/components/ui/button";
import { ChevronLeft } from "lucide-react";
import Link from "next/link";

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
	const { id } = params;

	useEffect(() => {
		const fetchTemplate = async () => {
			try {
				const response = await fetch(`/api/templates/${id}`);
				if (!response.ok) {
					throw new Error("Failed to fetch template");
				}
				const data = await response.json();
				setTemplate(data);
			} catch (error) {
				console.error("Error fetching template:", error);
			}
		};

		fetchTemplate();
	}, [id]);

	if (!template) {
		return <div>Loading...</div>;
	}

	const rawPath = template.cloudStoragePath || "";
	const pdfUrl = rawPath.startsWith("/api/files/")
		? rawPath
		: `/api/files/${rawPath.replace(/^\/?/, "")}`;

	return (
        <div className="p-6">
            <div className="flex items-center space-x-2">
                <Link href="/dashboard/templates">
                    <Button variant="ghost" size="lg" className="mb-2">
                        <ChevronLeft />
                    </Button>
                </Link>
                <div className="flex flex-col space-y-1">
                    <h1 className="text-2xl font-bold">Template: {template.name}</h1>
                    <p className="ms-1 text-sm text-gray-600">{template.description}</p>
                </div>
            </div>
            <div className="w-full h-full p-4">
                <DocumentViewer
                    location={pdfUrl}
                    provider={template.cloudProvider}
                    />
            </div>
        </div>
	);
}
