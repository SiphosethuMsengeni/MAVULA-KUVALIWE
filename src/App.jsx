import { useEffect, useMemo, useState } from "react";
import { Link, NavLink, Route, Routes, useLocation } from "react-router-dom";
import { business, initialCategories, seedProducts } from "./data/catalog.js";
import { apiRequest, fetchCatalog } from "./api/client.js";
import { normalizePhone } from "./shared/phone.js";
import { allowsWhatsAppFallback, buildOrderMessage, classifyApiError, findOrderProblem, statusLabel, whatsappUrl } from "./shared/order-messages.js";
import { clearPendingOrder, hasSentPendingOrder, markPendingOrderSent, pendingOrderKey } from "./shared/pending-order.js";

const STORAGE = {
  cart: "mavula-catalog-cart-v2"
};
const money = (value) => value == null ? "Price to confirm" : `R ${Number(value).toLocaleString("en-ZA")}`;
const readStored = (key, fallback) => {
  try {
    const saved = localStorage.getItem(key);
    return saved ? JSON.parse(saved) : fallback;
  } catch {
    return fallback;
  }
};

function ProductArtwork({ product, category }) {
  const marks = {
    combos: "✳",
    "oils-sphondo": "◉",
    "soaps-oils": "✿",
    "soaps-gels-scrubs": "✿",
    "siwasho-muthi": "☼",
    "vaseline-cream": "◌",
    services: "✧",
    candles: "♨",
    bottles: "♢",
    baths: "≈",
    steaming: "☼",
    cleansing: "✧",
    other: "✦"
  };
  if (product.image) return <img className="product-photo" src={product.image} alt={product.name} />;
  return (
    <div className={`product-art art-${category || product.category}`} aria-label={`${product.name} product image placeholder`}>
      <span className="art-glow" />
      <span className="art-leaf">{marks[category || product.category] || "✦"}</span>
      <span className="art-label">MAVULA<br /><b>{product.name.split(" ").slice(0, 3).join(" ")}</b></span>
      <span className="art-caption">PRODUCT IMAGE TO BE ADDED</span>
    </div>
  );
}

function Header({ cartCount, onCart }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);
  return (
    <header className="header">
      <div className="announcement"><span>✦</span> ROOTED IN TRADITION · GUGULETHU, CAPE TOWN <span>✦</span></div>
      <div className="nav-wrap">
        <Link to="/" className="brand" onClick={closeMenu}>
          <img className="brand-seal" src="/images/business-logo.png" alt="Mavula Kuvaliwe logo" />
          <span><strong>MAVULA <i>KUVALIWE</i></strong><small>IXHWELE LEMVELI · EST. 2025</small></span>
        </Link>
        <button className="mobile-menu" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle navigation" aria-expanded={menuOpen}>☰</button>
        <nav className={menuOpen ? "main-nav nav-open" : "main-nav"}>
          <NavLink to="/" end onClick={closeMenu}>Home</NavLink>
          <NavLink to="/catalog" onClick={closeMenu}>Shop all</NavLink>
          <Link to="/#categories" onClick={closeMenu}>Categories</Link>
          <Link to="/#story" onClick={closeMenu}>Our story</Link>
          <Link to="/#location" onClick={closeMenu}>Directions</Link>
          <NavLink className="admin-link" to="/admin" onClick={closeMenu}>Manage store</NavLink>
          <button className="bag-button" onClick={() => { onCart(); closeMenu(); }} aria-label={`Open basket with ${cartCount} items`}>
            Basket <span className="bag-count">{cartCount}</span>
          </button>
        </nav>
      </div>
    </header>
  );
}

function ProductCard({ product, category, onDetails, onAdd }) {
  const categoryName = category?.name || "Other products";
  return (
    <article className="product-card">
      <button className="product-image-button" onClick={() => onDetails(product)} aria-label={`View ${product.name} details`}>
        <ProductArtwork product={product} />
        {product.featured && <span className="product-badge">HOUSE FAVOURITE</span>}
        {!product.available && <span className="product-badge badge-muted">ENQUIRE</span>}
        <span className="image-open">↗</span>
      </button>
      <div className="product-info">
        <span className="product-category">{product.type === "service" ? "VISIT & CONSULTATION" : categoryName}</span>
        <button className="product-name" onClick={() => onDetails(product)}>{product.name}{product.variant && <small className="product-variant">{product.variant}</small>}</button>
        <div className="product-card-bottom">
          <strong>{product.price == null ? "Ask for price" : money(product.price)}</strong>
          <button className="add-button" onClick={() => onAdd(product)} disabled={!product.available || product.price == null} aria-label={`Add ${product.name} to basket`}>+</button>
        </div>
      </div>
    </article>
  );
}

