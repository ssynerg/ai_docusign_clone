'use client';

import { useState, useEffect } from 'react';
import { signOut } from 'next-auth/react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Search, User, Settings, LogOut, Crown, Menu, Building2 } from 'lucide-react';
import { NotificationBell } from './notifications/notification-bell';

interface DashboardHeaderProps {
  updateSearchQuery: (query: string) => void;
  user?: any;
  onMenuClick?: () => void;
}

export function DashboardHeader({ updateSearchQuery, user, onMenuClick }: DashboardHeaderProps) {
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => {
      updateSearchQuery(searchQuery);
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery, updateSearchQuery]);

  const getSubscriptionBadge = (subscription: any) => {
    if (!subscription) return null;

    const tierColors = {
      FREE: 'bg-gray-100 text-gray-800',
      BASIC: 'bg-blue-100 text-blue-800',
      PRO: 'bg-purple-100 text-purple-800',
      ENTERPRISE: 'bg-gold-100 text-gold-800 bg-gradient-to-r from-yellow-400 to-orange-500',
    };

    return (
      <Badge
        className={`text-xs ${
          tierColors[subscription.tier as keyof typeof tierColors] ||
          'bg-gray-100 text-gray-800'
        }`}
      >
        {subscription.tier === 'ENTERPRISE' && <Crown className="w-3 h-3 mr-1" />}
        {subscription.tier}
      </Badge>
    );
  };

  if (!user) {
    return (
      <header className="bg-white border-b border-gray-200 px-6 py-4">
        <h2>Loading...</h2>
      </header>
    );
  }

  const showEnterprise = Boolean(user?.enterpriseId && user?.isEnterpriseAdmin);

  return (
    <header className="bg-white border-b border-gray-200 px-6 py-4">
      <div className="flex items-center justify-between w-full">
        {/* LEFT SIDE */}
        <div className="flex items-center space-x-4">
          {/* Sidebar Trigger */}
          <Button variant="ghost" size="sm" onClick={onMenuClick} className="p-2">
            <Menu className="w-5 h-5" />
          </Button>

          {/* Search Bar */}
          <div className="relative hidden md:block w-96">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <Input
              placeholder="Search documents, signers, templates..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 pr-4"
            />
          </div>
        </div>

        {/* RIGHT SIDE */}
        <div className="flex items-center space-x-4">
          <NotificationBell />

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="flex items-center space-x-3 hover:bg-gray-100">
                <div className="text-right hidden sm:block">
                  <p className="text-sm font-medium text-gray-900">{user?.name}</p>
                  <div className="flex items-center space-x-2">
                    <p className="text-xs text-gray-500">{user?.email}</p>
                    {getSubscriptionBadge(user?.subscription)}
                  </div>
                </div>

                <Avatar className="w-8 h-8">
                  <AvatarFallback>{user?.name?.charAt(0) || 'U'}</AvatarFallback>
                </Avatar>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel>My Account</DropdownMenuLabel>
              <DropdownMenuSeparator />

              {/* <DropdownMenuItem>
                <User className="mr-2 h-4 w-4" />
                <span>Profile</span>
              </DropdownMenuItem> */}


              {/* <DropdownMenuItem>
                <Settings className="mr-2 h-4 w-4" />
                <span>Settings</span>
                </DropdownMenuItem> */}

              {showEnterprise && (
                <>
                <DropdownMenuItem onClick={() => window.location.href = '/dashboard/enterprise'}>
                  <Building2 className="mr-2 h-4 w-4" />
                  <span>Manage Enterprise</span>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                </>
              )}
              <DropdownMenuItem 
                onClick={async () => {
                  await fetch('/api/auth/signoutlog', { method: 'POST' });
                  signOut({ callbackUrl: '/' });
                }}
                className="text-red-600 focus:text-red-600"
              >
                <LogOut className="mr-2 h-4 w-4" />
                <span>Sign out</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
}
