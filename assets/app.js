/* RecyclerAtlas — app.js */
"use strict";

const DATA_URL = "data/data.json";
const SUBMIT_URL = "https://formspree.io/f/xzdnkoqz";

let allRecyclers = [];
let allStates    = [];
let activeState  = "";
let activeSearch = "";
let activeMaterial = "";

/* ── Scrap price data (manually maintained, community-sourced) ─────────── */
const SCRAP_PRICES = [
  { material:"Newspaper / Newsprint",   cat:"paper",    min:8,  max:14, unit:"kg", icon:"📰" },
  { material:"Books / Magazines",        cat:"paper",    min:5,  max:10, unit:"kg", icon:"📚" },
  { material:"Cardboard / Corrugated",   cat:"paper",    min:4,  max:9,  unit:"kg", icon:"📦" },
  { material:"PET Bottles (clear)",      cat:"plastic",  min:10, max:22, unit:"kg", icon:"🍶" },
  { material:"HDPE / Hard plastic",      cat:"plastic",  min:6,  max:14, unit:"kg", icon:"🪣" },
  { material:"Milk bags / MLP",          cat:"plastic",  min:2,  max:6,  unit:"kg", icon:"🛍️" },
  { material:"Iron / Steel",             cat:"metal",    min:22, max:38, unit:"kg", icon:"⚙️" },
  { material:"Aluminium cans / foil",    cat:"metal",    min:60, max:120,unit:"kg", icon:"🥫" },
  { material:"Copper wire",              cat:"metal",    min:380,max:520,unit:"kg", icon:"🔌" },
  { material:"Glass bottles (coloured)", cat:"glass",    min:0.5,max:2,  unit:"kg", icon:"🍾" },
  { material:"E-waste / circuit boards", cat:"ewaste",   min:20, max:80, unit:"kg", icon:"💻" },
  { material:"Old clothes / textiles",   cat:"textile",  min:3,  max:10, unit:"kg", icon:"👗" },
];

const CAT_COLORS = {
  paper:   "#B8792E",
  plastic: "#2E4B72",
  metal:   "#1F6E5C",
  glass:   "#4B7B8E",
  ewaste:  "#7B4B9E",
  textile: "#9E4B6E",
};

/* ── Fetch data ─────────────────────────────────────────────────────────── */
async function loadData() {
  const res = await fetch(DATA_URL);
  if (!res.ok) throw new Error("Could not load data/data.json – " + res.status);
  return res.json();
}

