"use client";
import { CloudProvider } from "@prisma/client";
import { useEffect, useState } from "react";
import React from "react";
import PdfViewer from "@/components/pdf/PdfViewer";

// export default function DocumentViewer({
// 	location,
// 	provider,
// }: {
// 	location: string;
// 	provider: CloudProvider;
// }) {
// 	/**
// 	 * To use this component all you must do is provide the location given by the database and cloud provider in the same entry
// 	 * This component will handle fetching the actual serving URL and embedding it in an iframe for viewing.
// 	 * It uses the /api/files/location endpoint to resolve the actual URL.
// 	 */

// 	const [fullUrl, setFullUrl] = useState<string>("");
// 	const [resolving, setResolving] = useState<boolean>(true);

// 	useEffect(() => {
// 		const getFullUrl = async (path: string, provider: CloudProvider) => {
// 			try {
// 				const res = await fetch(
// 					`/api/files/location?path=${path}&provider=${provider}`
// 				);
// 				if (!res.ok) throw new Error("Failed to resolve file location");
// 				const data = await res.json();
// 				setFullUrl(data.storage);
// 				setResolving(false);
// 				return data.storage;
// 			} catch (err) {
// 				console.error("Error fetching storage location:", err);
// 			}
// 		};

// 		getFullUrl(location, provider);
// 	}, [location, provider]);

// 	if (resolving) {
// 		return <div className="flex items-center justify-center h-64">Loading document...</div>;
// 	}

// 	return (
// 		<div className="h-full w-full">
// 			<iframe
// 				src={fullUrl}
// 				className="border rounded-md shadow w-full h-full"
// 			/>
// 		</div>
// 	);
// }

export default function DocumentViewer({ location, provider, documentId }: { location: string; provider?: string; documentId?: string }) {
  // location is the URL to the PDF (e.g. /api/files/...)
  // documentId is used for annotations persistence; if you pass documentData.id from parent, great.
  const docId = documentId || (location ? location.split("/").pop() ?? "unknown" : "unknown");
  return <PdfViewer url={location} documentId={docId} />;
}
