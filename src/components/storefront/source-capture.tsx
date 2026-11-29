"use client";

import { useEffect } from "react";
import { nextSavedSource, readSavedRecord, readTouch, sourceStorageKey, type TrafficSource } from "@/lib/traffic-source";

/**
 * Notes how the visitor arrived (an advert, Instagram, a search and so on) on their own phone, so that
 * an order they place later can say where they came from. Nothing is sent anywhere until they order.
 * It sits in the shop layout, so it reads the address the visitor first landed on.
 */
export function SourceCapture() {
  useEffect(() => {
    try {
      const saved = readSavedRecord(window.localStorage.getItem(sourceStorageKey));
      const touch = readTouch({ url: window.location.href, referrer: document.referrer, userAgent: window.navigator.userAgent });
      const next = nextSavedSource(saved, touch, Date.now());
      if (next) window.localStorage.setItem(sourceStorageKey, JSON.stringify(next));
      else window.localStorage.removeItem(sourceStorageKey);
    } catch { /* Knowing the source is optional; the shop must work without it. */ }
  }, []);
  return null;
}

/** The source to send with an order: the saved one while it is still fresh, otherwise nothing. */
export function savedSource(): TrafficSource | null {
  try {
    return nextSavedSource(readSavedRecord(window.localStorage.getItem(sourceStorageKey)), null, Date.now())?.touch ?? null;
  } catch { return null; }
}
