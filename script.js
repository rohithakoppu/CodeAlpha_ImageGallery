'use strict';

/* ==========================================================================
   APERTURE — Curated Visual Archive
   Vanilla JS: data, rendering, filtering, search, lightbox, theme,
   scroll reveal and back-to-top behaviour.
   ========================================================================== */

/* ---------- Data ---------- */
const IMAGES = [
  { id: 1, category: 'nature', title: 'Morning Fog Over Pine Ridge', width: 600, height: 800 },
  { id: 2, category: 'nature', title: 'Tidal Pools at Low Tide', width: 800, height: 550 },
  { id: 3, category: 'nature', title: 'Frost Pattern Study', width: 700, height: 700 },
  { id: 4, category: 'nature', title: 'Canyon Light, Late Afternoon', width: 650, height: 850 },
  { id: 5, category: 'nature', title: 'Wild Coastline, Northern Edge', width: 900, height: 550 },

  { id: 6, category: 'technology', title: 'Circuit Board Macro', width: 700, height: 700 },
  { id: 7, category: 'technology', title: 'Server Hall Symmetry', width: 850, height: 600 },
  { id: 8, category: 'technology', title: 'Fibre Optic Bundle', width: 600, height: 800 },
  { id: 9, category: 'technology', title: 'Control Room, Night Shift', width: 900, height: 520 },
  { id: 10, category: 'technology', title: 'Robotic Arm, Detail Study', width: 650, height: 850 },

  { id: 11, category: 'architecture', title: 'Concrete Stairwell', width: 600, height: 850 },
  { id: 12, category: 'architecture', title: 'Glass Facade Reflection', width: 850, height: 600 },
  { id: 13, category: 'architecture', title: 'Spiral Atrium', width: 750, height: 750 },
  { id: 14, category: 'architecture', title: 'Brutalist Corridor', width: 620, height: 820 },
  { id: 15, category: 'architecture', title: 'Minimal Interior, Morning Light', width: 900, height: 560 },

  { id: 16, category: 'travel', title: 'Rooftops at Dusk', width: 850, height: 600 },
  { id: 17, category: 'travel', title: 'Desert Highway, Midday', width: 900, height: 500 },
  { id: 18, category: 'travel', title: 'Night Market Stalls', width: 620, height: 830 },
  { id: 19, category: 'travel', title: 'Mountain Pass, Early Snow', width: 720, height: 720 },
  { id: 20, category: 'travel', title: 'Harbour at Sunrise', width: 860, height: 600 },

  { id: 21, category: 'abstract', title: 'Liquid Colour Study No. 3', width: 700, height: 700 },
  { id: 22, category: 'abstract', title: 'Geometric Shadow Play', width: 600, height: 800 },
  { id: 23, category: 'abstract', title: 'Texture Study No. 12', width: 850, height: 600 },
  { id: 24, category: 'abstract', title: 'Light Refraction Series', width: 640, height: 840 },
  { id: 25, category: 'abstract', title: 'Monochrome Forms', width: 900, height: 540 },
];

/** A foggy pine ridge at sunrise — matches the opening photograph's title for the hero feature. */
const HERO_FEATURE_URL = 'https://loremflickr.com/1400/1400/forest,fog?lock=203';

/** Keyword sets fed to the image source so each category returns visually relevant photographs. */
const CATEGORY_KEYWORDS = {
  nature: 'nature,landscape',
  technology: 'technology,computer',
  architecture: 'architecture,building',
  travel: 'travel,city',
  abstract: 'abstract,texture',
};

const THEME_KEY = 'aperture-theme';
const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const FILTER_TRANSITION_MS = 320;
const PAGE_SIZE = 9;
const INITIAL_VISIBLE = 9;

/* ---------- Helpers ---------- */

/** Capitalise the first letter of a string. */
function capitalize(str) {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

/** Zero-pad a number to two digits. */
function pad(num) {
  return String(num).padStart(2, '0');
}

/** Debounce: run fn only after calls stop for `delay` ms. */
function debounce(fn, delay) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = window.setTimeout(() => fn(...args), delay);
  };
}

/** Thumbnail URL sized for the masonry grid, matched to the image's category. */
function getThumbUrl(image) {
  const keywords = CATEGORY_KEYWORDS[image.category] || image.category;
  return `https://loremflickr.com/${image.width}/${image.height}/${keywords}?lock=${image.id}`;
}

