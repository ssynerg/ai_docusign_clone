export default function DocumentViewer({ location }: { location: string }) {
	// Ensure URL has proper protocol and is properly formatted
	const getFullUrl = (path: string) => {
		// If it's already a full URL, return as is
		if (path.startsWith('http://') || path.startsWith('https://')) {
			return path;
		}

		// Ensure path starts with /
		const normalizedPath = path.startsWith('/') ? path : `/${path}`;
		
		// Create absolute URL from the root
		return `${window.location.origin}${normalizedPath}`;
	};

	const fullUrl = getFullUrl(location);
	console.log('Document viewer URL:', fullUrl);

	return (
		<iframe
			src={fullUrl}
			width="100%"
			height="100%"
			className="border rounded-md shadow"
			sandbox="allow-same-origin allow-scripts allow-forms"
		/>
	);
}
