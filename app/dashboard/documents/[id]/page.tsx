'use client';

import { useState, useEffect, useRef } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter, useParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  ArrowLeft,
  Download,
  Clock,
  XCircle,
  CheckCircle,
  FileText,
  Save,
  Trash2,
} from 'lucide-react';
import Link from 'next/link';
import { formatDistanceToNow } from 'date-fns';

// ✅ PDF Viewer Imports
import { Worker, Viewer } from '@react-pdf-viewer/core';
import '@react-pdf-viewer/core/lib/styles/index.css';
import '@react-pdf-viewer/default-layout/lib/styles/index.css';
import { defaultLayoutPlugin } from '@react-pdf-viewer/default-layout';

// ================================================================
// Interfaces
// ================================================================
interface DocumentDetails {
  id: string;
  title: string;
  description: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  deadline: string | null;
  cloudStoragePath: string;
  sender: {
    id: string;
    name: string;
    email: string;
  };
  signers: Array<{
    id: string;
    email: string;
    name: string | null;
    status: string;
    signedAt: string | null;
    user: {
      name: string;
      email: string;
    } | null;
  }>;
}

interface SignatureField {
  id: string;
  type: 'Signature' | 'Date' | 'Name' | 'Email' | 'Text';
  x: number;
  y: number;
  width: number;
  height: number;
  assignedTo?: string;
  value?: string;
}

// ================================================================
// Component
// ================================================================
export default function DocumentDetailPage() {
  const { data: session } = useSession() || {};
  const router = useRouter();
  const params = useParams();
  const documentId = params?.id as string;

  const [document, setDocument] = useState<DocumentDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [fields, setFields] = useState<SignatureField[]>([]);
  const [selectedField, setSelectedField] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [dragType, setDragType] = useState<string | null>(null);
  const overlayRef = useRef<HTMLDivElement>(null);

  // ✅ Initialize the PDF Viewer Plugin
  const defaultLayoutPluginInstance = defaultLayoutPlugin();

  // ================================================================
  // Fetch Document
  // ================================================================
  useEffect(() => {
    if (documentId) fetchDocument();
  }, [documentId]);

  const fetchDocument = async () => {
    try {
      const response = await fetch(`/api/documents/${documentId}`, {
        credentials: 'include',
      });
      if (response.ok) {
        const data = await response.json();
        setDocument(data.document);
        if (data.document.fields) setFields(data.document.fields);
      } else {
        router.push('/dashboard/documents');
      }
    } catch (error) {
      console.error('Failed to fetch document:', error);
    } finally {
      setLoading(false);
    }
  };

  // ================================================================
  // Handlers
  // ================================================================
  const handleDownload = async () => {
    setDownloading(true);
    try {
      const response = await fetch(`/api/documents/${documentId}/download`, {
        credentials: 'include',
      });
      if (response.ok) {
        const data = await response.json();
        const a = window.document.createElement('a');
        a.href = data.downloadUrl;
        a.target = '_blank';
        a.click();
      }
    } catch (error) {
      console.error('Download error:', error);
    } finally {
      setDownloading(false);
    }
  };

  const handleDragStart = (type: string) => setDragType(type);
  const handleDragEnd = () => setDragType(null);

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (!overlayRef.current || !dragType) return;

    const rect = overlayRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const dimensions = {
      Signature: { width: 200, height: 50 },
      Date: { width: 120, height: 30 },
      Name: { width: 180, height: 30 },
      Email: { width: 200, height: 30 },
      Text: { width: 200, height: 30 },
    };

    const dims = dimensions[dragType as keyof typeof dimensions] || { width: 150, height: 30 };

    const newField: SignatureField = {
      id: `field_${Date.now()}`,
      type: dragType as SignatureField['type'],
      x,
      y,
      width: dims.width,
      height: dims.height,
    };

    setFields((prev) => [...prev, newField]);
    setSelectedField(newField.id);
    setDragType(null);
  };

  const deleteField = (fieldId: string) => {
    setFields((prev) => prev.filter((f) => f.id !== fieldId));
    if (selectedField === fieldId) setSelectedField(null);
  };

  const saveFields = async () => {
    setSaving(true);
    try {
      const response = await fetch(`/api/documents/${documentId}/fields`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ fields }),
      });
      if (response.ok) {
        alert('Fields saved successfully!');
      }
    } catch (error) {
      console.error('Failed to save fields:', error);
      alert('Failed to save fields');
    } finally {
      setSaving(false);
    }
  };

  const assignFieldToSigner = (fieldId: string, signerEmail: string) => {
    setFields((prev) =>
      prev.map((f) => (f.id === fieldId ? { ...f, assignedTo: signerEmail } : f))
    );
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'SIGNED':
        return <CheckCircle className="w-5 h-5 text-green-600" />;
      case 'PENDING':
        return <Clock className="w-5 h-5 text-yellow-600" />;
      case 'DECLINED':
        return <XCircle className="w-5 h-5 text-red-600" />;
      default:
        return <Clock className="w-5 h-5 text-gray-600" />;
    }
  };

  // ================================================================
  // File URL Handling
  // ================================================================