/** Full-resolution URL for the lightbox, capped on the longer edge. */
function getFullUrl(image) {
  const maxDim = 1600;
  let w, h;
  if (image.width >= image.height) {
    w = maxDim;
    h = Math.round((image.height / image.width) * maxDim);
  } else {
    h = maxDim;
    w = Math.round((image.width / image.height) * maxDim);
  }
  const keywords = CATEGORY_KEYWORDS[image.category] || image.category;
  return `https://loremflickr.com/${w}/${h}/${keywords}?lock=${image.id}`;
}

/** localStorage wrapped in a feature/availability check. */
function getStorage() {
  try {
    const testKey = '__aperture_test__';
    window.localStorage.setItem(testKey, '1');
    window.localStorage.removeItem(testKey);
    return window.localStorage;
  } catch (err) {
    return null;
  }
}
const storage = getStorage();

/* ==========================================================================
   THEME
   ========================================================================== */

const htmlEl = document.documentElement;
const themeToggle = document.getElementById('themeToggle');

function getCurrentTheme() {
  return htmlEl.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
}

function applyTheme(theme) {
  htmlEl.setAttribute('data-theme', theme);
  themeToggle.setAttribute('aria-pressed', theme === 'light' ? 'true' : 'false');
  themeToggle.setAttribute('aria-label', theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme');
}

function initTheme() {
  // data-theme is already set by the inline anti-flash script in <head>;
  // this just syncs the toggle button's ARIA state and wires interaction.
  applyTheme(getCurrentTheme());

  themeToggle.addEventListener('click', () => {
    const next = getCurrentTheme() === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    if (storage) storage.setItem(THEME_KEY, next);
  });
}

/* ==========================================================================
   HERO FEATURE IMAGE
   ========================================================================== */

/** Populate the hero's large feature image with the collection's opening photograph. */
function initHeroFeature() {
  const featureImg = document.getElementById('heroFeatureImg');
  const featureTitle = document.getElementById('heroFeatureTitle');
  const featureFrame = featureImg.closest('.hero__feature-frame');
  const image = IMAGES[0];

  featureTitle.textContent = image.title;

  const markLoaded = () => {
    featureImg.classList.add('is-loaded');
    featureFrame.classList.add('is-loaded');
  };

  featureImg.addEventListener('load', markLoaded);
  featureImg.addEventListener('error', markLoaded);
  featureImg.src = HERO_FEATURE_URL;
  featureImg.alt = `${image.title} — ${capitalize(image.category)} photograph`;
}

/* ==========================================================================
   GALLERY RENDERING
   ========================================================================== */

const galleryEl = document.getElementById('gallery');
const emptyStateEl = document.getElementById('emptyState');
const resultsCountNumEl = document.getElementById('resultsCountNum');
const resultsCountTotalEl = document.getElementById('resultsCountTotal');
const loadMoreWrap = document.getElementById('loadMoreWrap');
const loadMoreBtn = document.getElementById('loadMoreBtn');
const loadMoreCount = document.getElementById('loadMoreCount');

/** Items currently in the DOM: { id, category, title, el } */
const galleryItems = [];

/** Build a single gallery <figure> for an image record. */
function createGalleryItem(image, index) {
  const figure = document.createElement('figure');
  figure.className = 'gallery-item reveal';
  figure.setAttribute('role', 'listitem');
  figure.dataset.id = String(image.id);
  figure.dataset.category = image.category;
  figure.style.setProperty('--delay', `${(index % 4) * 0.07}s`);

  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.className = 'gallery-item__trigger';
  trigger.setAttribute('aria-haspopup', 'dialog');
  trigger.setAttribute('aria-label', `Open "${image.title}" in full screen`);
  trigger.style.aspectRatio = `${image.width} / ${image.height}`;

  const img = document.createElement('img');
  img.src = getThumbUrl(image);
  img.alt = `${image.title} — ${capitalize(image.category)} photograph`;
  img.width = image.width;
  img.height = image.height;
  img.loading = 'lazy';
  img.decoding = 'async';
  img.addEventListener('load', () => {
    img.classList.add('is-loaded');
    trigger.classList.add('is-loaded');
  });
  img.addEventListener('error', () => {
    trigger.classList.add('is-loaded', 'has-error');
  });

  const overlay = document.createElement('div');
  overlay.className = 'gallery-item__overlay';
  overlay.innerHTML = `
    <span class="gallery-item__category">${capitalize(image.category)}</span>
    <h3 class="gallery-item__title">${image.title}</h3>
  `;

  const expand = document.createElement('span');
  expand.className = 'gallery-item__expand';
  expand.setAttribute('aria-hidden', 'true');
  expand.innerHTML = '<svg class="icon"><use href="#icon-expand"></use></svg>';

  trigger.append(img, overlay, expand);
  trigger.addEventListener('click', () => openLightbox(image.id));

  figure.append(trigger);
  return figure;
}

/** Render all gallery items once into the DOM. */
function renderGallery() {
  const fragment = document.createDocumentFragment();
  IMAGES.forEach((image, index) => {
    const el = createGalleryItem(image, index);
    fragment.append(el);
    galleryItems.push({ id: image.id, category: image.category, title: image.title, el });
  });
  galleryEl.append(fragment);
}

/* ==========================================================================
   FILTERING & SEARCH
   ========================================================================== */

let currentFilter = 'all';
let currentSearch = '';
let visibleCount = INITIAL_VISIBLE;

const filterPills = Array.from(document.querySelectorAll('.filter-pill'));
const filtersContainer = document.querySelector('.filters');
const filterIndicator = document.getElementById('filterIndicator');
const searchInput = document.getElementById('searchInput');
const searchClear = document.getElementById('searchClear');

/** Images matching the active category filter and search query. */
function getFilteredImages() {
  const query = currentSearch.trim().toLowerCase();
  return IMAGES.filter((image) => {
    const matchesFilter = currentFilter === 'all' || image.category === currentFilter;
    const matchesSearch = query === '' || image.title.toLowerCase().includes(query);
    return matchesFilter && matchesSearch;
  });
}

/** Show/hide gallery items to match the current filter + search + pagination. */
function updateGallery({ skipAnimation = false } = {}) {
  const filtered = getFilteredImages();
  const shown = filtered.slice(0, visibleCount);
  const shownIds = new Set(shown.map((image) => image.id));

  galleryItems.forEach(({ id, el }) => {
    const shouldShow = shownIds.has(id);

    if (skipAnimation) {
      clearTimeout(el._hideTimer);
      el.classList.remove('is-filtering');
      el.classList.toggle('is-hidden', !shouldShow);
      return;
    }

    clearTimeout(el._hideTimer);

    if (shouldShow) {
      if (el.classList.contains('is-hidden') || el.classList.contains('is-filtering')) {
        el.classList.add('is-filtering', 'is-visible');
        el.classList.remove('is-hidden');
        requestAnimationFrame(() => {
          requestAnimationFrame(() => el.classList.remove('is-filtering'));
        });
      }
    } else if (!el.classList.contains('is-filtering')) {
      el.classList.add('is-filtering');
      el._hideTimer = window.setTimeout(() => {
        el.classList.add('is-hidden');
      }, FILTER_TRANSITION_MS);
    }
  });

  emptyStateEl.hidden = filtered.length > 0;
  resultsCountNumEl.textContent = String(shown.length);
  resultsCountTotalEl.textContent = String(filtered.length);

  const remaining = filtered.length - shown.length;
  loadMoreWrap.hidden = remaining <= 0;
  if (remaining > 0) {
    loadMoreCount.textContent = `+${Math.min(remaining, PAGE_SIZE)}`;
  }

  updateLightboxList(filtered);
}

/** Move the sliding pill indicator behind the active filter button. */
function moveFilterIndicator(activeEl) {
  const containerRect = filtersContainer.getBoundingClientRect();
  const pillRect = activeEl.getBoundingClientRect();
  filterIndicator.style.width = `${pillRect.width}px`;
  filterIndicator.style.transform = `translateX(${pillRect.left - containerRect.left}px)`;
}

function initFilters() {
  filterPills.forEach((pill) => {
    pill.addEventListener('click', () => {
      if (pill.classList.contains('is-active')) return;

      filterPills.forEach((p) => {
        p.classList.remove('is-active');
        p.setAttribute('aria-pressed', 'false');
      });
      pill.classList.add('is-active');
      pill.setAttribute('aria-pressed', 'true');

      currentFilter = pill.dataset.filter;
      visibleCount = INITIAL_VISIBLE;
      moveFilterIndicator(pill);
      updateGallery();
    });
  });

  // Position the indicator once layout + custom fonts have settled.
  const placeInitialIndicator = () => {
    const active = filtersContainer.querySelector('.filter-pill.is-active');
    if (active) moveFilterIndicator(active);
  };
  placeInitialIndicator();
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(placeInitialIndicator);
  }

  window.addEventListener('resize', debounce(placeInitialIndicator, 150));
}

