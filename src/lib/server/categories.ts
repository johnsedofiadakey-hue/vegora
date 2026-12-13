import "server-only";

import { categorySlug, starterCategories, type CatalogCategory } from "../categories";
import { storeDb } from "./firebase-admin";
import { HttpError } from "./http";

const categories = () => storeDb().collection("categories");

export async function listAdminCategories(): Promise<CatalogCategory[]> {
  const snap = await categories().limit(101).get();
  if (snap.size > 100) throw new HttpError(503, "Category list needs pagination before adding more categories");
  const bySlug = new Map(starterCategories.map((category) => [category.slug, category]));
  for (const doc of snap.docs) {
    const name = doc.data().name;
    if (typeof name === "string" && categorySlug(name) === doc.id) bySlug.set(doc.id, { slug: doc.id, name });
  }
  return [...bySlug.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export async function createCategory(value: unknown): Promise<CatalogCategory> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new HttpError(400, "Category name is required");
  const name = (value as Record<string, unknown>).name;
  if (typeof name !== "string" || name.trim().length < 2 || name.trim().length > 80) throw new HttpError(400, "Category name must be 2–80 characters");
  const clean = name.trim();
  const slug = categorySlug(clean);
  if (!slug) throw new HttpError(400, "Use letters or numbers in the category name");
  if (starterCategories.some((category) => category.slug === slug)) throw new HttpError(409, "This category already exists");
  // Older products had free-text categories. Keep those names available without
  // forcing the owner to recreate them as separate records.
  const existingProducts = await storeDb().collection("products").select("category").limit(201).get();
  if (existingProducts.docs.some((doc) => categorySlug(String(doc.data().category ?? "")) === slug)) {
    throw new HttpError(409, "This category already exists on a product");
  }
  try { await categories().doc(slug).create({ name: clean, createdAt: new Date().toISOString() }); }
  catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && (error.code === 6 || error.code === "already-exists")) {
      throw new HttpError(409, "This category already exists");
    }
    throw error;
  }
  return { slug, name: clean };
}
