import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { prisma } from '@/lib/db';
import { NotepadText, Plus } from 'lucide-react';
import Link from 'next/link';
import ActiveEnterprisesTable from '@/components/admin/active-enterprises-table';

export const dynamic = 'force-dynamic';

export default async function EnterprisesPage() {

  const pendingRequests = await prisma.enterpriseRequests.count({
    where: { status: "PENDING" }
  });


  const enterpriseRequests = await prisma.enterpriseRequests.findMany({
    where: {
      status: 'APPROVED',
    },
    select: {
      id: true,
      customerRequestId: true,
      companyName: true,
      contactName: true,
      contactEmail: true,
      teamSize: true,
      status: true,
      createdAt: true,
      updatedAt: true,
    },
    orderBy: { createdAt: 'desc' },
  });

  const serializedEnterprises = enterpriseRequests.map((request: any) => {
    const userLimit = parseInt(request.teamSize, 10) || 0;
    
    return {
      id: request.id,
      name: request.companyName,
      contactName: request.contactName,
      contactEmail: request.contactEmail,
      userLimit,
      contractStartDate: null,
      contractEndDate: null,
      isActive: request.status === 'APPROVED' || request.status === 'ACTIVATED',
      createdAt: request.createdAt.toISOString(),
      updatedAt: request.updatedAt.toISOString(),
    };
  });

  return (
    <div className="p-8">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Enterprise Management</h1>
          <p className="text-gray-600">Manage enterprise accounts and their settings</p>
        </div>
        <div>
          <Link className='px-2' href="/admin/enterprises/requests">
            <Button>
              <NotepadText className="h-4 w-4 mr-2" />
              Requests

              {pendingRequests > 0 && (
                <Badge className="ml-2" variant="secondary">
                  {pendingRequests}
                </Badge>
              )}
            </Button>
          </Link>

          <Link href="/admin/enterprises/create">
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              Add Enterprise
            </Button>
          </Link>
        </div>
      </div>


      <Card>
        <CardContent className="p-0">
          <ActiveEnterprisesTable initialEnterprises={serializedEnterprises} />
        </CardContent>
      </Card>
    </div>
  );
}