function ProductSkeleton() {
  return <article className="product-card skeleton-card" aria-hidden="true"><div className="skeleton-image" /><div className="product-info"><span className="skeleton-line" /><span className="skeleton-line skeleton-line-short" /><span className="skeleton-line skeleton-line-price" /></div></article>;
}

function ProductModal({ product, category, onClose, onAdd }) {
  if (!product) return null;
  return (
    <div className="overlay" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="detail-modal" role="dialog" aria-modal="true" aria-labelledby="detail-title">
        <button className="icon-close" onClick={onClose} aria-label="Close product details">×</button>
        <ProductArtwork product={product} />
        <div className="detail-copy">
          <span className="eyebrow">{product.type === "service" ? "VISIT & CONSULTATION" : category?.name || "MAVULA KUVALIWE"}</span>
          <h2 id="detail-title">{product.name}</h2>
          {product.variant && <p className="product-variant-detail">{product.variant}</p>}
          <strong className="detail-price">{money(product.price)}</strong>
          <p>{product.description}</p>
          {product.priceNote && <p className="price-note">{product.priceNote}</p>}
          <button className="button button-dark" onClick={() => { onAdd(product); onClose(); }} disabled={!product.available || product.price == null}>
            {product.available && product.price != null ? "Add to basket" : "Contact to confirm"}
          </button>
        </div>
      </section>
    </div>
  );
}

