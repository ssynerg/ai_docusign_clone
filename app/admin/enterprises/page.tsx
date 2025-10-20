import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { prisma } from '@/lib/db';
import { Plus } from 'lucide-react';
import Link from 'next/link';
import EnterpriseList from '@/components/admin/enterprise-list';

export default async function EnterprisesPage() {
  // Fetch enterprises with related user count
  const enterprises = await prisma.enterpriseAccount.findMany({
    include: {
      _count: {
        select: { users: true },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  // Fix type mismatch: Prisma returns customPricing as string|null
  // Convert to number|null for the EnterpriseList prop
  const formattedEnterprises = enterprises.map((e) => ({
    ...e,
    customPricing: e.customPricing ? parseFloat(e.customPricing) : null,
  }));

  return (
    <div className="p-8">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Enterprise Management</h1>
          <p className="text-gray-600">Manage enterprise accounts and their settings</p>
        </div>
        <Link href="/admin/enterprises/create">
          <Button>
            <Plus className="h-4 w-4 mr-2" />
            Add Enterprise
          </Button>
        </Link>
      </div>

      <EnterpriseList initialEnterprises={formattedEnterprises} />
    </div>
  );
}
