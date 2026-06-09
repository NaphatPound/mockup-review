"use client";

import { useEffect, useState } from "react";
import { useStore } from "./store";

/**
 * Returns true once the persisted store has been rehydrated on the client.
 * Pages gate data rendering on this to avoid SSR/CSR hydration mismatches.
 */
export function useHydrated(): boolean {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    const result = useStore.persist.rehydrate();
    Promise.resolve(result).then(() => setHydrated(true));
  }, []);
  return hydrated;
}
