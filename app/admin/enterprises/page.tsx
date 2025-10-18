
import { prisma } from '@/lib/db';
import { Card, CardContent, CardHeader, CardTitle } from '@/app/components/ui/card';
import { Button } from '@/app/components/ui/button';
import { Plus, Building2, Users, Calendar } from 'lucide-react';
import Link from 'next/link';

export default async function EnterpriseAccountsPage() {
  const enterprises = await prisma.enterpriseAccount.findMany({
    include: {
      users: {
        select: {
          id: true,
          email: true,
          name: true,
        },
      },
    },
    orderBy: {
      createdAt: 'desc',
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Enterprise Accounts</h1>
          <p className="text-muted-foreground mt-1">
            Manage enterprise customers and their user allocations
          </p>
        </div>
        <Link href="/admin/enterprises/create">
          <Button>
            <Plus className="h-4 w-4 mr-2" />
            Add Enterprise
          </Button>
        </Link>
      </div>

      <div className="grid gap-4">
        {enterprises.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <Building2 className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <p className="text-muted-foreground">
                No enterprise accounts yet. Create your first one!
              </p>
            </CardContent>
          </Card>
        ) : (
          enterprises.map((enterprise) => (
            <Card key={enterprise.id}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center">
                    <Building2 className="h-5 w-5 mr-2 text-primary" />
                    {enterprise.name}
                  </CardTitle>
                  <div className="flex items-center space-x-2">
                    {enterprise.isActive ? (
                      <span className="px-2 py-1 text-xs font-medium bg-green-100 text-green-800 rounded-full">
                        Active
                      </span>
                    ) : (
                      <span className="px-2 py-1 text-xs font-medium bg-gray-100 text-gray-800 rounded-full">
                        Inactive
                      </span>
                    )}
                    <Link href={`/admin/enterprises/${enterprise.id}`}>
                      <Button variant="outline" size="sm">
                        Manage
                      </Button>
                    </Link>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid gap-4 md:grid-cols-3">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground mb-1">
                      Domain
                    </p>
                    <p className="font-medium">{enterprise.domain}</p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-muted-foreground mb-1 flex items-center">
                      <Users className="h-4 w-4 mr-1" />
                      User Allocation
                    </p>
                    <p className="font-medium">
                      {enterprise.currentUserCount} / {enterprise.userLimit}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-muted-foreground mb-1">
                      Contact
                    </p>
                    <p className="font-medium">{enterprise.contactName}</p>
                    <p className="text-sm text-muted-foreground">
                      {enterprise.contactEmail}
                    </p>
                  </div>
                </div>
                {enterprise.contractEndDate && (
                  <div className="mt-4 pt-4 border-t">
                    <p className="text-sm text-muted-foreground flex items-center">
                      <Calendar className="h-4 w-4 mr-1" />
                      Contract ends:{' '}
                      {new Date(enterprise.contractEndDate).toLocaleDateString()}
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
