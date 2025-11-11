"use client";

import dynamic from "next/dynamic";
import { useState, useRef, useEffect } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";

import {
  Upload,
  FileText,
  X,
  Plus,
  ArrowLeft,
  Loader2,
} from "lucide-react";

import { useToast } from "@/hooks/use-toast";
import DocumentViewer from "@/components/document/viewer";
import { NotificationType } from "@prisma/client";

// ✅ Dynamic imports for React-PDF
const Document = dynamic(() => import("react-pdf").then((m) => m.Document), {
  ssr: false,
});
const Page = dynamic(() => import("react-pdf").then((m) => m.Page), {
  ssr: false,
});

// ✅ PDF.js worker setup
if (typeof window !== "undefined") {
  import("react-pdf").then(({ pdfjs }) => {
    pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.js";
  });
}

export default function UploadDocumentPage() {
  const { data: session } = useSession();
  const router = useRouter();
  const { toast } = useToast();

  const [uploading, setUploading] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState<string>("");
  const [description, setDescription] = useState<string>("");
  const [signers, setSigners] = useState<Array<{ email: string; name: string }>>([
    { email: "", name: "" },
  ]);
  const [documentData, setDocumentData] = useState<any>(null);
  const [documents, setDocuments] = useState<any[]>([]);
  const [selectedDoc, setSelectedDoc] = useState<any>(null);
  const [viewerWidth, setViewerWidth] = useState<number>(600);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const topRef = useRef<HTMLDivElement | null>(null);

  // ✅ Update viewer width responsively
  useEffect(() => {
    const updateWidth = () => setViewerWidth(0.4 * window.innerWidth);
    updateWidth();
    window.addEventListener("resize", updateWidth);
    return () => window.removeEventListener("resize", updateWidth);
  }, []);

  // 🧩 Load existing documents
  useEffect(() => {
    fetch("/api/documents")
      .then((res) => res.json())
      .then((data) => setDocuments(data.documents || []))
      .catch((err) => console.error("Doc load error:", err));
  }, []);

  // ✅ File selection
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
    setSigners(
      signers.map((s, idx) => (idx === i ? { ...s, [field]: val } : s))
    );

  // 🧱 Upload handler
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return toast({ title: "No file selected" });
    if (!title.trim()) return toast({ title: "Title required" });
    if (signers.some((s) => !s.email.trim()))
      return toast({ title: "All signers must have an email" });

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
        credentials: "include",
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");

      setDocumentData(data.document);
      setDocuments((prev) => [...prev, data.document]);
      setSelectedDoc(data.document);
      toast({ title: "Upload successful" });
      topRef.current?.scrollIntoView({ behavior: "smooth" });
    } catch (err) {
      console.error("Upload error:", err);
      toast({ title: "Upload failed" });
    } finally {
      setUploading(false);
    }
  };

  // 💾 Save editor changes
  const handleSave = async () => {
    if (!selectedDoc) {
      toast({ title: "No document selected" });
      return;
    }

    try {
      const res = await fetch(`/api/documents/${selectedDoc.id}/save`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: selectedDoc.title,
          aiSummary: selectedDoc.aiSummary,
          suggestedFields: selectedDoc.suggestedFields,
        }),
      });

      if (!res.ok) throw new Error("Failed to save document");

      toast({ title: "Document saved and invites sent" });
      router.replace("/dashboard/documents");
    } catch (err) {
      console.error("handleSave error:", err);
      toast({ title: "Error saving document" });
    }
  };

  return (
    <div className="flex flex-col h-screen w-full overflow-hidden">
      <div ref={topRef} />

      {/* HEADER */}
      <div className="flex items-center space-x-4 p-2 m-2 border-b bg-gray-50">
        <Link href="/dashboard/documents">
          <Button variant="outline" size="sm">
            <ArrowLeft className="w-4 h-4 mr-2" /> Back
          </Button>
        </Link>
        <div>
          <h1 className="text-2xl font-bold">Documents</h1>
          <p className="text-gray-600">Upload, View, and Edit documents</p>
        </div>
      </div>

      <div className="flex flex-1 bg-gray-50 overflow-hidden w-full min-w-0">
        {/* SIDEBAR */}
        <aside className="border-r rounded-md bg-white overflow-y-auto w-20 md:w-64">
          <div className="p-4 border-b flex justify-between items-center">
            <h2 className="font-semibold">Documents</h2>
            <Button
              size="sm"
              onClick={() => {
                setDocumentData(null);
                setFile(null);
                setTitle("");
                setDescription("");
                setSigners([{ email: "", name: "" }]);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
            >
              <Upload className="w-4 h-4 mr-1" /> New
            </Button>
          </div>

          {documents.length === 0 && (
            <p className="p-4 text-gray-400 text-sm">No documents yet.</p>
          )}
          {documents.map((doc) => (
            <div
              key={doc.id}
              onClick={() => {
                setSelectedDoc(doc);
                setDocumentData(doc);
                topRef.current?.scrollIntoView({ behavior: "smooth" });
              }}
              className={`p-3 border-b cursor-pointer ${
                selectedDoc?.id === doc.id
                  ? "bg-gray-100"
                  : "hover:bg-gray-50"
              }`}
            >
              <p className="font-medium truncate">{doc.title}</p>
              <p className="text-xs text-gray-500">{doc.fileType}</p>
            </div>
          ))}
        </aside>

        {/* MAIN WORKSPACE */}
        <main className="flex-1 overflow-y-auto min-w-0 p-4">
          {!documentData ? (
            <form
              onSubmit={handleSubmit}
              className="space-y-6 max-w-3xl mx-auto"
            >
              {/* FILE UPLOAD */}
              <Card>
                <CardHeader>
                  <CardTitle>Upload Document</CardTitle>
                  <CardDescription>
                    Select a PDF, DOC, or DOCX file to upload.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center hover:border-blue-500 transition-colors">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf,.doc,.docx"
                      className="hidden"
                      id="file-upload"
                      onChange={handleFileChange}
                    />
                    <label
                      htmlFor="file-upload"
                      className="cursor-pointer block"
                    >
                      {file ? (
                        <div className="flex items-center justify-center gap-3">
                          <FileText className="w-8 h-8 text-blue-600" />
                          <div>
                            <p className="font-medium">{file.name}</p>
                            <p className="text-sm text-gray-500">
                              {(file.size / 1024 / 1024).toFixed(2)} MB
                            </p>
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            onClick={() => setFile(null)}
                          >
                            <X className="w-4 h-4" />
                          </Button>
                        </div>
                      ) : (
                        <>
                          <Upload className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                          <p className="font-medium text-gray-900">
                            Click to upload or drag and drop
                          </p>
                          <p className="text-sm text-gray-600">
                            PDF, DOC, or DOCX only (max 10 MB)
                          </p>
                        </>
                      )}
                    </label>
                  </div>
                </CardContent>
              </Card>

              {/* TITLE / DESCRIPTION */}
              <Card>
                <CardHeader>
                  <CardTitle>Details</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <Label>Document Title *</Label>
                    <Input
                      value={title}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                        setTitle(e.target.value)
                      }
                      placeholder="Enter document title"
                      required
                    />
                  </div>
                  <div>
                    <Label>Description</Label>
                    <Textarea
                      value={description}
                      onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
                        setDescription(e.target.value)
                      }
                      rows={3}
                    />
                  </div>
                </CardContent>
              </Card>

              {/* SIGNERS */}
              <Card>
                <CardHeader>
                  <CardTitle>Signers</CardTitle>
                  <CardDescription>
                    People who must sign this document
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {signers.map((s, i) => (
                    <div key={i} className="flex gap-4 items-end">
                      <div className="flex-1">
                        <Label>Name</Label>
                        <Input
                          value={s.name}
                          onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                            updateSigner(i, "name", e.target.value)
                          }
                          placeholder="Signer name"
                        />
                      </div>
                      <div className="flex-1">
                        <Label>Email *</Label>
                        <Input
                          type="email"
                          value={s.email}
                          onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                            updateSigner(i, "email", e.target.value)
                          }
                          placeholder="signer@example.com"
                          required
                        />
                      </div>
                      {signers.length > 1 && (
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => removeSigner(i)}
                        >
                          <X className="w-4 h-4" />
                        </Button>
                      )}
                    </div>
                  ))}
                  <Button
                    type="button"
                    variant="outline"
                    onClick={addSigner}
                    className="w-full"
                  >
                    <Plus className="w-4 h-4 mr-2" /> Add Signer
                  </Button>
                </CardContent>
              </Card>

              {/* SUBMIT */}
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
          ) : (
            <div className="flex gap-4 h-full">
              {/* PDF VIEWER */}
              <div
                style={{
                  width: `${viewerWidth}px`,
                  height: "85vh",
                  border: "1px solid #ddd",
                  borderRadius: "8px",
                  boxShadow: "0 2px 4px rgba(0,0,0,0.1)",
                  background: "#fff",
                  padding: "0.5rem",
                }}
              >
                <DocumentViewer
                  location={`/api/files/${documentData.cloudStoragePath.replace(
                    /^\/?/,
                    ""
                  )}`}
                  provider={documentData.cloudProvider}
                  documentId={documentData.id}
                />
              </div>

              {/* EDITOR PANEL */}
              <div className="flex-1 flex flex-col gap-4">
                <Card>
                  <CardHeader>
                    <CardTitle>Heuristic Summary</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <Textarea
                      value={documentData.aiSummary || ""}
                      onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
                        setDocumentData({
                          ...documentData,
                          aiSummary: e.target.value,
                        })
                      }
                      rows={6}
                    />
                  </CardContent>
                </Card>

                <Button
                  onClick={handleSave}
                  className="bg-green-600 text-white px-4 py-2 rounded"
                >
                  Save Changes
                </Button>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