function CartDrawer({ cart, products, onChange, onClose, onOrderCreated }) {
  const [checkout, setCheckout] = useState(false);
  const [customer, setCustomer] = useState({ name: "", phone: "", fulfilment: "Collection", address: "", notes: "" });
  const [privacyConsent, setPrivacyConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submissionError, setSubmissionError] = useState("");
  const [submittedOrder, setSubmittedOrder] = useState(null);
  const [fallbackUrl, setFallbackUrl] = useState("");
  const [alreadyReceived, setAlreadyReceived] = useState(false);
  const items = cart.map((entry) => ({ ...entry, product: products.find((item) => item.id === entry.id) })).filter((entry) => entry.product);
  const total = items.reduce((sum, item) => sum + (Number(item.product.price) || 0) * item.quantity, 0);
  const updateCustomer = (event) => {
    setCustomer({ ...customer, [event.target.name]: event.target.value });
    setSubmissionError("");
    setFallbackUrl("");
    setAlreadyReceived(false);
  };
  const finishOrder = () => {
    clearPendingOrder();
    onOrderCreated();
  };
  const submitOrder = async (event) => {
    event.preventDefault();
    setSubmissionError("");
    setFallbackUrl("");
    setAlreadyReceived(false);
    const availabilityProblem = findOrderProblem(items, customer);
    const problem = hasSentPendingOrder() ? findOrderProblem(items, customer, { checkAvailability: false }) : availabilityProblem;
    if (problem) {
      setSubmissionError(problem);
      return;
    }
    setSubmitting(true);
    const message = (orderNumber, orderTotal) => buildOrderMessage({ businessName: business.name, orderNumber, items, total: orderTotal, customer });
    try {
      const idempotencyKey = pendingOrderKey();
      markPendingOrderSent();
      const result = await apiRequest("/api/v1/orders", {
        method: "POST",
        body: JSON.stringify({
          idempotencyKey,
          customerName: customer.name,
          customerPhone: customer.phone,
          fulfilment: customer.fulfilment === "Delivery" ? "DELIVERY" : "COLLECTION",
          deliveryAddress: customer.address,
          notes: customer.notes,
          privacyConsent,
          items: items.map(({ product, quantity }) => ({ productId: product.id, quantity }))
        })
      });
      const order = result.order;
      if (!order?.orderNumber) throw new Error("Missing order reference.");
      setSubmittedOrder({
        ...order,
        replayed: result.replayed,
        whatsappUrl: whatsappUrl(business.whatsapp, message(order.orderNumber, order.total))
      });
      // A repeat of an earlier order keeps its key and basket until the customer chooses.
      if (!result.replayed) finishOrder();
    } catch (error) {
      const kind = classifyApiError(error);
      if (allowsWhatsAppFallback(error) && availabilityProblem) {
        setSubmissionError(availabilityProblem);
      } else if (allowsWhatsAppFallback(error)) {
        if (kind === "missing") console.error("Order service not found. Check the deployment and VITE_API_BASE_URL.", error.status);
        setFallbackUrl(whatsappUrl(business.whatsapp, message(null, total)));
      } else if (kind === "rejected") {
        setAlreadyReceived(error.code === "ORDER_ALREADY_RECEIVED");
        setSubmissionError(error.details?.[0]?.message || error.message);
      } else {
        setSubmissionError(`We couldn't place your order. Please try again, or call us on ${business.phone}.`);
      }
    } finally {
      setSubmitting(false);
    }
  };
  return (
    <div className="overlay cart-overlay" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <aside className="cart-drawer" role="dialog" aria-modal="true" aria-labelledby="cart-title">
        <div className="cart-head"><div><span className="eyebrow">YOUR SELECTION</span><h2 id="cart-title">{checkout ? "Order details" : "Your basket"}</h2></div><button className="icon-close" onClick={onClose} aria-label="Close basket">×</button></div>
        {submittedOrder ? <div className="order-result">
          <span className="order-result-icon">✓</span>
          <h3>{submittedOrder.replayed ? "We already have this order" : "Order request recorded"}</h3>
          {submittedOrder.replayed && <p>It was received on {new Date(submittedOrder.createdAt).toLocaleDateString("en-ZA")}. No new order has been created.</p>}
          <p>Reference: <strong>{submittedOrder.orderNumber}</strong></p>
          <p>Status: <strong>{statusLabel(submittedOrder.status)}</strong>. The business still needs to confirm availability and fulfilment. No payment has been taken.</p>
          <a className="button button-whatsapp button-wide" href={submittedOrder.whatsappUrl} target="_blank" rel="noreferrer">Continue in WhatsApp ↗</a>
          <Link className="back-link" to="/track" onClick={() => { if (submittedOrder.replayed) finishOrder(); onClose(); }}>Track this order</Link>
          {submittedOrder.replayed && <>
            <button className="back-link" type="button" onClick={() => { finishOrder(); onClose(); }}>Done, clear my basket</button>
            <button className="back-link" type="button" onClick={() => { clearPendingOrder(); setSubmittedOrder(null); }}>Place it again as a separate new order</button>
          </>}
        </div> : !checkout ? <>
          <div className="cart-items">
            {items.length === 0 && <div className="empty-cart"><span>✳</span><h3>Your basket is waiting</h3><p>Explore the catalogue and add something you love.</p></div>}
            {items.map(({ product, quantity }) => (
              <article className="cart-item" key={product.id}>
                <ProductArtwork product={product} />
                <div className="cart-item-copy"><strong>{product.name}{product.variant && ` · ${product.variant}`}</strong><span>{money(product.price)}</span>
                  <div className="quantity-control"><button onClick={() => onChange(product.id, quantity - 1)} aria-label={`Reduce ${product.name} quantity`}>−</button><span>{quantity}</span><button onClick={() => onChange(product.id, quantity + 1)} aria-label={`Increase ${product.name} quantity`}>+</button><button className="remove-item" onClick={() => onChange(product.id, 0)}>Remove</button></div>
                </div>
              </article>
            ))}
          </div>
          <div className="cart-footer"><div className="cart-total"><span>Subtotal</span><strong>{money(total)}</strong></div><small>Delivery or collection details can be confirmed on WhatsApp.</small><button className="button button-dark button-wide" disabled={!items.length} onClick={() => setCheckout(true)}>Continue to order <span>→</span></button></div>
        </> : <form className="checkout-form" onSubmit={submitOrder}>
          <p className="form-tip">Your order request is saved only after the server confirms it. The business must confirm availability and fulfilment; no payment is taken online.</p>
          <label>Full name<input name="name" value={customer.name} onChange={updateCustomer} required autoComplete="name" /></label>
          <label>Your WhatsApp number<input name="phone" type="tel" value={customer.phone} onChange={updateCustomer} required autoComplete="tel" /></label>
          <label>Delivery or collection<select name="fulfilment" value={customer.fulfilment} onChange={updateCustomer}><option>Collection</option><option>Delivery</option></select></label>
          {customer.fulfilment === "Delivery" && <label>Delivery address<textarea name="address" value={customer.address} onChange={updateCustomer} required rows="3" /></label>}
          <label>Additional instructions<textarea name="notes" value={customer.notes} onChange={updateCustomer} rows="3" placeholder="Optional" /></label>
          <div className="checkout-total"><span>Order total</span><strong>{money(total)}</strong></div>
          <label className="consent-row"><input type="checkbox" checked={privacyConsent} onChange={(event) => setPrivacyConsent(event.target.checked)} required /><span>I agree to the handling of my information described in the <Link to="/privacy" target="_blank">Privacy Notice</Link>.</span></label>
          {submissionError && <p className="form-error" role="alert">{submissionError}</p>}
          {alreadyReceived && <button className="back-link" type="button" onClick={() => { clearPendingOrder(); setAlreadyReceived(false); setSubmissionError(""); }}>This is a separate new order</button>}
          {fallbackUrl && <div className="order-fallback" role="alert">
            <p className="form-error">We couldn't confirm your order online. Send it to us on WhatsApp instead. It is only sent once you press send in WhatsApp. Trying Submit again will not create a second online order.</p>
            <a className="button button-whatsapp button-wide" href={fallbackUrl} target="_blank" rel="noreferrer">Send order on WhatsApp ↗</a>
          </div>}
          <button className="button button-whatsapp button-wide" type="submit" disabled={submitting || !privacyConsent}>{submitting ? "Submitting order request…" : "Submit order request"}</button>
          <button className="back-link" type="button" onClick={() => setCheckout(false)}>← Back to basket</button>
        </form>}
      </aside>
    </div>
  );
}

