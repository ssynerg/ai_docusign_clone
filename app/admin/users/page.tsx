
import { prisma } from '@/lib/db';
import { Card, CardContent, CardHeader, CardTitle } from '@/app/components/ui/card';
import { Input } from '@/app/components/ui/input';
import UserManagementTable from '@/app/components/admin/user-management-table';

export default async function UserManagementPage({
  searchParams,
}: {
  searchParams: { search?: string; role?: string };
}) {
  const { search, role } = searchParams;

  const where: any = {};

  if (search) {
    where.OR = [
      { email: { contains: search, mode: 'insensitive' } },
      { name: { contains: search, mode: 'insensitive' } },
    ];
  }

  if (role && role !== 'all') {
    where.role = role;
  }

  const users = await prisma.user.findMany({
    where,
    include: {
      subscription: true,
      enterprise: true,
    },
    orderBy: {
      createdAt: 'desc',
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">User Management</h1>
        <p className="text-muted-foreground mt-1">
          Manage all users, roles, and pricing overrides
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>All Users</CardTitle>
        </CardHeader>
        <CardContent>
          <UserManagementTable users={users} />
        </CardContent>
      </Card>
    </div>
  );
}