/* ── Helpers ────────────────────────────────────────────────────────────── */
function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function sanitizeText(str, maxLen = 200) {
  return String(str ?? "").replace(/[<>"'`]/g, "").trim().slice(0, maxLen);
}
function instagramURL(h) { return "https://www.instagram.com/" + encodeURIComponent(h.replace(/^@/, "")); }
function domainLabel(url) {
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return "Website"; }
}

/* ── Animated counters ──────────────────────────────────────────────────── */
function animateCount(el, target, duration = 900) {
  const start = performance.now();
  (function tick(now) {
    const t = Math.min((now - start) / duration, 1);
    el.textContent = Math.round((1 - Math.pow(1 - t, 3)) * target);
    if (t < 1) requestAnimationFrame(tick); else el.textContent = target;
  })(performance.now());
}
function runCounters(states, recyclers) {
  const mats = new Set();
  recyclers.forEach(r => (r.accepts || "").split(/[,|]+/).forEach(m => { const t = m.trim(); if (t) mats.add(t.toLowerCase()); }));
  const targets = { states: states.length, recyclers: recyclers.length, materials: mats.size };
  document.querySelectorAll("[data-count]").forEach(el => {
    const key = el.dataset.count;
    if (targets[key] == null) return;
    const io = new IntersectionObserver(entries => {
      if (entries[0].isIntersecting) { animateCount(el, targets[key]); io.disconnect(); }
    }, { threshold: 0.5 });
    io.observe(el);
  });
}

/* ── State grid ─────────────────────────────────────────────────────────── */
function buildStateGrid(states) {
  const grid = document.getElementById("stateGrid");
  if (!grid) return;
  const max = Math.max(...states.map(s => s.count));
  grid.innerHTML = "";
  states.forEach(state => {
    const btn = document.createElement("button");
    btn.className = "state-card";
    btn.dataset.slug = state.slug;
    btn.dataset.size = state.count >= max * 0.65 ? "lg" : "sm";
    btn.innerHTML = `<span class="state-name">${esc(state.name)}</span><span class="state-count">${state.count} listed</span>`;
    btn.addEventListener("click", () => {
      activeState = state.slug === activeState ? "" : state.slug;
      document.getElementById("stateSelect").value = activeState;
      render();
      document.getElementById("directory").scrollIntoView({ behavior: "smooth", block: "start" });
    });
    grid.appendChild(btn);
  });
}
function highlightActiveStateCard(slug) {
  document.querySelectorAll(".state-card").forEach(c => c.classList.toggle("active", c.dataset.slug === slug && slug !== ""));
}

/* ── Populate dropdowns ─────────────────────────────────────────────────── */
function populateFilters(states, recyclers) {
  const ss = document.getElementById("stateSelect");
  const fs = document.getElementById("f-state");
  states.forEach(s => {
    const o = new Option(s.name, s.slug);
    ss.appendChild(o);
    if (fs) fs.appendChild(o.cloneNode(true));
  });
  const mats = new Set();
  recyclers.forEach(r => (r.accepts || "").split(/[,|]+/).forEach(m => { const t = m.trim(); if (t && t.length < 60) mats.add(t); }));
  const ms = document.getElementById("materialSelect");
  [...mats].sort().forEach(m => { const o = new Option(m, m.toLowerCase()); ms.appendChild(o); });
}

/* ── Recycler card HTML ─────────────────────────────────────────────────── */
function recyclerCardHTML(r) {
  const locHTML = r.location
    ? `<span class="recycler-location"><svg viewBox="0 0 16 16" fill="none" width="12" height="12" aria-hidden="true"><path d="M8 1.5C5.51 1.5 3.5 3.51 3.5 6c0 3.75 4.5 8.5 4.5 8.5S12.5 9.75 12.5 6C12.5 3.51 10.49 1.5 8 1.5Z" stroke="currentColor" stroke-width="1.4"/><circle cx="8" cy="6" r="1.5" stroke="currentColor" stroke-width="1.2"/></svg>${esc(r.location)}</span>` : "";

  const accHTML = r.accepts
    ? `<div class="recycler-accepts"><span class="label">Accepts</span>${esc(r.accepts)}</div>` : "";

  const notesHTML = r.notes ? `<p class="recycler-notes">${esc(r.notes)}</p>` : "";

  const links = [];
  if (r.instagram) links.push(`<a href="${esc(instagramURL(r.instagram))}" target="_blank" rel="noopener" aria-label="Instagram: @${esc(r.instagram)}">
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="5" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="12" r="4.5" stroke="currentColor" stroke-width="1.6"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor"/></svg>Instagram</a>`);
  if (r.website) {
    const label = r.website.includes("linktr.ee") ? "Linktree" : domainLabel(r.website);
    links.push(`<a href="${esc(r.website)}" target="_blank" rel="noopener">
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="9.5" stroke="currentColor" stroke-width="1.6"/><path d="M12 2.5c0 0-3.5 4-3.5 9.5s3.5 9.5 3.5 9.5M12 2.5c0 0 3.5 4 3.5 9.5S12 21.5 12 21.5M2.5 12h19" stroke="currentColor" stroke-width="1.4"/></svg>${esc(label)}</a>`);
  }
  if (r.phone) links.push(`<a href="tel:${esc(r.phone.replace(/\s/g, ""))}">
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M6.6 10.8C7.8 13.2 9.8 15.2 12.2 16.4l1.8-1.8c.2-.2.5-.3.8-.1 1 .4 2 .6 3.2.6.5 0 .9.4.9.9v3.1c0 .5-.4.9-.9.9C9 20 4 15 4 8.9 4 8.4 4.4 8 4.9 8H8c.5 0 .9.4.9.9 0 1.2.2 2.2.6 3.2.1.3 0 .6-.2.8L6.6 10.8Z" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>${esc(r.phone)}</a>`);

  const badgeHTML = !activeState ? `<span class="recycler-badge">${esc(r.state)}</span>` : "";

  return `<article class="recycler-card">
    <div class="recycler-top"><span class="recycler-name">${esc(r.name)}</span>${badgeHTML}</div>
    ${locHTML}${accHTML}${notesHTML}
    ${links.length ? `<div class="recycler-links">${links.join("")}</div>` : ""}
  </article>`;
}

/* ── Main render ────────────────────────────────────────────────────────── */
function render() {
  const q = activeSearch.toLowerCase();
  const filtered = allRecyclers.filter(r => {
    if (activeState && r.state_slug !== activeState) return false;
    if (activeMaterial && !(r.accepts || "").toLowerCase().includes(activeMaterial)) return false;
    if (q && !([r.name, r.location, r.accepts, r.instagram, r.notes, r.state].join(" ").toLowerCase().includes(q))) return false;
    return true;
  });

  const meta = document.getElementById("resultsMeta");
  const stateName = activeState ? allStates.find(s => s.slug === activeState)?.name : null;
  meta.innerHTML = filtered.length === allRecyclers.length
    ? `Showing all <strong>${filtered.length}</strong> recyclers across <strong>${allStates.length}</strong> states.`
    : `Showing <strong>${filtered.length}</strong> of ${allRecyclers.length} recyclers${stateName ? ` in <strong>${esc(stateName)}</strong>` : ""}.`;

  const grid = document.getElementById("resultsGrid");
  const empty = document.getElementById("emptyState");
  if (!filtered.length) { grid.innerHTML = ""; empty.hidden = false; highlightActiveStateCard(activeState); return; }
  empty.hidden = true;

  const grouped = {}, groupOrder = [];
  filtered.forEach(r => { if (!grouped[r.state]) { grouped[r.state] = []; groupOrder.push(r.state); } grouped[r.state].push(r); });

  let html = "";
  groupOrder.forEach(sn => {
    const list = grouped[sn];
    if (groupOrder.length > 1) html += `<div class="state-heading"><h3>${esc(sn)}</h3><span>${list.length} listed</span></div>`;
    list.forEach(r => { html += recyclerCardHTML(r); });
  });
  grid.innerHTML = html;
  highlightActiveStateCard(activeState);
}

/* ── Scrap price dashboard ──────────────────────────────────────────────── */
function buildPriceDashboard() {
  const grid = document.getElementById("priceGrid");
  const chart = document.getElementById("barChart");
  if (!grid || !chart) return;

  // Price cards
  const globalMax = Math.max(...SCRAP_PRICES.map(p => p.max));
  grid.innerHTML = SCRAP_PRICES.map(p => `
    <div class="price-card" data-cat="${p.cat}">
      <span class="price-icon" aria-hidden="true">${p.icon}</span>
      <span class="price-mat">${esc(p.material)}</span>
      <span class="price-range" style="color:${CAT_COLORS[p.cat]}">₹${p.min}–${p.max}<span class="price-unit">/${p.unit}</span></span>
      <div class="price-bar-mini">
        <div class="price-bar-fill" style="background:${CAT_COLORS[p.cat]};width:${Math.round((p.max/globalMax)*100)}%"></div>
      </div>
    </div>
  `).join("");

  // Bar chart
  const maxVal = Math.max(...SCRAP_PRICES.map(p => p.max));
  chart.innerHTML = SCRAP_PRICES.map(p => {
    const barH = Math.round((p.max / maxVal) * 100);
    const minH = Math.round((p.min / maxVal) * 100);
    return `<div class="bar-group">
      <div class="bar-col">
        <div class="bar-stack" title="${p.material}: ₹${p.min}–${p.max}/kg">
          <div class="bar-segment bar-range" style="height:${barH - minH}%;background:${CAT_COLORS[p.cat]}"></div>
          <div class="bar-segment bar-min" style="height:${minH}%;background:${CAT_COLORS[p.cat]}55"></div>
        </div>
      </div>
      <span class="bar-label">${p.icon}</span>
    </div>`;
  }).join("");

  // Legend
  const seen = new Set();
  const legendItems = SCRAP_PRICES
    .filter(p => { if (seen.has(p.cat)) return false; seen.add(p.cat); return true; })
    .map(p => `<span class="legend-item"><span class="legend-dot" style="background:${CAT_COLORS[p.cat]}"></span>${p.cat}</span>`);
  chart.insertAdjacentHTML("afterend", `<div class="chart-legend">${legendItems.join("")}</div>`);
}

/* ── Submission form ────────────────────────────────────────────────────── */
function initSubmitForm() {
  const form = document.getElementById("submitForm");
  if (!form) return;
  const statusEl = document.getElementById("formStatus");
  const submitBtn = document.getElementById("submitBtn");

  // Input sanitizers
  const sanitize = (val, max = 200) => val.replace(/[<>"'`\\]/g, "").trim().slice(0, max);
  const isValidUrl = url => { try { const u = new URL(url); return ["http:", "https:"].includes(u.protocol); } catch { return false; } };
  const isValidPhone = ph => /^[0-9+\-\s]{7,15}$/.test(ph);
  const isValidHandle = h => /^@?[a-zA-Z0-9_.]{1,50}$/.test(h);

  function showError(el, msg) {
    el.classList.add("field-error");
    let err = el.parentElement.querySelector(".error-msg");
    if (!err) { err = document.createElement("span"); err.className = "error-msg"; el.parentElement.appendChild(err); }
    err.textContent = msg;
  }
  function clearErrors() {
    form.querySelectorAll(".field-error").forEach(el => el.classList.remove("field-error"));
    form.querySelectorAll(".error-msg").forEach(el => el.remove());
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearErrors();
    statusEl.textContent = "";
    statusEl.className = "form-status";

    // Honeypot check
    const hp = form.querySelector("[name='url']");
    if (hp && hp.value.trim() !== "") {
      statusEl.textContent = "Submission blocked.";
      return;
    }

    // Gather + validate
    const name      = sanitize(form.querySelector("[name='name']").value, 120);
    const state     = sanitize(form.querySelector("[name='state']").value, 60);
    const city      = sanitize(form.querySelector("[name='city']").value, 80);
    const accepts   = sanitize(form.querySelector("[name='accepts']").value, 200);
    const instagram = sanitize(form.querySelector("[name='instagram']").value, 60);
    const website   = sanitize(form.querySelector("[name='website']").value, 300);
    const phone     = sanitize(form.querySelector("[name='phone']").value, 15);
    const notes     = sanitize(form.querySelector("[name='notes']").value, 400);

    let valid = true;
    if (!name || name.length < 2) { showError(form.querySelector("[name='name']"), "Please enter a name (min 2 characters)"); valid = false; }
    if (!state) { showError(form.querySelector("[name='state']"), "Please select a state"); valid = false; }
    if (!accepts || accepts.length < 3) { showError(form.querySelector("[name='accepts']"), "Please describe what materials they accept"); valid = false; }
    if (instagram && !isValidHandle(instagram)) { showError(form.querySelector("[name='instagram']"), "Must be a valid Instagram handle (letters, numbers, dots, underscores)"); valid = false; }
    if (website && !isValidUrl(website)) { showError(form.querySelector("[name='website']"), "Must be a full URL starting with https://"); valid = false; }
    if (phone && !isValidPhone(phone)) { showError(form.querySelector("[name='phone']"), "Must be a valid phone number (7–15 digits)"); valid = false; }

    if (!valid) return;

    submitBtn.disabled = true;
    submitBtn.textContent = "Submitting…";

    try {
      const body = { name, state, city, accepts, instagram, website, phone, notes,
        _subject: `[RecyclerAtlas] New recycler submission: ${name} (${state})`,
        _replyto: "aravindk2604@gmail.com" };

      const res = await fetch(SUBMIT_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify(body)
      });

      if (res.ok) {
        form.reset();
        statusEl.textContent = "✓ Submitted! We'll review it and add it to the directory shortly.";
        statusEl.classList.add("status-ok");
      } else {
        throw new Error("Server error " + res.status);
      }
    } catch (err) {
      statusEl.textContent = "Something went wrong. Please try again or open an issue on GitHub.";
      statusEl.classList.add("status-err");
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "Submit for review";
    }
  });
}

/* ── Wire controls ──────────────────────────────────────────────────────── */
function wireControls() {
  let timer;
  document.getElementById("searchInput").addEventListener("input", e => {
    clearTimeout(timer);
    timer = setTimeout(() => { activeSearch = e.target.value.trim(); render(); }, 200);
  });
  document.getElementById("stateSelect").addEventListener("change", e => { activeState = e.target.value; render(); });
  document.getElementById("materialSelect").addEventListener("change", e => { activeMaterial = e.target.value; render(); });
  document.getElementById("clearFilters").addEventListener("click", () => {
    activeState = activeSearch = activeMaterial = "";
    document.getElementById("searchInput").value = "";
    document.getElementById("stateSelect").value = "";
    document.getElementById("materialSelect").value = "";
    render();
  });

  const toggle = document.getElementById("navToggle");
  const nav    = document.getElementById("header-nav-mobile");
  toggle.addEventListener("click", () => {
    const open = nav.classList.toggle("open");
    toggle.setAttribute("aria-expanded", open);
  });
  nav.querySelectorAll("a").forEach(a => a.addEventListener("click", () => {
    nav.classList.remove("open"); toggle.setAttribute("aria-expanded", "false");
  }));
}

/* ── Favicon ────────────────────────────────────────────────────────────── */
function injectFavicon() {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" rx="10" fill="#1F6E5C"/><path d="M24 8L38 16V32L24 40L10 32V16Z" stroke="white" stroke-width="2.2" stroke-linejoin="round" fill="none"/><path d="M24 17L31 21V29L24 33L17 29V21Z" stroke="white" stroke-width="1.8" stroke-linejoin="round" fill="none" opacity="0.6"/></svg>`;
  const link = document.querySelector('link[rel="icon"]');
  if (link) link.href = "data:image/svg+xml," + encodeURIComponent(svg);
}

/* ── Bootstrap ──────────────────────────────────────────────────────────── */
async function init() {
  injectFavicon();
  wireControls();
  buildPriceDashboard();
  initSubmitForm();

  try {
    const data  = await loadData();
    allRecyclers = data.recyclers;
    allStates    = data.states;
    buildStateGrid(allStates);
    populateFilters(allStates, allRecyclers);
    runCounters(allStates, allRecyclers);
    render();
  } catch (err) {
    console.error("RecyclerAtlas init error:", err);
    document.getElementById("resultsGrid").innerHTML =
      `<p style="color:red;grid-column:1/-1">⚠ Could not load recycler data. ${esc(err.message)}</p>`;
  }
}

document.addEventListener("DOMContentLoaded", init);
