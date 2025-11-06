import { CloudProvider } from "@prisma/client";
import { useEffect, useState } from "react";

export default function DocumentViewer({
	location,
	provider,
}: {
	location: string;
	provider: CloudProvider;
}) {
	const [fullUrl, setFullUrl] = useState<string>("");
	const [resolving, setResolving] = useState<boolean>(true);

	useEffect(() => {
		const getFullUrl = async (path: string, provider: CloudProvider) => {
			try {
				console.log("Resolving storage location for path:", path, "and provider:", provider);
				const res = await fetch(
					`/api/files/location?path=${path}&provider=${provider}`
				);
				if (!res.ok) throw new Error("Failed to resolve file location");
				const data = await res.json();
				console.log("Storage location resolved to URL:", data.storage);
				setFullUrl(data.storage);
				setResolving(false);
				return data.storage;
			} catch (err) {
				console.error("Error fetching storage location:", err);
			}
		};

		getFullUrl(location, provider);
	}, [location, provider]);

	if (resolving) {
		return <div className="flex items-center justify-center h-64">Loading document...</div>;
	}

	console.log("Rendering iframe with URL:", fullUrl);

	return (
		<div className="h-full w-full">
			<iframe
				src={fullUrl}
				className="border rounded-md shadow w-full h-full"
				sandbox="allow-same-origin allow-scripts allow-forms"
			/>
		</div>
	);
}