function initSearch() {
  searchInput.addEventListener('input', () => {
    currentSearch = searchInput.value;
    searchClear.hidden = currentSearch.trim().length === 0;
    visibleCount = INITIAL_VISIBLE;
    updateGallery();
  });

  searchClear.addEventListener('click', () => {
    searchInput.value = '';
    currentSearch = '';
    searchClear.hidden = true;
    visibleCount = INITIAL_VISIBLE;
    updateGallery();
    searchInput.focus();
  });
}

function initEmptyState() {
  document.getElementById('emptyReset').addEventListener('click', () => {
    currentFilter = 'all';
    currentSearch = '';
    searchInput.value = '';
    searchClear.hidden = true;

    filterPills.forEach((p) => {
      const isAll = p.dataset.filter === 'all';
      p.classList.toggle('is-active', isAll);
      p.setAttribute('aria-pressed', isAll ? 'true' : 'false');
      if (isAll) moveFilterIndicator(p);
    });

    visibleCount = INITIAL_VISIBLE;
    updateGallery();
  });
}

/** Reveal the next page of results when the Load More button is pressed. */
function initLoadMore() {
  loadMoreBtn.addEventListener('click', () => {
    visibleCount += PAGE_SIZE;
    updateGallery();
  });
}

/* ==========================================================================
   LIGHTBOX
   ========================================================================== */

