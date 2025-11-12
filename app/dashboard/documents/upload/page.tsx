"use client";

export const dynamic = "force-dynamic";

import nextDynamic from "next/dynamic";
import { useState, useRef, useEffect } from "react";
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
import { Upload, FileText, X, Plus, ArrowLeft, Loader2 } from "lucide-react";
import Link from "next/link";
import Draggable from "react-draggable";
// import dynamic from 'next/dynamic'; // for nextDynamic()
import { pdfjs } from "react-pdf"; // for pdfjs.GlobalWorkerOptions
import { useToast } from "@/hooks/use-toast";
import DocumentViewer from "@/components/document/viewer";

import { NotificationType } from "@prisma/client";

// ✅ React-PDF dynamic imports
const Document = nextDynamic(
	() => import("react-pdf").then((m) => m.Document),
	{
		ssr: false,
	}
);
const Page = nextDynamic(() => import("react-pdf").then((m) => m.Page), {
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
	const [title, setTitle] = useState("");
	const [description, setDescription] = useState("");
	const [signers, setSigners] = useState([{ email: "", name: "" }]);
	const [documentData, setDocumentData] = useState<any>(null);
	const [documents, setDocuments] = useState<any[]>([]);
	const [selectedDoc, setSelectedDoc] = useState<any>(null);
	const [numPages, setNumPages] = useState<number | null>(null);

	const fileInputRef = useRef<HTMLInputElement | null>(null);
	const topRef = useRef<HTMLDivElement | null>(null);

	// 🧩 Load documents on mount
	useEffect(() => {
		fetch("/api/documents")
			.then((res) => res.json())
			.then((data) => setDocuments(data.documents || []))
			.catch((err) => console.error("Doc load error:", err));
	}, []);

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
		if (!file) {
			toast({
				title: "No File Selected",
				description: "Please select a file to upload.",
			});
			return Error("No file selected");
		}
		if (!title.trim()) {
			toast({
				title: "Title Required",
				description: "Please provide a title for the document.",
			});
		}
		if (signers.some((s) => !s.email.trim())) {
			toast({
				title: "Invalid Signer Emails",
				description: "All signers must have an email address provided.",
			});
			return Error("All signers must have an email");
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
				credentials: "include", //ensures NextAuth session cookies are sent
			});

			const data = await res.json();
			if (!res.ok) throw new Error(data.error || "Upload failed");

			// ✅ Update state + switch to viewer
			setDocumentData(data.document);
			setDocuments((prev) => [...prev, data.document]);
			setSelectedDoc(data.document);
			toast({
				title: "Upload Successful",
				description: "Document uploaded successfully!",
			});

			// ✅ Auto scroll to top & focus PDF
			setTimeout(() => {
				if (topRef.current) {
					topRef.current.scrollIntoView({
						behavior: "smooth",
						block: "start",
					});
				}
			}, 300);
		} catch (err) {
			console.error("Upload error:", err);
			toast({
				title: "Upload Failed",
				description:
					"There was an error uploading the document. Please try again.",
			});
		} finally {
			setUploading(false);
		}
	};

	// 💾 Save editor changes
	const handleSave = async () => {
		if (!selectedDoc) {
			toast({
				title: "No Document Selected",
				description: "Please select a document to save changes.",
			});
			return;
		}

		try {
			// Save document data first
			const res = await fetch(`/api/documents/${selectedDoc.id}/save`, {
				method: "PATCH",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					title: selectedDoc.title,
					aiSummary: selectedDoc.aiSummary,
					suggestedFields: selectedDoc.suggestedFields,
				}),
			});

			if (!res.ok) {
				const errText = await res.text();
				console.error("Document save failed:", errText);
				throw new Error("Failed to save document");
			}

			// Trigger email only after successful save
			console.log("Sending email invites...");
			const emailRes = await fetch("/api/signers/invite", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					documentId: selectedDoc.id,
					signers,
				}),
			});

			const emailData = await emailRes.json();
			if (emailRes.ok && emailData.success) {
				let invitedCount = emailData.signersInvited;
				// Show appropriate toast based on number of invites sent
				if (invitedCount <= 0) {
					toast({
						title: "Document Saved with No Invites Sent",
						description:
							"No signers were invited. Please check for duplicate or incorrect emails.",
					});
				} else if (invitedCount < signers.length) {
					toast({
						title: "Document Saved but only Partial Invites Sent",
						description: `Only ${invitedCount} out of ${signers.length} signers were invited. Please check for duplicate emails.`,
					});
				} else {
					toast({
						title: "Document Saved and Invites Sent!",
						description:
							"Successfully invited " +
							signers.length +
							" users.",
					});
				}
				console.log("Emails sent:", emailData);

				// Create notification for the document creator
				try {
					await fetch("/api/dashboard/notifications/create", {
						method: "POST",
						headers: { "Content-Type": "application/json" },
						body: JSON.stringify({
							email: session?.user?.email,
							subject: "Document Created Successfully",
							message: `Your document "${
								selectedDoc.title
							}" has been created and invites have been sent to ${invitedCount} signer${
								invitedCount !== 1 ? "s" : ""
							}.`,
							type: NotificationType.DOCUMENT_SENT,
							documentId: selectedDoc.id,
						}),
					});
				} catch (notifErr) {
					console.error("Failed to create notification:", notifErr);
					// Don't block the main flow if notification fails
				}

				router.replace("/dashboard/documents");
			} else {
				console.error("Email error:", emailData.error);
				toast({
					title: "Document Saved but Email Failed",
					description:
						"There was an error sending email invites, try adding signers again under the signers tab.",
				});
			}
		} catch (error) {
			console.error("handleSave error:", error);
			toast({
				title: "Error Saving Document or Sending Emails",
				description:
					"There was an error saving the document or sending email invites. Please try again.",
			});
		}
	};
	const viewerWidth = 0.4 * window.innerWidth;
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
					<p className="text-gray-600">
						Upload, View, and Edit documents
					</p>
				</div>
			</div>

			<div className="flex flex-1 bg-gray-50 overflow-hidden w-full min-w-0">
				{/* Sidebar */}
				<aside className="border-r rounded-md bg-white overflow-y-auto overflow-x-hidden w-20 md:w-64 transition-all duration-300">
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
						<p className="p-4 text-gray-400 text-sm">
							No documents yet.
						</p>
					)}
					{documents.map((doc) => (
						<div
							key={doc.id}
							onClick={() => {
								setSelectedDoc(doc);
								setDocumentData(doc);
								topRef.current?.scrollIntoView({
									behavior: "smooth",
								});
							}}
							className={`p-3 border-b cursor-pointer ${
								selectedDoc?.id === doc.id
									? "bg-gray-100"
									: "hover:bg-gray-50"
							}`}
						>
							<p className="font-medium truncate">{doc.title}</p>
							<p className="text-xs text-gray-500">
								{doc.fileType}
							</p>
						</div>
					))}
				</aside>

				{/* Main Workspace */}
				<main className="flex-1 overflow-y-auto min-w-0">
					{/* Upload Form */}
					{!documentData && (
						<form
							onSubmit={handleSubmit}
							className="space-y-6 max-w-3xl mx-auto"
						>
							{/* File Upload */}
							<Card>
								<CardHeader>
									<CardTitle>Upload Document</CardTitle>
									<CardDescription>
										Select a PDF, DOC, or DOCX file to
										upload.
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
														<p className="font-medium">
															{file.name}
														</p>
														<p className="text-sm text-gray-500">
															{(
																file.size /
																1024 /
																1024
															).toFixed(2)}{" "}
															MB
														</p>
													</div>
													<Button
														type="button"
														variant="ghost"
														onClick={() =>
															setFile(null)
														}
													>
														<X className="w-4 h-4" />
													</Button>
												</div>
											) : (
												<>
													<Upload className="w-12 h-12 text-gray-400 mx-auto mb-4" />
													<p className="font-medium text-gray-900">
														Click to upload or drag
														and drop
													</p>
													<p className="text-sm text-gray-600">
														PDF, DOC, or DOCX files
														only (max 10 MB)
													</p>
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
											onChange={(e) =>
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
											onChange={(e) =>
												setDescription(e.target.value)
											}
											rows={3}
										/>
									</div>
								</CardContent>
							</Card>

							{/* Signers */}
							<Card>
								<CardHeader>
									<CardTitle>Signers</CardTitle>
									<CardDescription>
										People who must sign this document
									</CardDescription>
								</CardHeader>
								<CardContent className="space-y-4">
									{signers.map((s, i) => (
										<div
											key={i}
											className="flex gap-4 items-end"
										>
											<div className="flex-1">
												<Label>Name</Label>
												<Input
													value={s.name}
													onChange={(e) =>
														updateSigner(
															i,
															"name",
															e.target.value
														)
													}
													placeholder="Signer name"
												/>
											</div>
											<div className="flex-1">
												<Label>Email *</Label>
												<Input
													type="email"
													value={s.email}
													onChange={(e) =>
														updateSigner(
															i,
															"email",
															e.target.value
														)
													}
													placeholder="signer@example.com"
													required
												/>
											</div>
											{signers.length > 1 && (
												<Button
													type="button"
													variant="outline"
													onClick={() =>
														removeSigner(i)
													}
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
										<Plus className="w-4 h-4 mr-2" /> Add
										Signer
									</Button>
								</CardContent>
							</Card>

							{/* Submit */}
							<div className="flex justify-end">
								<Button type="submit" disabled={uploading}>
									{uploading ? (
										<>
											<Loader2 className="w-4 h-4 animate-spin mr-2" />{" "}
											Uploading...
										</>
									) : (
										<>
											<Upload className="w-4 h-4 mr-2" />{" "}
											Upload Document
										</>
									)}
								</Button>
							</div>
						</form>
					)}

					{/* PDF Viewer + Editor */}
					{documentData && (
						<div className="flex flex-1 gap-4 h-full min-w-0">
							{/* PDF Viewer */}

							<div className="w-2/3 h-full border rounded shadow bg-white p-2 relative">
								<div className="w-full h-full p-4">
									<DocumentViewer
										location={documentData.cloudStoragePath}
										provider={documentData.cloudProvider}
									/>
								</div>
							</div>

							<div
								style={{
									width: `${viewerWidth}px`,
									height: "85vh",
									border: "1px solid #ddd",
									borderRadius: "8px",
									boxShadow: "0 2px 4px rgba(0,0,0,0.1)",
									background: "#fff",
									overflow: "hidden",
									display: "flex",
									flexDirection: "column",
									flexShrink: 0,
									padding: "0.5rem",
								}}
								>
								<div
									style={{
									flex: 1,
									overflow: "auto",
									width: "100%",
									height: "100%",
									display: "flex",
									justifyContent: "center",
									alignItems: "flex-start",
									padding:'0.5rem',
									}}
								>
									{(() => {
									const rawPath = documentData.cloudStoragePath || "";
									const pdfUrl = rawPath.startsWith("/api/files/")
										? rawPath
										: `/api/files/${rawPath.replace(/^\/?/, "")}`;

									return (
										<DocumentViewer
										location={pdfUrl}
										provider={documentData.cloudProvider}
										documentId={documentData.id}
										/>
									);
									})()}

								</div>
							</div>

							{/* Editor Panel */}
							<div className="flex-1 flex flex-col gap-4">
								<Card>
									<CardHeader>
										<CardTitle>Heuristic Summary</CardTitle>
									</CardHeader>
									<CardContent>
										<Textarea
											value={documentData.aiSummary || ""}
											onChange={(e) =>
												setDocumentData({
													...documentData,
													aiSummary: e.target.value,
												})
											}
											rows={6}
											className="border p-2 rounded w-full"
										/>
									</CardContent>
								</Card>

								<Card>
									<CardHeader>
										<CardTitle>Detected Fields</CardTitle>
									</CardHeader>
									<CardContent className="space-y-3">
										{documentData.suggestedFields?.map(
											(f: any, i: number) => (
												<div
													key={i}
													className="flex justify-between items-center"
												>
													<Input
														value={f.name || ""}
														onChange={(e) => {
															const updated = [
																...documentData.suggestedFields,
															];
															updated[i].name =
																e.target.value;
															setDocumentData({
																...documentData,
																suggestedFields:
																	updated,
															});
														}}
														placeholder="Field label"
														className="w-1/3"
													/>
													<Input
														value={f.value || ""}
														onChange={(e) => {
															const updated = [
																...documentData.suggestedFields,
															];
															updated[i].value =
																e.target.value;
															setDocumentData({
																...documentData,
																suggestedFields:
																	updated,
															});
														}}
														placeholder="Value"
														className="w-2/3"
													/>
												</div>
											)
										)}
									</CardContent>
								</Card>

								<Button
									onClick={handleSave}
									className="self-start bg-green-600 text-white px-4 py-2 rounded"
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