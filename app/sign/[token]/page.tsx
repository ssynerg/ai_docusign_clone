"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import DocumentViewer from "@/components/document/viewer";
import { getStorageDir } from "@/lib/storage";
import { CloudProvider } from "@prisma/client";

// -----------------------------
// Type Definitions
// -----------------------------
interface Signer {
  name: string;
  email: string;
  document?: {
    title: string;
    cloudStoragePath: string;
    provider: CloudProvider;
  };
}

export default function SignPage() {
  const { token } = useParams();
  const [loading, setLoading] = useState(true);
  const [signer, setSigner] = useState<Signer>();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchSigner = async () => {
      try {
        console.log("Fetching signer for token:", token);
        const res = await fetch(`/api/signers/verify?token=${token}`);
        if (!res.ok) throw new Error("Invalid or expired link");
        const data = await res.json();
        setSigner(data);
      } catch (err: any) {
        console.error("Here:" + err.message);
      } finally {
        setLoading(false);
      }
    };
    fetchSigner();
  }, [token]);

  if (loading) return <div className="flex items-center justify-center h-screen">Loading...</div>;
  if (error) return <div className="text-center text-red-500 mt-10">{error}</div>;
  if (!signer) return <div className="text-center text-red-500 mt-10">Signer not found.</div>;
  if (!signer.document) return <div className="text-center text-red-500 mt-10">Document not found.</div>;
  return (
    <div className="flex flex-col h-screen items-center bg-gray-50 p-2">
      <div className="shrink">
        <h1 className="text-2xl font-semibold mb-4">
          Hello, {signer.name}! 👋
        </h1>
        <p className="mb-6">You're signing document: <strong>{signer.document?.title}</strong></p>
      </div>
      <div className="flex-1 w-full px-8 min-h-0">
        <DocumentViewer location={signer.document.cloudStoragePath} provider={signer.document.provider} />
      </div>
      <div className="flex-shrink-0 px-8 pb-6">
        <button
          className="mt-6 bg-blue-600 text-white px-6 py-2 rounded hover:bg-blue-700"
          onClick={async () => {
            await fetch("/api/signers/complete", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ token }),
            });
            alert("Thank you! Your document has been signed successfully.");
          }}
        >
          Sign & Submit
        </button>
      </div>
    </div>
  );
}
