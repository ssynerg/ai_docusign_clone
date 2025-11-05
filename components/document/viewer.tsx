export default function DocumentViewer({ location }: { location: string }) {
	// Ensure URL has proper protocol and is properly formatted
	const getFullUrl = (path: string) => {
		// For local storage, we need to access it through the public URL
		if (path.startsWith('/uploads/')) {
			return `${process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'}${path}`;
		}
		
		// If it's already a full URL, return as is
		if (path.startsWith('http://') || path.startsWith('https://')) {
			return path;
		}

		// Default case: prepend the base URL
		return `${process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'}/uploads/${path}`;
	};

	const fullUrl = getFullUrl(location);
	console.log('Document viewer URL:', fullUrl);

	return (
		<iframe
			src={fullUrl}
			width="80%"
			height="800px"
			className="border rounded-md shadow"
			sandbox="allow-same-origin allow-scripts allow-forms"
		/>
	);
}
