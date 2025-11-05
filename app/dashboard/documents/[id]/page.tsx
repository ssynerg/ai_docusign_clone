'use client';

import { useState, useEffect, useRef, Suspense } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter, useParams } from 'next/navigation';
import Link from 'next/link';
import { formatDistanceToNow } from 'date-fns';
import {
  ArrowLeft,
  Download,
  Clock,
  XCircle,
  CheckCircle,
  FileText,
  Save,
  Trash2,
  CheckCircle as CheckIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Document, Page, pdfjs } from 'react-pdf';
import 'react-pdf/dist/esm/Page/TextLayer.css';
import 'react-pdf/dist/esm/Page/AnnotationLayer.css';
import DocumentViewer from '@/components/document/viewer';

// PDF.js worker
pdfjs.GlobalWorkerOptions.workerSrc =
  'https://unpkg.com/pdfjs-dist@5.4.149/build/pdf.worker.min.mjs';

// ─────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────
interface DocumentDetails {
  id: string;
  title: string;
  description: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  deadline: string | null;
  cloudStoragePath: string;
  sender: { id: string; name: string; email: string };
  signers: Array<{ id: string; email: string; name: string | null; status: string; signedAt: string | null }>;
  fields?: SignatureField[];
}

interface SignatureField {
  id: string;
  type: 'Signature' | 'Date' | 'Name' | 'Email' | 'Text';
  pageNumber: number;
  x: number;
  y: number;
  width: number;
  height: number;
}
interface DetectedField {
  label: string;
  value: string;
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
}
interface PageOffset {
  page: number;
  top: number;
  height: number;
}

