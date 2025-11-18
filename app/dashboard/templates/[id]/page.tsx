"use client";

import { useEffect, useState } from "react";
import DocumentViewer from "@/components/document/viewer";

interface TemplateDetails {
	id: string;
	title: string;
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
		<div className="w-full h-full p-4">
			<DocumentViewer
				location={pdfUrl}
				provider={template.cloudProvider}
			/>
		</div>
	);
}
