"use client";

import { useEffect, useState } from "react";
import { readBag } from "./bag-store";

export function useBagCount() {
  const [count, setCount] = useState(0);

  useEffect(() => {
    const update = () => setCount(readBag().reduce((total, item) => total + item.quantity, 0));
    const timer = window.setTimeout(update, 0);
    window.addEventListener("vegora-bag-change", update);
    window.addEventListener("storage", update);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("vegora-bag-change", update);
      window.removeEventListener("storage", update);
    };
  }, []);

  return count;
}
