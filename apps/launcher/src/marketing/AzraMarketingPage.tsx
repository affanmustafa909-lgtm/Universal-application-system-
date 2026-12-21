import { AuthClient } from "@platform/auth-client";
import {
  publicDemoSignupResultSchema,
  type PublicDemoSignupResult,
} from "@platform/contracts";
import { useQuery } from "@tanstack/react-query";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { getApiBaseUrl } from "../lib/apiBase";
import { decodeAccessToken } from "../lib/jwt";
import { loggedInHomePath } from "../lib/loggedInHomePath";
import { fetchPlatformPublicInfo } from "../lib/platformApi";
import { isPopsRole } from "../pops/lib/roleAccess";
import { usePopsStore } from "../stores/popsStore";
import { useSessionStore } from "../stores/sessionStore";
import { useSystemStore } from "../stores/systemStore";
import { AzraHeroHub } from "./AzraHeroHub";
import "./azraMarketing.css";

const FEATURES = [
  {
    title: "Operations dashboard",
    copy: "Live sales, open tickets, kitchen queue, stock alerts, and finance in one owner view.",
    points: ["Today and 7-day sales", "Active kitchen orders", "Cash, profit, and AI insights"],
    image: "/azra-landing/01-dashboard.png",
  },
  {
    title: "Restaurant POS",
    copy: "Dine-in, takeaway, delivery, split bills, discounts, and cash drawer — built for a busy counter.",
    points: ["Fast item search and barcode", "Hold, split, and multi-pay", "Receipt and KOT printing"],
    image: "/azra-landing/02-pos.png",
  },
  {
    title: "Floor, waiter and tables",
    copy: "See every table live, send orders from the floor, and keep guest QR calls in one waiter view.",
    points: ["Halls and table map", "Waiter drafts and transfers", "Guest QR table calls"],
    image: "/azra-landing/10-waiter.png",
  },
  {
    title: "Kitchen Kanban",
    copy: "Tickets move Received → Preparing → Ready → Done, with SLA colours the kitchen can actually use.",
    points: ["Station routing", "Priority bump", "Reprint KOT or bill"],
    image: "/azra-landing/04-kitchen.png",
  },
  {
    title: "QR menu and guest ordering",
    copy: "Guests scan, browse, and order from the table. The kitchen gets the ticket without a waiter running paper.",
    points: ["House menu QR", "Per-table ordering", "PIN, geofence, and cooldown"],
    image: "/azra-landing/06-menu.png",
  },
  {
    title: "Orders and bills",
    copy: "Every paid bill, open kitchen ticket, and delivery order stays searchable for the shift.",
    points: ["Paid and open tickets", "Service and payment totals", "Reprint or change table"],
    image: "/azra-landing/15-orders.png",
  },
  {
    title: "Inventory that follows the recipe",
    copy: "Ingredients, purchase, stock, recipes, waste, and production — POS sales deduct stock automatically.",
    points: ["Supplier to GRN", "Recipe deduction", "Low-stock alerts"],
    image: "/azra-landing/07-inventory.png",
  },
  {
    title: "Delivery and riders",
    copy: "Assign riders, track delivery charges, and keep rider records on the same branch.",
    points: ["Rider directory", "Delivery charges in POS", "Order status by rider"],
    image: "/azra-landing/16-delivery.png",
  },
  {
    title: "Reservations",
    copy: "Pending to seated pipeline, table assignment, and a public reservation QR.",
    points: ["Confirm, check in, seat", "Party size and notes", "Public booking QR"],
    image: "/azra-landing/17-reservations.png",
  },
  {
    title: "Accounting",
    copy: "Sales journals, expenses, ledgers, cash, and day close from the same POS bills.",
    points: ["Weekly and monthly sales", "Cash and bank", "Finance modules in one place"],
    image: "/azra-landing/12-accounting.png",
  },
  {
    title: "HR and payroll",
    copy: "Employees, attendance, payroll, duties, and salary slips for the restaurant team.",
    points: ["Staff directory", "Daily attendance", "Payroll and slips"],
    image: "/azra-landing/13-hr.png",
  },
  {
    title: "Reports",
    copy: "30+ operational and finance reports with Excel export for sales, kitchen, stock, and cash.",
    points: ["Period sales and profit", "Expense and cash pulse", "Kitchen and inventory reports"],
    image: "/azra-landing/14-reports.png",
  },
  {
    title: "AZRA AI manager",
    copy: "Ask sales, stock, kitchen, and profit questions in chat or voice. Insights sit on the dashboard, not in a separate tool.",
    points: ["English, Urdu, Arabic and more", "Permission-gated tools", "Works from any page"],
    image: "/azra-landing/05-azra-ai.png",
  },
];