function Home({ products, categories, onAdd, onDetails, catalogLoading }) {
  const featured = products.filter((item) => item.featured && item.available && item.price != null).slice(0, 4);
  return (
    <main>
      <section className="hero">
        <div className="hero-content">
          <span className="eyebrow hero-eyebrow"><span className="sparkle">✳</span> GUGULETHU · CAPE TOWN</span>
          <h1>Welcome to<br /><em>Mavula Kuvaliwe.</em></h1>
          <p>Discover our collection of traditional products and services, thoughtfully shared with you from our home in Gugulethu.</p>
          <div className="hero-actions"><Link className="button button-gold" to="/catalog">Shop now <span>↗</span></Link><a className="button button-outline" href="#categories">Explore products</a></div>
          <div className="hero-note"><span className="note-line" /><span>Wamkelekile · You are welcome here</span></div>
        </div>
        <div className="hero-art" aria-label="Mavula Kuvaliwe botanical brand illustration">
          <div className="hero-sun" /><div className="hero-orbit orbit-one" /><div className="hero-orbit orbit-two" />
          <div className="hero-emblem"><span className="emblem-top">MAVULA KUVALIWE</span><div className="emblem-center"><img src="/images/business-logo.png" alt="Mavula Kuvaliwe business logo" /></div><span className="emblem-bottom">IXHWELE LEMVELI</span></div>
          <span className="hero-stamp stamp-one">ROOTED<br />IN CARE</span><span className="hero-stamp stamp-two">EST.<br />2025</span>
        </div>
        <div className="hero-bottom-line"><span>TRADITION</span><span>✦</span><span>COMMUNITY</span><span>✦</span><span>CARE</span></div>
      </section>

      <section className="welcome-strip"><span>✳</span><p><strong>Wamkelekile.</strong> Browse the catalogue and contact us directly to confirm availability.</p><span>✳</span></section>

      <section className="section category-section" id="categories">
        <div className="section-heading"><div><span className="eyebrow">SHOP BY COLLECTION</span><h2>Find your <em>favourite.</em></h2></div><Link className="text-arrow" to="/catalog">Explore all products ↗</Link></div>
        <div className="category-grid">
          {categories.map((category, index) => {
            const count = products.filter((item) => item.category === category.id && item.available && item.price != null).length;
            return <Link key={category.id} className={`category-tile category-tone-${index % 4}`} to={`/catalog?category=${encodeURIComponent(category.id)}`}>
              <span className="category-symbol">{category.icon}</span><span className="category-number">0{index + 1}</span><h3>{category.name}</h3>
              <span className="category-count">{count ? `${count} listed` : "Owner update needed"}</span><span className="category-go">↗</span>
            </Link>;
          })}
        </div>
      </section>

      <section className="section featured-section" id="featured">
        <div className="section-heading"><div><span className="eyebrow">A FEW FAVOURITES</span><h2>From our <em>catalogue.</em></h2></div><Link className="text-arrow" to="/catalog">Shop the full collection ↗</Link></div>
        {catalogLoading ? <div className="product-grid">{Array.from({ length: 4 }, (_, index) => <ProductSkeleton key={index} />)}</div> : <div className="product-grid">
          {featured.map((item) => <ProductCard key={item.id} product={item} category={categories.find((category) => category.id === item.category)} onAdd={onAdd} onDetails={onDetails} />)}
        </div>}
      </section>

      <section className="offer-band">
        <div className="offer-decoration">✳</div><div><span className="eyebrow">A LITTLE SOMETHING TOGETHER</span><h2>Discover the<br /><em>Mavula combinations.</em></h2><p>Explore the 2 in 1 and 3 in 1 options listed in our price catalogue.</p></div>
        <div className="offer-price-stack"><span>2 IN 1 <b>R150</b></span><span>3 IN 1 <b>R250</b></span><Link to="/catalog?category=siwasho-muthi">Browse products ↗</Link></div>
      </section>

      <section className="section story-section" id="story"><div className="story-mark">MK</div><div><span className="eyebrow">OUR ROOTS · GUGULETHU</span><h2>Tradition, shared<br /><em>with a warm welcome.</em></h2><p>Mavula Kuvaliwe is a traditional herbalist in Gugulethu. Browse our advertised products and visit options, then message us to check current availability and make arrangements.</p><Link className="text-arrow" to="/catalog">Explore the catalogue ↗</Link></div></section>

      <section className="section location-section" id="location">
        <div className="location-copy">
          <span className="eyebrow">FIND US</span>
          <h2>Visit us in <em>Gugulethu.</em></h2>
          <p>{business.address}</p>
          <a className="button button-dark" href={business.mapsUrl} target="_blank" rel="noreferrer">Get directions <span>↗</span></a>
        </div>
        <div className="location-map">
          <iframe
            src={business.mapsEmbedUrl}
            title="Mavula Kuvaliwe location"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            allowFullScreen
          />
        </div>
      </section>
    </main>
  );
}

