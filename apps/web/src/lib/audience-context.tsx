'use client';

import type { AudienceType } from '@oneiros/shared';
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';

interface AudienceContextValue {
  audience: AudienceType;
  setAudience: (next: AudienceType) => void;
}

const STORAGE_KEY = 'oneiros27_audience';

const AudienceContext = createContext<AudienceContextValue | null>(null);

export function AudienceProvider({ children }: { children: ReactNode }) {
  const [audience, setAudienceState] = useState<AudienceType>('in_house');

  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'in_house' || saved === 'outhouse') {
      setAudienceState(saved);
    }
  }, []);

  const setAudience = (next: AudienceType) => {
    setAudienceState(next);
    window.localStorage.setItem(STORAGE_KEY, next);
  };

  return (
    <AudienceContext.Provider value={{ audience, setAudience }}>
      {children}
    </AudienceContext.Provider>
  );
}

export function useAudience() {
  const ctx = useContext(AudienceContext);
  if (!ctx) {
    throw new Error('useAudience must be used inside AudienceProvider');
  }
  return ctx;
}