const PRODUCTS = [
  { title: "POS + cash drawer", copy: "Counter sales, payments, tax by method, and shift cash in/out.", image: "/azra-landing/02-pos.png" },
  { title: "Kitchen + printers", copy: "KOT Kanban with routed thermal printing by section.", image: "/azra-landing/04-kitchen.png" },
  { title: "Delivery + riders", copy: "Assign riders, track status, and keep delivery charges in POS.", image: "/azra-landing/16-delivery.png" },
  { title: "Reservations", copy: "Pending to seated pipeline, plus a public reservation QR.", image: "/azra-landing/17-reservations.png" },
  { title: "Accounting", copy: "Sales journals, expenses, ledgers, cash, and day close.", image: "/azra-landing/12-accounting.png" },
  { title: "HR", copy: "Employees, attendance, payroll, duties, and salary slips.", image: "/azra-landing/13-hr.png" },
  { title: "Multi-branch", copy: "Transfers, branch pricing, and consolidated sales.", image: "/azra-landing/20-multi-branch.png" },
  { title: "AI Camera", copy: "Live occupancy, queue, and floor events on the same platform.", image: "/azra-landing/08-ai-camera-dashboard.png" },
  { title: "Reports", copy: "30+ operational and finance reports with Excel export.", image: "/azra-landing/14-reports.png" },
  { title: "AZRA AI", copy: "Ask sales, stock, kitchen, and profit questions from live restaurant data.", image: "/azra-landing/05-azra-ai.png" },
  { title: "AI assistance", copy: "Chat or voice help on any page, with permission-gated answers for each role.", image: "/azra-landing/01-dashboard.png" },
];