function Catalog({ products, categories, onAdd, onDetails, catalogLoading }) {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState(params.get("category") || "all");
  const [sort, setSort] = useState("featured");
  const visible = useMemo(() => {
    const search = query.trim().toLocaleLowerCase();
    const result = products.filter((item) => {
      const matchesCategory = category === "all" || item.category === category;
      const matchesSearch = !search || `${item.name} ${item.variant || ""} ${item.description}`.toLocaleLowerCase().includes(search);
      return matchesCategory && matchesSearch;
    });
    if (sort === "low") result.sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity));
    if (sort === "high") result.sort((a, b) => (b.price ?? -Infinity) - (a.price ?? -Infinity));
    if (sort === "featured") result.sort((a, b) => Number(b.featured) - Number(a.featured) || a.name.localeCompare(b.name));
    return result;
  }, [products, category, query, sort]);
  return <main className="catalog-page">
    <section className="page-banner"><span className="eyebrow">THE MAVULA COLLECTION</span><h1>Our <em>catalogue.</em></h1><p>Browse available products and services. Prices are listed as advertised; please enquire to confirm.</p></section>
    <section className="catalog-browser section">
      <div className="catalog-toolbar"><label className="search-field"><span>⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search products..." aria-label="Search products" />{query && <button onClick={() => setQuery("")} aria-label="Clear search">×</button>}</label>
        <label className="sort-field"><span>Sort by</span><select value={sort} onChange={(event) => setSort(event.target.value)}><option value="featured">Featured</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option></select></label>
      </div>
      <div className="catalog-layout">
        <aside className="filter-sidebar"><span className="eyebrow">COLLECTIONS</span><button className={category === "all" ? "filter-active" : ""} onClick={() => setCategory("all")}>All products <span>{products.length}</span></button>{categories.map((item) => {
          const count = products.filter((product) => product.category === item.id && product.available && product.price != null).length;
          return <button key={item.id} className={category === item.id ? "filter-active" : ""} onClick={() => setCategory(item.id)}>{item.name}<span>{count || "—"}</span></button>;
        })}<div className="filter-help"><span>✳</span><p>Some categories need updated product details from the owner.</p></div></aside>
        <div className="results"><div className="results-heading"><span>{catalogLoading ? "Loading products…" : `${visible.length} items`}</span>{category !== "all" && <button onClick={() => setCategory("all")}>Clear category ×</button>}</div>{catalogLoading ? <div className="product-grid">{Array.from({ length: 6 }, (_, index) => <ProductSkeleton key={index} />)}</div> : visible.length ? <div className="product-grid">{visible.map((item) => <ProductCard key={item.id} product={item} category={categories.find((entry) => entry.id === item.category)} onAdd={onAdd} onDetails={onDetails} />)}</div> : <div className="no-results"><span>⌕</span><h3>No matching items</h3><p>Try a different search or select another collection.</p></div>}</div>
      </div>
    </section>
    <section className="service-prices section"><div><span className="eyebrow">VISIT &amp; CONSULTATION</span><h2>Plan a <em>visit.</em></h2><p>Visit and consultation prices shown on the earlier business notice. Contact the practice to confirm arrangements before booking.</p></div><div className="service-price-list"><article><span>CAPE TOWN VISIT</span><strong>R 3,000</strong></article><article><span>VILLAGE VISIT</span><strong>R 1,800</strong></article></div></section>
  </main>;
}

