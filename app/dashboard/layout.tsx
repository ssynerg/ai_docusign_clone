'use client';

import { useState } from 'react';
import { Sidebar } from '@/components/dashboard/sidebar';
import { SidebarProvider, useSidebar } from '@/contexts/sidebar-context';

function DashboardLayoutContent({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen max-h-screen transition-all duration-300 ease-in-out lg:flex">
      {/*Pass both collapse & open props to Sidebar */}
      <Sidebar />

      {/* Space for sidebar */}
      <div className="hidden lg:block w-20 flex-shrink-0"></div>

      {/*Adjust main content width dynamically when collapsed */}
      <main className='w-full'>
        {children}
      </main>
    </div>
  );
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <SidebarProvider>
      <DashboardLayoutContent>{children}</DashboardLayoutContent>
    </SidebarProvider>
  );
}
