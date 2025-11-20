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
} from "@/components/ui/card";
import { Upload, FileText, X, Plus, ArrowLeft, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import DocumentViewer from "@/components/document/viewer";
import { NotificationType } from "@prisma/client";

// Dynamic imports for React-PDF (client only)
const Document = dynamic(() => import("react-pdf").then((m) => m.Document), {
  ssr: false,
});
const Page = dynamic(() => import("react-pdf").then((m) => m.Page), {
  ssr: false,
});

// PDF.js worker setup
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
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [signers, setSigners] = useState([{ email: "", name: "" }]);

  const [documents, setDocuments] = useState<any[]>([]);
  const [selectedDoc, setSelectedDoc] = useState<any>(null);
  const [documentData, setDocumentData] = useState<any>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const topRef = useRef<HTMLDivElement | null>(null);

  // Load docs on mount
  useEffect(() => {
    fetch("/api/documents")
      .then((res) => res.json())
      .then((data) => setDocuments(data.documents || []))
      .catch(console.error);
  }, []);

  const handleFileChange = (e: any) => {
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

  // ------------------------------
  // Upload Handler
  // ------------------------------
  const handleSubmit = async (e: any) => {
    e.preventDefault();

    if (!file) {
      toast({ title: "No file selected" });
      return;
    }

    if (signers.some((s) => !s.email.trim())) {
      toast({
        title: "Invalid emails",
        description: "All signers need an email.",
      });
      return;
    }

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

      setDocuments((prev) => [...prev, data.document]);
      setSelectedDoc(data.document);
      setDocumentData(data.document);

      toast({ title: "Upload successful" });

      setTimeout(() => topRef.current?.scrollIntoView({ behavior: "smooth" }), 300);
    } catch (err) {
      console.error(err);
      toast({ title: "Upload failed" });
    } finally {
      setUploading(false);
    }
  };

  // ------------------------------
  // Save + Send Invites
  // ------------------------------
  const handleSave = async () => {
    if (!selectedDoc) return;

    try {
      await fetch(`/api/documents/${selectedDoc.id}/save`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: selectedDoc.title,
          aiSummary: selectedDoc.aiSummary,
          suggestedFields: selectedDoc.suggestedFields,
        }),
      });

      const emailRes = await fetch("/api/signers/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          documentId: selectedDoc.id,
          signers,
        }),
      });

      const emailData = await emailRes.json();

      if (emailRes.ok) {
        toast({ title: "Invites sent" });

        await fetch("/api/dashboard/notifications/create", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: session?.user?.email,
            subject: "Document Created",
            message: `Your document "${selectedDoc.title}" has been created and invites sent.`,
            type: NotificationType.DOCUMENT_SENT,
            documentId: selectedDoc.id,
          }),
        });

        router.replace("/dashboard/documents");
      } else {
        toast({
          title: "Save OK, but invites failed",
          description: emailData.error,
        });
      }
    } catch (err) {
      toast({ title: "Save failed", description: "Try again." });
    }
  };

  return (
    <div className="flex flex-col h-screen w-full overflow-hidden">
      <div ref={topRef} />

      {/* Header */}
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
        {/* Sidebar */}
        <aside className="border-r bg-white overflow-y-auto w-20 md:w-64">
          <div className="p-4 border-b flex justify-between items-center">
            <h2 className="font-semibold">Documents</h2>
            <Button
              size="sm"
              onClick={() => {
                setDocumentData(null);
                setSelectedDoc(null);
                setFile(null);
                setTitle("");
                setDescription("");
                setSigners([{ email: "", name: "" }]);
              }}
            >
              <Upload className="w-4 h-4 mr-1" /> New
            </Button>
          </div>

          {documents.map((doc) => (
            <div
              key={doc.id}
              onClick={() => {
                setSelectedDoc(doc);
                setDocumentData(doc);
                topRef.current?.scrollIntoView({ behavior: "smooth" });
              }}
              className={`p-3 border-b cursor-pointer ${
                selectedDoc?.id === doc.id ? "bg-gray-100" : "hover:bg-gray-50"
              }`}
            >
              <p className="font-medium truncate">{doc.title}</p>
              <p className="text-xs text-gray-500">{doc.fileType}</p>
            </div>
          ))}
        </aside>

        {/* Main Panel */}
        <main className="flex-1 overflow-y-auto min-w-0">
          {/* Upload form */}
          {!documentData && (
            <form onSubmit={handleSubmit} className="space-y-6 max-w-3xl mx-auto">
              {/* File uploader */}
              <Card>
                <CardHeader>
                  <CardTitle>Upload Document</CardTitle>
                  <CardDescription>PDF, DOC, DOCX only</CardDescription>
                </CardHeader>
                <div className="p-4">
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
                    className="block border-2 border-dashed p-8 text-center cursor-pointer"
                  >
                    {!file ? (
                      <>
                        <Upload className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                        <p>Click to upload or drag & drop</p>
                      </>
                    ) : (
                      <div className="flex items-center justify-center gap-3">
                        <FileText className="w-8 h-8 text-blue-600" />
                        <p>{file.name}</p>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => setFile(null)}
                        >
                          <X className="w-4 h-4" />
                        </Button>
                      </div>
                    )}
                  </label>
                </div>
              </Card>

              {/* Title */}
              <Card>
                <CardHeader>
                  <CardTitle>Details</CardTitle>
                </CardHeader>
                <div className="p-4 space-y-3">
                  <Label>Title *</Label>
                  <Input value={title} onChange={(e) => setTitle(e.target.value)} />

                  <Label>Description</Label>
                  <Textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </div>
              </Card>

              {/* Signers */}
              <Card>
                <CardHeader>
                  <CardTitle>Signers</CardTitle>
                </CardHeader>
                <div className="p-4 space-y-4">
                  {signers.map((s, i) => (
                    <div key={i} className="flex gap-4 items-center">
                      <Input
                        placeholder="Name"
                        value={s.name}
                        onChange={(e) => updateSigner(i, "name", e.target.value)}
                      />
                      <Input
                        type="email"
                        placeholder="Email *"
                        value={s.email}
                        onChange={(e) => updateSigner(i, "email", e.target.value)}
                        required
                      />
                      {signers.length > 1 && (
                        <Button type="button" variant="outline" onClick={() => removeSigner(i)}>
                          <X className="w-4 h-4" />
                        </Button>
                      )}
                    </div>
                  ))}

                  <Button type="button" variant="outline" onClick={addSigner}>
                    <Plus className="w-4 h-4 mr-2" /> Add Signer
                  </Button>
                </div>
              </Card>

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
            </form>
          )}

          {/* PDF Viewer + Editor */}
          {documentData && (
            <div className="flex gap-4 p-4 h-full">

              {/* SINGLE — Corrected PDF Viewer (duplicate removed) */}
              <div className="w-2/3 h-full border rounded shadow bg-white p-4">
                <DocumentViewer
                  location={`/api/files/${documentData.cloudStoragePath.replace(/^\/?/, "")}`}
                  provider={documentData.cloudProvider}
				  documentId={documentData.id}
                />
              </div>

              {/* Editor Panel */}
              <div className="flex-1 flex flex-col gap-4 min-w-0">

                {/* Summary */}
                <Card>
                  <CardHeader>
                    <CardTitle>AI Summary</CardTitle>
                  </CardHeader>
                  <div className="p-4">
                    <Textarea
                      rows={6}
                      value={documentData.aiSummary || ""}
                      onChange={(e) =>
                        setDocumentData({ ...documentData, aiSummary: e.target.value })
                      }
                    />
                  </div>
                </Card>

                {/* Fields */}
                <Card>
                  <CardHeader>
                    <CardTitle>Detected Fields</CardTitle>
                  </CardHeader>
                  <div className="p-4 space-y-3">
                    {documentData.suggestedFields?.map((f: any, i: number) => (
                      <div key={i} className="flex gap-2">
                        <Input
                          value={f.label || ""}
                          onChange={(e) => {
                            const updated = [...documentData.suggestedFields];
                            updated[i].label = e.target.value;
                            setDocumentData({ ...documentData, suggestedFields: updated });
                          }}
                          placeholder="Field Name"
                        />

                        <Input
                          value={f.value || ""}
                          onChange={(e) => {
                            const updated = [...documentData.suggestedFields];
                            updated[i].value = e.target.value;
                            setDocumentData({ ...documentData, suggestedFields: updated });
                          }}
                          placeholder="Value"
                        />
                      </div>
                    ))}
                  </div>
                </Card>

                <Button onClick={handleSave} className="bg-green-600 text-white">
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
