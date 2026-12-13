"use client";

import Link from "next/link";
import { usePublishedCategories } from "./collection-availability";

export function ShopCategories() {
  const categories = usePublishedCategories();
  if (!categories.length) return null;
  return <nav className="shop-categories" aria-label="Shop by category">
    {categories.map((category) => <Link key={category.slug} href={`/category/${category.slug}`}>{category.name}</Link>)}
  </nav>;
}
