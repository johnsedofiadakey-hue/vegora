import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { CatalogCollection } from "@/components/storefront/catalog-collection";
import { listPublishedCategories } from "@/lib/server/products";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const category = (await listPublishedCategories()).find((item) => item.slug === slug);
  return category ? { title: category.name, description: `Shop ${category.name} at VEGORA.` } : { title: "Category unavailable", robots: { index: false } };
}

export default async function CategoryPage({ params }: Props) {
  await connection();
  const { slug } = await params;
  const category = (await listPublishedCategories()).find((item) => item.slug === slug);
  if (!category) notFound();
  return <div className="category-page">
    <header className="page-lead"><span className="eyebrow">VEGORA / SHOP BY CATEGORY</span><h1>{category.name}</h1><p>Explore the pieces in this collection.</p></header>
    <section className="catalog-section section-pad" aria-label={`${category.name} products`}><CatalogCollection categorySlug={slug} /></section>
  </div>;
}
