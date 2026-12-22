'use client';

import { createContext, useContext, type ReactNode } from 'react';

const TeachingAccessContext = createContext(true);

export function TeachingAccessProvider({
	isAdmin,
	children,
}: {
	isAdmin: boolean;
	children: ReactNode;
}) {
	return <TeachingAccessContext value={isAdmin}>{children}</TeachingAccessContext>;
}

/** Hides admin controls from lecturers. The API checks the role itself; this is only the view. */
export function useTeachingAdmin(): boolean {
	return useContext(TeachingAccessContext);
}
