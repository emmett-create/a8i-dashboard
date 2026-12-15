function escHtml(s) {
  return String(s).replace(/[&<>"']/g, m => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[m]));
}

// ── Campaigns (shared data layer for the per-campaign product reframe,
// 2026-11-30 call) — plain localStorage for now, matching how the rest of
// this prototype persists state (no backend yet). Prefixed A8I_/a8i to
// avoid colliding with sourcing.html's own pre-existing CAMPAIGNS_KEY /
// loadCampaigns() — those are a different, older thing (a flat per-creator
// tag string), not yet migrated to this real Campaign object model.
// Every area page keys off a campaign id in the URL (?campaign=<id>) once
// it's made campaign-aware; until then, campaign-scoped stats below
// honestly show 0/— rather than fabricate activity that isn't tracked yet.
const A8I_CAMPAIGNS_KEY = "a8i_campaigns_v2";
const A8I_CAMPAIGN_MEMBERS_KEY = "a8i_campaign_members"; // { campaignId: [creatorId, ...] }
const A8I_CLIENT_NAME = "Demo Brand"; // stand-in until real client accounts/login exist

// Client-facing form branding (2026-12-08 call: "is there a way to make that
// form be in the client's branding?" — plus the follow-up: once a client
// uploads their brand deck/logo in Onboarding, that logo/color should carry
// straight through into their gift app automatically, no manual re-entry).
// Populated by Onboarding's AI brand-deck detection (see onboarding.html's
// detectBranding()) — this file only reads/writes the shared store, same
// plain-localStorage approach every other piece of this prototype's state
// uses (no real backend/account system yet). Keyed by brand/client name,
// the same string creators' own `.client` field is expected to carry.
const CLIENT_BRANDING_KEY = "a8i_client_branding";

function loadClientBranding() {
  try { return JSON.parse(localStorage.getItem(CLIENT_BRANDING_KEY) || "{}"); } catch { return {}; }
}
function saveClientBranding(clientName, branding) {
  if (!clientName) return;
  const all = loadClientBranding();
  all[clientName] = { ...(all[clientName] || {}), ...branding };
  localStorage.setItem(CLIENT_BRANDING_KEY, JSON.stringify(all));
}
function getClientBranding(clientName) {
  const b = loadClientBranding()[clientName] || {};
  return { logo: b.logo || null, color: b.color || null };
}

function loadA8iCampaigns() {
  try { return JSON.parse(localStorage.getItem(A8I_CAMPAIGNS_KEY) || "[]"); } catch { return []; }
}
function saveA8iCampaigns(list) { localStorage.setItem(A8I_CAMPAIGNS_KEY, JSON.stringify(list)); }

function createA8iCampaign({ name, description, outreachGoal, giftGoal, startDate, endDate, allowRepeatGifts }) {
  const list = loadA8iCampaigns();
  const campaign = {
    id: crypto.randomUUID ? crypto.randomUUID() : (Date.now() + "-" + Math.random().toString(36).slice(2)),
    name: (name || "").trim(),
    description: (description || "").trim(),
    outreachGoal: outreachGoal ? Number(outreachGoal) : null,
    giftGoal: giftGoal ? Number(giftGoal) : null,
    startDate: startDate || null,
    endDate: endDate || null,
    // Ported from Caro's seeding system's allow_repeat_gifts (2026-12-15
    // call) — same default: blank/missing means on, i.e. creators already
    // gifted in another campaign are still allowed in this one unless
    // someone explicitly turns it off.
    allowRepeatGifts: allowRepeatGifts !== false,
    createdAt: new Date().toISOString(),
  };
  list.push(campaign);
  saveA8iCampaigns(list);
  return campaign;
}

function getA8iCampaign(id) { return loadA8iCampaigns().find(c => c.id === id) || null; }

function updateA8iCampaign(id, patch) {
  const list = loadA8iCampaigns();
  const idx = list.findIndex(c => c.id === id);
  if (idx === -1) return null;
  list[idx] = { ...list[idx], ...patch };
  saveA8iCampaigns(list);
  return list[idx];
}

function a8iCampaignStatus(c) {
  const today = new Date().toISOString().slice(0, 10);
  if (c.endDate && c.endDate < today) return "completed";
  if (c.startDate && c.startDate > today) return "upcoming";
  return "active";
}

function loadA8iCampaignMembers() {
  try { return JSON.parse(localStorage.getItem(A8I_CAMPAIGN_MEMBERS_KEY) || "{}"); } catch { return {}; }
}
function saveA8iCampaignMembers(members) {
  localStorage.setItem(A8I_CAMPAIGN_MEMBERS_KEY, JSON.stringify(members));
}

function a8iCampaignCreatorCount(campaignId) {
  return (loadA8iCampaignMembers()[campaignId] || []).length;
}

// Persistent step nav — shown on every campaign-scoped page (not just
// campaign.html's own landing grid) so you can jump straight to any step
// from inside any other step, not just from the campaign dashboard.
const A8I_STEP_NAV = [
  { href: "campaign-master-list.html", title: "Master List" },
  { href: "outreach.html",             title: "Outreach" },
  { href: "gifting.html",              title: "Gifting" },
  { href: "order-placement.html",      title: "Order Placement" },
  { href: "content-tracking.html",     title: "Content Tracking" },
  { href: "reporting.html",            title: "Reporting" },
];
// Rendered straight into the header's nav row (see renderHeader) rather
// than a separate bar below the hero — bolder than the secondary links
// (Home / Full Master List / Agency Eight) so it reads as the primary nav,
// and it's part of the fixed header so it stays visible while scrolled.
function a8iStepLinksHtml(campaignId, currentHref) {
  if (!campaignId) return "";
  return `
    <span class="header-step-nav">
      ${A8I_STEP_NAV.map(s => `<a class="step-link${s.href === currentHref ? " active" : ""}" href="${s.href}?campaign=${encodeURIComponent(campaignId)}">${escHtml(s.title)}</a>`).join("")}
    </span>
  `;
}

// Floating quick prev/next (reuses the same .page-nav styling the old
// linear Onboarding->Reporting flow used) — a fast shortcut alongside the
// step nav bar above, not a replacement for it; steps still aren't forced
// into any order, this is just "what's likely next/previous."
function renderCampaignStepPageNav(campaignId, currentHref) {
  if (!campaignId) return "";
  const idx = A8I_STEP_NAV.findIndex(s => s.href === currentHref);
  if (idx === -1) return "";
  const prev = idx > 0 ? A8I_STEP_NAV[idx - 1] : null;
  const next = idx < A8I_STEP_NAV.length - 1 ? A8I_STEP_NAV[idx + 1] : null;
  const campaignQS = `?campaign=${encodeURIComponent(campaignId)}`;
  return `
    ${prev ? `<a class="page-nav page-nav-prev" href="${prev.href}${campaignQS}"><span class="page-nav-arrow">&larr;</span><span class="page-nav-label">${escHtml(prev.title)}</span></a>` : ""}
    ${next ? `<a class="page-nav page-nav-next" href="${next.href}${campaignQS}"><span class="page-nav-label">${escHtml(next.title)}</span><span class="page-nav-arrow">&rarr;</span></a>` : ""}
  `;
}

// Jump straight to a DIFFERENT campaign's dashboard — only shown once
// you're already inside one (Home already IS the full campaign list, so
// a redundant switcher there doesn't add anything). Always lands on that
// campaign's own dashboard (campaign.html), not the same sub-step, since
// different pages shape their own campaign param differently (?campaign=
// vs campaign.html's own ?id=).
function renderCampaignSwitcher(currentId) {
  if (!currentId) return "";
  const campaigns = loadA8iCampaigns().slice().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  if (!campaigns.length) return "";
  const current = campaigns.find(c => c.id === currentId);
  return `
    <div class="campaign-switch" id="campaign-switch">
      <button class="client-switch-btn campaign-switch-btn" id="campaign-switch-btn" type="button">${escHtml(current ? current.name : "Switch Campaign")} <span class="caret">&#9662;</span></button>
      <div class="campaign-switch-panel hidden" id="campaign-switch-panel">
        <div class="campaign-switch-label">Switch Campaign</div>
        ${campaigns.map(c => `
          <a class="campaign-switch-item${c.id === currentId ? " active" : ""}" href="campaign.html?id=${encodeURIComponent(c.id)}">
            <span class="check">${c.id === currentId ? "&#10003;" : ""}</span>${escHtml(c.name)}
          </a>
        `).join("")}
      </div>
    </div>
  `;
}
function wireCampaignSwitcher() {
  const wrap = document.getElementById("campaign-switch");
  const btn = document.getElementById("campaign-switch-btn");
  const panel = document.getElementById("campaign-switch-panel");
  if (!wrap || !btn || !panel || wrap.dataset.wired) return;
  wrap.dataset.wired = "1";
  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    panel.classList.toggle("hidden");
  });
  document.addEventListener("click", (e) => {
    if (!wrap.contains(e.target)) panel.classList.add("hidden");
  });
}

