import { useEffect, useMemo, useState } from "react";
import { Link, NavLink, Route, Routes, useLocation } from "react-router-dom";
import { business, initialCategories, seedProducts } from "./data/catalog.js";

const STORAGE = {
  products: "mavula-catalog-products-v2",
  categories: "mavula-catalog-categories-v2",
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
          <img className="brand-seal" src="/images/business-logo.png" alt="Mavula Kuvalive logo" />
          <span><strong>MAVULA <i>KUVALIVE</i></strong><small>IXHWELE LEMVELI · EST. 2025</small></span>
        </Link>
        <button className="mobile-menu" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle navigation" aria-expanded={menuOpen}>☰</button>
        <nav className={menuOpen ? "main-nav nav-open" : "main-nav"}>
          <NavLink to="/" end onClick={closeMenu}>Home</NavLink>
          <NavLink to="/catalog" onClick={closeMenu}>Shop all</NavLink>
          <a href="/#categories" onClick={closeMenu}>Categories</a>
          <a href="/#story" onClick={closeMenu}>Our story</a>
          <a href="/#location" onClick={closeMenu}>Directions</a>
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
        <button className="product-name" onClick={() => onDetails(product)}>{product.name}</button>
        <div className="product-card-bottom">
          <strong>{product.price == null ? "Ask for price" : money(product.price)}</strong>
          <button className="add-button" onClick={() => onAdd(product)} disabled={!product.available || product.price == null} aria-label={`Add ${product.name} to basket`}>+</button>
        </div>
      </div>
    </article>
  );
}