// ─────────────────────────────────────────────────────────────
// Component
// ─────────────────────────────────────────────────────────────
export default function DocumentDetailPage() {
  const { data: session } = useSession() || {};
  const router = useRouter();
  const params = useParams();
  const documentId = params?.id as string;

  const [document, setDocument] = useState<DocumentDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [numPages, setNumPages] = useState(0);
  const [fields, setFields] = useState<SignatureField[]>([]);
  const [selectedField, setSelectedField] = useState<string | null>(null);
  const [dragType, setDragType] = useState<string | null>(null);
  const [pageOffsets, setPageOffsets] = useState<PageOffset[]>([]);
  const [detectedFields, setDetectedFields] = useState<DetectedField[]>([]);
  const [detecting, setDetecting] = useState(false);

  const viewerRef = useRef<HTMLDivElement>(null);
  const pageRefs = useRef<(HTMLDivElement | null)[]>([]);

  // ─── Load document ───────────────────────────────────────
  useEffect(() => {
    const fetchDocument = async () => {
      try {
        const res = await fetch(`/api/documents/${documentId}`, { credentials: 'include' });
        const data = await res.json();
        console.log('Document data:', data);
        setDocument(data);
        // if (data?.fields) setFields(data.document.fields);
      } catch (err) {
        console.error('Failed to fetch document:', err);
      } finally {
        setLoading(false);
      }
    };

    if (documentId) fetchDocument();
  }, [documentId]);



  // ─── File URL ───────────────────────────────────────────
  // const fileUrl = (() => {
  //   if (!document?.cloudStoragePath) return '';
  //   const base = process.env.NEXT_PUBLIC_BASE_URL ?? 'https://doc.synergytech.cloud';
  //   const path = document.cloudStoragePath.trim();
  //   if (path.startsWith('http')) return path;
  //   if (path.startsWith('/api/files/')) return `${base}${path}`;
  //   return `${base}/api/files/${path}`;
  // })();

  // // ─── Auto‑detect fields ─────────────────────────────────
  // useEffect(() => {
  //   const detectFields = async () => {
  //     setDetecting(true);
  //     try {
  //       const res = await fetch(`/api/documents/${documentId}/field/auto-detect`);
  //       const data = await res.json();
  //       if (Array.isArray(data.fields)) setDetectedFields(data.fields);
  //     } catch (err) {
  //       console.error('Auto‑detect failed:', err);
  //     } finally {
  //       setDetecting(false);
  //     }
  //   };

  //   if (fileUrl && documentId) detectFields();
  // }, [fileUrl, documentId]);


  // ─── Apply detected fields ─────────────────────────────
  // const applyDetectedFields = () => {
  //   const scale = 1.25;
  //   const newFields: SignatureField[] = detectedFields.map((f, i) => ({
  //     id: `detected_${i}_${Date.now()}`,
  //     type:
  //       f.label.includes('Signature') ? 'Signature' :
  //       f.label.includes('Date') ? 'Date' :
  //       f.label.includes('Name') ? 'Name' :
  //       f.label.includes('Email') ? 'Email' : 'Text',
  //     pageNumber: f.page,
  //     x: f.x / scale,
  //     y: f.y / scale,
  //     width: f.width / scale,
  //     height: f.height / scale,
  //   }));

  //   setFields(prev => [...prev, ...newFields]);
  //   alert(`${newFields.length} detected fields added!`);
  // };

  // const isDragging = !!dragType;

  // // ─── Handlers ───────────────────────────────────────────
  // const handleDownload = async () => {
  //   setDownloading(true);
  //   try {
  //     const res = await fetch(`/api/documents/${documentId}/download`, { credentials: 'include' });
  //     if (res.ok) {
  //       const { downloadUrl } = await res.json();
  //       window.open(downloadUrl, '_blank');
  //     }
  //   } catch (err) {
  //     console.error(err);
  //   } finally {
  //     setDownloading(false);
  //   }
  // };

  // const handleDragStart = (type: string) => setDragType(type);
  // const handleDragEnd = () => setDragType(null);

  // const handlePageRender = (pageIndex: number) => {
  //   const container = pageRefs.current[pageIndex];
  //   if (!container || !viewerRef.current) return;

  //   const top = container.offsetTop;
  //   const height = container.offsetHeight;

  //   setPageOffsets(prev => {
  //     if (prev.some(p => p.page === pageIndex + 1)) return prev;
  //     return [...prev, { page: pageIndex + 1, top, height }];
  //   });
  // };

  // const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
  //   e.preventDefault();
  //   if (!dragType || !viewerRef.current) return;

  //   const rect = viewerRef.current.getBoundingClientRect();
  //   const scrollTop = viewerRef.current.scrollTop;
  //   const x = e.clientX - rect.left;
  //   const yGlobal = e.clientY - rect.top + scrollTop;

  //   const page = pageOffsets.find(p => yGlobal >= p.top && yGlobal <= p.top + p.height);
  //   if (!page) return;

  //   const y = yGlobal - page.top;
  //   const pageNumber = page.page;

  //   const dims: Record<string, { width: number; height: number }> = {
  //     Signature: { width: 200, height: 50 },
  //     Date: { width: 120, height: 30 },
  //     Name: { width: 180, height: 30 },
  //     Email: { width: 200, height: 30 },
  //     Text: { width: 200, height: 30 },
  //   };
  //   const d = dims[dragType] ?? { width: 150, height: 30 };

  //   const scale = 1.25;
  //   const newField: SignatureField = {
  //     id: `field_${Date.now()}_${Math.random()}`,
  //     type: dragType as SignatureField['type'],
  //     pageNumber,
  //     x: x / scale,
  //     y: y / scale,
  //     width: d.width,
  //     height: d.height,
  //   };

  //   setFields(prev => [...prev, newField]);
  //   setSelectedField(newField.id);
  //   setDragType(null);
  // };

  // const deleteField = (id: string) => {
  //   setFields(prev => prev.filter(f => f.id !== id));
  //   if (selectedField === id) setSelectedField(null);
  // };

  // const saveFields = async () => {
  //   setSaving(true);
  //   try {
  //     const res = await fetch(`/api/documents/${documentId}/save`, {
  //       method: 'POST',
  //       headers: { 'Content-Type': 'application/json' },
  //       body: JSON.stringify({
  //         fields,
  //         signers: document?.signers || [],
  //         triggerEmail: true,
  //       }),
  //     });
  //     const data = await res.json();
  //     if (data.success) alert('Fields saved and emails sent!');
  //     else alert(data.error || 'Failed to save.');
  //   } catch (err) {
  //     console.error('Save error:', err);
  //     alert('Error saving document');
  //   } finally {
  //     setSaving(false);
  //   }
  // };

  // const getStatusIcon = (status: string) => {
  //   switch (status) {
  //     case 'SIGNED': return <CheckCircle className="w-5 h-5 text-green-600" />;
  //     case 'PENDING': return <Clock className="w-5 h-5 text-yellow-600" />;
  //     case 'DECLINED': return <XCircle className="w-5 h-5 text-red-600" />;
  //     default: return <Clock className="w-5 h-5 text-gray-600" />;
  //   }
  // };

  // ─── Render ─────────────────────────────────────────────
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
        <Link href="/dashboard/documents"><Button>Back</Button></Link>
      </div>
    );

  console.log('Rendering document viewer for:', document);
  console.log('Cloud storage path:', document.cloudStoragePath);

  return (
    <div className="w-full h-screen p-4">
      <DocumentViewer location={document.cloudStoragePath} />
    </div>
  )

  // const scale = 1.25;

  // return (
  //   <div className="p-6 max-w-7xl mx-auto space-y-6">

  //     {/* Header */}
  //     <div className="flex items-center justify-between">
  //       <div className="flex items-center gap-4">
  //         <Link href="/dashboard/documents">
  //           <Button variant="outline" size="sm"><ArrowLeft className="w-4 h-4 mr-2" /> Back</Button>
  //         </Link>
  //         <div>
  //           <h1 className="text-3xl font-bold">{document.title}</h1>
  //           <p className="text-gray-600">
  //             Created {formatDistanceToNow(new Date(document.createdAt), { addSuffix: true })}
  //           </p>
  //         </div>
  //       </div>
  //       <div className="flex gap-2">
  //         <Button onClick={handleDownload} disabled={downloading} variant="outline">
  //           <Download className="w-4 h-4 mr-2" />
  //           {downloading ? 'Downloading…' : 'Download'}
  //         </Button>
  //         <Button onClick={saveFields} disabled={saving || fields.length === 0}>
  //           <Save className="w-4 h-4 mr-2" />
  //           {saving ? 'Saving…' : 'Save Fields'}
  //         </Button>
  //       </div>
  //     </div>

  //     {/* Signers */}
  //     {document.signers.length > 0 && (
  //       <Card>
  //         <CardHeader><CardTitle>Signers</CardTitle></CardHeader>
  //         <CardContent>
  //           {document.signers.map(s => (
  //             <div key={s.id} className="flex items-center justify-between mb-2">
  //               <div className="flex items-center gap-3">
  //                 {getStatusIcon(s.status)}
  //                 <div>
  //                   <p className="font-medium">{s.name || s.email}</p>
  //                   <p className="text-sm text-gray-500">{s.email}</p>
  //                 </div>
  //               </div>
  //               <Badge
  //                 variant={s.status === 'SIGNED' ? 'default' : s.status === 'DECLINED' ? 'destructive' : 'secondary'}
  //               >
  //                 {s.status}
  //               </Badge>
  //             </div>
  //           ))}
  //         </CardContent>
  //       </Card>
  //     )}

  //     {/* Toolbox */}
  //     <Card>
  //       <CardHeader>
  //         <CardTitle>Signature Fields</CardTitle>
  //         <CardDescription>Drag & drop onto the document</CardDescription>
  //       </CardHeader>
  //       <CardContent>
  //         <div className="flex flex-wrap gap-3 mb-4">
  //           {['Signature', 'Date', 'Name', 'Email', 'Text'].map(t => (
  //             <Button
  //               key={t}
  //               draggable
  //               onDragStart={() => handleDragStart(t)}
  //               onDragEnd={handleDragEnd}
  //               variant="outline"
  //               className="cursor-grab active:cursor-grabbing"
  //             >
  //               {t}
  //             </Button>
  //           ))}
  //         </div>

  //         {fields.length > 0 && (
  //           <div className="border-t pt-3 space-y-2 max-h-40 overflow-y-auto">
  //             {fields.map(f => (
  //               <div
  //                 key={f.id}
  //                 className={`flex items-center justify-between p-2 rounded ${
  //                   selectedField === f.id ? 'bg-blue-50 border border-blue-300' : 'bg-gray-50'
  //                 }`}
  //               >
  //                 <span className="text-sm">{f.type} — Page {f.pageNumber}</span>
  //                 <Button size="sm" variant="ghost" onClick={() => deleteField(f.id)}>
  //                   <Trash2 className="w-4 h-4 text-red-500" />
  //                 </Button>
  //               </div>
  //             ))}
  //           </div>
  //         )}
  //       </CardContent>
  //     </Card>

  //     {/* PDF Viewer + AI overlays + floating button */}
  //     {fileUrl ? (
  //       <Card>
  //         <CardHeader>
  //           <CardTitle>Document Preview</CardTitle>
  //           <CardDescription>
  //             {detecting
  //               ? 'AI is detecting fields…'
  //               : detectedFields.length
  //               ? `${detectedFields.length} field${detectedFields.length > 1 ? 's' : ''} detected – click “Save Changes” to apply`
  //               : 'Drag a field from the toolbox'}
  //           </CardDescription>
  //         </CardHeader>
  //         <CardContent className="relative">
  //           <div
  //             ref={viewerRef}
  //             onDrop={handleDrop}
  //             onDragOver={e => isDragging && e.preventDefault()}
  //             className="pdf-viewer"
  //           >
  //             {/* USER‑PLACED FIELDS */}
  //             {fields.map(f => {
  //               const offset = pageOffsets.find(p => p.page === f.pageNumber);
  //               const top = offset ? offset.top + f.y * scale : f.y * scale;
  //               return (
  //                 <div
  //                   key={f.id}
  //                   onClick={() => setSelectedField(f.id)}
  //                   className={`document-field ${selectedField === f.id ? 'selected' : ''}`}
  //                   style={{
  //                     left: `${f.x * scale}px`,
  //                     top: `${top}px`,
  //                     width: `${f.width * scale}px`,
  //                     height: `${f.height * scale}px`,
  //                   }}
  //                 >
  //                   {f.type}
  //                 </div>
  //               );
  //             })}

  //             {/* AI DETECTED FIELDS – OVERLAY */}
  //             {detectedFields.map((f, i) => {
  //               const offset = pageOffsets.find(p => p.page === f.page);
  //               if (!offset) return null;
  //               const top = offset.top + f.y * scale;
  //               const left = f.x * scale;
  //               return (
  //                 <div
  //                   key={`detected-${i}`}
  //                   className="absolute pointer-events-none z-30"
  //                   style={{
  //                     left: `${left}px`,
  //                     top: `${top}px`,
  //                     width: `${f.width * scale}px`,
  //                     height: `${f.height * scale}px`,
  //                   }}
  //                 >
  //                   {/* Dashed border */}
  //                   <div
  //                     className="absolute inset-0 border-2 border-dashed border-green-500 rounded bg-green-50 bg-opacity-20"
  //                     title={`${f.label}: ${f.value || '(empty)'}`}
  //                   />
  //                   {/* Label badge */}
  //                   <div className="absolute -top-6 left-0 bg-green-600 text-white text-xs font-semibold px-2 py-0.5 rounded-t">
  //                     {f.label}
  //                   </div>
  //                   {/* Value preview */}
  //                   {f.value && (
  //                     <div className="absolute -bottom-6 right-0 bg-gray-800 text-white text-xs px-2 py-0.5 rounded-b truncate max-w-full">
  //                       {f.value}
  //                     </div>
  //                   )}
  //                 </div>
  //               );
  //             })}

  //             {/* PDF PAGES */}
  //             <Suspense fallback={<div className="text-center p-4">Loading PDF…</div>}>
  //               <Document
  //                 file={fileUrl}
  //                 onLoadSuccess={({ numPages }) => {
  //                   setNumPages(numPages);
  //                   pageRefs.current = new Array(numPages).fill(null);
  //                 }}
  //               >
  //                 <div className="flex flex-col items-center w-full">
  //                   {Array.from({ length: numPages }, (_, i) => (
  //                     <div
  //                       key={i}
  //                       ref={el => {
  //                         pageRefs.current[i] = el;
  //                         if (el) requestAnimationFrame(() => handlePageRender(i));
  //                       }}
  //                       className="pdf-page-wrapper"
  //                     >
  //                       <div className="pdf-page-inner">
  //                         <Page
  //                           pageNumber={i + 1}
  //                           scale={scale}
  //                           renderAnnotationLayer={true}
  //                           renderTextLayer={true}
  //                         />
  //                       </div>
  //                     </div>
  //                   ))}
  //                 </div>
  //               </Document>
  //             </Suspense>

  //             {/* Debug end */}
  //             <div className="h-96 bg-red-200 flex items-center justify-center text-4xl font-bold">
  //               END OF DOCUMENT
  //             </div>
  //           </div>

  //           {/* Floating Save‑Changes button */}
  //           {detectedFields.length > 0 && (
  //             <div className="fixed bottom-6 right-6 z-50">
  //               <Button
  //                 onClick={applyDetectedFields}
  //                 disabled={detecting}
  //                 className="bg-green-600 hover:bg-green-700 shadow-lg"
  //               >
  //                 <CheckIcon className="w-4 h-4 mr-2" />
  //                 {detecting ? 'Detecting…' : 'Save Changes'}
  //               </Button>
  //             </div>
  //           )}
  //         </CardContent>
  //       </Card>
  //     ) : (
  //       <Card>
  //         <CardContent className="text-center py-12">
  //           <FileText className="w-12 h-12 text-gray-400 mx-auto mb-4" />
  //           <h3 className="text-lg font-medium text-gray-900 mb-2">No file available</h3>
  //         </CardContent>
  //       </Card>
  //     )}
  //   </div>
  // );
}