function renderClientModal() {
  const campaigns = loadA8iCampaigns();
  // Real total the home page can already compute honestly (creator counts
  // from campaign membership); outreach/gift/post numbers stay "—" until
  // Outreach/Gifting/Content Tracking are made campaign-aware.
  const totalCreators = campaigns.reduce((sum, c) => sum + a8iCampaignCreatorCount(c.id), 0);
  return `
    <div class="overlay" id="client-modal-overlay">
      <div class="modal-card client-modal-card">
        <h3>${escHtml(A8I_CLIENT_NAME)}</h3>
        <p>Totals across every campaign.</p>
        <div class="kpi-grid client-kpi-grid">
          <div class="kpi-tile"><div class="kpi-value">${totalCreators}</div><div class="kpi-label">Creators Pulled In</div></div>
          <div class="kpi-tile"><div class="kpi-value">&mdash;</div><div class="kpi-label">Total Outreached</div></div>
          <div class="kpi-tile"><div class="kpi-value">&mdash;</div><div class="kpi-label">Total Gifted</div></div>
          <div class="kpi-tile"><div class="kpi-value">&mdash;</div><div class="kpi-label">Post Rate</div></div>
          <div class="kpi-tile"><div class="kpi-value">&mdash;</div><div class="kpi-label">Opt-In Rate</div></div>
        </div>
        <p class="client-modal-note">Outreach, gift, post and opt-in totals turn on automatically once each step tracks activity per campaign.</p>
        <div class="modal-actions"><button class="btn btn-outline" id="client-modal-close" type="button">Close</button></div>
      </div>
    </div>
  `;
}

