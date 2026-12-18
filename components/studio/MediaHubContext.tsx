'use client';

import React, { createContext, useContext } from 'react';

const MediaHubContext = createContext<boolean>(false);

export function MediaHubProvider({ children }: { children: React.ReactNode }) {
  return <MediaHubContext.Provider value={true}>{children}</MediaHubContext.Provider>;
}

export function useIsInsideMediaHub(): boolean {
  return useContext(MediaHubContext);
}