function OrderTracking() {
  const [form, setForm] = useState({ orderNumber: "", phone: "" });
  const [order, setOrder] = useState(null);
  const [error, setError] = useState("");
  const [offline, setOffline] = useState(false);
  const [loading, setLoading] = useState(false);

  const findOrder = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError("");
    setOffline(false);
    setOrder(null);
    if (!normalizePhone(form.phone)) {
      setError("Please enter a valid phone number, for example 082 123 4567 or +27 82 123 4567.");
      setLoading(false);
      return;
    }
    try {
      const params = new URLSearchParams(form);
      setOrder(await apiRequest(`/api/v1/orders/track?${params.toString()}`));
    } catch (requestError) {
      if (allowsWhatsAppFallback(requestError)) {
        setOffline(true);
        setError("Order tracking is unavailable right now. Please ask us about your order on WhatsApp.");
      } else if (requestError.code === "ORDER_NOT_FOUND") {
        setError("We couldn't find that order. Check the order reference and use the phone number you gave at checkout.");
      } else if (classifyApiError(requestError) === "rejected") {
        setError("Please check your order reference and phone number.");
      } else {
        setError(`We couldn't check your order. Please try again, or call us on ${business.phone}.`);
      }
    } finally {
      setLoading(false);
    }
  };

  return <main className="policy-page">
    <section className="page-banner"><span className="eyebrow">ORDER SUPPORT</span><h1>Track your <em>order.</em></h1><p>Use your order reference and the phone number provided at checkout.</p></section>
    <section className="section tracking-section">
      <form className="tracking-form" onSubmit={findOrder}>
        <label>Order reference<input required value={form.orderNumber} onChange={(event) => setForm({ ...form, orderNumber: event.target.value })} autoComplete="off" /></label>
        <label>Checkout phone number<input required type="tel" value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} autoComplete="tel" /></label>
        {error && <p className="form-error" role="alert">{error}</p>}
        {offline && <a className="button button-whatsapp" href={whatsappUrl(business.whatsapp, `Hello ${business.name}, please update me on order ${form.orderNumber.trim()}.`)} target="_blank" rel="noreferrer">Ask on WhatsApp ↗</a>}
        <button className="button button-dark" type="submit" disabled={loading}>{loading ? "Looking up…" : "Check order status"}</button>
      </form>
      {order && <section className="tracking-result" aria-live="polite">
        <span className="eyebrow">ORDER {order.orderNumber}</span>
        <h2>{statusLabel(order.status)}</h2>
        <p>Request total: {money(order.total)} · Submitted {new Date(order.createdAt).toLocaleDateString("en-ZA")}</p>
        <ul>{order.items.map((item, index) => <li key={`${item.productName}-${index}`}>{item.productName}{item.productVariant ? ` (${item.productVariant})` : ""} × {item.quantity}</li>)}</ul>
        <p>The business must confirm availability and fulfilment. This status does not indicate payment.</p>
      </section>}
    </section>
  </main>;
}

