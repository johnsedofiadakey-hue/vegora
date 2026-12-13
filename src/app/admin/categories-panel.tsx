"use client";

import { useState, type FormEvent } from "react";
import type { Product } from "@/lib/catalog";
import { categorySlug, type CatalogCategory } from "@/lib/categories";
import styles from "./studio.module.css";

export function CategoriesPanel({ categories, products, onCreate }: {
  categories: CatalogCategory[];
  products: Product[];
  onCreate: (name: string) => Promise<CatalogCategory>;
}) {
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setMessage("");
    try {
      const category = await onCreate(name);
      setName("");
      setMessage(`${category.name} was created. Choose it when adding a product.`);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not create category"); }
    finally { setBusy(false); }
  }

  return <section className={styles.page} aria-labelledby="categories-title">
    <div className={styles.pageHead}><div><p className={styles.kicker}>Catalog</p><h1 id="categories-title">Categories</h1></div></div>
    <p className={styles.lead}>Create a category, then choose it on a product. It appears in the shop when a published product has a photo, price and stock.</p>
    <form className={styles.categoryForm} onSubmit={submit}>
      <label htmlFor="new-category-name">New category</label>
      <div><input id="new-category-name" value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Accessories" minLength={2} maxLength={80} required /><button className={styles.primary} disabled={busy}>{busy ? "Creating…" : "Create category"}</button></div>
    </form>
    {message && <p role="status" className={styles.categoryMessage}>{message}</p>}
    <ul className={styles.categoryList}>{categories.map((category) => {
      const matching = products.filter((product) => categorySlug(product.category) === category.slug);
      const live = matching.filter((product) => product.status === "published" && product.priceMinor !== null && product.images.length > 0 && product.variants.some((variant) => variant.stock > 0)).length;
      return <li key={category.slug}><strong>{category.name}</strong><span>{matching.length} {matching.length === 1 ? "product" : "products"} · {live > 0 ? `${live} available in shop` : "Hidden until stock is live"}</span></li>;
    })}</ul>
  </section>;
}
