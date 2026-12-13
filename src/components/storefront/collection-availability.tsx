"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { CatalogCategory } from "@/lib/categories";

type Availability = { women: boolean; categories: CatalogCategory[] };
const CollectionAvailability = createContext<Availability>({ women: false, categories: [] });

// Whether to show the women's collection is asked once when the site opens, and again only when the
// visitor comes back to the tab after a while. It used to be asked on every page change, which cost a
// database read each time for an answer that almost never changes.
const askAgainAfterMs = 5 * 60_000;
let lastAnswer: (Availability & { at: number }) | null = null;

export function CollectionAvailabilityProvider({ children }: { children: ReactNode }) {
  const [availability, setAvailability] = useState<Availability>(() => lastAnswer ?? { women: false, categories: [] });

  useEffect(() => {
    let controller: AbortController | null = null;
    function refresh(force: boolean) {
      if (!force && lastAnswer && Date.now() - lastAnswer.at < askAgainAfterMs) { setAvailability(lastAnswer); return; }
      controller?.abort();
      controller = new AbortController();
      fetch("/api/storefront/availability", { signal: controller.signal })
        .then(async (response) => {
          if (!response.ok) return { women: false, categories: [] };
          return response.json() as Promise<{ women?: boolean; categories?: CatalogCategory[] }>;
        })
        .then((result) => { lastAnswer = { at: Date.now(), women: result.women === true, categories: Array.isArray(result.categories) ? result.categories : [] }; setAvailability(lastAnswer); })
        .catch((error: unknown) => { if ((error as Error).name !== "AbortError") setAvailability({ women: false, categories: [] }); });
    }
    refresh(false);
    const onFocus = () => refresh(false);
    window.addEventListener("focus", onFocus);
    return () => { controller?.abort(); window.removeEventListener("focus", onFocus); };
  }, []);

  return <CollectionAvailability.Provider value={availability}>{children}</CollectionAvailability.Provider>;
}

export function useWomenAvailable() {
  return useContext(CollectionAvailability).women;
}

export function usePublishedCategories() {
  return useContext(CollectionAvailability).categories;
}

export function WomenOnly({ children }: { children: ReactNode }) {
  return useWomenAvailable() ? children : null;
}
