'use client';

import { useState } from 'react';
import { useSession } from 'next-auth/react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { 
  FileSignature, 
  Home, 
  FileText, 
  Users, 
  Clipboard, 
  Settings, 
  BarChart3, 
  CreditCard, 
  X,
  Upload,
  PenTool,
  ShieldCheck,
  DollarSign,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';

// interface SidebarProps {
//   isOpen: boolean;
//   onClose: () => void;
// }
interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  isCollapsed?: boolean;
  setIsCollapsed?: (value: boolean) => void;
}

// export function Sidebar({ isOpen, onClose }: SidebarProps) {
//   const { data: session } = useSession();
//   const pathname = usePathname();

export function Sidebar({ isOpen, onClose, isCollapsed, setIsCollapsed }: SidebarProps) {
  const { data: session } = useSession();
  const pathname = usePathname();

  const navigation = [
    { name: 'Dashboard', href: '/dashboard', icon: Home, roles: ['ADMIN', 'SENDER', 'SIGNER'] },
    { name: 'Documents', href: '/dashboard/documents', icon: FileText, roles: ['ADMIN', 'SENDER', 'SIGNER'] },
    { name: 'Templates', href: '/dashboard/templates', icon: Clipboard, roles: ['ADMIN', 'SENDER'] },
    { name: 'Signers', href: '/dashboard/signers', icon: Users, roles: ['ADMIN', 'SENDER'] },
    { name: 'Analytics', href: '/dashboard/analytics', icon: BarChart3, roles: ['ADMIN', 'SENDER'] },
    { name: 'Billing', href: '/dashboard/billing', icon: CreditCard, roles: ['ADMIN', 'SENDER'] },
    { name: 'Affiliates', href: '/dashboard/affiliates', icon: DollarSign, roles: ['ADMIN', 'SENDER', 'SIGNER'] },
    { name: 'Admin Panel', href: '/admin', icon: ShieldCheck, roles: ['ADMIN'] },
    { name: 'Settings', href: '/dashboard/settings', icon: Settings, roles: ['ADMIN', 'SENDER', 'SIGNER'] },
  ];

  const quickActions = [
    { name: 'Upload Document', href: '/dashboard/documents/upload', icon: Upload, color: 'bg-blue-600 hover:bg-blue-700', roles: ['ADMIN', 'SENDER'] },
    { name: 'Create Template', href: '/dashboard/templates/create', icon: Clipboard, color: 'bg-green-600 hover:bg-green-700', roles: ['ADMIN', 'SENDER'] },
    { name: 'Sign Document', href: '/dashboard/sign', icon: PenTool, color: 'bg-purple-600 hover:bg-purple-700', roles: ['ADMIN', 'SENDER', 'SIGNER'] },
  ];

  const filteredNavigation = navigation.filter(item => item.roles.includes(session?.user?.role || 'SIGNER'));
  const filteredQuickActions = quickActions.filter(item => item.roles.includes(session?.user?.role || 'SIGNER'));

  return (
    <>
      {/* Overlay */}
      {isOpen && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-50 z-40 lg:hidden"
          onClick={onClose}
        />
      )}

      {/* Sidebar container */}
      <div
        className={cn(
          "fixed top-0 left-0 z-50 h-full bg-white border-r border-gray-200 transition-all duration-300 ease-in-out flex flex-col",
          isOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0",
          isCollapsed ? "w-20" : "w-72" // increased collapsed width for better icon spacing
        )}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div
            className="flex items-center space-x-2 cursor-pointer"
            onClick={() => setIsCollapsed && setIsCollapsed(!isCollapsed)} // click logo toggles collapse
          >
            <div className="bg-blue-600 p-2 rounded-lg">
              <FileSignature className="w-5 h-5 text-white" />
            </div>
            {/* Hide text when collapsed */}
            {!isCollapsed && (
              <span className="text-lg font-bold text-gray-900">SynergySign</span>
            )}
          </div>

          {/* Old inline arrows (now moved to bottom) */}
          {/* <Button
            variant="ghost"
            size="sm"
            className="hidden lg:flex"
            onClick={() => setIsCollapsed && setIsCollapsed(!isCollapsed)}
          >
            <span className="text-gray-500 text-xs">{isCollapsed ? '>>' : '<<'}</span>
          </Button> */}

          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            className="lg:hidden"
          >
            <X className="w-4 h-4" />
          </Button>
        </div>

        {/* Quick Actions */}
        {!isCollapsed && (
          <div className="p-4 border-b border-gray-200">
            <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">
              Quick Actions
            </h3>
            <div className="space-y-2">
              {filteredQuickActions.map((action) => (
                <Link
                  key={action.name}
                  href={action.href}
                  onClick={onClose}
                  className={cn(
                    "flex items-center space-x-3 px-3 py-2 rounded-lg text-white text-sm font-medium transition-colors",
                    action.color
                  )}
                >
                  <action.icon className="w-4 h-4" />
                  <span>{action.name}</span>
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* Navigation */}
        <nav className="flex-1 p-4 overflow-y-auto">
          <h3 className={`text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3 ${isCollapsed ? 'hidden' : ''}`}>
            Navigation
          </h3>
          <div className="space-y-1">
            {filteredNavigation.map((item) => {
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  onClick={onClose}
                  className={cn(
                    "flex items-center space-x-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors",
                    isActive 
                      ? "bg-blue-100 text-blue-700 border-r-2 border-blue-700" 
                      : "text-gray-600 hover:bg-gray-100 hover:text-gray-900"
                  )}
                >
                  <item.icon className="w-5 h-5" />
                  {/* Hide text in collapsed mode */}
                  {!isCollapsed && <span>{item.name}</span>}
                </Link>
              );
            })}
          </div>
        </nav>

        {/* Subscription Info */}
        {!isCollapsed && (
          <div className="p-4 border-t border-gray-200">
            <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg p-3">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium text-gray-900">
                  {session?.user?.subscription?.tier || 'FREE'} Plan
                </span>
                <Badge variant="outline" className="text-xs">
                  {session?.user?.subscription?.status || 'TRIAL'}
                </Badge>
              </div>
              <p className="text-xs text-gray-600 mb-3">
                {session?.user?.subscription?.tier === 'FREE' 
                  ? 'Upgrade for more features'
                  : 'Manage your subscription'}
              </p>
              <Link href="/dashboard/billing">
                <Button size="sm" variant="outline" className="w-full text-xs">
                  {session?.user?.subscription?.tier === 'FREE' ? 'Upgrade Plan' : 'Manage Billing'}
                </Button>
              </Link>
            </div>
          </div>
        )}

        {/* Collapse / Expand Arrow — now fixed at bottom */}
        <div className="flex justify-center py-3 border-t border-gray-200 mt-auto">
          <Button
            variant="ghost"
            size="icon"
            className="h-9 w-9 rounded-md hover:bg-gray-100"
            onClick={(e) => {
              e.stopPropagation();
              setIsCollapsed && setIsCollapsed(!isCollapsed);
            }}
          >
            {isCollapsed ? (
              <ChevronRight className="w-5 h-5 text-gray-600" />
            ) : (
              <ChevronLeft className="w-5 h-5 text-gray-600" />
            )}
          </Button>
        </div>
      </div>
    </>
  );
}