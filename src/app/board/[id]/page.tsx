'use client';

import dynamic from 'next/dynamic';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useEffect, use } from 'react';

// Import Whiteboard component with SSR disabled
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

export default function BoardPage({ params }: { params: Promise<{ id: string }> }) {
    const { data: session, status } = useSession();
    const router = useRouter();
    const { id } = use(params);

    useEffect(() => {
        if (status === 'unauthenticated') {
            router.push('/login');
        }
    }, [status, router]);

    if (status === 'loading') {
        return (
            <div className="flex h-screen w-screen items-center justify-center bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800">
                <div className="text-center">
                    <div className="inline-block h-12 w-12 animate-spin rounded-full border-4 border-solid border-blue-500 border-r-transparent"></div>
                    <p className="mt-4 text-lg font-medium text-slate-700 dark:text-slate-300">Checking authentication...</p>
                </div>
            </div>
        );
    }

    // Allow public access (session check is handled by Whiteboard component for read-only/public boards)
    // But for now, let's keep the session check if we want to enforce login for everything except public boards.
    // The Whiteboard component handles the "Unauthorized" error if the board is private and user is not logged in.

    return <Whiteboard initialBoardId={id} />;
}
