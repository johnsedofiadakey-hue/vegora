import test from "node:test";
import assert from "node:assert/strict";
import { categorySlug, starterCategories } from "../src/lib/categories.ts";

test("category addresses stay consistent across admin and storefront", () => {
  assert.equal(categorySlug("  Jewelry  "), "jewelry");
  assert.equal(categorySlug("T-Shirts"), "t-shirts");
  assert.equal(categorySlug("Café & Accessories"), "cafe-accessories");
  assert.equal(starterCategories.find((category) => category.slug === "jewelry")?.name, "Jewelry");
});
