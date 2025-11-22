"use client";

import { useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import { useRouter, useParams } from "next/navigation";
import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import {
  ArrowLeft,
  Download,
  Save,
  FileText,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import PdfFieldOverlay from "@/components/documents/PdfFieldOverlay";
import { CloudProvider } from "@prisma/client";

interface DocumentField {
  id: string;
  fieldType: string;
  label: string;
  required: boolean;
  pageNumber: number | null;
  x: number;
  y: number;
  width: number;
  height: number;
  value: string | null;
  assignedToId: string | null;
}

interface DocumentDetails {
  id: string;
  title: string;
  description: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  cloudStoragePath: string;
  cloudProvider: CloudProvider;
  sender: { id: string; name: string; email: string };
  signers: Array<{
    id: string;
    email: string;
    name: string | null;
    status: string;
    signedAt: string | null;
  }>;
  fields?: DocumentField[];
}

export default function DocumentDetailPage() {
  const { data: session } = useSession();
  const router = useRouter();
  const params = useParams();
  const documentId = params?.id as string;

  const [document, setDocument] = useState<DocumentDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const fetchDocument = async () => {
      try {
        const res = await fetch(`/api/documents/${documentId}`, { credentials: "include" });
        const data = await res.json();
        setDocument(data);
      } catch (err) {
        console.error("Failed to fetch document:", err);
      } finally {
        setLoading(false);
      }
    };
    if (documentId) fetchDocument();
  }, [documentId]);

  const handleDownload = async () => {
    setDownloading(true);
    try {
      const res = await fetch(`/api/documents/${documentId}/download`, { credentials: "include" });
      if (res.ok) {
        const { downloadUrl } = await res.json();
        window.open(downloadUrl, "_blank");
      }
    } catch (err) {
      console.error(err);
    } finally {
      setDownloading(false);
    }
  };

  if (loading)
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin h-12 w-12 border-b-2 border-blue-600 rounded-full" />
      </div>
    );

  if (!document || !document.cloudStoragePath)
    return (
      <div className="p-6 text-center">
        <FileText className="w-12 h-12 text-gray-400 mx-auto mb-4" />
        <h3 className="text-lg font-medium text-gray-900 mb-2">Document not found</h3>
        <Link href="/dashboard/documents">
          <Button>Back</Button>
        </Link>
      </div>
    );

  return (
    <>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/dashboard/documents">
            <Button variant="outline" size="sm">
              <ArrowLeft className="w-4 h-4 mr-2" /> Back
            </Button>
          </Link>
          <div>
            <h1 className="text-3xl font-bold">{document.title}</h1>
            <p className="text-gray-600">
              Created{" "}
              {formatDistanceToNow(new Date(document.createdAt), { addSuffix: true })}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button onClick={handleDownload} disabled={downloading} variant="outline">
            <Download className="w-4 h-4 mr-2" />
            {downloading ? "Downloading…" : "Download"}
          </Button>
          <Button disabled={saving}>
            <Save className="w-4 h-4 mr-2" />
            {saving ? "Saving…" : "Save Fields"}
          </Button>
        </div>
      </div>

      <div className="w-full h-full p-4">
        {(() => {
          const rawPath = document.cloudStoragePath || "";
          // ✅ Normalize the path
          const pdfUrl = rawPath.startsWith("/api/files/")
            ? rawPath
            : `/api/files/${rawPath.replace(/^\/?/, "")}`;

          return (
            <PdfFieldOverlay
              pdfUrl={pdfUrl}
              documentId={document.id}
              mode={document.status === 'COMPLETED' ? 'view' : 'edit'}
              fields={document.fields || []}
              signers={document.signers}
            />
          );
        })()}
      </div>
    </>
  );
}