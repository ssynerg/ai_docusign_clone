
'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter, useParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { 
  ArrowLeft, 
  Download, 
  Mail, 
  User, 
  Calendar,
  FileText,
  CheckCircle,
  Clock,
  XCircle
} from 'lucide-react';
import Link from 'next/link';
import { formatDistanceToNow, format } from 'date-fns';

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

export default function DocumentDetailPage() {
  const { data: session } = useSession() || {};
  const router = useRouter();
  const params = useParams();
  const documentId = params?.id as string;
  
  const [document, setDocument] = useState<DocumentDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    if (documentId) {
      fetchDocument();
    }
  }, [documentId]);

  const fetchDocument = async () => {
    try {
      const response = await fetch(`/api/documents/${documentId}`);
      if (response.ok) {
        const data = await response.json();
        setDocument(data.document);
      } else {
        router.push('/dashboard/documents');
      }
    } catch (error) {
      console.error('Failed to fetch document:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = async () => {
    setDownloading(true);
    try {
      const response = await fetch(`/api/documents/${documentId}/download`);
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

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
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
              Created {formatDistanceToNow(new Date(document.createdAt), { addSuffix: true })}
            </p>
          </div>
        </div>
        <Button onClick={handleDownload} disabled={downloading}>
          <Download className="w-4 h-4 mr-2" />
          {downloading ? 'Downloading...' : 'Download'}
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-6">
          {/* Document Info */}
          <Card>
            <CardHeader>
              <CardTitle>Document Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-gray-600">Status</span>
                <Badge>
                  {document.status.replace('_', ' ')}
                </Badge>
              </div>
              <Separator />
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-gray-600">Sender</span>
                <div className="text-right">
                  <p className="font-medium">{document.sender.name}</p>
                  <p className="text-sm text-gray-600">{document.sender.email}</p>
                </div>
              </div>
              <Separator />
              {document.description && (
                <>
                  <div>
                    <span className="text-sm font-medium text-gray-600">Description</span>
                    <p className="mt-1 text-gray-900">{document.description}</p>
                  </div>
                  <Separator />
                </>
              )}
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-gray-600">Created</span>
                <span className="text-gray-900">
                  {format(new Date(document.createdAt), 'PPp')}
                </span>
              </div>
              {document.deadline && (
                <>
                  <Separator />
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-gray-600">Deadline</span>
                    <span className="text-gray-900">
                      {format(new Date(document.deadline), 'PPp')}
                    </span>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {/* Signers */}
          <Card>
            <CardHeader>
              <CardTitle>Signers ({document.signers.length})</CardTitle>
              <CardDescription>
                Track the signing progress of all recipients
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {document.signers.map((signer, index) => (
                  <div key={signer.id}>
                    {index > 0 && <Separator className="my-4" />}
                    <div className="flex items-start justify-between">
                      <div className="flex items-start space-x-3">
                        <div className="bg-gray-100 p-2 rounded-lg mt-1">
                          {getStatusIcon(signer.status)}
                        </div>
                        <div>
                          <p className="font-medium text-gray-900">
                            {signer.name || signer.user?.name || 'Unknown'}
                          </p>
                          <p className="text-sm text-gray-600">{signer.email}</p>
                          {signer.signedAt && (
                            <p className="text-xs text-gray-500 mt-1">
                              Signed {format(new Date(signer.signedAt), 'PPp')}
                            </p>
                          )}
                        </div>
                      </div>
                      <Badge variant={
                        signer.status === 'SIGNED' ? 'default' :
                        signer.status === 'PENDING' ? 'secondary' :
                        'destructive'
                      }>
                        {signer.status}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Quick Stats */}
          <Card>
            <CardHeader>
              <CardTitle>Signing Progress</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">Signed</span>
                  <span className="font-medium">
                    {document.signers.filter(s => s.status === 'SIGNED').length} / {document.signers.length}
                  </span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div 
                    className="bg-blue-600 h-2 rounded-full transition-all"
                    style={{ 
                      width: `${(document.signers.filter(s => s.status === 'SIGNED').length / document.signers.length) * 100}%` 
                    }}
                  />
                </div>
              </div>
              <Separator />
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-600">Pending</span>
                  <span className="font-medium">
                    {document.signers.filter(s => s.status === 'PENDING').length}
                  </span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-600">Declined</span>
                  <span className="font-medium">
                    {document.signers.filter(s => s.status === 'DECLINED').length}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Actions */}
          <Card>
            <CardHeader>
              <CardTitle>Actions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <Button variant="outline" className="w-full justify-start">
                <Mail className="w-4 h-4 mr-2" />
                Send Reminder
              </Button>
              <Button variant="outline" className="w-full justify-start">
                <Download className="w-4 h-4 mr-2" />
                Download PDF
              </Button>
              <Button variant="outline" className="w-full justify-start text-red-600 hover:text-red-700">
                <XCircle className="w-4 h-4 mr-2" />
                Cancel Document
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
