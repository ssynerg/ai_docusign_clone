'use client';

import { useState } from 'react';
import { Sidebar } from '@/components/dashboard/sidebar';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  //Manage sidebar open and collapse states
  const [isOpen, setIsOpen] = useState(true);
  const [isCollapsed, setIsCollapsed] = useState(false);

  return (
    <div className="flex min-h-screen transition-all duration-300 ease-in-out">
      {/*Pass both collapse & open props to Sidebar */}
      <Sidebar
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        isCollapsed={isCollapsed}
        setIsCollapsed={setIsCollapsed}
      />

      {/*Adjust main content width dynamically when collapsed */}
      <main
        className={`
          flex-1 p-6 bg-gray-50 transition-all duration-300 ease-in-out
          ${isCollapsed ? 'ml-24' : 'ml-72'}
        `}
      >
        {children}
      </main>
    </div>
  );
}
