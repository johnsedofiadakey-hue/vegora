import type { Metadata } from "next";
import { CatalogCollection } from "@/components/storefront/catalog-collection";
import { ShopCategories } from "@/components/storefront/shop-categories";

export const metadata: Metadata = { title: "Shop", description: "Shop all available VEGORA pieces." };

export default function ShopPage() {
  return <div className="shop-page"><header className="page-lead"><span className="eyebrow">VEGORA / THE COLLECTION</span><h1>Shop all</h1><p>Discover every piece currently available.</p></header>
    <section className="catalog-section section-pad" aria-label="Shop all products"><ShopCategories /><CatalogCollection /></section>
  </div>;
}
