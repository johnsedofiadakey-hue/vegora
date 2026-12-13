"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Heart, Home, Menu, PackageSearch, Search, ShoppingBag, ShoppingCart, X } from "lucide-react";
import { FormEvent, useEffect, useState } from "react";
import { Wordmark } from "./wordmark";
import { usePublishedCategories, useWomenAvailable } from "./collection-availability";
import { useBagCount } from "./use-bag-count";
import { useWishlist } from "./wishlist-store";

const nav = [
  { href: "/women", label: "Women" },
  { href: "/men", label: "Men" },
  { href: "/new-in", label: "New Clothes" },
  { href: "/the-edit", label: "Our Style" },
];

export function SiteHeader() {
  const womenAvailable = useWomenAvailable();
  const categories = usePublishedCategories();
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const bagCount = useBagCount();
  const savedCount = useWishlist().length;
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    document.body.classList.toggle("menu-open", menuOpen);
    return () => document.body.classList.remove("menu-open");
  }, [menuOpen]);

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const term = query.trim();
    if (term) { setSearchOpen(false); router.push(`/search?q=${encodeURIComponent(term)}`); }
  }

  return (
    <>
      <a className="skip-link" href="#main-content">Skip to content</a>
      <header className="site-header">
        <div className="header-inner">
          <button className="icon-button mobile-menu-button" type="button" aria-label={menuOpen ? "Close menu" : "Open menu"} aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>
            {menuOpen ? <X size={24} strokeWidth={1.4} /> : <Menu size={24} strokeWidth={1.4} />}
          </button>
          <Wordmark className="header-wordmark" />
          <nav className="desktop-nav" aria-label="Main navigation">
            {nav.filter((item) => item.href !== "/women" || womenAvailable).map((item) => <Link key={item.href} href={item.href} aria-current={pathname === item.href ? "page" : undefined}>{item.label}</Link>)}
            {categories.length > 0 && <details className="nav-categories" key={pathname}><summary>Categories</summary><div><Link href="/shop">Shop all</Link>{categories.map((category) => <Link key={category.slug} href={`/category/${category.slug}`} onClick={(event) => event.currentTarget.closest("details")?.removeAttribute("open")}>{category.name}</Link>)}</div></details>}
          </nav>
          <div className="header-actions">
            <button className="icon-button" type="button" aria-label={searchOpen ? "Close search" : "Search"} aria-expanded={searchOpen} onClick={() => setSearchOpen(!searchOpen)}><Search size={22} strokeWidth={1.35} /></button>
            <Link className="icon-button bag-link" href="/wishlist" aria-label={savedCount > 0 ? `Your wishlist, ${savedCount} saved` : "Your wishlist"}><Heart size={21} strokeWidth={1.35} />{savedCount > 0 && <span className="bag-count" aria-hidden="true">{savedCount}</span>}</Link>
            <Link className="icon-button bag-link" href="/cart" aria-label={bagCount > 0 ? `Your cart, ${bagCount} ${bagCount === 1 ? "item" : "items"}` : "Your cart"}><ShoppingCart size={22} strokeWidth={1.35} />{bagCount > 0 && <span className="bag-count" aria-hidden="true">{bagCount}</span>}</Link>
          </div>
        </div>
        {searchOpen && <form className="search-panel" role="search" onSubmit={search}>
          <label htmlFor="site-search">Search the clothes</label>
          <input id="site-search" autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by name or type" />
          <button type="submit">Search</button>
        </form>}
      </header>
      {menuOpen && <nav className="mobile-nav" aria-label="Mobile navigation">
        {nav.filter((item) => item.href !== "/women" || womenAvailable).map((item) => <Link key={item.href} href={item.href} onClick={() => setMenuOpen(false)}>{item.label}</Link>)}
        <Link href="/shop" onClick={() => setMenuOpen(false)}>Shop all</Link>
        {categories.length > 0 && <><span className="mobile-nav-label">Shop by category</span>{categories.map((category) => <Link key={category.slug} href={`/category/${category.slug}`} onClick={() => setMenuOpen(false)}>{category.name}</Link>)}</>}
        <Link href="/about" onClick={() => setMenuOpen(false)}>About VEGORA</Link>
      </nav>}
      {bagCount > 0 && pathname !== "/cart" && !pathname.startsWith("/checkout") && <Link className="floating-cart-link" href="/cart" aria-label={`View cart, ${bagCount} ${bagCount === 1 ? "item" : "items"}`}><ShoppingCart size={19} strokeWidth={1.5} aria-hidden="true" /><span>View cart</span><strong aria-hidden="true">{bagCount}</strong></Link>}
      {!pathname.startsWith("/checkout") && !pathname.startsWith("/product/") && <nav className="mobile-dock" aria-label="Quick navigation">
        <Link href="/" aria-current={pathname === "/" ? "page" : undefined}><Home size={21} strokeWidth={1.5} aria-hidden="true" /><span>Home</span></Link>
        <Link href="/shop" aria-current={pathname === "/shop" || pathname.startsWith("/category/") || pathname === "/new-in" || pathname === "/men" || pathname === "/women" ? "page" : undefined}><ShoppingBag size={21} strokeWidth={1.5} aria-hidden="true" /><span>Shop</span></Link>
        <Link href="/wishlist" aria-current={pathname === "/wishlist" ? "page" : undefined}><Heart size={21} strokeWidth={1.5} aria-hidden="true" /><span>Saved</span></Link>
        <Link className="mobile-dock-cart" href="/cart" aria-current={pathname === "/cart" ? "page" : undefined} aria-label={bagCount > 0 ? `Cart, ${bagCount} ${bagCount === 1 ? "item" : "items"}` : "Cart"}><ShoppingCart size={21} strokeWidth={1.5} aria-hidden="true" />{bagCount > 0 && <strong aria-hidden="true">{bagCount}</strong>}<span>Cart</span></Link>
        <Link href="/track" aria-current={pathname === "/track" ? "page" : undefined}><PackageSearch size={21} strokeWidth={1.5} aria-hidden="true" /><span>Track</span></Link>
      </nav>}
    </>
  );
}