const lightboxEl = document.getElementById('lightbox');
const lightboxImage = document.getElementById('lightboxImage');
const lightboxImageWrap = lightboxImage.parentElement;
const lightboxCategory = document.getElementById('lightboxCategory');
const lightboxTitle = document.getElementById('lightboxTitle');
const lightboxCounter = document.getElementById('lightboxCounter');
const lightboxClose = document.getElementById('lightboxClose');
const lightboxPrev = document.getElementById('lightboxPrev');
const lightboxNext = document.getElementById('lightboxNext');

const inertTargets = [
  document.querySelector('.site-header'),
  document.getElementById('main'),
  document.getElementById('footer'),
  document.getElementById('backToTop'),
];

let lightboxList = IMAGES.slice();
let lightboxIndex = 0;
let lastFocusedEl = null;

/** Sync lightboxList when filters/search change; re-render if open. */
function updateLightboxList(filtered) {
  lightboxList = filtered;
  if (!lightboxEl.hidden && lightboxList.length > 0) {
    lightboxIndex = Math.min(lightboxIndex, lightboxList.length - 1);
    renderLightboxImage();
  }
}

/** Paint the lightbox figure for the current index. */
function renderLightboxImage() {
  const image = lightboxList[lightboxIndex];

  lightboxImageWrap.classList.add('is-loading');
  lightboxImage.style.opacity = '0';

  lightboxImage.onload = () => {
    lightboxImageWrap.classList.remove('is-loading');
    lightboxImage.style.opacity = '1';
  };
  lightboxImage.onerror = lightboxImage.onload;

  lightboxImage.src = getFullUrl(image);
  lightboxImage.alt = `${image.title} — ${capitalize(image.category)} photograph`;
  lightboxCategory.textContent = capitalize(image.category);
  lightboxTitle.textContent = image.title;
  lightboxCounter.textContent = `${pad(lightboxIndex + 1)} / ${pad(lightboxList.length)}`;

  const single = lightboxList.length <= 1;
  lightboxPrev.disabled = single;
  lightboxNext.disabled = single;
}

function openLightbox(imageId) {
  const index = lightboxList.findIndex((image) => image.id === imageId);
  if (index === -1) return;

  lightboxIndex = index;
  lastFocusedEl = document.activeElement;
  renderLightboxImage();

  lightboxEl.hidden = false;
  document.body.style.overflow = 'hidden';
  inertTargets.forEach((el) => { if (el) el.inert = true; });

  requestAnimationFrame(() => lightboxEl.classList.add('is-open'));

  document.addEventListener('keydown', handleLightboxKeydown);
  lightboxClose.focus();
}

