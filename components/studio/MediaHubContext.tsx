'use client';

import React, { createContext, useContext, useMemo, useState } from 'react';

interface MediaHubContextValue {
  isInsideMediaHub: boolean;
  /** Estilo visual ativo compartilhado entre todas as abas da Biblioteca de Mídia (/media) */
  sharedStyleId: string;
  setSharedStyleId: (styleId: string) => void;
}

const MediaHubContext = createContext<MediaHubContextValue>({
  isInsideMediaHub: false,
  sharedStyleId: '',
  setSharedStyleId: () => {},
});

export function MediaHubProvider({ children }: { children: React.ReactNode }) {
  const [sharedStyleId, setSharedStyleId] = useState<string>('');

  const value = useMemo<MediaHubContextValue>(
    () => ({
      isInsideMediaHub: true,
      sharedStyleId,
      setSharedStyleId,
    }),
    [sharedStyleId]
  );

  return <MediaHubContext.Provider value={value}>{children}</MediaHubContext.Provider>;
}

export function useIsInsideMediaHub(): boolean {
  return useContext(MediaHubContext).isInsideMediaHub;
}

export function useMediaHub(): MediaHubContextValue {
  return useContext(MediaHubContext);
}
