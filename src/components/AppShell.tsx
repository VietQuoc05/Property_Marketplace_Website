'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { SidebarNavigation } from './SidebarNavigation';
import { AuthModal } from './AuthModal';
import { GamificationEventModal } from './GamificationEventModal';
import { PhoneOnboardingModal } from './PhoneOnboardingModal';

interface AppShellProps {
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({ children }) => {
  const pathname = usePathname();
  const isAuthPage = pathname?.startsWith('/login');
  const isListingDetailPage = pathname?.startsWith('/listings/');

  if (isAuthPage) {
    return <>{children}</>;
  }

  return (
    <div className="flex min-h-screen bg-surface">
      <SidebarNavigation />
      <div
        className={`flex-1 w-full pl-0 md:pl-52 lg:pl-56 ${
          isListingDetailPage ? 'pb-0' : 'pb-[64px] md:pb-0'
        } min-h-screen flex flex-col transition-all duration-200`}
      >
        {children}
      </div>
      <AuthModal />
      <GamificationEventModal />
      <PhoneOnboardingModal />
    </div>
  );
};