function PrivacyNotice() {
  return <main className="policy-page">
    <section className="page-banner"><span className="eyebrow">CUSTOMER INFORMATION</span><h1>Privacy <em>notice.</em></h1><p>How this catalogue uses information when you browse or submit an order request.</p></section>
    <section className="section policy-copy">
      <p className="policy-review">This notice is a practical draft for the store and should be reviewed by the responsible party before production use.</p>
      <h2>Information collected</h2><p>If you submit an order request, the store receives your name, phone number, optional email, selected products and quantities, fulfilment preference, and any delivery address or instructions you provide. A browser basket is stored on your device. This site does not collect card details or take online payments.</p>
      <h2>How it is used</h2><p>The information is used to record and respond to your order request, confirm availability and fulfilment, and let you check its status using your order reference and phone number.</p>
      <h2>Sharing and storage</h2><p>Order information is stored in the store's configured database. If you choose to continue in WhatsApp, the message and information you include are also handled by WhatsApp under its own terms. Hosting and infrastructure providers may process information to operate the service.</p>
      <h2>Retention and your choices</h2><p>The store should retain personal information only as long as needed for the stated purposes and applicable legal obligations. An automated deletion schedule is not configured in this release. You may ask to access, correct, or delete information by contacting the business on <a href={`tel:+${business.whatsapp}`}>{business.whatsappDisplay}</a>, subject to any legal record-keeping requirements.</p>
      <h2>Contact</h2><p>Mavula Kuvaliwe, {business.address}. Contact by phone or WhatsApp at {business.whatsappDisplay}.</p>
    </section>
  </main>;
}

function TermsOfService() {
  return <main className="policy-page">
    <section className="page-banner"><span className="eyebrow">STORE INFORMATION</span><h1>Terms of <em>service.</em></h1><p>Important information about catalogue listings and order requests.</p></section>
    <section className="section policy-copy">
      <p className="policy-review">These terms are a draft for the store and should be reviewed by the responsible party before production use.</p>
      <h2>Catalogue information</h2><p>Product names and prices are shown from the business-provided catalogue. Items with unclear or missing prices require confirmation. Product descriptions and health claims are not inferred by this website.</p>
      <h2>Order requests</h2><p>Submitting a request records it for the business to review. It is not an acceptance, stock guarantee, booking confirmation, or proof of payment. The business must confirm availability, delivery or collection arrangements, and any additional costs directly with you.</p>
      <h2>Payments</h2><p>This website does not process payments and does not ask for or store card details. Do not treat an order request as paid or completed.</p>
      <h2>Contact</h2><p>For questions, contact Mavula Kuvaliwe at {business.whatsappDisplay} or visit {business.address}.</p>
    </section>
  </main>;
}

function Admin() {
  return <main className="admin-page">
    <section className="page-banner admin-banner"><span className="eyebrow">STORE MANAGEMENT</span><h1>Admin access is <em>not enabled yet.</em></h1><p>Product management will be enabled after secure sign-in and database-backed controls are configured.</p></section>
    <section className="admin-content section">
      <div className="admin-notice"><strong>Store data is protected</strong><span>The previous browser-only editor has been removed. No catalogue changes can be submitted from this page until authenticated administration is implemented.</span></div>
      <NavLink className="button button-dark" to="/catalog">Return to the catalogue</NavLink>
    </section>
  </main>;
}

