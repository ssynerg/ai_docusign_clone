
'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { FileText, Clock, PenTool, Eye } from 'lucide-react';
import Link from 'next/link';
import { formatDistanceToNow } from 'date-fns';

export default function SignPage() {
  const { data: session } = useSession() || {};
  const [pendingDocuments, setPendingDocuments] = useState<any[]>([]);

  // Mock pending documents for now
  useEffect(() => {
    setPendingDocuments([
      {
        id: '1',
        title: 'Employment Agreement - Sign Required',
        sender: { name: 'HR Department', email: 'hr@company.com' },
        sentAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
        deadline: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString()
      },
      {
        id: '2',
        title: 'NDA Agreement',
        sender: { name: 'Legal Team', email: 'legal@company.com' },
        sentAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(),
        deadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
      }
    ]);
  }, []);

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Sign Documents</h1>
        <p className="text-gray-600 mt-1">Documents waiting for your signature</p>
      </div>

      {pendingDocuments.length === 0 ? (
        <Card>
          <CardContent className="py-12">
            <div className="text-center">
              <PenTool className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No pending documents</h3>
              <p className="text-gray-600">
                You don't have any documents waiting for your signature
              </p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {pendingDocuments.map((doc) => (
            <Card key={doc.id} className="hover:shadow-md transition-shadow">
              <CardContent className="p-6">
                <div className="flex items-start justify-between">
                  <div className="flex items-start space-x-4 flex-1">
                    <div className="bg-yellow-100 p-3 rounded-lg">
                      <PenTool className="w-6 h-6 text-yellow-600" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center space-x-3 mb-2">
                        <h3 className="text-lg font-semibold text-gray-900">{doc.title}</h3>
                        <Badge variant="secondary">
                          <Clock className="w-3 h-3 mr-1" />
                          Pending
                        </Badge>
                      </div>
                      <div className="text-sm text-gray-600 space-y-1">
                        <p>From: {doc.sender.name} ({doc.sender.email})</p>
                        <p>Sent {formatDistanceToNow(new Date(doc.sentAt), { addSuffix: true })}</p>
                        <p className="text-yellow-600 font-medium">
                          Due {formatDistanceToNow(new Date(doc.deadline), { addSuffix: true })}
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Link href={`/dashboard/documents/${doc.id}`}>
                      <Button variant="outline" size="sm">
                        <Eye className="w-4 h-4 mr-2" />
                        Review
                      </Button>
                    </Link>
                    <Button size="sm">
                      <PenTool className="w-4 h-4 mr-2" />
                      Sign Now
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