function ProductModal({ product, category, onClose, onAdd }) {
  if (!product) return null;
  return (
    <div className="overlay" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="detail-modal" role="dialog" aria-modal="true" aria-labelledby="detail-title">
        <button className="icon-close" onClick={onClose} aria-label="Close product details">×</button>
        <ProductArtwork product={product} />
        <div className="detail-copy">
          <span className="eyebrow">{product.type === "service" ? "VISIT & CONSULTATION" : category?.name || "MAVULA KUVALIVE"}</span>
          <h2 id="detail-title">{product.name}</h2>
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

function CartDrawer({ cart, products, onChange, onClose }) {
  const [checkout, setCheckout] = useState(false);
  const [customer, setCustomer] = useState({ name: "", phone: "", fulfilment: "Collection", address: "", notes: "" });
  const items = cart.map((entry) => ({ ...entry, product: products.find((item) => item.id === entry.id) })).filter((entry) => entry.product);
  const total = items.reduce((sum, item) => sum + (Number(item.product.price) || 0) * item.quantity, 0);
  const updateCustomer = (event) => setCustomer({ ...customer, [event.target.name]: event.target.value });
  const submitOrder = (event) => {
    event.preventDefault();
    const lines = items.map(({ product, quantity }) => `• ${product.name} × ${quantity} — ${money(product.price)}`).join("\n");
    const message = [
      `Hello ${business.name}, I'd like to place an order:`,
      "",
      lines,
      "",
      `Total: ${money(total)}`,
      `Name: ${customer.name}`,
      `Customer WhatsApp: ${customer.phone}`,
      `Preference: ${customer.fulfilment}`,
      customer.fulfilment === "Delivery" ? `Address: ${customer.address}` : "",
      customer.notes ? `Instructions: ${customer.notes}` : ""
    ].filter(Boolean).join("\n");
    window.open(`https://wa.me/${business.whatsapp}?text=${encodeURIComponent(message)}`, "_blank", "noopener,noreferrer");
  };
  return (
    <div className="overlay cart-overlay" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <aside className="cart-drawer" role="dialog" aria-modal="true" aria-labelledby="cart-title">
        <div className="cart-head"><div><span className="eyebrow">YOUR SELECTION</span><h2 id="cart-title">{checkout ? "Order details" : "Your basket"}</h2></div><button className="icon-close" onClick={onClose} aria-label="Close basket">×</button></div>
        {!checkout ? <>
          <div className="cart-items">
            {items.length === 0 && <div className="empty-cart"><span>✳</span><h3>Your basket is waiting</h3><p>Explore the catalogue and add something you love.</p></div>}
            {items.map(({ product, quantity }) => (
              <article className="cart-item" key={product.id}>
                <ProductArtwork product={product} />
                <div className="cart-item-copy"><strong>{product.name}</strong><span>{money(product.price)}</span>
                  <div className="quantity-control"><button onClick={() => onChange(product.id, quantity - 1)} aria-label={`Reduce ${product.name} quantity`}>−</button><span>{quantity}</span><button onClick={() => onChange(product.id, quantity + 1)} aria-label={`Increase ${product.name} quantity`}>+</button><button className="remove-item" onClick={() => onChange(product.id, 0)}>Remove</button></div>
                </div>
              </article>
            ))}
          </div>
          <div className="cart-footer"><div className="cart-total"><span>Subtotal</span><strong>{money(total)}</strong></div><small>Delivery or collection details can be confirmed on WhatsApp.</small><button className="button button-dark button-wide" disabled={!items.length} onClick={() => setCheckout(true)}>Continue to order <span>→</span></button></div>
        </> : <form className="checkout-form" onSubmit={submitOrder}>
          <p className="form-tip">Your order will be sent to the business WhatsApp so availability and delivery can be confirmed.</p>
          <label>Full name<input name="name" value={customer.name} onChange={updateCustomer} required autoComplete="name" /></label>
          <label>Your WhatsApp number<input name="phone" type="tel" value={customer.phone} onChange={updateCustomer} required autoComplete="tel" /></label>
          <label>Delivery or collection<select name="fulfilment" value={customer.fulfilment} onChange={updateCustomer}><option>Collection</option><option>Delivery</option></select></label>
          {customer.fulfilment === "Delivery" && <label>Delivery address<textarea name="address" value={customer.address} onChange={updateCustomer} required rows="3" /></label>}
          <label>Additional instructions<textarea name="notes" value={customer.notes} onChange={updateCustomer} rows="3" placeholder="Optional" /></label>
          <div className="checkout-total"><span>Order total</span><strong>{money(total)}</strong></div>
          <button className="button button-whatsapp button-wide" type="submit">Send order on WhatsApp ↗</button>
          <button className="back-link" type="button" onClick={() => setCheckout(false)}>← Back to basket</button>
        </form>}
      </aside>
    </div>
  );
}

function Home({ products, categories, onAdd, onDetails }) {
  const featured = products.filter((item) => item.featured && item.available && item.price != null).slice(0, 4);
  return (
    <main>
      <section className="hero">
        <div className="hero-content">
          <span className="eyebrow hero-eyebrow"><span className="sparkle">✳</span> GUGULETHU · CAPE TOWN</span>
          <h1>Welcome to<br /><em>Mavula Kuvalive.</em></h1>
          <p>Discover our collection of traditional products and services, thoughtfully shared with you from our home in Gugulethu.</p>
          <div className="hero-actions"><Link className="button button-gold" to="/catalog">Shop now <span>↗</span></Link><a className="button button-outline" href="#categories">Explore products</a></div>
          <div className="hero-note"><span className="note-line" /><span>Wamkelekile · You are welcome here</span></div>
        </div>
        <div className="hero-art" aria-label="Mavula Kuvalive botanical brand illustration">
          <div className="hero-sun" /><div className="hero-orbit orbit-one" /><div className="hero-orbit orbit-two" />
          <div className="hero-emblem"><span className="emblem-top">MAVULA KUVALIVE</span><div className="emblem-center"><img src="/images/business-logo.png" alt="Mavula Kuvalive business logo" /></div><span className="emblem-bottom">IXHWELE LEMVELI</span></div>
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
        <div className="product-grid">
          {featured.map((item) => <ProductCard key={item.id} product={item} category={categories.find((category) => category.id === item.category)} onAdd={onAdd} onDetails={onDetails} />)}
        </div>
      </section>

      <section className="offer-band">
        <div className="offer-decoration">✳</div><div><span className="eyebrow">A LITTLE SOMETHING TOGETHER</span><h2>Discover the<br /><em>Mavula combinations.</em></h2><p>Explore the 2 in 1 and 3 in 1 options listed in our price catalogue.</p></div>
        <div className="offer-price-stack"><span>2 IN 1 <b>R150</b></span><span>3 IN 1 <b>R250</b></span><Link to="/catalog?category=combos">Shop combos ↗</Link></div>
      </section>

      <section className="section story-section" id="story"><div className="story-mark">MK</div><div><span className="eyebrow">OUR ROOTS · GUGULETHU</span><h2>Tradition, shared<br /><em>with a warm welcome.</em></h2><p>Mavula Kuvalive is a traditional herbalist in Gugulethu. Browse our advertised products and visit options, then message us to check current availability and make arrangements.</p><Link className="text-arrow" to="/catalog">Explore the catalogue ↗</Link></div></section>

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
            title="Mavula Kuvalive location"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            allowFullScreen
          />
        </div>
      </section>
    </main>
  );
}

function Catalog({ products, categories, onAdd, onDetails }) {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState(params.get("category") || "all");
  const [sort, setSort] = useState("featured");
  const visible = useMemo(() => {
    const search = query.trim().toLocaleLowerCase();
    const result = products.filter((item) => {
      const matchesCategory = category === "all" || item.category === category;
      const matchesSearch = !search || `${item.name} ${item.description}`.toLocaleLowerCase().includes(search);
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
        <div className="results"><div className="results-heading"><span>{visible.length} items</span>{category !== "all" && <button onClick={() => setCategory("all")}>Clear category ×</button>}</div>{visible.length ? <div className="product-grid">{visible.map((item) => <ProductCard key={item.id} product={item} category={categories.find((entry) => entry.id === item.category)} onAdd={onAdd} onDetails={onDetails} />)}</div> : <div className="no-results"><span>⌕</span><h3>No matching items</h3><p>Try a different search or select another collection.</p></div>}</div>
      </div>
    </section>
    <section className="service-prices section"><div><span className="eyebrow">VISIT &amp; CONSULTATION</span><h2>Plan a <em>visit.</em></h2><p>Visit and consultation prices shown on the earlier business notice. Contact the practice to confirm arrangements before booking.</p></div><div className="service-price-list"><article><span>CAPE TOWN VISIT</span><strong>R 3,000</strong></article><article><span>VILLAGE VISIT</span><strong>R 1,800</strong></article></div></section>
  </main>;
}

function Admin({ products, setProducts, categories, setCategories }) {
  const emptyForm = { name: "", category: categories[0]?.id || "other", price: "", description: "", image: "", featured: false, available: true };
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState(null);
  const [message, setMessage] = useState("");
  const [newCategory, setNewCategory] = useState("");
  const priced = products.filter((item) => item.price != null).length;
  const editProduct = (item) => {
    setEditing(item.id);
    setForm({ name: item.name, category: item.category, price: item.price ?? "", description: item.description || "", image: item.image || "", featured: Boolean(item.featured), available: Boolean(item.available) });
    setMessage("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const changeImage = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) { setMessage("Please select an image file."); return; }
    if (file.size > 8 * 1024 * 1024) { setMessage("Choose an image under 8 MB."); return; }
    const reader = new FileReader();
    reader.onload = () => {
      const image = new Image();
      image.onload = () => {
        const canvas = document.createElement("canvas");
        const scale = Math.min(1, 600 / Math.max(image.width, image.height));
        canvas.width = Math.round(image.width * scale);
        canvas.height = Math.round(image.height * scale);
        canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
        setForm((current) => ({ ...current, image: canvas.toDataURL("image/webp", 0.78) }));
        setMessage("Image ready. Save the product to publish it.");
      };
      image.onerror = () => setMessage("This image could not be opened.");
      image.src = reader.result;
    };
    reader.onerror = () => setMessage("This image could not be read.");
    reader.readAsDataURL(file);
  };
  const saveProduct = (event) => {
    event.preventDefault();
    const price = form.price === "" ? null : Number(form.price);
    if (price != null && (!Number.isFinite(price) || price < 0)) { setMessage("Enter a valid non-negative price."); return; }
    const item = { ...form, id: editing || `custom-${Date.now()}`, price, available: form.available && price != null };
    setProducts((current) => editing ? current.map((entry) => entry.id === editing ? item : entry) : [item, ...current]);
    setForm(emptyForm);
    setEditing(null);
    setMessage("Product saved to this browser's store catalogue.");
  };
  const deleteProduct = (item) => {
    if (!window.confirm(`Delete "${item.name}" from this browser's catalogue?`)) return;
    setProducts((current) => current.filter((entry) => entry.id !== item.id));
    if (editing === item.id) { setEditing(null); setForm(emptyForm); }
    setMessage("Product deleted.");
  };
  const addCategory = (event) => {
    event.preventDefault();
    const name = newCategory.trim();
    if (!name) return;
    if (categories.some((item) => item.name.toLowerCase() === name.toLowerCase())) { setMessage("That category already exists."); return; }
    const id = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    setCategories((current) => [...current, { id, name, icon: "✦" }]);
    setNewCategory("");
    setMessage("Category added.");
  };
  const removeCategory = (category) => {
    if (products.some((item) => item.category === category.id)) { setMessage("Move or delete this category's products before removing it."); return; }
    if (!window.confirm(`Remove "${category.name}"?`)) return;
    setCategories((current) => current.filter((item) => item.id !== category.id));
  };
  return <main className="admin-page">
    <section className="page-banner admin-banner"><span className="eyebrow">STORE MANAGEMENT</span><h1>Your shop, <em>your way.</em></h1><p>Update products and categories in this browser. Changes are saved locally on this device.</p></section>
    <section className="admin-content section">
      <div className="admin-notice"><strong>Local demo management</strong><span>This dashboard has no sign-in and saves only in this browser. It is not a shared or secure production admin system.</span></div>
      <div className="admin-stats"><article><span>CATALOGUE ITEMS</span><strong>{products.length}</strong></article><article><span>WITH CONFIRMED PRICES</span><strong>{priced}</strong></article><article><span>CATEGORIES</span><strong>{categories.length}</strong></article></div>
      <div className="admin-grid">
        <form className="admin-form" onSubmit={saveProduct}><div className="admin-form-title"><div><span className="eyebrow">{editing ? "EDIT LISTING" : "ADD TO YOUR CATALOGUE"}</span><h2>{editing ? "Update product" : "New product"}</h2></div>{editing && <button type="button" className="back-link" onClick={() => { setEditing(null); setForm(emptyForm); }}>Cancel edit</button>}</div>
          <label>Product or service name<input required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
          <div className="form-row"><label>Category<select value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })}>{categories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><label>Price (R)<input type="number" min="0" step="1" value={form.price} onChange={(event) => setForm({ ...form, price: event.target.value })} placeholder="Leave blank if unconfirmed" /></label></div>
          <label>Description<textarea rows="3" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="Share verified product details" /></label>
          <label className="upload-field">Product photograph<input type="file" accept="image/*" onChange={changeImage} /><span>Choose an image from this device. Images are resized before saving.</span></label>
          {form.image && <img className="upload-preview" src={form.image} alt="Product upload preview" />}
          <div className="check-row"><label><input type="checkbox" checked={form.available} onChange={(event) => setForm({ ...form, available: event.target.checked })} /> Available to order</label><label><input type="checkbox" checked={form.featured} onChange={(event) => setForm({ ...form, featured: event.target.checked })} /> Feature on homepage</label></div>
          <button className="button button-dark button-wide" type="submit">{editing ? "Save changes" : "Add product"}</button>{message && <p className="admin-message" role="status">{message}</p>}
        </form>
        <section className="admin-category-panel"><span className="eyebrow">YOUR COLLECTIONS</span><h2>Categories</h2><form className="category-add" onSubmit={addCategory}><input value={newCategory} onChange={(event) => setNewCategory(event.target.value)} placeholder="New category name" aria-label="New category name" /><button type="submit" aria-label="Add category">+</button></form>{categories.map((category) => <div className="admin-category-row" key={category.id}><span>{category.name}</span><small>{products.filter((item) => item.category === category.id).length} items</small><button onClick={() => removeCategory(category)} aria-label={`Remove ${category.name}`}>×</button></div>)}</section>
      </div>
      <section className="inventory"><div className="section-heading"><div><span className="eyebrow">CATALOGUE INVENTORY</span><h2>Manage <em>listings.</em></h2></div><a className="text-arrow" href="/catalog">Preview the store ↗</a></div>
        <div className="inventory-table-wrap"><table className="inventory-table"><thead><tr><th>Product</th><th>Category</th><th>Price</th><th>Status</th><th>Featured</th><th>Actions</th></tr></thead><tbody>{products.map((item) => <tr key={item.id}><td><div className="inventory-name"><ProductArtwork product={item} /><strong>{item.name}</strong></div></td><td>{categories.find((entry) => entry.id === item.category)?.name || "Other"}</td><td>{money(item.price)}</td><td><span className={item.available && item.price != null ? "status-live" : "status-draft"}>{item.available && item.price != null ? "Available" : "Needs update"}</span></td><td>{item.featured ? "Yes" : "—"}</td><td><button className="table-action" onClick={() => editProduct(item)}>Edit</button><button className="table-action danger" onClick={() => deleteProduct(item)}>Delete</button></td></tr>)}</tbody></table></div>
      </section>
    </section>
  </main>;
}

function Footer() {
  return <footer className="footer"><div className="footer-main"><div className="footer-brand"><img className="brand-seal" src="/images/business-logo.png" alt="Mavula Kuvalive logo" /><span><strong>MAVULA KUVALIVE</strong><small>IXHWELE LEMVELI</small></span></div><p>Tradition, shared with a warm welcome.<br />Gugulethu · Cape Town</p><div className="footer-contact"><a href={`tel:+27210109147`}>Call {business.phone}</a><a href={`https://wa.me/${business.whatsapp}`} target="_blank" rel="noreferrer">WhatsApp {business.whatsappDisplay} ↗</a></div></div><div className="footer-bottom"><span>© {new Date().getFullYear()} MAVULA KUVALIVE</span><span>{business.address}</span><NavLink to="/admin">Store management</NavLink></div></footer>;
}

export default function App() {
  const [products, setProducts] = useState(() => readStored(STORAGE.products, seedProducts));
  const [categories, setCategories] = useState(() => readStored(STORAGE.categories, initialCategories));
  const [cart, setCart] = useState(() => readStored(STORAGE.cart, []));
  const [cartOpen, setCartOpen] = useState(false);
  const [activeProduct, setActiveProduct] = useState(null);
  const location = useLocation();
  useEffect(() => localStorage.setItem(STORAGE.products, JSON.stringify(products)), [products]);
  useEffect(() => localStorage.setItem(STORAGE.categories, JSON.stringify(categories)), [categories]);
  useEffect(() => localStorage.setItem(STORAGE.cart, JSON.stringify(cart)), [cart]);
  useEffect(() => { window.scrollTo(0, 0); setCartOpen(false); setActiveProduct(null); }, [location.pathname]);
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
  return <>
    <Header cartCount={cartCount} onCart={() => setCartOpen(true)} />
    <Routes>
      <Route path="/" element={<Home products={products} categories={categories} onAdd={addToCart} onDetails={setActiveProduct} />} />
      <Route path="/catalog" element={<Catalog products={products} categories={categories} onAdd={addToCart} onDetails={setActiveProduct} />} />
      <Route path="/admin" element={<Admin products={products} setProducts={setProducts} categories={categories} setCategories={setCategories} />} />
      <Route path="*" element={<Home products={products} categories={categories} onAdd={addToCart} onDetails={setActiveProduct} />} />
    </Routes>
    <Footer />
    {cartOpen && <CartDrawer cart={cart} products={products} onChange={changeQuantity} onClose={() => setCartOpen(false)} />}
    {activeProduct && <ProductModal product={activeProduct} category={detailsCategory} onClose={() => setActiveProduct(null)} onAdd={addToCart} />}
  </>;
}