function wireClientSwitcher() {
  const btn = document.getElementById("client-switch-btn");
  if (!btn || btn.dataset.wired) return;
  btn.dataset.wired = "1";
  btn.addEventListener("click", () => {
    document.body.insertAdjacentHTML("beforeend", renderClientModal());
    const overlay = document.getElementById("client-modal-overlay");
    const close = () => overlay.remove();
    document.getElementById("client-modal-close").addEventListener("click", close);
    overlay.addEventListener("click", (e) => { if (e.target === overlay) close(); });
  });
}

function renderOutline(items) {
  if (!items || !items.length) return "";
  return `<ol class="outline">` + items.map(item => `
    <li class="outline-branch">
      <div class="leaf${item.question ? " q" : ""}">
        <span>${escHtml(item.text)}</span>
        ${item.annotation ? `<span class="annotation"><span class="avatar">${escHtml(item.annotation[0])}</span>${escHtml(item.annotation)}</span>` : ""}
      </div>
      ${renderOutline(item.children)}
    </li>
  `).join("") + `</ol>`;
}

// rows: [{ num, title, status ("focus"|"later"|undefined), note, items }]
function renderRowList(rows) {
  return `<div class="row-list">` + rows.map(r => `
    <div class="row-item">
      <div class="row-badge">${r.num}</div>
      <div>
        <h3>${escHtml(r.title)}${
          r.status === "focus" ? `<span class="status-pill focus"><span class="dot"></span>Current focus</span>` : ""
        }${
          r.status === "later" ? `<span class="status-pill later">Deprioritized</span>` : ""
        }</h3>
        ${r.note ? `<div class="row-note">${escHtml(r.note)}</div>` : ""}
        ${r.items && r.items.length ? renderOutline(r.items) : `<p class="leaf" style="color:var(--dim)">Nothing scoped here yet.</p>`}
      </div>
    </div>
  `).join("") + `</div>`;
}

