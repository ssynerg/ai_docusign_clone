
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { Card, CardContent, CardHeader, CardTitle } from '@/app/components/ui/card';
import { Users, Building2, FileText, DollarSign, TrendingUp } from 'lucide-react';

export default async function AdminDashboard() {
  const session = await getServerSession(authOptions);

  // Fetch statistics
  const [
    totalUsers,
    enterpriseAccounts,
    totalDocuments,
    activeSubscriptions,
    recentUsers,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.enterpriseAccount.count(),
    prisma.document.count(),
    prisma.subscription.count({
      where: {
        status: 'ACTIVE',
      },
    }),
    prisma.user.findMany({
      take: 5,
      orderBy: { createdAt: 'desc' },
      include: {
        subscription: true,
        enterprise: true,
      },
    }),
  ]);

  const stats = [
    {
      title: 'Total Users',
      value: totalUsers,
      icon: Users,
      description: 'Registered users',
      color: 'text-blue-600',
    },
    {
      title: 'Enterprise Accounts',
      value: enterpriseAccounts,
      icon: Building2,
      description: 'Active enterprises',
      color: 'text-purple-600',
    },
    {
      title: 'Total Documents',
      value: totalDocuments,
      icon: FileText,
      description: 'Documents created',
      color: 'text-green-600',
    },
    {
      title: 'Active Subscriptions',
      value: activeSubscriptions,
      icon: DollarSign,
      description: 'Paying customers',
      color: 'text-orange-600',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Admin Dashboard</h1>
          <p className="text-muted-foreground mt-1">
            Welcome back, {session?.user?.name || session?.user?.email}
          </p>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <Card key={stat.title}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">
                  {stat.title}
                </CardTitle>
                <Icon className={`h-4 w-4 ${stat.color}`} />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stat.value}</div>
                <p className="text-xs text-muted-foreground">
                  {stat.description}
                </p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Recent Users */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Users</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {recentUsers.map((user) => (
              <div
                key={user.id}
                className="flex items-center justify-between border-b pb-3 last:border-0"
              >
                <div>
                  <p className="font-medium">{user.name || user.email}</p>
                  <p className="text-sm text-muted-foreground">{user.email}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-medium capitalize">
                    {user.role.toLowerCase().replace('_', ' ')}
                  </p>
                  {user.enterprise && (
                    <p className="text-xs text-muted-foreground">
                      {user.enterprise.name}
                    </p>
                  )}
                  {user.subscription && (
                    <p className="text-xs text-muted-foreground">
                      {user.subscription.tier}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
