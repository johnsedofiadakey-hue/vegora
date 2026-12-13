import Link from "next/link";
import { ArrowUpRight, CreditCard, MessageCircle, PackageCheck, ScanSearch, Truck } from "lucide-react";
import HomeMotion from "@/components/storefront/home-motion";
import { CatalogCollection } from "@/components/storefront/catalog-collection";
import { ContentImage } from "@/components/storefront/content-image";
import { WomenOnly } from "@/components/storefront/collection-availability";
import { HeroCompanionPortrait } from "@/components/storefront/hero-companion-portrait";
import { jsonLd, organizationJsonLd, siteOrigin } from "@/lib/seo";
import { getContent } from "@/lib/server/site-content-cache";
import { contactHref, socialLinks } from "@/lib/site-content";

// The home page is the opening screen, a short introduction, and the new
// arrivals, then the footer. The pieces come from the catalogue (anything
// tagged New arrival), so there is nothing here to keep up to date by hand.
export default async function HomePage() {
  const [content, contact] = await Promise.all([getContent("home"), getContent("contact")]);
  const whatsapp = typeof contact.whatsapp === "string" && contact.whatsapp.trim() ? contactHref("whatsapp", contact.whatsapp) : null;
  return <div className="home-page">
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(organizationJsonLd(siteOrigin(), socialLinks(contact).map((link) => link.href))) }} />
    <HomeMotion />
    <section className="gallery-hero" aria-labelledby="hero-title">
      <div className="hero-man"><ContentImage image={content.heroImage} fill priority loading="eager" sizes="(max-width: 767px) 50vw, 25vw" /></div>
      <div className="hero-copy">
        <span className="eyebrow">{content.heroEyebrow}</span>
        <h1 id="hero-title">{content.heroLine1}<br />{content.heroLine2}</h1>
        <p>{content.heroSubline}</p>
        <div className="hero-links"><Link href="/men">Shop men <ArrowUpRight size={16} /></Link><WomenOnly><Link href="/women">Shop women <ArrowUpRight size={16} /></Link></WomenOnly></div>
        <div className="hero-motion-mark" aria-hidden="true"><span className="hero-motion-ring" /><span className="hero-motion-core">V</span></div>
      </div>
      <HeroCompanionPortrait />
      <div className="hero-scroll-cue" aria-hidden="true"><span>SCROLL TO EXPLORE</span><i /></div>
    </section>

    <div className="home-surface">
    <section className="home-intro section-pad" aria-label="VEGORA introduction">
      <p>{content.introLabel}</p>
      <h2 data-reveal>{content.introLead}<br /><em>{content.introEmphasis}</em></h2>
      <span>{content.introBody}</span>
    </section>

    <section className="home-promise section-pad" aria-labelledby="home-promise-heading">
      <div className="home-promise-heading"><span className="eyebrow">THE VEGORA PROMISE</span><h2 id="home-promise-heading" data-reveal>Every detail, considered.</h2></div>
      <ul className="home-promise-grid">
        <li><Truck size={31} strokeWidth={1.2} aria-hidden="true" /><h3>Delivery, made clear</h3><p>Your delivery fee is shown before you pay.</p></li>
        <li><CreditCard size={31} strokeWidth={1.2} aria-hidden="true" /><h3>Pay with Paystack</h3><p>Choose card or mobile money at checkout.</p></li>
        <li><PackageCheck size={31} strokeWidth={1.2} aria-hidden="true" /><h3>Follow your order</h3><p>Use your order number to see delivery updates.</p></li>
        <li>{whatsapp ? <a href={whatsapp} target="_blank" rel="noopener noreferrer" aria-label="Chat with VEGORA on WhatsApp"><MessageCircle size={31} strokeWidth={1.2} aria-hidden="true" /><h3>Talk to us</h3><p>Ask the VEGORA team directly on WhatsApp.</p></a> : <><ScanSearch size={31} strokeWidth={1.2} aria-hidden="true" /><h3>See the details</h3><p>Explore real photos and sizes for every available piece.</p></>}</li>
      </ul>
    </section>

    <section className="home-new-arrivals section-pad" aria-labelledby="home-arrivals-heading">
      <div className="home-new-arrivals-head">
        <div><span className="eyebrow">{content.arrivalsLabel}</span><h2 id="home-arrivals-heading" data-reveal>{content.arrivalsLead} <em>{content.arrivalsEmphasis}</em></h2></div>
        <Link href="/new-in" className="line-link">{`${content.arrivalsLinkLabel} `}<ArrowUpRight size={16} /></Link>
      </div>
      <CatalogCollection tag="new_arrival" limit={8} compact />
    </section>
    </div>
  </div>;
}
