/* RecyclerAtlas — app.js */
"use strict";

const DATA_URL = "data/data.json";

let allRecyclers = [];
let allStates = [];
let activeState = "";
let activeSearch = "";
let activeMaterial = "";

/* ── Fetch data ─────────────────────────────────────────────────────────── */
async function loadData() {
  const res = await fetch(DATA_URL);
  if (!res.ok) throw new Error("Could not load data/data.json – " + res.status);
  return res.json();
}

/* ── Helpers ────────────────────────────────────────────────────────────── */
function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function instagramURL(handle) {
  return "https://instagram.com/" + encodeURIComponent(handle);
}

function domainLabel(url) {
  try {
    const u = new URL(url);
    return u.hostname.replace(/^www\./, "");
  } catch {
    return "Website";
  }
}

/* ── Animated counters ──────────────────────────────────────────────────── */
function animateCount(el, target, duration = 900) {
  const start = performance.now();
  function tick(now) {
    const t = Math.min((now - start) / duration, 1);
    const ease = 1 - Math.pow(1 - t, 3);
    el.textContent = Math.round(ease * target);
    if (t < 1) requestAnimationFrame(tick);
    else el.textContent = target;
  }
  requestAnimationFrame(tick);
}

function runCounters(states, recyclers) {
  const materials = new Set();
  recyclers.forEach(r => {
    if (r.accepts) {
      r.accepts.split(/[,|]+/).forEach(m => {
        const t = m.trim();
        if (t) materials.add(t.toLowerCase());
      });
    }
  });

  document.querySelectorAll("[data-count]").forEach(el => {
    const key = el.dataset.count;
    const targets = { states: states.length, recyclers: recyclers.length, materials: materials.size };
    if (targets[key] !== undefined) {
      const io = new IntersectionObserver(entries => {
        if (entries[0].isIntersecting) {
          animateCount(el, targets[key]);
          io.disconnect();
        }
      }, { threshold: 0.5 });
      io.observe(el);
    }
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
    const size = state.count >= max * 0.65 ? "lg" : "sm";
    btn.dataset.size = size;
    btn.innerHTML = `
      <span class="state-name">${esc(state.name)}</span>
      <span class="state-count">${state.count} listed</span>
    `;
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
  document.querySelectorAll(".state-card").forEach(card => {
    card.classList.toggle("active", card.dataset.slug === slug && slug !== "");
  });
}

/* ── Populate filter dropdowns ──────────────────────────────────────────── */
function populateFilters(states, recyclers) {
  const stateSelect = document.getElementById("stateSelect");
  states.forEach(s => {
    const opt = document.createElement("option");
    opt.value = s.slug;
    opt.textContent = s.name;
    stateSelect.appendChild(opt);
  });

  // Build material tags from all "accepts" fields
  const materialSet = new Set();
  recyclers.forEach(r => {
    if (!r.accepts) return;
    r.accepts.split(/[,|]+/).forEach(m => {
      const t = m.trim();
      if (t && t.length < 60) materialSet.add(t);
    });
  });

  const matSelect = document.getElementById("materialSelect");
  [...materialSet].sort().forEach(m => {
    const opt = document.createElement("option");
    opt.value = m.toLowerCase();
    opt.textContent = m;
    matSelect.appendChild(opt);
  });
}

/* ── Single recycler card HTML ──────────────────────────────────────────── */
function recyclerCardHTML(r) {
  const locationHTML = r.location
    ? `<span class="recycler-location">
        <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" width="12" height="12">
          <path d="M8 1.5C5.51 1.5 3.5 3.51 3.5 6c0 3.75 4.5 8.5 4.5 8.5S12.5 9.75 12.5 6C12.5 3.51 10.49 1.5 8 1.5Z" stroke="currentColor" stroke-width="1.4"/>
          <circle cx="8" cy="6" r="1.5" stroke="currentColor" stroke-width="1.2"/>
        </svg>
        ${esc(r.location)}
      </span>`
    : "";

  const acceptsHTML = r.accepts
    ? `<div class="recycler-accepts">
        <span class="label">Accepts</span>
        ${esc(r.accepts)}
      </div>`
    : "";

  const notesHTML = r.notes
    ? `<p class="recycler-notes">${esc(r.notes)}</p>`
    : "";

  const links = [];
  if (r.instagram) {
    links.push(`<a href="${esc(instagramURL(r.instagram))}" target="_blank" rel="noopener">
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="5" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="12" r="4.5" stroke="currentColor" stroke-width="1.6"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor"/></svg>
      Instagram
    </a>`);
  }
  if (r.website) {
    links.push(`<a href="${esc(r.website)}" target="_blank" rel="noopener">
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="9.5" stroke="currentColor" stroke-width="1.6"/><path d="M12 2.5c0 0-3.5 4-3.5 9.5s3.5 9.5 3.5 9.5M12 2.5c0 0 3.5 4 3.5 9.5S12 21.5 12 21.5M2.5 12h19" stroke="currentColor" stroke-width="1.4"/></svg>
      ${esc(domainLabel(r.website))}
    </a>`);
  }
  if (r.phone) {
    links.push(`<a href="tel:${esc(r.phone.replace(/\s/g, ""))}">
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M6.6 10.8C7.8 13.2 9.8 15.2 12.2 16.4l1.8-1.8c.2-.2.5-.3.8-.1 1 .4 2 .6 3.2.6.5 0 .9.4.9.9v3.1c0 .5-.4.9-.9.9C9 20 4 15 4 8.9 4 8.4 4.4 8 4.9 8H8c.5 0 .9.4.9.9 0 1.2.2 2.2.6 3.2.1.3 0 .6-.2.8L6.6 10.8Z" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>
      ${esc(r.phone)}
    </a>`);
  }

  const linksHTML = links.length
    ? `<div class="recycler-links">${links.join("")}</div>`
    : "";

  // Badge: show state when not filtering by state
  const badgeHTML = !activeState
    ? `<span class="recycler-badge">${esc(r.state)}</span>`
    : "";

  return `
    <article class="recycler-card">
      <div class="recycler-top">
        <span class="recycler-name">${esc(r.name)}</span>
        ${badgeHTML}
      </div>
      ${locationHTML}
      ${acceptsHTML}
      ${notesHTML}
      ${linksHTML}
    </article>
  `;
}

/* ── Main render ────────────────────────────────────────────────────────── */
function render() {
  const q = activeSearch.toLowerCase();

  const filtered = allRecyclers.filter(r => {
    if (activeState && r.state_slug !== activeState) return false;
    if (activeMaterial) {
      const acc = (r.accepts || "").toLowerCase();
      if (!acc.includes(activeMaterial)) return false;
    }
    if (q) {
      const hay = [r.name, r.location, r.accepts, r.instagram, r.notes, r.state]
        .join(" ").toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  /* results meta */
  const meta = document.getElementById("resultsMeta");
  const stateName = activeState
    ? allStates.find(s => s.slug === activeState)?.name
    : null;
  if (filtered.length === allRecyclers.length) {
    meta.innerHTML = `Showing all <strong>${filtered.length}</strong> recyclers across <strong>${allStates.length}</strong> states.`;
  } else {
    meta.innerHTML = `Showing <strong>${filtered.length}</strong> of ${allRecyclers.length} recyclers${stateName ? ` in <strong>${esc(stateName)}</strong>` : ""}.`;
  }

  /* empty state */
  const emptyEl = document.getElementById("emptyState");
  const grid = document.getElementById("resultsGrid");

  if (filtered.length === 0) {
    grid.innerHTML = "";
    emptyEl.hidden = false;
    highlightActiveStateCard(activeState);
    return;
  }
  emptyEl.hidden = true;

  /* Group by state */
  const grouped = {};
  const groupOrder = [];
  filtered.forEach(r => {
    if (!grouped[r.state]) {
      grouped[r.state] = [];
      groupOrder.push(r.state);
    }
    grouped[r.state].push(r);
  });

  let html = "";
  groupOrder.forEach(stateName => {
    const list = grouped[stateName];
    if (groupOrder.length > 1) {
      html += `<div class="state-heading">
        <h3>${esc(stateName)}</h3>
        <span>${list.length} listed</span>
      </div>`;
    }
    list.forEach(r => { html += recyclerCardHTML(r); });
  });

  grid.innerHTML = html;
  highlightActiveStateCard(activeState);
}

/* ── Wire up controls ───────────────────────────────────────────────────── */
function wireControls() {
  const searchInput = document.getElementById("searchInput");
  const stateSelect = document.getElementById("stateSelect");
  const matSelect   = document.getElementById("materialSelect");
  const clearBtn    = document.getElementById("clearFilters");
  const navToggle   = document.getElementById("navToggle");
  const headerNav   = document.querySelector(".header-nav");

  let searchTimer;
  searchInput.addEventListener("input", () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      activeSearch = searchInput.value.trim();
      render();
    }, 200);
  });

  stateSelect.addEventListener("change", () => {
    activeState = stateSelect.value;
    render();
  });

  matSelect.addEventListener("change", () => {
    activeMaterial = matSelect.value;
    render();
  });

  clearBtn.addEventListener("click", () => {
    activeState = "";
    activeSearch = "";
    activeMaterial = "";
    searchInput.value = "";
    stateSelect.value = "";
    matSelect.value = "";
    render();
  });

  navToggle.addEventListener("click", () => {
    const open = headerNav.classList.toggle("open");
    navToggle.setAttribute("aria-expanded", open);
  });

  // Close nav when a link inside it is clicked
  headerNav.querySelectorAll("a").forEach(a => {
    a.addEventListener("click", () => {
      headerNav.classList.remove("open");
      navToggle.setAttribute("aria-expanded", "false");
    });
  });
}

/* ── Favicon (inline SVG as data URI) ──────────────────────────────────── */
function injectFavicon() {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">
    <rect width="48" height="48" rx="10" fill="#1F6E5C"/>
    <path d="M24 8L38 16V32L24 40L10 32V16Z" stroke="white" stroke-width="2.2" stroke-linejoin="round" fill="none"/>
    <path d="M24 17L31 21V29L24 33L17 29V21Z" stroke="white" stroke-width="1.8" stroke-linejoin="round" fill="none" opacity="0.6"/>
  </svg>`;
  const link = document.querySelector('link[rel="icon"]');
  if (link) link.href = "data:image/svg+xml," + encodeURIComponent(svg);
}

/* ── Bootstrap ──────────────────────────────────────────────────────────── */
async function init() {
  injectFavicon();
  wireControls();

  try {
    const data = await loadData();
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