function closeLightbox() {
  lightboxEl.classList.remove('is-open');
  document.body.style.overflow = '';
  inertTargets.forEach((el) => { if (el) el.inert = false; });
  document.removeEventListener('keydown', handleLightboxKeydown);

  window.setTimeout(() => {
    lightboxEl.hidden = true;
    lightboxImage.src = '';
  }, REDUCED_MOTION ? 0 : 450);

  if (lastFocusedEl) lastFocusedEl.focus();
}

function showImageAt(index) {
  if (lightboxList.length === 0) return;
  lightboxIndex = (index + lightboxList.length) % lightboxList.length;
  renderLightboxImage();
}

function handleLightboxKeydown(event) {
  switch (event.key) {
    case 'Escape':
      closeLightbox();
      break;
    case 'ArrowLeft':
      showImageAt(lightboxIndex - 1);
      break;
    case 'ArrowRight':
      showImageAt(lightboxIndex + 1);
      break;
    default:
      break;
  }
}

function initLightbox() {
  lightboxClose.addEventListener('click', closeLightbox);
  lightboxPrev.addEventListener('click', () => showImageAt(lightboxIndex - 1));
  lightboxNext.addEventListener('click', () => showImageAt(lightboxIndex + 1));
  lightboxEl.querySelector('.lightbox__backdrop').addEventListener('click', closeLightbox);
}

/* ==========================================================================
   SCROLL REVEAL
   ========================================================================== */

function initRevealObserver() {
  const revealEls = document.querySelectorAll('.reveal');

  if (REDUCED_MOTION) {
    revealEls.forEach((el) => el.classList.add('is-visible'));
    return;
  }

  const observer = new IntersectionObserver(
    (entries, obs) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          obs.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
  );

  revealEls.forEach((el) => observer.observe(el));
}

/* ==========================================================================
   BACK TO TOP
   ========================================================================== */

function initBackToTop() {
  const backToTop = document.getElementById('backToTop');
  const sentinel = document.getElementById('scrollSentinel');
  let hideTimer = null;

  const show = () => {
    clearTimeout(hideTimer);
    backToTop.hidden = false;
    requestAnimationFrame(() => backToTop.classList.add('is-visible'));
  };

  const hide = () => {
    backToTop.classList.remove('is-visible');
    hideTimer = window.setTimeout(() => { backToTop.hidden = true; }, 400);
  };

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      const scrolledPast = !entry.isIntersecting && entry.boundingClientRect.top < 0;
      scrolledPast ? show() : hide();
    });
  });
  observer.observe(sentinel);

  backToTop.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: REDUCED_MOTION ? 'auto' : 'smooth' });
  });

  document.getElementById('closingBackToTop').addEventListener('click', (event) => {
    event.preventDefault();
    window.scrollTo({ top: 0, behavior: REDUCED_MOTION ? 'auto' : 'smooth' });
  });
}

/* ==========================================================================
   LOADER
   ========================================================================== */

function initLoader() {
  const loaderEl = document.getElementById('loader');
  const progressEl = document.getElementById('loaderProgress');
  const countEl = document.getElementById('loaderCount');
  const duration = REDUCED_MOTION ? 60 : 1300;
  const start = performance.now();

  function tick(now) {
    const elapsed = now - start;
    const progress = Math.min(100, Math.round((elapsed / duration) * 100));
    progressEl.style.width = `${progress}%`;
    countEl.textContent = pad(progress);

    if (progress < 100) {
      requestAnimationFrame(tick);
    } else {
      finish();
    }
  }

  function finish() {
    loaderEl.setAttribute('data-hidden', 'true');
    document.body.removeAttribute('data-loading');
    initRevealObserver();
    loaderEl.addEventListener('transitionend', () => loaderEl.remove(), { once: true });
  }

  requestAnimationFrame(tick);
}

/* ==========================================================================
   INIT
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('footerYear').textContent = String(new Date().getFullYear());

  renderGallery();
  updateGallery({ skipAnimation: true });
  initHeroFeature();
  initTheme();
  initFilters();
  initSearch();
  initEmptyState();
  initLoadMore();
  initLightbox();
  initBackToTop();
  initLoader();
});
