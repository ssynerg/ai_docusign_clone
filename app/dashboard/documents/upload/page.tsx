"use client";

export const dynamic = "force-dynamic"; // ensure runtime evaluation, no prerender

import nextDynamic from "next/dynamic";
import { useState, useRef } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Upload,
  FileText,
  X,
  Plus,
  ArrowLeft,
  CheckCircle,
  Loader2,
} from "lucide-react";
import Link from "next/link";
import { toast } from "react-hot-toast";
import Draggable from "react-draggable";

// ✅ Dynamic imports for client-only React PDF components
const Document = nextDynamic(() => import("react-pdf").then((m) => m.Document), {
  ssr: false,
});
const Page = nextDynamic(() => import("react-pdf").then((m) => m.Page), {
  ssr: false,
});

// ✅ Configure pdf.js worker (local copy for production)
if (typeof window !== "undefined") {
  import("react-pdf").then(({ pdfjs }) => {
    pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.js"; // Served from /public
  });
}

export default function UploadDocumentPage() {
  const { data: session } = useSession();
  const router = useRouter();

  const [uploading, setUploading] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [signers, setSigners] = useState([{ email: "", name: "" }]);
  const [documentData, setDocumentData] = useState<any>(null);
  const [numPages, setNumPages] = useState<number | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.[0]) {
      const selected = e.target.files[0];
      setFile(selected);
      if (!title) setTitle(selected.name.replace(/\.[^/.]+$/, ""));
    }
  };

  const addSigner = () => setSigners([...signers, { email: "", name: "" }]);
  const removeSigner = (i: number) =>
    setSigners(signers.filter((_, idx) => idx !== i));
  const updateSigner = (i: number, field: "email" | "name", val: string) =>
    setSigners(signers.map((s, idx) => (idx === i ? { ...s, [field]: val } : s)));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return toast.error("Please select a file to upload");
    if (!title.trim()) return toast.error("Please provide a title");
    if (signers.some((s) => !s.email.trim()))
      return toast.error("All signers need emails");

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("title", title);
      formData.append("description", description);
      formData.append("signers", JSON.stringify(signers));

      const res = await fetch("/api/documents/upload", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Upload failed");
      }

      const data = await res.json();
      setDocumentData(data.document);
      toast.success("Document uploaded successfully!");
    } catch (err) {
      console.error("Upload error:", err);
      toast.error("Upload failed");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-8">
      {/* Header */}
      <div className="flex items-center space-x-4">
        <Link href="/dashboard/documents">
          <Button variant="outline" size="sm">
            <ArrowLeft className="w-4 h-4 mr-2" /> Back
          </Button>
        </Link>
        <div>
          <h1 className="text-3xl font-bold">Upload Document</h1>
          <p className="text-gray-600">Upload and view detected fields instantly</p>
        </div>
      </div>

      {/* Upload Form */}
      {!documentData && (
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* File Picker */}
          <Card>
            <CardHeader>
              <CardTitle>Document File</CardTitle>
              <CardDescription>Upload a PDF for signing</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center hover:border-blue-500 transition-colors">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf"
                  className="hidden"
                  id="file-upload"
                  onChange={handleFileChange}
                />
                <label htmlFor="file-upload" className="cursor-pointer block">
                  {file ? (
                    <div className="flex items-center justify-center gap-3">
                      <FileText className="w-8 h-8 text-blue-600" />
                      <div>
                        <p className="font-medium">{file.name}</p>
                        <p className="text-sm text-gray-500">
                          {(file.size / 1024 / 1024).toFixed(2)} MB
                        </p>
                      </div>
                      <Button type="button" variant="ghost" onClick={() => setFile(null)}>
                        <X className="w-4 h-4" />
                      </Button>
                    </div>
                  ) : (
                    <>
                      <Upload className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                      <p className="font-medium text-gray-900">
                        Click to upload or drag and drop
                      </p>
                      <p className="text-sm text-gray-600">PDF files only (max 10MB)</p>
                    </>
                  )}
                </label>
              </div>
            </CardContent>
          </Card>

          {/* Title / Description */}
          <Card>
            <CardHeader>
              <CardTitle>Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label>Document Title *</Label>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Enter document title"
                  required
                />
              </div>
              <div>
                <Label>Description</Label>
                <Textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={3}
                />
              </div>
            </CardContent>
          </Card>

          {/* Signers */}
          <Card>
            <CardHeader>
              <CardTitle>Signers</CardTitle>
              <CardDescription>People who must sign this document</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {signers.map((s, i) => (
                <div key={i} className="flex gap-4 items-end">
                  <div className="flex-1">
                    <Label>Name</Label>
                    <Input
                      value={s.name}
                      onChange={(e) => updateSigner(i, "name", e.target.value)}
                      placeholder="Signer name"
                    />
                  </div>
                  <div className="flex-1">
                    <Label>Email *</Label>
                    <Input
                      type="email"
                      value={s.email}
                      onChange={(e) => updateSigner(i, "email", e.target.value)}
                      placeholder="signer@example.com"
                      required
                    />
                  </div>
                  {signers.length > 1 && (
                    <Button type="button" variant="outline" onClick={() => removeSigner(i)}>
                      <X className="w-4 h-4" />
                    </Button>
                  )}
                </div>
              ))}
              <Button type="button" variant="outline" onClick={addSigner} className="w-full">
                <Plus className="w-4 h-4 mr-2" /> Add Signer
              </Button>
            </CardContent>
          </Card>

          {/* Submit */}
          <div className="flex justify-end">
            <Button type="submit" disabled={uploading}>
              {uploading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin mr-2" /> Uploading...
                </>
              ) : (
                <>
                  <Upload className="w-4 h-4 mr-2" /> Upload Document
                </>
              )}
            </Button>
          </div>
        </form>
      )}

      {/* PDF Viewer */}
      {documentData && (
        <div className="mt-10">
          <h2 className="text-2xl font-semibold mb-4 flex items-center">
            <CheckCircle className="w-5 h-5 text-green-500 mr-2" /> Document Uploaded
          </h2>

          <div className="flex gap-8">
            <div className="border rounded-lg shadow relative bg-white p-2">
              <Document
                file={documentData.cloudStoragePath || file}
                onLoadSuccess={({ numPages }) => setNumPages(numPages)}
              >
                {Array.from({ length: numPages || 0 }, (_, index) => (
                  <div key={`page_${index}`} className="relative">
                    <Page pageNumber={index + 1} scale={1.1} />
                    {documentData.suggestedFields?.map((field: any, i: number) => (
                      <Draggable
                        key={i}
                        defaultPosition={{ x: field.x, y: field.y }}
                        grid={[10, 10]}
                      >
                        <div
                          className="absolute border border-blue-600 bg-white/80 text-xs rounded p-1 cursor-move shadow"
                          style={{
                            width: field.width,
                            height: field.height,
                          }}
                        >
                          {field.label}
                        </div>
                      </Draggable>
                    ))}
                  </div>
                ))}
              </Document>
            </div>

            <div className="flex-1">
              <Card>
                <CardHeader>
                  <CardTitle>Heuristic Summary</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-gray-700 whitespace-pre-wrap">
                    {documentData.aiSummary || "No summary available."}
                  </p>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
