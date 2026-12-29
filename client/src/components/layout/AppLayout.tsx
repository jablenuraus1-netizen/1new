import React, { useEffect, useRef } from 'react';
import { useLocation, useOutlet } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { EASE } from '../../motion';
import { SidebarRail } from './SidebarRail';
import { TopBar } from './TopBar';
import { MobileDock } from './MobileDock';
import { ClinicalQuickBar } from './ClinicalQuickBar';
import { EvercareAiAgent } from '../ai/EvercareAiAgent';

export function AppLayout() {
  const location = useLocation();
  const outlet = useOutlet();
  const mainRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0, left: 0 });
    window.scrollTo({ top: 0, left: 0 });
  }, [location.pathname]);

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-[#F4F6F9] text-[#0B1220] dark:bg-[#090D12] dark:text-[#F1F5F9]">
      <SidebarRail />

      <div className="flex flex-1 flex-col min-w-0 min-h-0 h-full overflow-hidden">
        <TopBar />

        <main
          ref={mainRef}
          className="flex-1 min-h-0 overflow-y-auto overflow-x-clip hms-scroll overscroll-y-contain px-4 md:px-6 lg:px-7 py-5 pb-28 md:pb-20"
        >
          <div className="mx-auto w-full max-w-[1440px] min-w-0">
            <ClinicalQuickBar />
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={location.pathname}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1, transition: { duration: 0.25, ease: EASE } }}
                exit={{
                  opacity: 0,
                  y: -8,
                  filter: 'blur(6px)',
                  transition: { duration: 0.25, ease: EASE },
                }}
              >
                {outlet}
              </motion.div>
            </AnimatePresence>
          </div>
        </main>
      </div>

      <MobileDock />
      <EvercareAiAgent />
    </div>
  );
}
