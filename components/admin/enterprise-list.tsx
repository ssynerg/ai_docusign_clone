
'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { Building2, Users, Mail, DollarSign, Trash2, Edit } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

interface Enterprise {
  id: string;
  name: string;
  domain: string;
  contactEmail: string;
  customPricing: number | null;
  notes: string | null;
  isActive: boolean;
  _count: {
    users: number;
  };
}

export default function EnterpriseList({ initialEnterprises }: { initialEnterprises: Enterprise[] }) {
  const router = useRouter();
  const { toast } = useToast();
  const [enterprises, setEnterprises] = useState(initialEnterprises);
  const [searchTerm, setSearchTerm] = useState('');
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const filteredEnterprises = enterprises.filter((enterprise) =>
    enterprise.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    enterprise.domain.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleDelete = async (id: string) => {
    try {
      const response = await fetch(`/api/admin/enterprises/${id}`, {
        method: 'DELETE',
      });

      if (!response.ok) throw new Error('Failed to delete enterprise');

      setEnterprises(enterprises.filter((e) => e.id !== id));
      toast({
        title: 'Success',
        description: 'Enterprise deleted successfully',
      });
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to delete enterprise',
        variant: 'destructive',
      });
    } finally {
      setDeleteId(null);
    }
  };

  const toggleStatus = async (id: string, currentStatus: boolean) => {
    try {
      const response = await fetch(`/api/admin/enterprises/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !currentStatus }),
      });

      if (!response.ok) throw new Error('Failed to update enterprise');

      setEnterprises(
        enterprises.map((e) =>
          e.id === id ? { ...e, isActive: !currentStatus } : e
        )
      );

      toast({
        title: 'Success',
        description: `Enterprise ${!currentStatus ? 'activated' : 'deactivated'}`,
      });
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to update enterprise',
        variant: 'destructive',
      });
    }
  };

  return (
    <>
      <div className="mb-6">
        <Input
          placeholder="Search enterprises..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="max-w-md"
        />
      </div>



      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {filteredEnterprises.map((enterprise) => (
          <Card key={enterprise.id}>
            <CardContent className="p-6">
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-indigo-100 rounded-lg">
                    <Building2 className="h-5 w-5 text-indigo-600" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-lg">{enterprise.name}</h3>
                    <p className="text-sm text-gray-500">{enterprise.domain}</p>
                  </div>
                </div>
                <Badge variant={enterprise.isActive ? 'default' : 'secondary'}>
                  {enterprise.isActive ? 'Active' : 'Inactive'}
                </Badge>
              </div>

              <div className="space-y-2 mb-4">
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <Users className="h-4 w-4" />
                  <span>{enterprise._count.users} users</span>
                </div>
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <Mail className="h-4 w-4" />
                  <span>{enterprise.contactEmail}</span>
                </div>
                {enterprise.customPricing && (
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <DollarSign className="h-4 w-4" />
                    <span>${enterprise.customPricing}/month</span>
                  </div>
                )}
              </div>

              {enterprise.notes && (
                <p className="text-sm text-gray-600 mb-4 p-3 bg-gray-50 rounded">
                  {enterprise.notes}
                </p>
              )}

              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant={enterprise.isActive ? 'outline' : 'default'}
                  onClick={() => toggleStatus(enterprise.id, enterprise.isActive)}
                >
                  {enterprise.isActive ? 'Deactivate' : 'Activate'}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setDeleteId(enterprise.id)}
                >
                  <Trash2 className="h-4 w-4 mr-1" />
                  Delete
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {filteredEnterprises.length === 0 && (
        <div className="text-center py-12">
          <Building2 className="h-12 w-12 text-gray-400 mx-auto mb-4" />
          <p className="text-gray-500">No enterprises found</p>
        </div>
      )}

      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete this enterprise and remove all associated users from the enterprise.
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteId && handleDelete(deleteId)}
              className="bg-red-600 hover:bg-red-700"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
