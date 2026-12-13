"use client";

import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, ArrowUpRight, Minus, PackageCheck, Plus, Truck } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { addToBag } from "./bag-store";
import { cedis, trackPixel } from "@/lib/meta-pixel";
import { WishlistButton } from "./wishlist-button";
import { Product, formatMoney } from "./catalog-types";
import { findPreviewProduct, previewPriceMinor } from "@/lib/preview-products";

function previewRecord(slug: string): Product | null {
  const preview = findPreviewProduct(slug);
  if (!preview) return null;
  return {
    ...preview,
    id: preview.slug,
    priceMinor: previewPriceMinor,
    currency: "GHS",
    variants: [],
    status: "draft",
    featured: false,
    tags: ["new_arrival"],
    createdAt: "",
    updatedAt: "",
  };
}

const addedMessage = "Added to your cart.";

export function ProductDetail({ slug }: { slug: string }) {
  const [product, setProduct] = useState<Product | null>(() => previewRecord(slug));
  const [state, setState] = useState<"loading" | "ready" | "missing">(previewRecord(slug) ? "ready" : "loading");
  const [isPreview, setIsPreview] = useState(Boolean(previewRecord(slug)));
  const [variantId, setVariantId] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [activeImage, setActiveImage] = useState(0);
  const [feedback, setFeedback] = useState("");
  const sizePicker = useRef<HTMLFieldSetElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    const preview = previewRecord(slug);
    fetch(`/api/products/${encodeURIComponent(slug)}`, { signal: controller.signal })
      .then(async (response) => { if (!response.ok) throw new Error("Product unavailable"); return response.json() as Promise<{ product: Product }>; })
      .then(({ product }) => {
        setProduct(product); setIsPreview(false); setState("ready");
        trackPixel("ViewContent", { content_ids: [product.slug], content_name: product.name, content_type: "product", ...(product.priceMinor !== null ? { value: cedis(product.priceMinor), currency: product.currency } : {}) });
      })
      .catch((error: unknown) => { if ((error as Error).name !== "AbortError" && !preview) setState("missing"); });
    return () => controller.abort();
  }, [slug]);

  if (state === "loading") return <div className="product-state" role="status">Loading piece…</div>;
  if (state === "missing" || !product) return <div className="product-state"><h1>Piece unavailable.</h1><p>This piece may have moved or is not currently available online.</p><Link className="line-link" href="/new-in">Explore the collection <ArrowUpRight size={16} /></Link></div>;
  const chosenVariant = product.variants.find((variant) => variant.id === variantId);
  const hasAvailableSize = product.variants.some((variant) => variant.stock > 0);
  const canAdd = !isPreview && !!chosenVariant && chosenVariant.stock > 0 && product.priceMinor !== null;

  // On a phone the price and size picker are below the photographs, so a bar
  // pinned to the bottom keeps the next step in reach. With no size chosen it
  // takes the shopper to the size picker; once added it offers the cart.
  function barAction() {
    if (!chosenVariant) {
      sizePicker.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      sizePicker.current?.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus({ preventScroll: true });
      return;
    }
    add();
  }

  function add() {
    if (!chosenVariant || !canAdd) return;
    try { addToBag(product!, chosenVariant, quantity); setFeedback(addedMessage); }
    catch { setFeedback("Your browser could not save your cart. Please try again."); }
  }

  return <div className="product-page">
    <div className="product-gallery">
      <div className="product-main-image">{product.images[activeImage] ? <Image src={product.images[activeImage].url} alt={product.images[activeImage].alt || product.name} width={800} height={1000} sizes="(max-width: 767px) 100vw, 50vw" priority /> : <span>VEGORA</span>}</div>
      {product.images.length > 1 && <div className="product-thumbnails" aria-label="Product images">{product.images.map((image, index) => <button key={`${image.url}-${index}`} type="button" aria-label={`Show image ${index + 1}`} aria-pressed={activeImage === index} onClick={() => setActiveImage(index)}><Image src={image.url} alt="" width={80} height={100} sizes="80px" /></button>)}</div>}
    </div>
    <div className="product-info"><Link href={isPreview ? "/men" : "/new-in"} className="product-back"><ArrowLeft size={16} /> Back to the clothes</Link><span className="eyebrow">VEGORA / {product.category}</span>{!!product.tags?.length && <div className="product-detail-tags">{product.tags.map((tag) => <span key={tag}>{tag === "new_arrival" ? "New arrival" : "Best seller"}</span>)}</div>}<h1>{product.name}</h1><p className="product-price">{formatMoney(product.priceMinor, product.currency)}{isPreview && <span className="test-price-label">Test price</span>}</p>{!isPreview && <WishlistButton slug={product.slug} name={product.name} variant="detail" />}<p className="product-description">{product.description}</p>
      {isPreview ? <div className="product-preview-notice"><span>Coming soon</span><p>This item is not on sale yet. The price shown is not final. We will add the real price and sizes soon.</p></div> : <>
        <fieldset className="size-picker" ref={sizePicker}><legend>Select size</legend><div>{product.variants.map((variant) => <button key={variant.id} type="button" disabled={variant.stock < 1} aria-pressed={variantId === variant.id} onClick={() => { setVariantId(variant.id); setQuantity(1); setFeedback(""); }}>{variant.size}</button>)}</div></fieldset>
        <p className="stock-note">{!product.variants.length ? "Sizes coming soon" : !hasAvailableSize ? "Sold out" : !chosenVariant ? "Choose a size first" : `${chosenVariant.stock} available in this size`}</p>
        <div className="quantity-picker"><span>Quantity</span><div><button type="button" aria-label="Decrease quantity" disabled={quantity <= 1} onClick={() => setQuantity(Math.max(1, quantity - 1))}><Minus size={16} /></button><strong>{quantity}</strong><button type="button" aria-label="Increase quantity" disabled={!chosenVariant || quantity >= chosenVariant.stock} onClick={() => setQuantity(Math.min(chosenVariant?.stock || 1, quantity + 1))}><Plus size={16} /></button></div></div>
        <button className="add-bag-button" type="button" disabled={!canAdd} onClick={add}>{canAdd ? "Add to cart" : hasAvailableSize ? "Select a size" : "Sold out"} <ArrowUpRight size={18} /></button><p className="product-feedback" role="status">{feedback}</p>
        <div className="product-assurance" aria-label="Shopping information"><p><Truck size={18} strokeWidth={1.4} aria-hidden="true" />Delivery fee shown before payment</p><p><PackageCheck size={18} strokeWidth={1.4} aria-hidden="true" />Track with your order number</p></div>
      </>}
      {!isPreview && <div className="product-disclosure"><h2>Details</h2><p>{product.description}</p></div>}
    </div>
    {!isPreview && product.priceMinor !== null && <div className="mobile-buy-bar">
      <div><strong>{formatMoney(product.priceMinor, product.currency)}</strong><span>{chosenVariant ? `Size ${chosenVariant.size}` : hasAvailableSize ? "Choose a size" : "Sold out"}</span></div>
      {feedback === addedMessage
        ? <Link href="/cart">View cart <ArrowUpRight size={16} /></Link>
        : <button type="button" disabled={!hasAvailableSize} onClick={barAction}>{!hasAvailableSize ? "Sold out" : chosenVariant ? "Add to cart" : "Select size"}</button>}
    </div>}
  </div>;
}