function Footer() {
  return <footer className="footer"><div className="footer-main"><div className="footer-brand"><img className="brand-seal" src="/images/business-logo.png" alt="Mavula Kuvaliwe logo" /><span><strong>MAVULA KUVALIWE</strong><small>IXHWELE LEMVELI</small></span></div><p>Tradition, shared with a warm welcome.<br />Gugulethu · Cape Town</p><div className="footer-contact"><a href={`tel:+27210109147`}>Call {business.phone}</a><a href={`https://wa.me/${business.whatsapp}`} target="_blank" rel="noreferrer">WhatsApp {business.whatsappDisplay} ↗</a></div></div><div className="footer-bottom"><span>© {new Date().getFullYear()} MAVULA KUVALIWE</span><span>{business.address}</span><NavLink to="/track">Track order</NavLink><NavLink to="/privacy">Privacy</NavLink><NavLink to="/terms">Terms</NavLink><NavLink to="/admin">Store management</NavLink></div></footer>;
}

export default function App() {
  const [products, setProducts] = useState(seedProducts);
  const [categories, setCategories] = useState(initialCategories);
  const [cart, setCart] = useState(() => readStored(STORAGE.cart, []));
  const [cartOpen, setCartOpen] = useState(false);
  const [activeProduct, setActiveProduct] = useState(null);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState("");
  const location = useLocation();
  useEffect(() => {
    let active = true;
    fetchCatalog()
      .then(({ products: remoteProducts, categories: remoteCategories }) => {
        if (!active) return;
        setProducts(remoteProducts);
        setCategories(remoteCategories);
        setCatalogError("");
      })
      .catch((error) => {
        if (!active) return;
        setCatalogError(error.message);
      })
      .finally(() => {
        if (active) setCatalogLoading(false);
      });
    return () => { active = false; };
  }, []);
  useEffect(() => localStorage.setItem(STORAGE.cart, JSON.stringify(cart)), [cart]);
  useEffect(() => { setCartOpen(false); setActiveProduct(null); }, [location.pathname]);
  useEffect(() => {
    const target = location.hash && document.getElementById(location.hash.slice(1));
    if (target) target.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [location.key]);
  const addToCart = (product) => {
    if (!product.available || product.price == null) return;
    setCart((current) => {
      const existing = current.find((item) => item.id === product.id);
      return existing ? current.map((item) => item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item) : [...current, { id: product.id, quantity: 1 }];
    });
  };
  const changeQuantity = (id, quantity) => setCart((current) => quantity <= 0 ? current.filter((item) => item.id !== id) : current.map((item) => item.id === id ? { ...item, quantity } : item));
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const detailsCategory = categories.find((item) => item.id === activeProduct?.category);
  const clearCartAfterOrder = () => setCart([]);
  return <>
    <Header cartCount={cartCount} onCart={() => setCartOpen(true)} />
    {catalogError && <div className="api-warning" role="status">The catalogue service is unavailable. We are showing our saved price list. You can still send your order to us on WhatsApp; prices and availability will be confirmed there.</div>}
    <Routes>
      <Route path="/" element={<Home products={products} categories={categories} onAdd={addToCart} onDetails={setActiveProduct} catalogLoading={catalogLoading} />} />
      <Route path="/catalog" element={<Catalog products={products} categories={categories} onAdd={addToCart} onDetails={setActiveProduct} catalogLoading={catalogLoading} />} />
      <Route path="/track" element={<OrderTracking />} />
      <Route path="/privacy" element={<PrivacyNotice />} />
      <Route path="/terms" element={<TermsOfService />} />
      <Route path="/admin" element={<Admin />} />
      <Route path="*" element={<Home products={products} categories={categories} onAdd={addToCart} onDetails={setActiveProduct} catalogLoading={catalogLoading} />} />
    </Routes>
    <Footer />
    {cartOpen && <CartDrawer cart={cart} products={products} onChange={changeQuantity} onClose={() => setCartOpen(false)} onOrderCreated={clearCartAfterOrder} />}
    {activeProduct && <ProductModal product={activeProduct} category={detailsCategory} onClose={() => setActiveProduct(null)} onAdd={addToCart} />}
  </>;
}
