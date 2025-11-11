'use client';

import { useState } from 'react';
import { Sidebar } from '@/components/dashboard/sidebar';
import { SidebarProvider, useSidebar } from '@/contexts/sidebar-context';

function DashboardLayoutContent({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen max-h-screen">
      {/*Pass both collapse & open props to Sidebar */}
      <Sidebar />

      <div className="flex min-h-screen max-h-screen">
        {/* Space for sidebar */}
        <div className="w-20 flex-shrink-0"></div>

        {/*Adjust main content width dynamically when collapsed */}
        <main className='w-full'>
          {children}
        </main>
      </div>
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
