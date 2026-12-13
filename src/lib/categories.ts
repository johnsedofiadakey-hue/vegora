export type CatalogCategory = { slug: string; name: string };

// Jewelry is ready for the owner to use, but only appears in the shop after a
// published jewelry product is available to buy.
export const starterCategories: CatalogCategory[] = [
  { slug: "jewelry", name: "Jewelry" },
  { slug: "t-shirts", name: "T-Shirts" },
];

export function categorySlug(name: string): string {
  return name.trim().toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
}