const fileUrl = (() => {
  if (!document?.cloudStoragePath) return '';

  const path = document.cloudStoragePath.trim();

  // 1️⃣ Full external URL (S3, CDN, etc.)
  if (path.startsWith('http')) return path;

  // 2️⃣ Already correct API path (/api/files/…)
  if (path.startsWith('/api/files/')) {
    return `${process.env.NEXT_PUBLIC_BASE_URL ?? ''}${path}`;
  }

  // 3️⃣ Relative file path (like documents/1761…pdf)
  return `${process.env.NEXT_PUBLIC_BASE_URL ?? ''}/api/files/${path}`;
})();

useEffect(() => {
  if (document && fileUrl) {
    console.log('=== PDF LOADING DEBUG ===');
    console.log('Document ID:', document.id);
    console.log('Title:', document.title);
    console.log('Cloud Storage Path:', document.cloudStoragePath);
    console.log('Resolved File URL (for viewer):', fileUrl);
    console.log('========================');
  }
}, [document, fileUrl]);
  // ================================================================
  // Render Logic
  // ================================================================
  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!document) {
    return (
      <div className="p-6">
        <Card>
          <CardContent className="py-12">
            <div className="text-center">
              <FileText className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">Document not found</h3>
              <Link href="/dashboard/documents">
                <Button>Back to Documents</Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // ================================================================
  // Main Render
  // ================================================================
  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <Link href="/dashboard/documents">
            <Button variant="outline" size="sm">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back
            </Button>
          </Link>
          <div>
            <h1 className="text-3xl font-bold text-gray-900">{document.title}</h1>
            <p className="text-gray-600 mt-1">
              Created{' '}
              {formatDistanceToNow(new Date(document.createdAt), {
                addSuffix: true,
              })}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button onClick={handleDownload} disabled={downloading} variant="outline">
            <Download className="w-4 h-4 mr-2" />
            {downloading ? 'Downloading...' : 'Download'}
          </Button>
          <Button onClick={saveFields} disabled={saving || fields.length === 0}>
            <Save className="w-4 h-4 mr-2" />
            {saving ? 'Saving...' : 'Save Fields'}
          </Button>
        </div>
      </div>

      {/* Signers Info */}
      {document.signers.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Signers</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {document.signers.map((signer) => (
                <div key={signer.id} className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    {getStatusIcon(signer.status)}
                    <div>
                      <p className="font-medium">{signer.name || signer.email}</p>
                      <p className="text-sm text-gray-500">{signer.email}</p>
                    </div>
                  </div>
                  <Badge
                    variant={
                      signer.status === 'SIGNED'
                        ? 'default'
                        : signer.status === 'DECLINED'
                        ? 'destructive'
                        : 'secondary'
                    }
                  >
                    {signer.status}
                  </Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Field Toolbox */}
      <Card>
        <CardHeader>
          <CardTitle>Signature Fields</CardTitle>
          <CardDescription>Drag fields onto the document below</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-3">
            {['Signature', 'Date', 'Name', 'Email', 'Text'].map((type) => (
              <Button
                key={type}
                draggable
                onDragStart={() => handleDragStart(type)}
                onDragEnd={handleDragEnd}
                variant="outline"
                className="cursor-grab active:cursor-grabbing"
              >
                {type}
              </Button>
            ))}
          </div>

          {fields.length > 0 && (
            <div className="mt-4 pt-4 border-t">
              <p className="text-sm font-medium mb-2">Placed Fields ({fields.length})</p>
              <div className="space-y-2 max-h-40 overflow-y-auto">
                {fields.map((field) => (
                  <div
                    key={field.id}
                    className={`flex items-center justify-between p-2 rounded ${
                      selectedField === field.id
                        ? 'bg-blue-50 border border-blue-200'
                        : 'bg-gray-50'
                    }`}
                  >
                    <span className="text-sm font-medium">{field.type}</span>
                    <div className="flex items-center gap-2">
                      {document.signers.length > 0 && (
                        <select
                          className="text-xs border rounded px-2 py-1"
                          value={field.assignedTo || ''}
                          onChange={(e) => assignFieldToSigner(field.id, e.target.value)}
                        >
                          <option value="">Assign to...</option>
                          {document.signers.map((signer) => (
                            <option key={signer.id} value={signer.email}>
                              {signer.name || signer.email}
                            </option>
                          ))}
                        </select>
                      )}
                      <Button size="sm" variant="ghost" onClick={() => deleteField(field.id)}>
                        <Trash2 className="w-4 h-4 text-red-500" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ✅ PDF Viewer with overlay */}
      {fileUrl ? (
        <Card>
          <CardHeader>
            <CardTitle>Document Preview</CardTitle>
            <CardDescription>
              {dragType
                ? `Drop the ${dragType} field on the document`
                : 'Viewing document'}
            </CardDescription>
          </CardHeader>
          <CardContent className="relative" style={{ height: '80vh' }}>
            {/* Overlay for draggable fields */}
            <div
              className="absolute top-0 left-0 w-full h-full z-10 pointer-events-none"
              ref={overlayRef}
              onDrop={handleDrop}
              onDragOver={(e) => {
                e.preventDefault();
                e.currentTarget.style.pointerEvents = 'auto';
              }}
              onDragLeave={(e) => {
                e.currentTarget.style.pointerEvents = 'none';
              }}
              style={{
                backgroundColor: dragType ? 'rgba(59, 130, 246, 0.05)' : 'transparent',
                border: dragType ? '2px dashed #3b82f6' : 'none',
              }}
            >
              {fields.map((field) => (
                <div
                  key={field.id}
                  className={`absolute pointer-events-auto cursor-pointer transition-all ${
                    selectedField === field.id
                      ? 'border-2 border-blue-600 bg-blue-100'
                      : 'border border-blue-400 bg-blue-50'
                  } hover:bg-blue-100`}
                  style={{
                    left: field.x,
                    top: field.y,
                    width: field.width,
                    height: field.height,
                  }}
                  onClick={() => setSelectedField(field.id)}
                >
                  <div className="text-xs px-2 py-1 font-medium text-blue-900 truncate">
                    {field.type}
                    {field.assignedTo && (
                      <span className="ml-1 text-[10px]">({field.assignedTo})</span>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* PDF Viewer */}
            <Worker workerUrl="/pdfjs/pdf.worker.min.js">
              <Viewer
                fileUrl={fileUrl}
                plugins={[defaultLayoutPluginInstance]}
                onDocumentLoad={() => console.log('✅ PDF loaded successfully')}
              />
            </Worker>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="py-12">
            <div className="text-center">
              <FileText className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No file available</h3>
              <p className="text-sm text-gray-500">
                This document doesn't have a file path
              </p>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