export function AzraMarketingPage(): JSX.Element {
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const demoOpen = params.get("demo") === "1" || location.pathname === "/book-demo";
  const publicInfo = useQuery({
    queryKey: ["platform", "public-info"],
    queryFn: fetchPlatformPublicInfo,
    staleTime: 30_000,
  });
  const phone = publicInfo.data?.marketingPhone;
  const email = publicInfo.data?.marketingEmail ?? publicInfo.data?.supportEmail;
  const showStaffLinks = Boolean(publicInfo.data?.marketingStaffLinks);

  function openDemo(): void {
    const next = new URLSearchParams(params);
    next.set("demo", "1");
    setParams(next, { replace: false });
  }
  function closeDemo(): void {
    if (location.pathname === "/book-demo") {
      navigate("/", { replace: true });
      return;
    }
    const next = new URLSearchParams(params);
    next.delete("demo");
    setParams(next, { replace: true });
  }

  useEffect(() => {
    const root = document.querySelector(".azra-mkt");
    if (!root) return;
    const nodes = [...root.querySelectorAll<HTMLElement>("[data-reveal]")];
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      nodes.forEach((node) => node.classList.add("is-in"));
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add("is-in");
          observer.unobserve(entry.target);
        }
      },
      { threshold: 0.14, rootMargin: "0px 0px -8% 0px" },
    );
    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [publicInfo.isSuccess, publicInfo.data?.marketingEnabled]);

  if (publicInfo.isSuccess && !publicInfo.data.marketingEnabled) {
    return <Navigate to="/?staff=1" replace />;
  }

  return (
    <div className="azra-mkt">
      <div className="azra-topbar">
        <div className="azra-mantay-chip">
          <img src="/azra-brand/mantay-mark.png" alt="" />
          <span>A Product by Mantay AI Consulting</span>
          {phone ? (
            <>
              {" · "}
              <a href={`tel:${phone}`}>{phone}</a>
            </>
          ) : null}
          {email ? (
            <>
              {" · "}
              <a href={`mailto:${email}`}>{email}</a>
            </>
          ) : null}
        </div>
        {showStaffLinks ? (
          <div className="azra-topbar-right">
            <Link to="/?staff=1">Staff systems</Link>
            <Link to="/login?role=super_admin">Super Admin</Link>
          </div>
        ) : null}
      </div>

      <header className="azra-header">
        <a className="azra-logo" href="#top">
          <img src="/azra-brand/azra-lockup-dark.png" alt="Azra OS Restaurant Management System" />
        </a>
        <nav className="azra-nav">
          <a href="#products">Products</a>
          <a href="#features">Features</a>
          <a href="#numbers">Why Azra</a>
          <a href="#stories">Stories</a>
        </nav>
        <div className="azra-header-actions">
          <button type="button" className="azra-btn azra-btn-orange" onClick={openDemo}>
            Book a Demo
          </button>
          <Link className="azra-btn azra-btn-ghost" to="/login?system=restaurant&role=admin">
            Login
          </Link>
        </div>
      </header>

      <section className="azra-hero" id="top">
        <div data-reveal="hero-copy">
          <span className="azra-kicker">Serve better. Work smarter. Grow with confidence.</span>
          <h1>The AI-Powered Platform for Restaurant Growth</h1>
          <p>
            Run POS, kitchen, QR ordering, inventory, accounts, HR, and AZRA AI from one system.
            Book a demo and your restaurant account is created instantly — with login access.
          </p>
          <div className="azra-hero-ctas">
            <button type="button" className="azra-btn azra-btn-orange azra-btn-lg" onClick={openDemo}>
              Book a Demo
            </button>
            <Link className="azra-btn azra-btn-ghost azra-btn-lg" to="/login?system=restaurant&role=admin">
              Open Azra OS
            </Link>
          </div>
        </div>
        <div data-reveal="hero-hub">
          <AzraHeroHub />
        </div>
      </section>

      <figure className="azra-shot-wide" data-reveal>
        <img src="/azra-landing/01-dashboard.png" alt="Azra OS operations dashboard with live sales and kitchen orders" />
      </figure>
      <figure className="azra-shot-wide" data-reveal>
        <img src="/azra-landing/02-pos.png" alt="Azra OS restaurant POS with a live dine-in order" />
      </figure>

      <p className="azra-trust" data-reveal>BUILT FOR RESTAURANTS, CAFES, BBQ, AND MULTI-BRANCH GROUPS</p>
      <div className="azra-logo-row">
        {["POS", "KOT", "QR", "Stock", "Accounts", "HR", "AI"].map((label, index) => (
          <div className="azra-logo-chip" data-reveal key={label} style={{ transitionDelay: `${index * 60}ms` }}>
            {label}
          </div>
        ))}
      </div>

      <section className="azra-numbers" id="numbers">
        <h2 data-reveal>Azra OS in Numbers</h2>
        <p className="sub" data-reveal>One restaurant operating system for the floor, kitchen, and back office</p>
        <div className="azra-num-grid">
          <div data-reveal>
            <strong>30+</strong>
            <span>Reports with Excel export</span>
          </div>
          <div data-reveal>
            <strong>8</strong>
            <span>Staff roles with permissions</span>
          </div>
          <div data-reveal>
            <strong>14 days</strong>
            <span>Demo access after Book Demo</span>
          </div>
          <div data-reveal>
            <strong>1 click</strong>
            <span>Account created from your details</span>
          </div>
        </div>
      </section>

      <section className="azra-section" id="features">
        <h2 data-reveal>Our Platform</h2>
        <p className="lead" data-reveal>
          The same live Azra OS screens your team will use after Book Demo — POS, floor, kitchen, QR,
          inventory, accounts, HR, and AI.
        </p>
        {FEATURES.map((feature, index) => (
          <article className={`azra-feature${index % 2 ? " reverse" : ""}`} data-reveal key={feature.title}>
            <div>
              <h3>{feature.title}</h3>
              <p>{feature.copy}</p>
              <ul>
                {feature.points.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
            </div>
            <img src={feature.image} alt={feature.title} />
          </article>
        ))}
      </section>

      <section className="azra-section" id="stories">
        <h2 data-reveal>Made for real restaurant floors</h2>
        <p className="lead" data-reveal>Counter, waiter, kitchen, and owner each get the screen they need.</p>
        <div className="azra-quote-grid">
          <blockquote className="azra-card azra-quote" data-reveal>
            <img src="/azra-landing/04-kitchen.png" alt="Kitchen Kanban with live tickets" />
            “POS, kitchen tickets, and table QR finally sit in one place. The counter is faster and
            the kitchen sees every order.”
            <footer>Restaurant owner · dine-in + takeaway</footer>
          </blockquote>
          <blockquote className="azra-card azra-quote" data-reveal>
            <img src="/azra-landing/10-waiter.png" alt="Waiter floor with tables and ready tickets" />
            “Waiter floor and guest QR calls cut the running around. Reservations and delivery stay
            on the same system.”
            <footer>Floor manager · multi-hall restaurant</footer>
          </blockquote>
          <blockquote className="azra-card azra-quote" data-reveal>
            <img src="/azra-landing/05-azra-ai.png" alt="AZRA AI answering today's sales" />
            “Stock deducts from recipes, accounts pick up the bills, and AZRA AI answers the daily
            sales questions.”
            <footer>Operations lead · growing group</footer>
          </blockquote>
        </div>
      </section>

      <section className="azra-section" id="products">
        <h2 data-reveal>Our Products</h2>
        <p className="lead" data-reveal>Everything a restaurant needs, already connected inside Azra OS.</p>
        <div className="azra-prod-grid">
          {PRODUCTS.map((product, index) => (
            <article className="azra-card" data-reveal key={product.title} style={{ transitionDelay: `${(index % 3) * 70}ms` }}>
              <img src={product.image} alt={product.title} />
              <h3>{product.title}</h3>
              <p>{product.copy}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="azra-section">
        <h2 data-reveal>Perfect ecosystem for restaurants</h2>
        <p className="lead" data-reveal>Cafes, BBQ, fine dine, food courts, and chains can start from the same demo.</p>
        <div className="azra-eco-grid">
          {[
            ["Restaurants", "Full POS, tables, kitchen, QR, and accounts.", "/azra-landing/02-pos.png"],
            ["Cafes", "Fast counter sales, takeaway, and simple stock.", "/azra-landing/18-menu.png"],
            ["BBQ & fast food", "Kitchen routing, delivery, and rider status.", "/azra-landing/04-kitchen.png"],
            ["Chains", "Multi-branch transfers, pricing, and consolidated sales.", "/azra-landing/20-multi-branch.png"],
          ].map(([title, copy, image], index) => (
            <article className="azra-card" data-reveal key={title} style={{ transitionDelay: `${index * 70}ms` }}>
              <img src={image} alt={title} />
              <h3>{title}</h3>
              <p>{copy}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="azra-cta-band" data-reveal>
        <h2>Book a demo. Get Azra OS access now.</h2>
        <p>Share your restaurant details. We create the account, show the temporary password, and open the system.</p>
        <button type="button" className="azra-btn azra-btn-orange azra-btn-lg" onClick={openDemo}>
          Book a Demo
        </button>
      </section>

      <footer className="azra-footer" data-reveal>
        <div>
          <div className="azra-logo">
            <img src="/azra-brand/azra-lockup-cream.png" alt="Azra OS Restaurant Management System" />
          </div>
          <p>Restaurant operating system for POS, kitchen, inventory, accounts, and AI.</p>
          <div className="azra-mantay-foot">
            <img src="/azra-brand/mantay-logo.png" alt="Mantay AI Consulting" />
          </div>
        </div>
        <div>
          <h4>Product</h4>
          <a href="#features">Features</a>
          <a href="#products">Products</a>
          <Link to="/login?system=restaurant&role=admin">Login</Link>
        </div>
        <div>
          <h4>Start</h4>
          <button type="button" className="azra-btn azra-btn-orange" onClick={openDemo}>
            Book a Demo
          </button>
        </div>
        <div>
          <h4>Contact</h4>
          {email ? <a href={`mailto:${email}`}>{email}</a> : <p>Use Book a Demo and we will reach you.</p>}
          {phone ? <a href={`tel:${phone}`}>{phone}</a> : null}
        </div>
      </footer>
      <p className="azra-copy" data-reveal>Azra OS © {new Date().getFullYear()} · A Product by Mantay AI Consulting</p>

      {demoOpen ? <BookDemoModal onClose={closeDemo} /> : null}
    </div>
  );
}

const ROLE_OPTIONS = ["Owner", "Partner", "Manager", "Accountant", "Other"];
const RESTAURANT_TYPES = ["Restaurant", "Cafe", "BBQ / Fast food", "Cloud kitchen", "Chain", "Other"];
const CURRENT_SYSTEMS = ["None / new restaurant", "Paper / Excel", "Other POS", "Already using Azra OS"];
const CONTACT_OPTIONS = ["WhatsApp", "Call", "Email"];
const INTEREST_OPTIONS = [
  "POS",
  "Kitchen",
  "QR menu",
  "Inventory",
  "Accounts",
  "HR",
  "AZRA AI",
  "AI Camera",
];

function optionalCount(value: string): number | undefined {
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : undefined;
}

function BookDemoModal({ onClose }: { onClose: () => void }): JSX.Element {
  const navigate = useNavigate();
  const setTokens = useSessionStore((s) => s.setTokens);
  const setSystem = useSystemStore((s) => s.setSystem);
  const setDisplayRole = usePopsStore((s) => s.setDisplayRole);
  const [fullName, setFullName] = useState("");
  const [roleTitle, setRoleTitle] = useState("Owner");
  const [restaurantName, setRestaurantName] = useState("");
  const [restaurantType, setRestaurantType] = useState("Restaurant");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [preferredContact, setPreferredContact] = useState("WhatsApp");
  const [city, setCity] = useState("");
  const [country, setCountry] = useState("Pakistan");
  const [address, setAddress] = useState("");
  const [branchCount, setBranchCount] = useState("1");
  const [tableCount, setTableCount] = useState("");
  const [staffCount, setStaffCount] = useState("");
  const [currentSystem, setCurrentSystem] = useState("None / new restaurant");
  const [interests, setInterests] = useState<string[]>(["POS", "Kitchen"]);
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PublicDemoSignupResult | null>(null);

  function toggleInterest(value: string): void {
    setInterests((current) =>
      current.includes(value) ? current.filter((item) => item !== value) : [...current, value],
    );
  }

  const canSubmit = useMemo(
    () => fullName.trim().length >= 2 && restaurantName.trim().length >= 2 && email.includes("@") && phone.trim().length >= 7,
    [fullName, restaurantName, email, phone],
  );

  async function onSubmit(event: FormEvent): Promise<void> {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`${getApiBaseUrl()}/v1/public/azra-demo`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          roleTitle,
          restaurantName,
          restaurantType,
          email,
          phone,
          preferredContact,
          city,
          country,
          address,
          branchCount: Number(branchCount) || 1,
          tableCount: optionalCount(tableCount),
          staffCount: optionalCount(staffCount),
          currentSystem,
          interests,
          message,
          website,
        }),
      });
      const json: unknown = await res.json().catch(() => ({}));
      if (!res.ok) {
        const messageText =
          typeof json === "object" && json && "message" in json
            ? String((json as { message: unknown }).message)
            : "Could not create your demo account.";
        throw new Error(Array.isArray(messageText) ? messageText.join(", ") : messageText);
      }
      setResult(publicDemoSignupResultSchema.parse(json));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create your demo account.");
    } finally {
      setBusy(false);
    }
  }

  async function enterSystem(): Promise<void> {
    if (!result) return;
    setBusy(true);
    setError(null);
    try {
      const auth = new AuthClient({ baseUrl: getApiBaseUrl() });
      const login = await auth.login(result.email, result.tempPassword);
      if (login.kind !== "tokens") throw new Error("Please log in with the temporary password.");
      const claims = decodeAccessToken(login.tokens.accessToken);
      setTokens(login.tokens.accessToken, login.tokens.refreshToken, claims, result.email);
      setSystem("restaurant");
      if (claims.role && isPopsRole(claims.role)) setDisplayRole(claims.role);
      const home =
        loggedInHomePath({
          claims,
          preferredSystemId: "restaurant",
          hasBranch: false,
          displayRole: claims.role,
        }) ?? "/pops";
      navigate(home, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed. Use the password on the login page.");
      navigate(`/login?system=restaurant&role=admin`, { replace: false });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="azra-modal-back" role="dialog" aria-modal="true" aria-labelledby="azra-demo-title">
      <div className="azra-modal">
        <h2 id="azra-demo-title">{result ? "Your Azra OS account is ready" : "Book a Demo"}</h2>
        <p className="hint">
          {result
            ? "Save this temporary password. Super Admin can also see this request."
            : "Tell us about your restaurant. We create the account and give you Azra OS access immediately."}
        </p>

        {result ? (
          <div className="azra-success">
            <div>
              Restaurant: <strong>{result.restaurantName}</strong>
            </div>
            <div>
              Login email: <strong>{result.email}</strong>
            </div>
            <div>
              Temporary password:
              <code>{result.tempPassword}</code>
            </div>
            <div>Demo licence: 14 days</div>
            {error ? <p className="azra-error">{error}</p> : null}
            <button type="button" className="azra-btn azra-btn-orange" disabled={busy} onClick={() => void enterSystem()}>
              {busy ? "Opening…" : "Enter Azra OS"}
            </button>
            <button type="button" className="azra-btn azra-btn-ghost" onClick={onClose}>
              Close
            </button>
          </div>
        ) : (
          <form className="azra-form" onSubmit={(e) => void onSubmit(e)}>
            <label className="azra-hp">
              Website
              <input value={website} onChange={(e) => setWebsite(e.target.value)} tabIndex={-1} autoComplete="off" />
            </label>
            <div className="azra-form-row">
              <label>
                Your name
                <input value={fullName} onChange={(e) => setFullName(e.target.value)} required />
              </label>
              <label>
                Your role
                <select value={roleTitle} onChange={(e) => setRoleTitle(e.target.value)}>
                  {ROLE_OPTIONS.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="azra-form-row">
              <label>
                Restaurant name
                <input value={restaurantName} onChange={(e) => setRestaurantName(e.target.value)} required />
              </label>
              <label>
                Restaurant type
                <select value={restaurantType} onChange={(e) => setRestaurantType(e.target.value)}>
                  {RESTAURANT_TYPES.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="azra-form-row">
              <label>
                Email
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
              </label>
              <label>
                Phone / WhatsApp
                <input value={phone} onChange={(e) => setPhone(e.target.value)} required />
              </label>
            </div>
            <label>
              Preferred contact
              <select value={preferredContact} onChange={(e) => setPreferredContact(e.target.value)}>
                {CONTACT_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </label>
            <div className="azra-form-row">
              <label>
                City
                <input value={city} onChange={(e) => setCity(e.target.value)} />
              </label>
              <label>
                Country
                <input value={country} onChange={(e) => setCountry(e.target.value)} />
              </label>
            </div>
            <label>
              Address
              <input value={address} onChange={(e) => setAddress(e.target.value)} />
            </label>
            <div className="azra-form-row-3">
              <label>
                Branches
                <input value={branchCount} onChange={(e) => setBranchCount(e.target.value)} inputMode="numeric" />
              </label>
              <label>
                Tables
                <input value={tableCount} onChange={(e) => setTableCount(e.target.value)} inputMode="numeric" />
              </label>
              <label>
                Staff
                <input value={staffCount} onChange={(e) => setStaffCount(e.target.value)} inputMode="numeric" />
              </label>
            </div>
            <label>
              Current system
              <select value={currentSystem} onChange={(e) => setCurrentSystem(e.target.value)}>
                {CURRENT_SYSTEMS.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </label>
            <div>
              <div className="azra-interest-label">What do you want to use?</div>
              <div className="azra-interest-grid">
                {INTEREST_OPTIONS.map((option) => (
                  <label key={option}>
                    <input
                      type="checkbox"
                      checked={interests.includes(option)}
                      onChange={() => toggleInterest(option)}
                    />
                    {option}
                  </label>
                ))}
              </div>
            </div>
            <label>
              Message
              <textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={3} />
            </label>
            {error ? <p className="azra-error">{error}</p> : null}
            <button type="submit" className="azra-btn azra-btn-orange" disabled={!canSubmit || busy}>
              {busy ? "Creating account…" : "Create my Azra OS account"}
            </button>
            <button type="button" className="azra-btn azra-btn-ghost" onClick={onClose}>
              Cancel
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
