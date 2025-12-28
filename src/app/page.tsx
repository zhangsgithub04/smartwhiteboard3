'use client';

import dynamic from 'next/dynamic';

// Import Whiteboard component with SSR disabled to prevent hydration errors
// Fabric.js requires browser Canvas API which is not available during SSR
const Whiteboard = dynamic(() => import('@/components/whiteboard'), {
  ssr: false,
  loading: () => (
    <div className="flex h-screen w-screen items-center justify-center bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800">
      <div className="text-center">
        <div className="inline-block h-12 w-12 animate-spin rounded-full border-4 border-solid border-blue-500 border-r-transparent"></div>
        <p className="mt-4 text-lg font-medium text-slate-700 dark:text-slate-300">Loading Whiteboard...</p>
      </div>
    </div>
  ),
});

export default function Home() {
  return <Whiteboard />;
}
