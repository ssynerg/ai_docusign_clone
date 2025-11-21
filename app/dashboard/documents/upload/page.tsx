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

import {
  Upload,
  FileText,
  X,
  Plus,
  ArrowLeft,
  Loader2,
  RefreshCw,
} from "lucide-react";

import { NotificationType } from "@prisma/client";
import { useToast } from "@/hooks/use-toast";

// Dynamic imports for React-PDF
const Document = dynamic(() => import("react-pdf").then((m) => m.Document), {
  ssr: false,
});
const Page = dynamic(() => import("react-pdf").then((m) => m.Page), {
  ssr: false,
});

// PDF Worker
if (typeof window !== "undefined") {
  import("react-pdf").then(({ pdfjs }) => {
    pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.js";
  });
}

// Viewer
import DocumentViewer from "@/components/document/viewer";

export default function UploadDocumentPage() {
  const { data: session } = useSession();
  const router = useRouter();
  const { toast } = useToast();

  const [uploading, setUploading] = useState(false);
  const [ocrRunning, setOcrRunning] = useState(false);

  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");

  const [signers, setSigners] = useState([{ email: "", name: "" }]);

  const [documents, setDocuments] = useState<any[]>([]);
  const [selectedDoc, setSelectedDoc] = useState<any>(null);

  const [documentData, setDocumentData] = useState<any>(null);

  const topRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Load documents
  useEffect(() => {
    fetch("/api/documents")
      .then((res) => res.json())
      .then((data) => setDocuments(data.documents || []))
      .catch(console.error);
  }, []);

  // ==========================
  // File change
  // ==========================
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

  const updateSigner = (i: number, field: "email" | "name", value: string) =>
    setSigners(
      signers.map((s, idx) =>
        idx === i ? { ...s, [field]: value } : s
      )
    );

  // ==========================
  // Upload handler
  // ==========================
  const handleSubmit = async (e: any) => {
    e.preventDefault();

    if (!file) {
      toast({ title: "No file selected" });
      return;
    }

    if (signers.some((s) => !s.email)) {
      toast({
        title: "Missing signer emails",
        description: "Every signer must have an email.",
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
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setSelectedDoc(data.document);
      setDocumentData(data.document);

      toast({ title: "Upload successful" });

      // Scroll down
      setTimeout(
        () => topRef.current?.scrollIntoView({ behavior: "smooth" }),
        300
      );

      // Run OCR immediately
      await runOCR(data.document.id);
    } catch (err) {
      toast({ title: "Upload failed", description: String(err) });
    } finally {
      setUploading(false);
    }
  };

  // ==========================
  // OCR Handler
  // ==========================
  const runOCR = async (docId: string) => {
    setOcrRunning(true);
    try {
      await fetch(`/api/documents/${docId}/ocr`, {
        method: "POST",
      });

      const fieldRes = await fetch(`/api/documents/${docId}/fields`);
      const fieldData = await fieldRes.json();

      setDocumentData((prev: any) => ({
        ...prev,
        fields: fieldData.fields || [],
      }));

      toast({ title: "OCR complete" });
    } catch (err) {
      toast({ title: "OCR failed", description: String(err) });
    } finally {
      setOcrRunning(false);
    }
  };

  // ==========================
  // Save + send invites
  // ==========================
  const handleSave = async () => {
    if (!selectedDoc) return;

    try {
      // Save summary and fields locally
      await fetch(`/api/documents/${selectedDoc.id}/save`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: selectedDoc.title,
          aiSummary: documentData.aiSummary,
        }),
      });

      // Send signer invites
      const emailRes = await fetch("/api/signers/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          documentId: selectedDoc.id,
          signers,
        }),
      });

      if (emailRes.ok) {
        toast({ title: "Invites sent" });

        await fetch("/api/dashboard/notifications/create", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: session?.user?.email,
            subject: "Document Created",
            message: `Your document "${selectedDoc.title}" has been created and invitations sent.`,
            type: NotificationType.DOCUMENT_SENT,
            documentId: selectedDoc.id,
          }),
        });

        router.replace("/dashboard/documents");
      } else {
        toast({ title: "Save OK", description: "Invite failed." });
      }
    } catch (err) {
      toast({ title: "Save failed", description: String(err) });
    }
  };

  return (
    <div className="flex flex-col h-screen w-full overflow-hidden">
      <div ref={topRef} />

      {/* HEADER */}
      <div className="flex items-center p-2 border-b bg-gray-50">
        <Link href="/dashboard/documents">
          <Button variant="outline" size="sm">
            <ArrowLeft className="w-4 h-4 mr-1" /> Back
          </Button>
        </Link>

        <div className="ml-4">
          <h1 className="text-xl font-bold">Documents</h1>
          <p className="text-sm text-gray-600">Upload & prepare documents</p>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar */}
        <aside className="w-20 md:w-64 border-r bg-white overflow-y-auto">
          <div className="p-4 border-b flex justify-between items-center">
            <h2 className="font-semibold">Documents</h2>

            <Button
              size="sm"
              onClick={() => {
                setFile(null);
                setDocumentData(null);
                setSelectedDoc(null);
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
              }}
              className={`p-3 cursor-pointer border-b ${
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

        {/* Main Panel */}
        <main className="flex-1 overflow-y-auto p-4">

          {/* Upload Form */}
          {!documentData && (
            <form
              onSubmit={handleSubmit}
              className="space-y-6 max-w-3xl mx-auto"
            >
              {/* Upload Card */}
              <Card>
                <CardHeader>
                  <CardTitle>Upload Document</CardTitle>
                  <CardDescription>PDF only</CardDescription>
                </CardHeader>

                <div className="p-4">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf"
                    className="hidden"
                    id="file-upload"
                    onChange={handleFileChange}
                  />

                  <label
                    htmlFor="file-upload"
                    className="border-2 border-dashed p-8 text-center cursor-pointer"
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

              {/* Document Info */}
              <Card>
                <CardHeader>
                  <CardTitle>Document Details</CardTitle>
                </CardHeader>

                <div className="p-4 space-y-4">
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
                        onChange={(e) =>
                          updateSigner(i, "name", e.target.value)
                        }
                      />

                      <Input
                        placeholder="Email"
                        type="email"
                        value={s.email}
                        onChange={(e) =>
                          updateSigner(i, "email", e.target.value)
                        }
                        required
                      />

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
                    <Upload className="w-4 h-4 mr-2" /> Upload
                  </>
                )}
              </Button>
            </form>
          )}

          {/* Document + OCR Editor */}
          {documentData && (
            <div className="flex gap-4">

              {/* PDF Viewer */}
              <div className="w-2/3 border bg-white p-4 rounded shadow">
                <DocumentViewer
                  location={`/api/files/${documentData.cloudStoragePath.replace(/^\/?/, "")}`}
                  provider={documentData.cloudProvider}
                  documentId={documentData.id}
                />
              </div>

              {/* Right Panel */}
              <div className="flex-1 flex flex-col gap-4">

                {/* OCR Button */}
                <Button
                  onClick={() => runOCR(documentData.id)}
                  disabled={ocrRunning}
                  className="bg-blue-600 text-white"
                >
                  {ocrRunning ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin mr-2" />
                      Detecting Fields...
                    </>
                  ) : (
                    <>
                      <RefreshCw className="w-4 h-4 mr-2" />
                      Run OCR Again
                    </>
                  )}
                </Button>

                {/* OCR FIELD LIST */}
                <Card>
                  <CardHeader>
                    <CardTitle>Detected Fields</CardTitle>
                    <CardDescription>
                      Automatically detected form fields
                    </CardDescription>
                  </CardHeader>

                  <div className="p-4 space-y-3 max-h-[50vh] overflow-y-auto">
                    {!documentData.fields?.length && (
                      <p className="text-gray-500 text-sm">No fields detected.</p>
                    )}

                    {documentData.fields?.map((f: any, i: number) => (
                      <div key={i} className="p-2 border rounded flex items-center gap-3">
                        <span className="bg-gray-200 text-xs px-2 py-1 rounded">
                          {f.fieldType}
                        </span>

                        <Input
                          value={f.label}
                          onChange={(e) => {
                            const updated = [...documentData.fields];
                            updated[i].label = e.target.value;
                            setDocumentData({ ...documentData, fields: updated });
                          }}
                          className="flex-1"
                        />

                        <span className="text-xs text-gray-400">
                          Pg {f.pageNumber}
                        </span>
                      </div>
                    ))}
                  </div>
                </Card>

                {/* AI Summary */}
                <Card>
                  <CardHeader>
                    <CardTitle>AI Summary</CardTitle>
                  </CardHeader>
                  <div className="p-3">
                    <Textarea
                      rows={6}
                      value={documentData.aiSummary || ""}
                      onChange={(e) =>
                        setDocumentData({
                          ...documentData,
                          aiSummary: e.target.value,
                        })
                      }
                    />
                  </div>
                </Card>

                <Button
                  onClick={handleSave}
                  className="bg-green-600 text-white"
                >
                  Save + Send Invites
                </Button>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