function renderHeader({ onDark = true, back = null, campaignId = null, currentStepHref = null } = {}) {
  // Fixed-position header is inserted after this returns, so the listener
  // has to wait a frame before the element actually exists in the DOM.
  requestAnimationFrame(() => {
    const el = document.querySelector(".site-header");
    if (!el || el.dataset.stickyBound) return;
    el.dataset.stickyBound = "1";
    const hero = document.querySelector(".hero");
    const onScroll = () => {
      const pastHero = hero ? window.scrollY > hero.offsetHeight - 70 : false;
      el.classList.toggle("past-hero", pastHero);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    onScroll();
    wireClientSwitcher();
    wireCampaignSwitcher();
  });
  return `
    <header class="site-header ${onDark ? "on-dark" : ""}">
      ${back
        ? `<a class="back-link" href="${back}">&larr; A8I</a>`
        : `<a class="brand-mark" href="process.html"><img class="logo-mark" src="assets/symbol-horizontal-red.png" alt="Agency Eight"><span class="mark">AGENCY&nbsp;EIGHT &middot; A8I</span></a>`
      }
      <nav class="header-nav">
        ${a8iStepLinksHtml(campaignId, currentStepHref)}
        <a href="process.html">Home</a>
        <a href="sourcing.html">Full Master List</a>
        ${renderCampaignSwitcher(campaignId)}
        <a href="https://agency-eight.com" target="_blank" rel="noopener">Agency Eight &#8599;</a>
        <button class="client-switch-btn" id="client-switch-btn" type="button">${escHtml(A8I_CLIENT_NAME)} <span class="caret">&#9662;</span></button>
      </nav>
    </header>
  `;
}

// Shared order for the Previous/Next page nav — matches the "A8I · 0N"
// numbering already used in each area page's eyebrow.
const AREA_PAGES = [
  { id: "onboarding",       title: "Onboarding",       href: "onboarding.html" },
  { id: "sourcing",         title: "Sourcing",         href: "sourcing.html" },
  { id: "outreach",         title: "Outreach",         href: "outreach.html" },
  { id: "gifting",          title: "Gifting",          href: "gifting.html" },
  { id: "order-placement",  title: "Order Placement",  href: "order-placement.html" },
  { id: "content-tracking", title: "Content Tracking", href: "content-tracking.html" },
  { id: "reporting",        title: "Reporting",        href: "reporting.html" },
];

function renderPageNav(currentId) {
  const idx = AREA_PAGES.findIndex(p => p.id === currentId);
  if (idx === -1) return "";
  const prev = idx > 0 ? AREA_PAGES[idx - 1] : null;
  const next = idx < AREA_PAGES.length - 1 ? AREA_PAGES[idx + 1] : null;
  return `
    ${prev ? `<a class="page-nav page-nav-prev" href="${prev.href}"><span class="page-nav-arrow">&larr;</span><span class="page-nav-label">${escHtml(prev.title)}</span></a>` : ""}
    ${next ? `<a class="page-nav page-nav-next" href="${next.href}"><span class="page-nav-label">${escHtml(next.title)}</span><span class="page-nav-arrow">&rarr;</span></a>` : ""}
  `;
}

function getSessionId() {
  let id = localStorage.getItem("a8i_session_id");
  if (!id) {
    id = (crypto.randomUUID ? crypto.randomUUID() : (Date.now() + "-" + Math.random().toString(36).slice(2)));
    localStorage.setItem("a8i_session_id", id);
  }
  return id;
}

function renderFooter() {
  return `<footer class="site-footer">&copy; 2026 Agency Eight. A8I is built on the same system behind Agency Eight's full-service gifting programs. &middot; <a href="privacy.html">Privacy Policy</a></footer>`;
}
