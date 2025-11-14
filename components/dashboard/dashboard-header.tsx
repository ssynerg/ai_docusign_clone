
'use client';

import { useState, useEffect } from 'react';
import { signOut } from 'next-auth/react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Menu, Search, Bell, User, Settings, LogOut, Crown } from 'lucide-react';
import { NotificationBell } from './notifications/notification-bell';

interface DashboardHeaderProps {
  updateSearchQuery: (query: string) => void;
  user?: any;
}

export function DashboardHeader({ updateSearchQuery, user }: DashboardHeaderProps) {
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => {
      updateSearchQuery(searchQuery);
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  const getSubscriptionBadge = (subscription: any) => {
    if (!subscription) return null;
    
    const tierColors = {
      FREE: 'bg-gray-100 text-gray-800',
      BASIC: 'bg-blue-100 text-blue-800',
      PRO: 'bg-purple-100 text-purple-800',
      ENTERPRISE: 'bg-gold-100 text-gold-800 bg-gradient-to-r from-yellow-400 to-orange-500'
    };
    
    //Upgrade not hot-reloading, needs to be fixed later
    return (
      <Badge className={`text-xs ${tierColors[subscription.tier as keyof typeof tierColors] || 'bg-gray-100 text-gray-800'}`}>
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

  return (
    <header className="bg-white border-b border-gray-200 px-6 py-4">
      <div className="flex items-center justify-between lg:gap-8">
        {/* Left side - Search */}
        <div className="flex items-center space-x-4 flex-grow">
          <div className="relative min-w-96 flex-grow hidden md:block">
      <div className="flex items-center justify-between">
        {/* Left side - Menu and Search */}
        <div className="flex items-center space-x-4">
          <Button
            variant="ghost"
            size="sm"
            onClick={onMenuClick}
            className=""
          >
          </Button>
          
          <div className="relative w-96 hidden md:block">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
            <Input
              placeholder="Search documents, signers, templates..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 pr-4"
            />
          </div>
        </div>

        {/* Right side - Notifications and User Menu */}
        <div className="flex items-center space-x-4">
          {/* Notifications */}
          <NotificationBell />

          {/* User Menu */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="flex items-center space-x-3 hover:bg-gray-100">
                <div className="text-right hidden sm:block">
                  <p className="text-sm font-medium text-gray-900">
                    {user?.name || 'User Not Found'}
                  </p>
                  <div className="flex items-center space-x-2">
                    <p className="text-xs text-gray-500">{user?.email}</p>
                    {getSubscriptionBadge(user?.subscription)}
                  </div>
                </div>
                <Avatar className="w-8 h-8">
                  <AvatarFallback>
                    {user?.name?.charAt(0) || 'U'}
                  </AvatarFallback>
                </Avatar>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel>My Account</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem>
                <User className="mr-2 h-4 w-4" />
                <span>Profile</span>
              </DropdownMenuItem>
              <DropdownMenuItem>
                <Settings className="mr-2 h-4 w-4" />
                <span>Settings</span>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem 
                onClick={() => signOut({ callbackUrl: '/' })}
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

