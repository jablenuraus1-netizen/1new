import React, { useEffect, useRef } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { SidebarRail } from './SidebarRail';
import { TopBar } from './TopBar';
import { MobileDock } from './MobileDock';
import { ClinicalQuickBar } from './ClinicalQuickBar';
import { EvercareAiAgent } from '../ai/EvercareAiAgent';

export function AppLayout() {
  const location = useLocation();
  const mainRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0, left: 0 });
    window.scrollTo({ top: 0, left: 0 });
  }, [location.pathname]);

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-[#F5F5F7] text-[#08090D] dark:bg-[#08090D] dark:text-[#F5F5F7]">
      <SidebarRail />

      <div className="flex flex-1 flex-col min-w-0 min-h-0 h-full overflow-hidden">
        <TopBar />

        <main
          ref={mainRef}
          className="flex-1 min-h-0 overflow-y-auto overflow-x-clip hms-scroll overscroll-y-contain px-4 md:px-6 lg:px-7 py-5 pb-24 md:pb-8"
        >
          <div className="mx-auto w-full max-w-[1440px] min-w-0">
            <ClinicalQuickBar />
            <Outlet />
          </div>
        </main>
      </div>

      <MobileDock />
      <EvercareAiAgent />
    </div>
  );
}
