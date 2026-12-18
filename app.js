/**
 * Pasupati Panchanga — Single-Page Responsive Web App Controller
 * Full parity with the Android app across Today, Calendar, Subha Sait,
 * Festivals, BS↔AD Converter, World City Picker, Live Weather & Settings.
 */
(function () {
  'use strict';

  const Astro = window.PasupatiAstro;
  const Cities = window.PasupatiCities;
  const {
    BsCalendarNames,
    DrikGanitaEngine,
    VikramSamvatCalendar,
    PanchangaRepository,
    ObservanceCategory,
    formatBilingual,
    primaryText,
    secondaryText,
    formatCityTime,
    formatCityTimeWithZone,
    formatCityTimeWithDateIfDifferent,
    dayShiftLabel,
    formatDegreesMinutes
  } = Astro;

  const repo = new PanchangaRepository();
  const weatherRepo = new Cities.WeatherRepository();

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function sameBs(a, b) {
    return a && b && a.year === b.year && a.month === b.month && a.day === b.day;
  }

  function formatBsTitle(bs, scriptMode) {
    if (scriptMode === 'english') return BsCalendarNames.formatBsEnglish(bs);
    return BsCalendarNames.formatBsNepali(bs);
  }

  function formatBsSub(bs, scriptMode) {
    if (scriptMode === 'bilingual') return BsCalendarNames.formatBsEnglish(bs);
    return null;
  }

  function formatNum(n, scriptMode) {
    return scriptMode === 'english' ? String(n) : BsCalendarNames.toDevanagariDigits(n);
  }

  function cityLabel(city, scriptMode) {
    if (scriptMode === 'nepali') return city.nepaliName || city.englishName;
    if (scriptMode === 'english') return city.englishName;
    if (city.nepaliName && city.nepaliName !== city.englishName) {
      return `${city.englishName} (${city.nepaliName})`;
    }
    return city.englishName;
  }

  function cityShortChip(city, scriptMode) {
    if (scriptMode === 'nepali') return city.nepaliName || city.englishName;
    return city.englishName;
  }

  // ---------------------------------------------------------------------------
  // Application State
  // ---------------------------------------------------------------------------

  const prefs = Cities.PreferencesStore.load();

  function getFavorites() {
    return Cities.PreferencesStore.getFavoriteCities(prefs);
  }

  function resolveInitialCity() {
    const favs = getFavorites();
    return favs.find(c => c.id === prefs.selectedCityId) ||
      Cities.WorldCityCatalog.allCities.find(c => c.id === prefs.selectedCityId) ||
      Cities.KATHMANDU;
  }

  const state = {
    activeCity: resolveInitialCity(),
    selectedBsDate: null,
    calendarYear: 2083,
    calendarMonth: 1,
    festivalsYear: 2083,
    festivalCategory: 'ALL',
    festivalQuery: '',
    choghadyaPeriod: 'day',  // 'day' | 'night' | 'all'
    shubhGuidePeriod: 'day', // 'day' | 'night' | 'all'
    desktopTool: 'calendar', // 'calendar' | 'festivals' | 'converter'
    mobileTab: 'today',      // 'today' | 'calendar' | 'festivals' | 'converter'
    converterMode: 'bsToAd', // 'bsToAd' | 'adToBs'
    converterBs: { year: 2083, month: 1, day: 1 },
    converterAd: { year: 2026, month: 4, day: 14 },
    weather: null,
    weatherLoading: false,
    activeModal: null,
    activeModalDayBs: null,
    cityPickerTarget: 'ACTIVE_OR_CUSTOM', // 'ACTIVE_OR_CUSTOM' | 'DEFAULT_SLOT_2' | 'DEFAULT_SLOT_3'
    citySearchQuery: '',
    citySearchResults: Cities.WorldCityCatalog.searchOffline('', 25),
    citySearchLoading: false,
    cityPickerTab: 'search', // 'search' | 'coords'
    coordDraft: { name: '', lat: '27.7172', lon: '85.3240', tz: 'Asia/Kathmandu', autoTz: true, tzFilter: '' },
    modalDateDraft: null,
    jumpDraftYear: 2083
  };

  state.selectedBsDate = VikramSamvatCalendar.todayBs(state.activeCity);
  state.calendarYear = state.selectedBsDate.year;
  state.calendarMonth = state.selectedBsDate.month;
  state.festivalsYear = state.selectedBsDate.year;
  state.converterBs = { ...state.selectedBsDate };
  state.converterAd = VikramSamvatCalendar.bsToAd(state.selectedBsDate);

  // ---------------------------------------------------------------------------
  // Theme, Dark Mode & Scale Application
  // ---------------------------------------------------------------------------

  const darkMedia = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  function isEffectiveDark() {
    if (prefs.darkMode === 'dark') return true;
    if (prefs.darkMode === 'light') return false;
    return Boolean(darkMedia && darkMedia.matches);
  }

  function applyThemeAndPrefs() {
    const html = document.documentElement;
    html.setAttribute('data-theme', prefs.themeStyle);
    html.setAttribute('data-mode', isEffectiveDark() ? 'dark' : 'light');
    html.setAttribute('data-scale', prefs.fontScale);

    const titleEl = document.getElementById('app-title');
    const subEl = document.getElementById('app-subtitle');
    if (titleEl) {
      titleEl.textContent = prefs.scriptMode === 'nepali' ? 'पशुपति पञ्चाङ्ग' : 'Pasupati Panchanga';
    }
    if (subEl) {
      subEl.textContent = prefs.scriptMode === 'nepali'
        ? 'दृक् गणित · विक्रम संवत् २०००–२१००'
        : 'Drik Ganita · Vikram Samvat 2000–2100 BS';
    }

    const scriptBtn = document.getElementById('btn-script-toggle');
    if (scriptBtn) {
      scriptBtn.textContent = prefs.scriptMode === 'bilingual'
        ? 'En / ने'
        : prefs.scriptMode === 'nepali' ? 'नेपाली' : 'English';
    }
    const clockBtn = document.getElementById('btn-clock-toggle');
    if (clockBtn) clockBtn.textContent = prefs.clockFormat;
  }

  if (darkMedia && typeof darkMedia.addEventListener === 'function') {
    darkMedia.addEventListener('change', () => {
      if (prefs.darkMode === 'system') applyThemeAndPrefs();
    });
  }

  function persistPrefs() {
    prefs.selectedCityId = state.activeCity.id;
    Cities.PreferencesStore.save(prefs);
  }

  // ---------------------------------------------------------------------------
  // Weather Fetching
  // ---------------------------------------------------------------------------

  let weatherReqSeq = 0;

  async function refreshWeather(forceRefresh) {
    const city = state.activeCity;
    const seq = ++weatherReqSeq;
    const cached = weatherRepo.getCachedWeather(city);
    state.weather = cached;
    const allowNetwork = Boolean(forceRefresh) || prefs.weatherSyncMode === 'auto_saver';
    if (!allowNetwork && !forceRefresh) {
      state.weatherLoading = false;
      updateWeatherDisplay();
      return;
    }
    const needFetch = forceRefresh || !cached || (Date.now() - cached.fetchedAtMillis) >= weatherRepo.CACHE_TTL_MS;
    if (!needFetch) {
      state.weatherLoading = false;
      updateWeatherDisplay();
      return;
    }
    state.weatherLoading = true;
    updateWeatherDisplay();
    const fresh = await weatherRepo.getWeather(city, { forceRefresh: Boolean(forceRefresh), allowNetwork });
    if (seq !== weatherReqSeq) return;
    state.weather = fresh;
    state.weatherLoading = false;
    updateWeatherDisplay();
  }

  function updateWeatherDisplay() {
    const el = document.getElementById('hero-weather-slot');
    if (!el) return;
    el.innerHTML = renderWeatherInnerHtml();
    const btn = el.querySelector('[data-action="refresh-weather"]');
    if (btn) btn.addEventListener('click', () => refreshWeather(true));
  }

  function renderWeatherInnerHtml() {
    if (state.weatherLoading && !state.weather) {
      return `<span class="hero-weather-btn">⏳ Loading weather…</span>`;
    }
    if (!state.weather) {
      const label = prefs.weatherSyncMode === 'manual' ? '☁️ Fetch weather' : '☁️ Weather unavailable · Retry';
      return `<button type="button" class="hero-weather-btn" data-action="refresh-weather">${label}</button>`;
    }
    const w = state.weather;
    const icon = Cities.weatherConditionIcon(w.weatherCode, w.isDay);
    const temp = Cities.formatTemp(w.temperatureCelsius, prefs.temperatureUnit);
    const cond = Cities.weatherConditionLabel(w.weatherCode, w.isDay);
    const wind = `${Math.round(w.windSpeedKmh)} km/h`;
    return `
      <span>${icon} <strong>${esc(temp)}</strong> · ${esc(cond)} · ${esc(wind)}</span>
      <button type="button" class="hero-weather-btn" data-action="refresh-weather" title="Refresh weather" aria-label="Refresh weather">
        ${state.weatherLoading ? '⏳' : '↻'}
      </button>
    `;
  }

  // ---------------------------------------------------------------------------
  // Moon Phase Canvas Renderer (matches MoonPhaseCanvas.kt)
  // ---------------------------------------------------------------------------

  function drawMoonPhaseCanvas(canvas, illumination, isWaxing) {
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const size = 68;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    canvas.style.width = `${size}px`;
    canvas.style.height = `${size}px`;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, size, size);

    const cx = size / 2;
    const cy = size / 2;
    const r = size * 0.42;

    // Soft lunar halo
    const halo = ctx.createRadialGradient(cx, cy, r * 0.6, cx, cy, r * 1.18);
    halo.addColorStop(0, 'rgba(255, 232, 168, 0.34)');
    halo.addColorStop(1, 'rgba(255, 232, 168, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.18, 0, Math.PI * 2);
    ctx.fill();

    // Clip to moon disc
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();

    // Dark hemisphere
    ctx.fillStyle = '#1D2233';
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

    // Lit surface
    const illum = Math.max(0, Math.min(1, illumination));
    const litGrad = ctx.createRadialGradient(cx - r * 0.25, cy - r * 0.25, r * 0.1, cx, cy, r * 1.1);
    litGrad.addColorStop(0, '#FFFDF2');
    litGrad.addColorStop(0.7, '#F5DFA4');
    litGrad.addColorStop(1, '#DFBE6F');

    const k = Math.abs(1 - 2 * illum); // terminator horizontal radius factor
    const rx = r * k;

    if (illum > 0.005) {
      ctx.fillStyle = litGrad;
      // Right half lit when waxing, left half lit when waning
      ctx.beginPath();
      if (isWaxing) {
        ctx.arc(cx, cy, r, -Math.PI / 2, Math.PI / 2, false);
      } else {
        ctx.arc(cx, cy, r, Math.PI / 2, -Math.PI / 2, false);
      }
      ctx.closePath();
      ctx.fill();

      // Terminator ellipse
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, r, 0, 0, Math.PI * 2);
      ctx.fillStyle = illum >= 0.5 ? litGrad : '#1D2233';
      ctx.fill();
    }

    // Subtle crater accents
    ctx.fillStyle = 'rgba(130, 108, 68, 0.14)';
    ctx.beginPath(); ctx.arc(cx - r * 0.22, cy - r * 0.18, r * 0.16, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + r * 0.25, cy + r * 0.12, r * 0.22, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx - r * 0.05, cy + r * 0.36, r * 0.12, 0, Math.PI * 2); ctx.fill();

    ctx.restore();

    // Subtle outer rim
    ctx.strokeStyle = 'rgba(255, 244, 210, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // ---------------------------------------------------------------------------
  // Render Top City Strip
  // ---------------------------------------------------------------------------

  function renderCityStrip() {
    const strip = document.getElementById('city-strip');
    if (!strip) return;
    const favs = getFavorites();
    const visible = favs.some(c => c.id === state.activeCity.id)
      ? favs
      : [state.activeCity, ...favs];

    let html = '';
    for (let i = 0; i < visible.length; i++) {
      const city = visible[i];
      const active = city.id === state.activeCity.id;
      const pinIcon = city.id === Cities.KATHMANDU.id ? '🛕' : city.isDefault ? '📍' : '⭐';
      html += `
        <button type="button" class="city-chip ${active ? 'active' : ''}" data-select-city="${esc(city.id)}" aria-pressed="${active}">
          <span aria-hidden="true">${pinIcon}</span>
          <span>${esc(cityShortChip(city, prefs.scriptMode))}</span>
        </button>
      `;
    }
    html += `
      <button type="button" class="city-chip world-picker-btn" id="btn-open-world-picker">
        <span aria-hidden="true">🌍</span>
        <span>+ World City</span>
      </button>
    `;
    strip.innerHTML = html;

    strip.querySelectorAll('[data-select-city]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-select-city');
        const found = visible.find(c => c.id === id);
        if (found) selectCity(found);
      });
    });
    const worldBtn = document.getElementById('btn-open-world-picker');
    if (worldBtn) {
      worldBtn.addEventListener('click', () => openCityPickerModal('ACTIVE_OR_CUSTOM'));
    }
  }

  // ---------------------------------------------------------------------------
  // Render Day Detail Blocks (Used in Left Pane AND Mobile Calendar Day Sheet)
  // ---------------------------------------------------------------------------

  function renderDayDetailHtml(snap, comparison, options) {
    const opts = options || {};
    const sm = prefs.scriptMode;
    const cf = prefs.clockFormat;
    const nowMs = Date.now();
    const todayBs = VikramSamvatCalendar.todayBs(snap.city, nowMs);
    const isToday = sameBs(snap.bsDate, todayBs);

    const bsMain = formatBsTitle(snap.bsDate, sm);
    const bsSub = formatBsSub(snap.bsDate, sm);
    const wdText = sm === 'nepali'
      ? BsCalendarNames.weekdayNepali(snap.dayOfWeekZeroSun)
      : sm === 'english'
        ? BsCalendarNames.weekdayEnglish(snap.dayOfWeekZeroSun)
        : `${BsCalendarNames.weekdayNepali(snap.dayOfWeekZeroSun)} · ${BsCalendarNames.weekdayEnglish(snap.dayOfWeekZeroSun)}`;

    const sunriseStr = formatCityTime(snap.sunriseEpochMillis, snap.city, cf);
    const sunsetStr = formatCityTime(snap.sunsetEpochMillis, snap.city, cf);
    const moonriseStr = snap.moonriseEpochMillis != null ? formatCityTime(snap.moonriseEpochMillis, snap.city, cf) : '—';
    const moonsetStr = snap.moonsetEpochMillis != null ? formatCityTime(snap.moonsetEpochMillis, snap.city, cf) : '—';
    const illumPct = Math.round(snap.moonIllumination * 100);
    const waxLabel = snap.isWaxing ? 'Waxing' : 'Waning';

    const lunarMonthStr = formatBilingual(snap.lunarMonth.name, sm);
    const pakshaStr = sm === 'nepali' ? snap.lunarMonth.paksha.nepaliName
      : sm === 'english' ? snap.lunarMonth.paksha.englishName
        : `${snap.lunarMonth.paksha.nepaliName} · ${snap.lunarMonth.paksha.englishName}`;
    const tithiStr = formatBilingual(snap.tithiAtSunrise.name, sm);

    let html = '';

    // 1. Hero Panchanga Card
    html += `
      <article class="hero-card">
        <div class="hero-content">
          <div class="hero-top">
            <div class="hero-date-col">
              <div class="hero-city-meta">
                <span>📍 ${esc(cityLabel(snap.city, sm))}</span>
                <span>·</span>
                <span>${esc(Cities.formatCoordinates(snap.city))}</span>
              </div>
              <h2 class="hero-bs-primary">${esc(bsMain)}</h2>
              ${bsSub ? `<div class="hero-bs-secondary">${esc(bsSub)}</div>` : ''}
              <div class="hero-ad-weekday">
                ${esc(BsCalendarNames.formatAdMedium(snap.localAdDate))} · ${esc(wdText)}
              </div>
            </div>
            <div class="hero-moon-col">
              <canvas class="moon-canvas" data-illum="${snap.moonIllumination}" data-waxing="${snap.isWaxing}" aria-label="Moon phase ${illumPct}% ${waxLabel}"></canvas>
              <div class="hero-moon-label">${illumPct}% ${waxLabel}</div>
            </div>
          </div>

          ${opts.showLiveStrip ? `
          <div class="hero-live-strip">
            <div class="hero-clock-block">
              <span class="hero-clock-time" id="hero-live-clock">${esc(formatCityTime(nowMs, snap.city, cf, true))}</span>
              <span class="hero-clock-tz">${esc(DrikGanitaEngine.getTimeZoneShortName(nowMs, snap.city.timeZoneId))}</span>
            </div>
            <div class="hero-weather-block" id="hero-weather-slot">
              ${renderWeatherInnerHtml()}
            </div>
          </div>` : ''}

          <div class="hero-tithi-row">
            <span class="hero-badge gold">🌙 ${esc(lunarMonthStr)} · ${esc(pakshaStr)}</span>
            <span class="hero-badge">${esc(tithiStr)}</span>
            ${snap.lunarMonth.isAdhika ? `<span class="hero-badge">Adhika Masa (अधिक मास)</span>` : ''}
          </div>

          <div class="hero-sun-grid">
            <div class="hero-sun-item">
              <span class="hero-sun-label">🌅 Sunrise</span>
              <span class="hero-sun-val">${esc(sunriseStr)}</span>
            </div>
            <div class="hero-sun-item">
              <span class="hero-sun-label">🌇 Sunset</span>
              <span class="hero-sun-val">${esc(sunsetStr)}</span>
            </div>
            <div class="hero-sun-item">
              <span class="hero-sun-label">🌔 Moonrise</span>
              <span class="hero-sun-val">${esc(moonriseStr)}</span>
            </div>
            <div class="hero-sun-item">
              <span class="hero-sun-label">🌘 Moonset</span>
              <span class="hero-sun-val">${esc(moonsetStr)}</span>
            </div>
          </div>
        </div>
      </article>
    `;

    // 2. Active Observances & Festivals
    if (snap.observances && snap.observances.length > 0) {
      html += `
        <section class="card">
          <div class="section-header">
            <h3 class="section-title">🪔 ${sm === 'nepali' ? 'आजका चाडपर्व तथा व्रत' : 'Observances & Festivals'}</h3>
            <span class="badge badge-gold">${snap.observances.length}</span>
          </div>
          <div class="stack" style="gap:8px;">
            ${snap.observances.map(obs => {
              const cls = obs.category.id === 'EKADASHI_VRAT' ? 'vrat'
                : obs.category.id === 'PURNIMA_AUNSI' ? 'lunar'
                  : obs.category.id === 'SANKRANTI' ? 'sankranti' : '';
              return `
                <div class="obs-item ${cls}">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                    <span class="obs-title">${esc(formatBilingual(obs.name, sm))}</span>
                    ${obs.isPublicHolidayInNepal ? `<span class="badge badge-holiday">Nepal Holiday</span>` : ''}
                  </div>
                  <div class="obs-meta">${esc(obs.ruleDescription)}</div>
                </div>
              `;
            }).join('')}
          </div>
        </section>
      `;
    }

    // 3. Daily Timings & Muhurta Windows
    html += `
      <section class="card">
        <div class="section-header">
          <div>
            <h3 class="section-title">⏱️ ${sm === 'nepali' ? 'दैनिक मुहूर्त तथा काल' : 'Daily Timings & Muhurta'}</h3>
            <div class="section-sub">Local ${esc(snap.city.englishName)} solar windows</div>
          </div>
          <span class="badge badge-info">${snap.muhurtas.length} Windows</span>
        </div>
        <div class="muhurta-grid">
          ${snap.muhurtas.map(m => {
            const activeNow = isToday && nowMs >= m.startEpochMillis && nowMs < m.endEpochMillis;
            const range = `${formatCityTime(m.startEpochMillis, snap.city, cf)} – ${formatCityTime(m.endEpochMillis, snap.city, cf)}`;
            return `
              <div class="muhurta-item ${m.isAuspicious ? 'ausp' : 'inausp'} ${activeNow ? 'now-active' : ''}">
                <div class="muhurta-head">
                  <span class="muhurta-name">${esc(formatBilingual(m.title, sm))}</span>
                  ${activeNow ? `<span class="badge badge-holiday">NOW</span>` : ''}
                </div>
                <div class="muhurta-time">${esc(range)}</div>
                <div class="muhurta-note">${esc(m.note)}</div>
              </div>
            `;
          }).join('')}
        </div>
      </section>
    `;

    // 3.2. Choghadya Card (between Daily Timings & Muhurta and Daily Shubh-Ashubh Timing Guide)
    const chogReport = repo.getDailySubhaSait(snap.bsDate, snap.city);
    const bestChog = DrikGanitaEngine.selectBestDaytimeSubhaSait(chogReport.dayChoghadiyas);
    const chogPeriod = state.choghadyaPeriod || 'day';

    const renderChogCardList = (windows) => windows.map(w => {
      const activeNow = isToday && nowMs >= w.startEpochMillis && nowMs < w.endEpochMillis;
      const range = `${formatCityTime(w.startEpochMillis, snap.city, cf)} – ${formatCityTime(w.endEpochMillis, snap.city, cf)}`;
      return `
        <div class="sait-card ${w.isAuspicious ? 'auspicious' : 'unauspicious'} ${activeNow ? 'active-now' : ''}">
          <div class="sait-row-top">
            <span class="sait-name">
              ${w.isAuspicious ? '✓' : '✕'} ${esc(formatBilingual(w.type.title, sm))}
              <span style="font-weight:500;font-size:0.78rem;">(${esc(primaryText(w.type.qualityLabel, sm))} · ${esc(primaryText(w.type.ruler, sm))})</span>
            </span>
            <span class="sait-time">${activeNow ? '<span class="badge badge-holiday" style="margin-right:6px;">NOW</span>' : ''}${esc(range)}</span>
          </div>
          <div class="sait-desc">${esc(primaryText(w.type.guidance, sm))}</div>
          <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-top:4px;">
            <span class="badge ${w.isAuspicious ? 'badge-auspicious' : 'badge-inauspicious'}">${w.isAuspicious ? (sm === 'nepali' ? 'शुभ' : 'Auspicious') : (sm === 'nepali' ? 'अशुभ' : 'Inauspicious')}</span>
            ${w.hasBhadra ? `<span class="sait-warn">⚠️ Bhadra Active</span>` : ''}
            ${w.overlappingInauspicious.length > 0 ? `<span class="sait-warn">⚠️ Overlaps: ${esc(w.overlappingInauspicious.join(', '))}</span>` : ''}
          </div>
        </div>
      `;
    }).join('');

    html += `
      <section class="card choghadya-card" style="border-left: 4px solid var(--primary);">
        <div class="shubh-header-row">
          <div>
            <h3 class="section-title">✨ ${sm === 'nepali' ? 'चौघडिया' : 'Choghadya'}</h3>
            <div class="section-sub">${sm === 'nepali' ? 'दिन र रातका १६ चौघडिया मुहूर्त' : '16 Day & Night Planetary Muhurtas'} · ${esc(snap.city.englishName)}</div>
          </div>
          <div class="shubh-pills-row" role="tablist" aria-label="Choghadya Period">
            <button type="button" class="shubh-pill-btn ${chogPeriod === 'day' ? 'active' : ''}" data-chog-period="day">☀️ ${sm === 'nepali' ? 'दिन (८)' : 'Day (8)'}</button>
            <button type="button" class="shubh-pill-btn ${chogPeriod === 'night' ? 'active' : ''}" data-chog-period="night">🌙 ${sm === 'nepali' ? 'रात (८)' : 'Night (8)'}</button>
            <button type="button" class="shubh-pill-btn ${chogPeriod === 'all' ? 'active' : ''}" data-chog-period="all">🌐 ${sm === 'nepali' ? 'सबै (१६)' : 'All (16)'}</button>
          </div>
        </div>

        ${bestChog ? `
          <div class="sait-best-banner" style="margin-top:12px;">
            <span class="sait-best-title">🌟 ${sm === 'nepali' ? 'सर्वोत्तम दिनको शुभ साइत' : 'Best Daytime Subha Sait'}</span>
            <span class="sait-best-main">
              ${esc(formatBilingual(bestChog.type.title, sm))} · ${esc(formatCityTime(bestChog.startEpochMillis, snap.city, cf))} – ${esc(formatCityTime(bestChog.endEpochMillis, snap.city, cf))}
            </span>
            <span class="sait-desc">${esc(primaryText(bestChog.type.guidance, sm))}</span>
            ${bestChog.overlappingInauspicious.length > 0
              ? `<span class="sait-warn">⚠️ Note: overlaps ${esc(bestChog.overlappingInauspicious.join(', '))}</span>`
              : ''}
          </div>
        ` : ''}

        ${chogReport.specialPanchangaYoga ? `
          <div class="sait-alert yoga" style="margin-top:10px;">✨ ${sm === 'nepali' ? 'विशेष शुभ योग' : 'Special Auspicious Yoga'}: <strong>${esc(formatBilingual(chogReport.specialPanchangaYoga, sm))}</strong></div>
        ` : ''}

        ${chogReport.bhadraKaranaActive ? `
          <div class="sait-alert bhadra" style="margin-top:10px;">⚠️ ${sm === 'nepali' ? 'यस दिन भद्रा (विष्टि करण) परेको छ — सतर्क रहनुहोला।' : 'Bhadra (Vishti Karana) occurs on this day — caution advised.'}</div>
        ` : ''}

        <div class="stack" style="gap:8px;margin-top:12px;">
          ${(chogPeriod === 'all' || chogPeriod === 'day') ? `
            <div class="section-sub" style="font-weight:700;display:flex;justify-content:space-between;align-items:center;padding:4px 0;">
              <span>☀️ ${sm === 'nepali' ? 'दिवा चौघडिया (दिन)' : 'Daytime Choghadiya'}</span>
              <span>${esc(formatCityTime(snap.sunriseEpochMillis, snap.city, cf))} → ${esc(formatCityTime(snap.sunsetEpochMillis, snap.city, cf))}</span>
            </div>
            ${renderChogCardList(chogReport.dayChoghadiyas)}
          ` : ''}

          ${(chogPeriod === 'all' || chogPeriod === 'night') ? `
            <div class="section-sub" style="font-weight:700;display:flex;justify-content:space-between;align-items:center;padding:4px 0;margin-top:6px;">
              <span>🌙 ${sm === 'nepali' ? 'रात्रि चौघडिया (रात)' : 'Nighttime Choghadiya'}</span>
              <span>${esc(formatCityTime(snap.sunsetEpochMillis, snap.city, cf))} → ${esc(formatCityTime(chogReport.nextSunriseEpochMillis, snap.city, cf))}</span>
            </div>
            ${renderChogCardList(chogReport.nightChoghadiyas)}
          ` : ''}
        </div>
      </section>
    `;

    // 3.5. Daily Shubh-Ashubh Timing Guide (between Daily Timing & Muhurta and Location Comparison)
    const shubhGuide = repo.getDailyShubhAshubhGuide(snap.bsDate, snap.city);
    const activePeriod = state.shubhGuidePeriod || 'day';
    const activeIntervals = activePeriod === 'night'
      ? shubhGuide.nightIntervals
      : activePeriod === 'all'
        ? shubhGuide.allIntervals
        : shubhGuide.dayIntervals;

    const excellentCount = activePeriod === 'night'
      ? shubhGuide.counts.nightExcellent
      : activePeriod === 'all'
        ? shubhGuide.counts.excellent
        : shubhGuide.counts.dayExcellent;

    const conflictingCount = activePeriod === 'night'
      ? shubhGuide.counts.nightConflicting
      : activePeriod === 'all'
        ? shubhGuide.counts.conflicting
        : shubhGuide.counts.dayConflicting;

    const goodCount = activePeriod === 'night'
      ? shubhGuide.counts.nightGood
      : activePeriod === 'all'
        ? shubhGuide.counts.good
        : shubhGuide.counts.dayGood;

    const avoidCount = activePeriod === 'night'
      ? shubhGuide.counts.nightAvoid
      : activePeriod === 'all'
        ? shubhGuide.counts.avoid
        : shubhGuide.counts.dayAvoid;

    const periodSubText = activePeriod === 'night'
      ? (sm === 'nepali' ? 'सूर्यास्तदेखि भोलिको सूर्योदयसम्म' : 'Sunset to next Sunrise')
      : activePeriod === 'all'
        ? (sm === 'nepali' ? 'सूर्योदयदेखि भोलिको सूर्योदयसम्म (२४ घण्टा)' : 'Full 24-hour cycle')
        : (sm === 'nepali' ? 'सूर्योदयदेखि सूर्यास्तसम्म' : 'Sunrise to Sunset');

    html += `
      <section class="card shubh-guide-card">
        <div class="shubh-header-row">
          <div>
            <h3 class="section-title">⚖️ ${sm === 'nepali' ? 'दैनिक शुभ-अशुभ समय निर्देशिका' : 'Daily Shubh-Ashubh Timing Guide'}</h3>
            <div class="section-sub">${esc(periodSubText)} · Combined Drik Muhurta &amp; Choghadiya</div>
          </div>
          <div class="shubh-pills-row" role="tablist" aria-label="Timing Guide Period">
            <button type="button" class="shubh-pill-btn ${activePeriod === 'day' ? 'active' : ''}" data-shubh-period="day">☀️ ${sm === 'nepali' ? 'दिन' : 'Daytime'}</button>
            <button type="button" class="shubh-pill-btn ${activePeriod === 'night' ? 'active' : ''}" data-shubh-period="night">🌙 ${sm === 'nepali' ? 'रात' : 'Nighttime'}</button>
            <button type="button" class="shubh-pill-btn ${activePeriod === 'all' ? 'active' : ''}" data-shubh-period="all">🌐 ${sm === 'nepali' ? '२४ घ' : '24h'}</button>
          </div>
        </div>

        <div class="shubh-counters-grid">
          <div class="shubh-counter-box">
            <span class="shubh-counter-label">${sm === 'nepali' ? 'उत्कृष्ट अवधि' : 'Excellent periods'}</span>
            <span class="shubh-counter-value excellent">${formatNum(excellentCount, sm)}</span>
          </div>
          <div class="shubh-counter-box">
            <span class="shubh-counter-label">${sm === 'nepali' ? 'शुभ अवधि' : 'Good periods'}</span>
            <span class="shubh-counter-value good">${formatNum(goodCount, sm)}</span>
          </div>
          <div class="shubh-counter-box">
            <span class="shubh-counter-label">${sm === 'nepali' ? 'द्वन्द्व / मिश्रित अवधि' : 'Conflicting periods'}</span>
            <span class="shubh-counter-value conflict">${formatNum(conflictingCount, sm)}</span>
          </div>
          <div class="shubh-counter-box">
            <span class="shubh-counter-label">${sm === 'nepali' ? 'त्याज्य / अशुभ अवधि' : 'Avoid periods'}</span>
            <span class="shubh-counter-value avoid">${formatNum(avoidCount, sm)}</span>
          </div>
        </div>

        <div class="shubh-overview-box">
          <div class="shubh-section-subtitle">${sm === 'nepali' ? 'दैनिक समय अवलोकन' : 'Daily timing overview'}</div>
          <div class="shubh-timeline-container">
            <div class="shubh-timeline-bar" role="img" aria-label="Timeline overview">
              ${activeIntervals.map(inv => {
                const segClass = inv.category.id === 'EXCELLENT' ? 'seg-excellent'
                  : inv.category.id === 'GOOD' ? 'seg-good'
                    : inv.category.id === 'CONFLICTING' ? 'seg-conflict'
                      : inv.category.id === 'AVOID' ? 'seg-avoid' : 'seg-neutral';
                const timeStr = `${formatCityTime(inv.startEpochMillis, snap.city, cf, false)} – ${formatCityTime(inv.endEpochMillis, snap.city, cf, false)}`;
                const chogStr = formatBilingual(inv.choghadiya.type.title, sm);
                const muhStr = inv.muhurtaLabel.english === '—' ? '' : ` + ${formatBilingual(inv.muhurtaLabel, sm)}`;
                const catStr = formatBilingual(inv.category.label, sm);
                const tip = `${timeStr} | ${chogStr}${muhStr} → ${catStr}`;
                return `<div class="shubh-timeline-seg ${segClass}" style="flex:${inv.durationMillis};" title="${esc(tip)}"></div>`;
              }).join('')}
            </div>
            <div class="shubh-legend-row">
              <span class="shubh-legend-item"><span class="shubh-legend-dot good"></span>${sm === 'nepali' ? 'शुभ / उत्कृष्ट' : 'Good / Excellent'}</span>
              <span class="shubh-legend-item"><span class="shubh-legend-dot avoid"></span>${sm === 'nepali' ? 'त्याज्य (अशुभ)' : 'Avoid'}</span>
              <span class="shubh-legend-item"><span class="shubh-legend-dot conflict"></span>${sm === 'nepali' ? 'द्वन्द्व (मिश्रित)' : 'Conflict'}</span>
              ${activeIntervals.some(i => i.category.id === 'NEUTRAL') ? `<span class="shubh-legend-item"><span class="shubh-legend-dot neutral"></span>${sm === 'nepali' ? 'सामान्य' : 'Neutral'}</span>` : ''}
            </div>
          </div>
        </div>

        <div class="shubh-overview-box" style="margin-bottom:0;">
          <div class="shubh-section-subtitle">${sm === 'nepali' ? 'एकीकृत समय तालिका' : 'Consolidated timing table'}</div>
          <div class="shubh-table-wrapper">
            <table class="shubh-table">
              <thead>
                <tr>
                  <th>${sm === 'nepali' ? 'समय' : 'Time'}</th>
                  <th>${sm === 'nepali' ? 'चौघडिया' : 'Choghadiya'}</th>
                  <th>${sm === 'nepali' ? 'दैनिक मुहूर्त' : 'Daily Muhurta'}</th>
                  <th>${sm === 'nepali' ? 'संयुक्त परिणाम' : 'Combined Assessment'}</th>
                </tr>
              </thead>
              <tbody>
                ${activeIntervals.map(inv => {
                  const isCurrent = isToday && nowMs >= inv.startEpochMillis && nowMs < inv.endEpochMillis;
                  const timeRangeStr = `${formatCityTime(inv.startEpochMillis, snap.city, cf, false)} – ${formatCityTime(inv.endEpochMillis, snap.city, cf, false)}`;
                  const chogName = formatBilingual(inv.choghadiya.type.title, sm);
                  const muhName = inv.muhurtaLabel.english === '—' ? '—' : formatBilingual(inv.muhurtaLabel, sm);
                  const resName = formatBilingual(inv.category.label, sm);
                  const badgeCls = inv.category.badgeClass || 'badge-neutral';
                  return `
                    <tr class="${isCurrent ? 'active-now' : ''}">
                      <td class="shubh-time-cell">
                        ${esc(timeRangeStr)}
                        ${isCurrent ? `<span class="badge badge-holiday" style="margin-left:6px;font-size:0.65rem;">NOW</span>` : ''}
                      </td>
                      <td class="shubh-chog-cell">${esc(chogName)}</td>
                      <td class="shubh-muhurta-cell">${esc(muhName)}</td>
                      <td>
                        <span class="shubh-result-badge ${badgeCls}">${esc(resName)}</span>
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    `;

    // 4. Multi-City Live Comparison Strip
    if (comparison && comparison.cities.length > 1) {
      html += `
        <section class="card">
          <div class="section-header">
            <div>
              <h3 class="section-title">🌏 ${sm === 'nepali' ? 'विश्व शहर तुलना' : 'Multi-City Live Comparison'}</h3>
              <div class="section-sub">${comparison.isLiveReference ? 'Aligned to current global instant' : 'Aligned to selected calendar date'} · Tap a city to switch</div>
            </div>
          </div>
          <div class="multicity-grid">
            ${comparison.cities.map(c => {
              const cSnap = comparison.snapshots.get(c.id);
              if (!cSnap) return '';
              const isPrim = c.id === comparison.primaryCity.id;
              const shift = dayShiftLabel(cSnap.localAdDate, comparison.referenceAdDate);
              const localNow = formatCityTime(comparison.referenceEpochMillis, c, cf);
              const sr = formatCityTime(cSnap.sunriseEpochMillis, c, cf);
              const ss = formatCityTime(cSnap.sunsetEpochMillis, c, cf);
              return `
                <button type="button" class="multicity-card ${isPrim ? 'primary-city' : ''}" data-switch-city="${esc(c.id)}">
                  <div class="mc-city-name">
                    <span>${esc(cityShortChip(c, sm))}</span>
                    ${shift ? `<span class="badge badge-info">${esc(shift)}</span>` : isPrim ? `<span class="badge badge-holiday">Active</span>` : ''}
                  </div>
                  <div class="mc-strong">${esc(BsCalendarNames.formatAdMedium(cSnap.localAdDate))} · ${esc(localNow)}</div>
                  <div class="mc-line">🌅 ${esc(sr)} · 🌇 ${esc(ss)}</div>
                  <div class="mc-line">🌙 ${esc(primaryText(cSnap.tithiAtSunrise.name, sm))}</div>
                </button>
              `;
            }).join('')}
          </div>
        </section>
      `;
    }

    // 5. Five-Limb Drik Panchanga
    const tithiEnd = formatCityTimeWithDateIfDifferent(snap.tithiAtSunrise.endEpochMillis, snap.localAdDate, snap.city, cf);
    const nakEnd = formatCityTimeWithDateIfDifferent(snap.nakshatraAtSunrise.endEpochMillis, snap.localAdDate, snap.city, cf);
    const yogaEnd = formatCityTimeWithDateIfDifferent(snap.yogaAtSunrise.endEpochMillis, snap.localAdDate, snap.city, cf);
    const karEnd = formatCityTimeWithDateIfDifferent(snap.karanaAtSunrise.endEpochMillis, snap.localAdDate, snap.city, cf);

    html += `
      <section class="card">
        <div class="section-header">
          <h3 class="section-title">📜 ${sm === 'nepali' ? 'पञ्चाङ्ग विवरण (पाँच अङ्ग)' : 'Five-Limb Drik Panchanga'}</h3>
          <span class="section-sub">At local sunrise</span>
        </div>
        <div class="limb-list">
          <div class="limb-row">
            <span class="limb-label">Tithi · तिथि</span>
            <div class="limb-value-col">
              <div class="limb-primary">${esc(formatBilingual(snap.tithiAtSunrise.name, sm))}</div>
              <div class="limb-secondary">Until ${esc(tithiEnd)}${snap.nextTithi ? ` → ${esc(primaryText(snap.nextTithi.name, sm))}` : ''}</div>
            </div>
          </div>
          <div class="limb-row">
            <span class="limb-label">Vara · वार</span>
            <div class="limb-value-col">
              <div class="limb-primary">${esc(wdText)}</div>
            </div>
          </div>
          <div class="limb-row">
            <span class="limb-label">Nakshatra · नक्षत्र</span>
            <div class="limb-value-col">
              <div class="limb-primary">${esc(formatBilingual(snap.nakshatraAtSunrise.name, sm))}</div>
              <div class="limb-secondary">Until ${esc(nakEnd)}${snap.nextNakshatra ? ` → ${esc(primaryText(snap.nextNakshatra.name, sm))}` : ''}</div>
            </div>
          </div>
          <div class="limb-row">
            <span class="limb-label">Yoga · योग</span>
            <div class="limb-value-col">
              <div class="limb-primary">${esc(formatBilingual(snap.yogaAtSunrise.name, sm))}</div>
              <div class="limb-secondary">Until ${esc(yogaEnd)}</div>
            </div>
          </div>
          <div class="limb-row">
            <span class="limb-label">Karana · करण</span>
            <div class="limb-value-col">
              <div class="limb-primary">${esc(formatBilingual(snap.karanaAtSunrise.name, sm))}</div>
              <div class="limb-secondary">Until ${esc(karEnd)}${snap.nextKarana ? ` → ${esc(primaryText(snap.nextKarana.name, sm))}` : ''}</div>
            </div>
          </div>
        </div>
      </section>
    `;

    // 6. Astronomical & Era Details
    html += `
      <section class="card">
        <div class="section-header">
          <h3 class="section-title">🔭 ${sm === 'nepali' ? 'खगोलीय तथा संवत् विवरण' : 'Astronomical & Era Details'}</h3>
        </div>
        <div class="astro-grid">
          <div class="astro-cell">
            <div class="astro-k">Surya Rashi · सूर्य राशि</div>
            <div class="astro-v">${esc(formatBilingual(snap.suryaRashi, sm))}</div>
          </div>
          <div class="astro-cell">
            <div class="astro-k">Chandra Rashi · चन्द्र राशि</div>
            <div class="astro-v">${esc(formatBilingual(snap.chandraRashi, sm))}</div>
          </div>
          <div class="astro-cell">
            <div class="astro-k">Ayana · अयन</div>
            <div class="astro-v">${esc(formatBilingual(snap.ayana, sm))}</div>
          </div>
          <div class="astro-cell">
            <div class="astro-k">Ritu · ऋतु</div>
            <div class="astro-v">${esc(formatBilingual(snap.ritu, sm))}</div>
          </div>
          <div class="astro-cell">
            <div class="astro-k">Nepal Samvat · नेपाल संवत्</div>
            <div class="astro-v">${esc(formatNum(snap.nepalSamvatYear, sm))} NS</div>
          </div>
          <div class="astro-cell">
            <div class="astro-k">Shaka Samvat · शक संवत्</div>
            <div class="astro-v">${esc(formatNum(snap.shakaSamvatYear, sm))} Śaka</div>
          </div>
          <div class="astro-cell">
            <div class="astro-k">Lahiri Ayanamsa</div>
            <div class="astro-v">${esc(formatDegreesMinutes(snap.ayanamsaDeg))}</div>
          </div>
          <div class="astro-cell">
            <div class="astro-k">Lunar Phase</div>
            <div class="astro-v">${illumPct}% ${waxLabel}</div>
          </div>
        </div>
      </section>
    `;

    return html;
  }

  function hydrateDayDetail(container) {
    container.querySelectorAll('canvas.moon-canvas').forEach(canvas => {
      const illum = parseFloat(canvas.getAttribute('data-illum') || '0.5');
      const wax = canvas.getAttribute('data-waxing') === 'true';
      drawMoonPhaseCanvas(canvas, illum, wax);
    });
    const refreshBtn = container.querySelector('[data-action="refresh-weather"]');
    if (refreshBtn) refreshBtn.addEventListener('click', () => refreshWeather(true));

    container.querySelectorAll('[data-switch-city]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-switch-city');
        const found = getFavorites().find(c => c.id === id);
        if (found) selectCity(found);
      });
    });

    container.querySelectorAll('[data-chog-period]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.choghadyaPeriod = btn.getAttribute('data-chog-period');
        renderTodayPane();
        if (state.activeModal === 'day-detail') {
          openMobileDayDetailModal(state.activeModalDayBs || state.selectedBsDate);
        }
      });
    });

    container.querySelectorAll('[data-shubh-period]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.shubhGuidePeriod = btn.getAttribute('data-shubh-period');
        renderTodayPane();
        if (state.activeModal === 'day-detail') {
          openMobileDayDetailModal(state.activeModalDayBs || state.selectedBsDate);
        }
      });
    });
  }

  // ---------------------------------------------------------------------------
  // Render Left Pane (Today / Selected Date)
  // ---------------------------------------------------------------------------

  function renderTodayPane() {
    const container = document.getElementById('today-container');
    if (!container) return;

    const nowMs = Date.now();
    const todayBs = VikramSamvatCalendar.todayBs(state.activeCity, nowMs);
    const isToday = sameBs(state.selectedBsDate, todayBs);

    const comparison = repo.getMultiCityDay(
      state.selectedBsDate,
      state.activeCity,
      getFavorites(),
      { nowMillis: nowMs, alignAllCitiesToSelectedDate: !isToday }
    );
    const snap = comparison.snapshots.get(state.activeCity.id);

    const navBarHtml = `
      <div class="date-nav-bar">
        <button type="button" class="pill-btn" data-date-step="-1" aria-label="Previous day">◀ Prev</button>
        <div class="date-nav-center">
          <button type="button" class="pill-btn ${isToday ? 'primary' : 'soft'}" data-action="go-today">Today</button>
          <button type="button" class="pill-btn" data-action="open-any-date">📅 Any Date</button>
        </div>
        <button type="button" class="pill-btn" data-date-step="1" aria-label="Next day">Next ▶</button>
      </div>
    `;

    container.innerHTML = navBarHtml + renderDayDetailHtml(snap, comparison, { showLiveStrip: true });

    container.querySelectorAll('[data-date-step]').forEach(btn => {
      btn.addEventListener('click', () => stepSelectedDate(parseInt(btn.getAttribute('data-date-step'), 10)));
    });
    const todayBtn = container.querySelector('[data-action="go-today"]');
    if (todayBtn) todayBtn.addEventListener('click', goToToday);
    const anyBtn = container.querySelector('[data-action="open-any-date"]');
    if (anyBtn) anyBtn.addEventListener('click', openAnyDateModal);

    hydrateDayDetail(container);
  }

  // ---------------------------------------------------------------------------
  // Render Right Pane Tool: Calendar
  // ---------------------------------------------------------------------------

  function renderCalendarTool(container) {
    const sm = prefs.scriptMode;
    const todayBs = VikramSamvatCalendar.todayBs(state.activeCity);
    const cells = repo.getMonthGrid(state.calendarYear, state.calendarMonth, state.activeCity, todayBs);
    const firstDow = cells[0].dayOfWeekZeroSun;
    const firstAd = cells[0].adDate;
    const lastAd = cells[cells.length - 1].adDate;

    const adSpan = firstAd.year === lastAd.year
      ? `${BsCalendarNames.adMonthShort(firstAd.month)} – ${BsCalendarNames.adMonthShort(lastAd.month)} ${firstAd.year}`
      : `${BsCalendarNames.adMonthShort(firstAd.month)} ${firstAd.year} – ${BsCalendarNames.adMonthShort(lastAd.month)} ${lastAd.year}`;

    const monthTitle = sm === 'english'
      ? `${BsCalendarNames.monthEnglish(state.calendarMonth)} ${state.calendarYear} BS`
      : sm === 'nepali'
        ? `${BsCalendarNames.monthNepali(state.calendarMonth)} ${BsCalendarNames.toDevanagariDigits(state.calendarYear)}`
        : `${BsCalendarNames.monthNepali(state.calendarMonth)} ${BsCalendarNames.toDevanagariDigits(state.calendarYear)} · ${BsCalendarNames.monthEnglish(state.calendarMonth)} ${state.calendarYear}`;

    const wdHeaders = sm === 'nepali' ? BsCalendarNames.weekdaysShortNepali : BsCalendarNames.weekdaysShortEnglish;

    let gridHtml = '';
    for (let i = 0; i < firstDow; i++) {
      gridHtml += `<div class="cal-cell empty" aria-hidden="true"></div>`;
    }
    for (let i = 0; i < cells.length; i++) {
      const cell = cells[i];
      const isSelected = sameBs(cell.bsDate, state.selectedBsDate);
      const isSat = cell.dayOfWeekZeroSun === 6;
      const bsNum = formatNum(cell.bsDate.day, sm);
      const tithiStr = primaryText(cell.tithiShort, sm);
      const dots = [];
      if (cell.isMajorFestival) dots.push('<span class="cal-dot major"></span>');
      if (cell.isEkadashi) dots.push('<span class="cal-dot ekadashi"></span>');
      if (cell.isPurnima || cell.isAunsi) dots.push('<span class="cal-dot lunar"></span>');
      if (cell.isSankranti) dots.push('<span class="cal-dot sankranti"></span>');

      gridHtml += `
        <button type="button"
          class="cal-cell ${cell.isToday ? 'today' : ''} ${isSelected ? 'selected' : ''} ${isSat ? 'sat' : ''}"
          data-cal-day="${cell.bsDate.day}"
          title="${esc(BsCalendarNames.formatBsEnglish(cell.bsDate))} (${esc(BsCalendarNames.formatAdMedium(cell.adDate))})">
          <span class="cal-bs-num">${esc(bsNum)}</span>
          <span class="cal-ad-num">${cell.adDate.day}</span>
          <span class="cal-tithi">${esc(tithiStr)}</span>
          <span class="cal-dots">${dots.join('')}</span>
        </button>
      `;
    }

    // Monthly festivals summary beneath the grid
    const monthEvents = [];
    for (let i = 0; i < cells.length; i++) {
      if (cells[i].primaryObservanceName) {
        monthEvents.push(cells[i]);
      }
    }

    container.innerHTML = `
      <section class="card">
        <div class="cal-header-bar">
          <button type="button" class="icon-btn" data-cal-nav="-1" aria-label="Previous month">◀</button>
          <div style="text-align:center;">
            <button type="button" class="cal-month-btn" id="btn-cal-jump">
              <span>${esc(monthTitle)}</span>
              <span aria-hidden="true">▾</span>
            </button>
            <div class="section-sub" style="margin-top:2px;">${esc(adSpan)} · ${esc(cityShortChip(state.activeCity, sm))}</div>
          </div>
          <button type="button" class="icon-btn" data-cal-nav="1" aria-label="Next month">▶</button>
        </div>

        <div style="display:flex;justify-content:center;gap:8px;margin-bottom:10px;">
          <button type="button" class="pill-btn soft" id="btn-cal-today">Jump to Today</button>
          <button type="button" class="pill-btn" id="btn-cal-anydate">📅 Any Date</button>
        </div>

        <div class="cal-weekdays">
          ${wdHeaders.map((w, idx) => `<div class="cal-wd ${idx === 6 ? 'sat' : ''}">${esc(w)}</div>`).join('')}
        </div>

        <div class="cal-grid">${gridHtml}</div>

        <div class="cal-legend">
          <span class="cal-legend-item"><span class="cal-dot major"></span>Major Festival</span>
          <span class="cal-legend-item"><span class="cal-dot ekadashi"></span>Ekadashi</span>
          <span class="cal-legend-item"><span class="cal-dot lunar"></span>Purnima / Aunsi</span>
          <span class="cal-legend-item"><span class="cal-dot sankranti"></span>Sankranti</span>
        </div>
      </section>

      <section class="card">
        <div class="section-header">
          <h3 class="section-title">🪔 ${sm === 'nepali' ? 'यस महिनाका मुख्य पर्वहरू' : 'Observances This Month'}</h3>
          <span class="badge badge-gold">${monthEvents.length}</span>
        </div>
        <div class="stack" style="gap:6px;">
          ${monthEvents.length === 0
            ? `<div class="section-sub">No major observances recorded.</div>`
            : monthEvents.map(cell => `
              <button type="button" class="city-result-item" data-cal-day="${cell.bsDate.day}">
                <div>
                  <div style="font-weight:700;font-size:0.88rem;">${esc(formatBilingual(cell.primaryObservanceName, sm))}</div>
                  <div class="section-sub">${esc(BsCalendarNames.formatBsEnglish(cell.bsDate))} · ${esc(BsCalendarNames.formatAdMedium(cell.adDate))}</div>
                </div>
                <span class="badge ${cell.isMajorFestival ? 'badge-holiday' : 'badge-info'}">${esc(formatNum(cell.bsDate.day, sm))}</span>
              </button>
            `).join('')}
        </div>
      </section>
    `;

    container.querySelectorAll('[data-cal-nav]').forEach(btn => {
      btn.addEventListener('click', () => stepCalendarMonth(parseInt(btn.getAttribute('data-cal-nav'), 10)));
    });
    const jumpBtn = document.getElementById('btn-cal-jump');
    if (jumpBtn) jumpBtn.addEventListener('click', openMonthJumpModal);
    const todayBtn = document.getElementById('btn-cal-today');
    if (todayBtn) todayBtn.addEventListener('click', goToToday);
    const anyBtn = document.getElementById('btn-cal-anydate');
    if (anyBtn) anyBtn.addEventListener('click', openAnyDateModal);

    container.querySelectorAll('[data-cal-day]').forEach(btn => {
      btn.addEventListener('click', () => {
        const day = parseInt(btn.getAttribute('data-cal-day'), 10);
        const bs = { year: state.calendarYear, month: state.calendarMonth, day };
        setSelectedDate(bs);
        if (window.innerWidth < 1080) {
          openMobileDayDetailModal(bs);
        }
      });
    });
  }



  // ---------------------------------------------------------------------------
  // Render Right Pane Tool: Festivals
  // ---------------------------------------------------------------------------

  function renderFestivalsTool(container) {
    const sm = prefs.scriptMode;
    const favs = getFavorites();
    const visibleCities = favs.some(c => c.id === state.activeCity.id) ? favs : [state.activeCity, ...favs];
    const allEntries = repo.getYearlyFestivals(state.festivalsYear, visibleCities);

    const q = state.festivalQuery.trim().toLowerCase();
    const filtered = allEntries.filter(entry => {
      if (state.festivalCategory !== 'ALL' && entry.observance.category.id !== state.festivalCategory) return false;
      if (q) {
        const hay = `${entry.observance.name.english} ${entry.observance.name.nepali} ${entry.observance.ruleDescription} ${BsCalendarNames.monthEnglish(entry.kathmanduBsDate.month)}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const categories = [
      { id: 'ALL', label: 'All' },
      { id: 'MAJOR_PARVA', label: primaryText(ObservanceCategory.MAJOR_PARVA.label, sm) },
      { id: 'EKADASHI_VRAT', label: primaryText(ObservanceCategory.EKADASHI_VRAT.label, sm) },
      { id: 'PURNIMA_AUNSI', label: primaryText(ObservanceCategory.PURNIMA_AUNSI.label, sm) },
      { id: 'SANKRANTI', label: primaryText(ObservanceCategory.SANKRANTI.label, sm) }
    ];

    container.innerHTML = `
      <section class="card">
        <div class="section-header">
          <div>
            <h3 class="section-title">🪔 ${sm === 'nepali' ? 'चाडपर्व तथा व्रतहरू' : 'Festivals & Observances'}</h3>
            <div class="section-sub">Drik Ganita per-city dates (${filtered.length} shown)</div>
          </div>
          <div style="display:flex;align-items:center;gap:6px;">
            <button type="button" class="icon-btn" id="btn-fest-yr-prev" aria-label="Previous BS year">◀</button>
            <strong style="min-width:68px;text-align:center;">${esc(formatNum(state.festivalsYear, sm))} BS</strong>
            <button type="button" class="icon-btn" id="btn-fest-yr-next" aria-label="Next BS year">▶</button>
          </div>
        </div>

        <div class="stack" style="gap:10px;">
          <input type="search" class="input" id="input-fest-search" placeholder="Search Dashain, Tihar, Ekadashi, Purnima…" value="${esc(state.festivalQuery)}" />
          <div class="chip-group">
            ${categories.map(cat => `
              <button type="button" class="filter-chip ${state.festivalCategory === cat.id ? 'active' : ''}" data-fest-cat="${cat.id}">${esc(cat.label)}</button>
            `).join('')}
          </div>
        </div>
      </section>

      <div class="stack" style="gap:8px;">
        ${filtered.length === 0
          ? `<div class="card section-sub">No matching observances found for ${state.festivalsYear} BS.</div>`
          : filtered.map((entry, idx) => `
            <button type="button" class="festival-card" data-fest-jump="${idx}">
              <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;flex-wrap:wrap;">
                <div>
                  <div class="obs-title">${esc(formatBilingual(entry.observance.name, sm))}</div>
                  <div class="obs-meta">${esc(entry.observance.ruleDescription)}</div>
                </div>
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                  ${entry.observance.isPublicHolidayInNepal ? `<span class="badge badge-holiday">Holiday</span>` : ''}
                  <span class="badge badge-gold">${esc(BsCalendarNames.formatBsEnglish(entry.kathmanduBsDate))}</span>
                </div>
              </div>
              <div class="fest-city-dates">
                ${entry.cityDates.map(cd => {
                  const shift = dayShiftLabel(cd.adDate, entry.kathmanduAdDate);
                  return `<span class="fest-city-pill"><strong>${esc(cityShortChip(cd.city, sm))}:</strong> ${esc(BsCalendarNames.formatAdMedium(cd.adDate))}${shift ? ` (${esc(shift)})` : ''}</span>`;
                }).join('')}
              </div>
            </button>
          `).join('')}
      </div>
    `;

    const prevYr = document.getElementById('btn-fest-yr-prev');
    const nextYr = document.getElementById('btn-fest-yr-next');
    if (prevYr) prevYr.addEventListener('click', () => {
      if (state.festivalsYear > VikramSamvatCalendar.MIN_BS_YEAR) {
        state.festivalsYear--;
        renderToolPane();
      }
    });
    if (nextYr) nextYr.addEventListener('click', () => {
      if (state.festivalsYear < VikramSamvatCalendar.MAX_BS_YEAR) {
        state.festivalsYear++;
        renderToolPane();
      }
    });

    const searchInput = document.getElementById('input-fest-search');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        state.festivalQuery = e.target.value;
        const pos = searchInput.selectionStart;
        renderToolPane();
        const re = document.getElementById('input-fest-search');
        if (re) { re.focus(); re.setSelectionRange(pos, pos); }
      });
    }

    container.querySelectorAll('[data-fest-cat]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.festivalCategory = btn.getAttribute('data-fest-cat');
        renderToolPane();
      });
    });

    container.querySelectorAll('[data-fest-jump]').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.getAttribute('data-fest-jump'), 10);
        const entry = filtered[idx];
        if (!entry) return;
        const activeCd = entry.cityDates.find(cd => cd.city.id === state.activeCity.id);
        const targetBs = activeCd ? activeCd.bsDate : entry.kathmanduBsDate;
        setSelectedDate(targetBs);
        if (window.innerWidth < 1080) {
          switchMobileTab('today');
        }
      });
    });
  }

  // ---------------------------------------------------------------------------
  // Render Right Pane Tool: BS ↔ AD Date Converter
  // ---------------------------------------------------------------------------

  function renderConverterTool(container) {
    const sm = prefs.scriptMode;
    const isBsToAd = state.converterMode === 'bsToAd';

    let resultHtml = '';
    let errorMsg = null;
    let resolvedBs = null;
    let resolvedAd = null;

    if (isBsToAd) {
      const v = VikramSamvatCalendar.validateBsDate(state.converterBs.year, state.converterBs.month, state.converterBs.day);
      if (v.valid) {
        resolvedBs = v.date;
        resolvedAd = VikramSamvatCalendar.bsToAd(resolvedBs);
      } else {
        errorMsg = v.message;
      }
    } else {
      const v = VikramSamvatCalendar.validateAdDate(state.converterAd.year, state.converterAd.month, state.converterAd.day);
      if (v.valid) {
        resolvedAd = v.date;
        resolvedBs = VikramSamvatCalendar.adToBs(resolvedAd);
      } else {
        errorMsg = v.message;
      }
    }

    if (errorMsg) {
      resultHtml = `<div class="error-box">⚠️ ${esc(errorMsg)}</div>`;
    } else if (resolvedBs && resolvedAd) {
      const snap = repo.getPrimaryDaySnapshot(resolvedBs, state.activeCity);
      const todayAd = DrikGanitaEngine.localDateInCity(Date.now(), state.activeCity);
      const diffDays = DrikGanitaEngine.adToJdn(resolvedAd) - DrikGanitaEngine.adToJdn(todayAd);
      const spanText = diffDays === 0 ? 'Today'
        : diffDays > 0 ? `${diffDays} day${diffDays === 1 ? '' : 's'} from today`
          : `${Math.abs(diffDays)} day${Math.abs(diffDays) === 1 ? '' : 's'} ago`;

      resultHtml = `
        <div class="result-box">
          <div style="font-size:0.78rem;font-weight:700;text-transform:uppercase;letter-spacing:0.04em;opacity:0.85;">Converted Date</div>
          <div style="font-family:var(--font-display);font-size:1.35rem;font-weight:700;">
            ${isBsToAd ? esc(BsCalendarNames.formatAdMedium(resolvedAd)) : esc(BsCalendarNames.formatBsNepali(resolvedBs))}
          </div>
          <div style="font-size:0.92rem;font-weight:600;">
            ${isBsToAd ? esc(BsCalendarNames.formatBsNepali(resolvedBs)) + ' · ' + esc(BsCalendarNames.formatBsEnglish(resolvedBs)) : esc(BsCalendarNames.formatBsEnglish(resolvedBs)) + ' · ' + esc(BsCalendarNames.formatAdMedium(resolvedAd))}
          </div>
          <div style="font-size:0.82rem;opacity:0.9;">
            ${esc(BsCalendarNames.weekdayNepali(snap.dayOfWeekZeroSun))} · ${esc(BsCalendarNames.weekdayEnglish(snap.dayOfWeekZeroSun))} · ${esc(spanText)}
          </div>
          <div style="font-size:0.8rem;opacity:0.9;">
            🌙 ${esc(formatBilingual(snap.lunarMonth.name, sm))} · ${esc(formatBilingual(snap.tithiAtSunrise.name, sm))}
          </div>
          <div style="font-size:0.78rem;opacity:0.88;">
            Nepal Samvat ${snap.nepalSamvatYear} · Shaka Samvat ${snap.shakaSamvatYear}
          </div>
          <div style="margin-top:6px;">
            <button type="button" class="pill-btn primary" id="btn-conv-open-day">Open Full Panchanga for This Date →</button>
          </div>
        </div>
      `;
    }

    const maxBsDays = (state.converterBs.year >= 2000 && state.converterBs.year <= 2100 && state.converterBs.month >= 1 && state.converterBs.month <= 12)
      ? VikramSamvatCalendar.daysInMonth(state.converterBs.year, state.converterBs.month)
      : 32;

    container.innerHTML = `
      <section class="card">
        <div class="section-header">
          <div>
            <h3 class="section-title">🔄 ${sm === 'nepali' ? 'मिति रूपान्तरण (BS ↔ AD)' : 'BS ↔ AD Date Converter'}</h3>
            <div class="section-sub">Covers 2000–2100 BS (1943-04-14 to 2044-04-12 AD)</div>
          </div>
        </div>

        <div class="stack" style="gap:12px;">
          <div class="segmented">
            <button type="button" class="seg-btn ${isBsToAd ? 'active' : ''}" data-conv-mode="bsToAd">Vikram Samvat (BS) → AD</button>
            <button type="button" class="seg-btn ${!isBsToAd ? 'active' : ''}" data-conv-mode="adToBs">Gregorian (AD) → BS</button>
          </div>

          ${isBsToAd ? `
            <div class="form-row">
              <div class="field">
                <label for="conv-bs-y">BS Year (2000–2100)</label>
                <input id="conv-bs-y" type="number" class="input" min="2000" max="2100" value="${state.converterBs.year}" />
              </div>
              <div class="field">
                <label for="conv-bs-m">BS Month</label>
                <select id="conv-bs-m" class="select">
                  ${BsCalendarNames.bsMonthsEnglish.map((en, i) => `
                    <option value="${i + 1}" ${state.converterBs.month === i + 1 ? 'selected' : ''}>${i + 1}. ${esc(en)} (${esc(BsCalendarNames.bsMonthsNepali[i])})</option>
                  `).join('')}
                </select>
              </div>
              <div class="field">
                <label for="conv-bs-d">Day (1–${maxBsDays})</label>
                <input id="conv-bs-d" type="number" class="input" min="1" max="${maxBsDays}" value="${state.converterBs.day}" />
              </div>
            </div>
          ` : `
            <div class="form-row">
              <div class="field">
                <label for="conv-ad-y">AD Year (1943–2044)</label>
                <input id="conv-ad-y" type="number" class="input" min="1943" max="2044" value="${state.converterAd.year}" />
              </div>
              <div class="field">
                <label for="conv-ad-m">AD Month</label>
                <select id="conv-ad-m" class="select">
                  ${BsCalendarNames.adMonthsFull.map((m, i) => `
                    <option value="${i + 1}" ${state.converterAd.month === i + 1 ? 'selected' : ''}>${i + 1}. ${esc(m)}</option>
                  `).join('')}
                </select>
              </div>
              <div class="field">
                <label for="conv-ad-d">Day (1–31)</label>
                <input id="conv-ad-d" type="number" class="input" min="1" max="31" value="${state.converterAd.day}" />
              </div>
            </div>
          `}

          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="pill-btn" id="btn-conv-today">Use Today</button>
            <button type="button" class="pill-btn" id="btn-conv-selected">Use Selected Date</button>
          </div>

          ${resultHtml}
        </div>
      </section>
    `;

    container.querySelectorAll('[data-conv-mode]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.converterMode = btn.getAttribute('data-conv-mode');
        renderToolPane();
      });
    });

    if (isBsToAd) {
      const yEl = document.getElementById('conv-bs-y');
      const mEl = document.getElementById('conv-bs-m');
      const dEl = document.getElementById('conv-bs-d');
      const sync = () => {
        const yVal = parseInt(yEl.value, 10);
        const mVal = parseInt(mEl.value, 10);
        const dVal = parseInt(dEl.value, 10);
        if (!Number.isInteger(yVal) || !Number.isInteger(mVal) || !Number.isInteger(dVal)) return;
        state.converterBs = {
          year: Math.min(2100, Math.max(2000, yVal)),
          month: Math.min(12, Math.max(1, mVal)),
          day: Math.min(32, Math.max(1, dVal))
        };
        renderToolPane();
      };
      yEl.addEventListener('change', sync);
      mEl.addEventListener('change', sync);
      dEl.addEventListener('change', sync);
    } else {
      const yEl = document.getElementById('conv-ad-y');
      const mEl = document.getElementById('conv-ad-m');
      const dEl = document.getElementById('conv-ad-d');
      const sync = () => {
        const yVal = parseInt(yEl.value, 10);
        const mVal = parseInt(mEl.value, 10);
        const dVal = parseInt(dEl.value, 10);
        if (!Number.isInteger(yVal) || !Number.isInteger(mVal) || !Number.isInteger(dVal)) return;
        state.converterAd = {
          year: Math.min(2044, Math.max(1943, yVal)),
          month: Math.min(12, Math.max(1, mVal)),
          day: Math.min(31, Math.max(1, dVal))
        };
        renderToolPane();
      };
      yEl.addEventListener('change', sync);
      mEl.addEventListener('change', sync);
      dEl.addEventListener('change', sync);
    }

    const useTodayBtn = document.getElementById('btn-conv-today');
    if (useTodayBtn) useTodayBtn.addEventListener('click', () => {
      const tb = VikramSamvatCalendar.todayBs(state.activeCity);
      state.converterBs = { ...tb };
      state.converterAd = VikramSamvatCalendar.bsToAd(tb);
      renderToolPane();
    });

    const useSelBtn = document.getElementById('btn-conv-selected');
    if (useSelBtn) useSelBtn.addEventListener('click', () => {
      state.converterBs = { ...state.selectedBsDate };
      state.converterAd = VikramSamvatCalendar.bsToAd(state.selectedBsDate);
      renderToolPane();
    });

    const openBtn = document.getElementById('btn-conv-open-day');
    if (openBtn && resolvedBs) {
      openBtn.addEventListener('click', () => {
        setSelectedDate(resolvedBs);
        if (window.innerWidth < 1080) switchMobileTab('today');
      });
    }
  }

  // ---------------------------------------------------------------------------
  // Render Right Pane Dispatcher & Tab Sync
  // ---------------------------------------------------------------------------

  function renderToolPane() {
    const container = document.getElementById('tool-container');
    if (!container) return;

    document.querySelectorAll('.desktop-tab-btn').forEach(btn => {
      const active = btn.getAttribute('data-tool') === state.desktopTool;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });

    if (state.desktopTool === 'calendar') renderCalendarTool(container);
    else if (state.desktopTool === 'festivals') renderFestivalsTool(container);
    else renderConverterTool(container);
  }

  function syncMobilePanes() {
    const left = document.getElementById('pane-left');
    const right = document.getElementById('pane-right');
    if (!left || !right) return;

    const showToday = state.mobileTab === 'today';
    left.classList.toggle('mobile-hidden', !showToday);
    right.classList.toggle('mobile-hidden', showToday);

    document.querySelectorAll('.nav-item').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-mobile-tab') === state.mobileTab);
    });
  }

  function switchTool(toolName) {
    state.desktopTool = toolName;
    if (window.innerWidth < 1080) {
      state.mobileTab = toolName;
      syncMobilePanes();
    }
    renderToolPane();
  }

  function switchMobileTab(tabName) {
    state.mobileTab = tabName;
    if (tabName !== 'today') {
      state.desktopTool = tabName;
      renderToolPane();
    }
    syncMobilePanes();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function renderAll() {
    applyThemeAndPrefs();
    renderCityStrip();
    renderTodayPane();
    renderToolPane();
    syncMobilePanes();
  }

  // ---------------------------------------------------------------------------
  // Navigation & Selection Helpers
  // ---------------------------------------------------------------------------

  function selectCity(city) {
    state.activeCity = city;
    persistPrefs();
    renderAll();
    refreshWeather(false);
  }

  function setSelectedDate(bs) {
    state.selectedBsDate = { ...bs };
    state.calendarYear = bs.year;
    state.calendarMonth = bs.month;
    renderTodayPane();
    renderToolPane();
  }

  function stepSelectedDate(deltaDays) {
    setSelectedDate(VikramSamvatCalendar.addDays(state.selectedBsDate, deltaDays));
  }

  function goToToday() {
    setSelectedDate(VikramSamvatCalendar.todayBs(state.activeCity));
  }

  function stepCalendarMonth(delta) {
    let y = state.calendarYear;
    let m = state.calendarMonth + delta;
    if (m < 1) { m = 12; y--; }
    if (m > 12) { m = 1; y++; }
    if (y < VikramSamvatCalendar.MIN_BS_YEAR || y > VikramSamvatCalendar.MAX_BS_YEAR) return;
    state.calendarYear = y;
    state.calendarMonth = m;
    renderToolPane();
  }

  // ---------------------------------------------------------------------------
  // Modal Engine
  // ---------------------------------------------------------------------------

  const backdrop = document.getElementById('modal-backdrop');
  const modalTitle = document.getElementById('modal-title');
  const modalBody = document.getElementById('modal-body');
  const modalFooter = document.getElementById('modal-footer');

  function openModal(id, title, bodyHtml, footerHtml) {
    state.activeModal = id;
    modalTitle.textContent = title;
    modalBody.innerHTML = bodyHtml;
    modalFooter.innerHTML = footerHtml || '';
    modalFooter.style.display = footerHtml ? 'flex' : 'none';
    backdrop.classList.add('open');
  }

  function closeModal() {
    state.activeModal = null;
    state.activeModalDayBs = null;
    backdrop.classList.remove('open');
  }

  document.getElementById('modal-close-btn').addEventListener('click', closeModal);
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) closeModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && state.activeModal) closeModal();
  });

  // 1. Mobile Calendar Day Detail Modal
  function openMobileDayDetailModal(bs) {
    state.activeModalDayBs = bs;
    const snap = repo.getPrimaryDaySnapshot(bs, state.activeCity);
    openModal(
      'day-detail',
      `${BsCalendarNames.formatBsEnglish(bs)}`,
      renderDayDetailHtml(snap, null, { showLiveStrip: false }),
      `<button type="button" class="pill-btn primary" id="btn-sheet-open-today">View in Today Tab</button>
       <button type="button" class="pill-btn" id="btn-sheet-close">Close</button>`
    );
    hydrateDayDetail(modalBody);
    const openToday = document.getElementById('btn-sheet-open-today');
    if (openToday) openToday.addEventListener('click', () => { closeModal(); switchMobileTab('today'); });
    const closeBtn = document.getElementById('btn-sheet-close');
    if (closeBtn) closeBtn.addEventListener('click', closeModal);
  }

  // 2. Any Date Picker Modal (BS 2000–2100 or AD 1943–2044)
  function openAnyDateModal() {
    const ad = VikramSamvatCalendar.bsToAd(state.selectedBsDate);
    state.modalDateDraft = {
      mode: 'bs',
      bsYear: state.selectedBsDate.year,
      bsMonth: state.selectedBsDate.month,
      bsDay: state.selectedBsDate.day,
      adYear: ad.year,
      adMonth: ad.month,
      adDay: ad.day,
      error: null
    };
    renderAnyDateModal();
  }

  function renderAnyDateModal() {
    const d = state.modalDateDraft;
    const isBs = d.mode === 'bs';
    const maxBs = (d.bsYear >= 2000 && d.bsYear <= 2100 && d.bsMonth >= 1 && d.bsMonth <= 12)
      ? VikramSamvatCalendar.daysInMonth(d.bsYear, d.bsMonth) : 32;

    openModal(
      'any-date',
      'Select Any Date (2000–2100 BS)',
      `
        <div class="segmented">
          <button type="button" class="seg-btn ${isBs ? 'active' : ''}" data-adp-mode="bs">Vikram Samvat (BS)</button>
          <button type="button" class="seg-btn ${!isBs ? 'active' : ''}" data-adp-mode="ad">Gregorian (AD)</button>
        </div>
        ${isBs ? `
          <div class="form-row">
            <div class="field">
              <label>BS Year</label>
              <input id="adp-bs-y" type="number" class="input" min="2000" max="2100" value="${d.bsYear}" />
            </div>
            <div class="field">
              <label>BS Month</label>
              <select id="adp-bs-m" class="select">
                ${BsCalendarNames.bsMonthsEnglish.map((m, i) => `<option value="${i + 1}" ${d.bsMonth === i + 1 ? 'selected' : ''}>${i + 1}. ${esc(m)}</option>`).join('')}
              </select>
            </div>
            <div class="field">
              <label>Day (1–${maxBs})</label>
              <input id="adp-bs-d" type="number" class="input" min="1" max="${maxBs}" value="${d.bsDay}" />
            </div>
          </div>
        ` : `
          <div class="form-row">
            <div class="field">
              <label>AD Year</label>
              <input id="adp-ad-y" type="number" class="input" min="1943" max="2044" value="${d.adYear}" />
            </div>
            <div class="field">
              <label>AD Month</label>
              <select id="adp-ad-m" class="select">
                ${BsCalendarNames.adMonthsFull.map((m, i) => `<option value="${i + 1}" ${d.adMonth === i + 1 ? 'selected' : ''}>${i + 1}. ${esc(m)}</option>`).join('')}
              </select>
            </div>
            <div class="field">
              <label>Day (1–31)</label>
              <input id="adp-ad-d" type="number" class="input" min="1" max="31" value="${d.adDay}" />
            </div>
          </div>
        `}
        ${d.error ? `<div class="error-box">⚠️ ${esc(d.error)}</div>` : ''}
      `,
      `
        <button type="button" class="pill-btn" id="btn-adp-today">Use Today</button>
        <button type="button" class="pill-btn primary" id="btn-adp-apply">Go to Date</button>
      `
    );

    modalBody.querySelectorAll('[data-adp-mode]').forEach(btn => {
      btn.addEventListener('click', () => {
        d.mode = btn.getAttribute('data-adp-mode');
        d.error = null;
        renderAnyDateModal();
      });
    });

    const readInputs = () => {
      if (d.mode === 'bs') {
        d.bsYear = parseInt(document.getElementById('adp-bs-y').value, 10);
        d.bsMonth = parseInt(document.getElementById('adp-bs-m').value, 10);
        d.bsDay = parseInt(document.getElementById('adp-bs-d').value, 10);
      } else {
        d.adYear = parseInt(document.getElementById('adp-ad-y').value, 10);
        d.adMonth = parseInt(document.getElementById('adp-ad-m').value, 10);
        d.adDay = parseInt(document.getElementById('adp-ad-d').value, 10);
      }
    };

    document.getElementById('btn-adp-today').addEventListener('click', () => {
      const tb = VikramSamvatCalendar.todayBs(state.activeCity);
      closeModal();
      setSelectedDate(tb);
    });

    document.getElementById('btn-adp-apply').addEventListener('click', () => {
      readInputs();
      if (d.mode === 'bs') {
        const res = VikramSamvatCalendar.validateBsDate(d.bsYear, d.bsMonth, d.bsDay);
        if (!res.valid) { d.error = res.message; renderAnyDateModal(); return; }
        closeModal();
        setSelectedDate(res.date);
      } else {
        const res = VikramSamvatCalendar.validateAdDate(d.adYear, d.adMonth, d.adDay);
        if (!res.valid) { d.error = res.message; renderAnyDateModal(); return; }
        closeModal();
        setSelectedDate(VikramSamvatCalendar.adToBs(res.date));
      }
    });
  }

  // 3. Calendar Year & Month Jump Modal
  function openMonthJumpModal() {
    state.jumpDraftYear = state.calendarYear;
    renderMonthJumpModal();
  }

  function renderMonthJumpModal() {
    const y = state.jumpDraftYear;
    const decades = [2000, 2040, 2070, 2083, 2100];
    openModal(
      'month-jump',
      'Jump to Month & Year (BS)',
      `
        <div style="display:flex;align-items:center;justify-content:center;gap:10px;">
          <button type="button" class="pill-btn" id="btn-mj-prev">-1 Yr</button>
          <input id="input-mj-year" type="number" class="input" style="max-width:120px;text-align:center;font-weight:700;" min="2000" max="2100" value="${y}" />
          <button type="button" class="pill-btn" id="btn-mj-next">+1 Yr</button>
        </div>
        <div class="chip-group" style="justify-content:center;">
          ${decades.map(dy => `<button type="button" class="filter-chip ${y === dy ? 'active' : ''}" data-mj-decade="${dy}">${dy} BS</button>`).join('')}
        </div>
        <div class="month-jump-grid">
          ${BsCalendarNames.bsMonthsEnglish.map((en, i) => `
            <button type="button" class="month-jump-btn ${y === state.calendarYear && state.calendarMonth === i + 1 ? 'active' : ''}" data-mj-month="${i + 1}">
              <span>${esc(BsCalendarNames.bsMonthsNepali[i])}</span>
              <span style="font-size:0.72rem;opacity:0.85;">${esc(en)}</span>
            </button>
          `).join('')}
        </div>
      `,
      `<button type="button" class="pill-btn" id="btn-mj-close">Close</button>`
    );

    document.getElementById('btn-mj-prev').addEventListener('click', () => {
      if (state.jumpDraftYear > 2000) { state.jumpDraftYear--; renderMonthJumpModal(); }
    });
    document.getElementById('btn-mj-next').addEventListener('click', () => {
      if (state.jumpDraftYear < 2100) { state.jumpDraftYear++; renderMonthJumpModal(); }
    });
    document.getElementById('input-mj-year').addEventListener('change', (e) => {
      const val = parseInt(e.target.value, 10);
      if (val >= 2000 && val <= 2100) { state.jumpDraftYear = val; renderMonthJumpModal(); }
    });
    modalBody.querySelectorAll('[data-mj-decade]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.jumpDraftYear = parseInt(btn.getAttribute('data-mj-decade'), 10);
        renderMonthJumpModal();
      });
    });
    modalBody.querySelectorAll('[data-mj-month]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.calendarYear = state.jumpDraftYear;
        state.calendarMonth = parseInt(btn.getAttribute('data-mj-month'), 10);
        closeModal();
        renderToolPane();
      });
    });
    document.getElementById('btn-mj-close').addEventListener('click', closeModal);
  }

  // 4. World City Picker Modal (Search + Custom Coordinates + Default Slot Editor)
  let citySearchTimer = null;

  function openCityPickerModal(target) {
    state.cityPickerTarget = target || 'ACTIVE_OR_CUSTOM';
    state.cityPickerTab = 'search';
    state.citySearchQuery = '';
    state.citySearchResults = Cities.WorldCityCatalog.searchOffline('', 25);
    renderCityPickerModal();
  }

  function applyPickedCity(city, alsoPinCustom) {
    if (state.cityPickerTarget === 'DEFAULT_SLOT_2') {
      if (city.id !== Cities.KATHMANDU.id) {
        prefs.defaultSlot2 = { ...city, isDefault: true };
        prefs.customCities = prefs.customCities.filter(c => c.id !== city.id);
        if (prefs.defaultSlot3.id === city.id) prefs.defaultSlot3 = { ...Cities.MELBOURNE, isDefault: true };
        persistPrefs();
        closeModal();
        renderAll();
        openSettingsModal();
      }
      return;
    }
    if (state.cityPickerTarget === 'DEFAULT_SLOT_3') {
      if (city.id !== Cities.KATHMANDU.id && city.id !== prefs.defaultSlot2.id) {
        prefs.defaultSlot3 = { ...city, isDefault: true };
        prefs.customCities = prefs.customCities.filter(c => c.id !== city.id);
        persistPrefs();
        closeModal();
        renderAll();
        openSettingsModal();
      }
      return;
    }
    if (alsoPinCustom) {
      const defaults = [Cities.KATHMANDU.id, prefs.defaultSlot2.id, prefs.defaultSlot3.id];
      if (!defaults.includes(city.id) && !prefs.customCities.some(c => c.id === city.id)) {
        if (prefs.customCities.length < Cities.MAX_CUSTOM_FAVORITES) {
          prefs.customCities = [...prefs.customCities, { ...city, isDefault: false }];
        }
      }
    }
    closeModal();
    selectCity(city);
  }

  function renderCityPickerModal() {
    const isSlotEdit = state.cityPickerTarget !== 'ACTIVE_OR_CUSTOM';
    const title = state.cityPickerTarget === 'DEFAULT_SLOT_2'
      ? 'Replace Default City 2'
      : state.cityPickerTarget === 'DEFAULT_SLOT_3'
        ? 'Replace Default City 3'
        : 'World City & Coordinates';
    const favs = getFavorites();
    const customCount = prefs.customCities.length;
    const isSearch = state.cityPickerTab === 'search';

    const tzList = Cities.WorldCityCatalog.getStandardTimeZoneIds();
    const tzQ = (state.coordDraft.tzFilter || '').trim().toLowerCase();
    const filteredTzs = tzQ ? tzList.filter(t => t.toLowerCase().includes(tzQ)).slice(0, 40) : tzList.slice(0, 40);

    openModal(
      'city-picker',
      title,
      `
        ${!isSlotEdit ? `
          <div>
            <div class="section-sub" style="margin-bottom:6px;">Saved Favorites (${favs.length}/8 · ${customCount}/${Cities.MAX_CUSTOM_FAVORITES} custom)</div>
            <div class="chip-group">
              ${favs.map(f => `
                <span class="filter-chip" style="display:inline-flex;align-items:center;gap:6px;">
                  <span data-cp-fav="${esc(f.id)}" style="cursor:pointer;">${esc(f.englishName)}</span>
                  ${!f.isDefault ? `<button type="button" data-cp-remove="${esc(f.id)}" aria-label="Remove ${esc(f.englishName)}" style="font-weight:800;color:var(--sait-red);">✕</button>` : ''}
                </span>
              `).join('')}
            </div>
          </div>
        ` : ''}

        <div class="segmented">
          <button type="button" class="seg-btn ${isSearch ? 'active' : ''}" data-cp-tab="search">🔍 Search City</button>
          <button type="button" class="seg-btn ${!isSearch ? 'active' : ''}" data-cp-tab="coords">🧭 Coordinates</button>
        </div>

        ${isSearch ? `
          <input type="search" class="input" id="input-cp-search" placeholder="Search any city worldwide (offline + online)…" value="${esc(state.citySearchQuery)}" autocomplete="off" />
          <div id="cp-results-panel">
            <div class="section-sub">${state.citySearchLoading ? 'Searching worldwide…' : `${state.citySearchResults.length} cities found`}</div>
            <div class="stack" style="gap:6px;">
              ${state.citySearchResults.map((c, idx) => {
                const isPinned = favs.some(f => f.id === c.id);
                const blocked = isSlotEdit && (c.id === Cities.KATHMANDU.id || (state.cityPickerTarget === 'DEFAULT_SLOT_3' && c.id === prefs.defaultSlot2.id));
                return `
                  <div class="city-result-item">
                    <button type="button" style="flex:1;text-align:left;" data-cp-pick="${idx}" ${blocked ? 'disabled' : ''}>
                      <div style="font-weight:700;font-size:0.9rem;">${esc(c.englishName)}${c.nepaliName && c.nepaliName !== c.englishName ? ` · ${esc(c.nepaliName)}` : ''}</div>
                      <div class="section-sub">${esc(c.regionLabel)} · ${esc(Cities.formatCoordinates(c))}</div>
                    </button>
                    ${!isSlotEdit ? (
                      isPinned
                        ? `<span class="badge badge-auspicious">Saved</span>`
                        : customCount < Cities.MAX_CUSTOM_FAVORITES
                          ? `<button type="button" class="pill-btn soft" data-cp-pin="${idx}">+ Save</button>`
                          : ''
                    ) : ''}
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        ` : `
          <div class="stack" style="gap:10px;">
            <div class="field">
              <label>Location Name (Optional)</label>
              <input id="coord-name" type="text" class="input" placeholder="e.g. Namche Base Camp" value="${esc(state.coordDraft.name)}" />
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
              <div class="field">
                <label>Latitude (-90 to +90)</label>
                <input id="coord-lat" type="number" step="0.0001" class="input" value="${esc(state.coordDraft.lat)}" />
              </div>
              <div class="field">
                <label>Longitude (-180 to +180)</label>
                <input id="coord-lon" type="number" step="0.0001" class="input" value="${esc(state.coordDraft.lon)}" />
              </div>
            </div>
            <div class="toggle-row">
              <div>
                <div style="font-weight:700;font-size:0.86rem;">Auto-detect IANA Timezone</div>
                <div class="section-sub">${esc(state.coordDraft.tz)} (${esc(Cities.WorldCityCatalog.formatUtcOffsetLabel(state.coordDraft.tz))})</div>
              </div>
              <label class="switch">
                <input type="checkbox" id="coord-autotz" ${state.coordDraft.autoTz ? 'checked' : ''} />
                <span class="slider"></span>
              </label>
            </div>
            ${!state.coordDraft.autoTz ? `
              <div class="field">
                <label>Search IANA Timezone</label>
                <input id="coord-tz-filter" type="search" class="input" placeholder="Filter e.g. Asia/Kathmandu, America/New_York…" value="${esc(state.coordDraft.tzFilter)}" />
              </div>
              <select id="coord-tz-select" class="select" size="5" style="min-height:130px;">
                ${filteredTzs.map(tz => `<option value="${esc(tz)}" ${state.coordDraft.tz === tz ? 'selected' : ''}>${esc(tz)} (${esc(Cities.WorldCityCatalog.formatUtcOffsetLabel(tz))})</option>`).join('')}
              </select>
            ` : ''}
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="pill-btn primary" id="btn-coord-apply">${isSlotEdit ? 'Set Default City' : 'Use Coordinates'}</button>
              ${!isSlotEdit && customCount < Cities.MAX_CUSTOM_FAVORITES ? `<button type="button" class="pill-btn soft" id="btn-coord-pin">Use & Save Favorite</button>` : ''}
            </div>
          </div>
        `}
      `,
      `<button type="button" class="pill-btn" id="btn-cp-close">Close</button>`
    );

    modalBody.querySelectorAll('[data-cp-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.cityPickerTab = btn.getAttribute('data-cp-tab');
        renderCityPickerModal();
      });
    });

    modalBody.querySelectorAll('[data-cp-fav]').forEach(el => {
      el.addEventListener('click', () => {
        const id = el.getAttribute('data-cp-fav');
        const found = favs.find(c => c.id === id);
        if (found) { closeModal(); selectCity(found); }
      });
    });

    modalBody.querySelectorAll('[data-cp-remove]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-cp-remove');
        prefs.customCities = prefs.customCities.filter(c => c.id !== id);
        if (state.activeCity.id === id) state.activeCity = Cities.KATHMANDU;
        persistPrefs();
        renderAll();
        renderCityPickerModal();
      });
    });

    if (isSearch) {
      const inp = document.getElementById('input-cp-search');
      const panel = document.getElementById('cp-results-panel');

      const wireResults = () => {
        if (!panel) return;
        panel.querySelectorAll('[data-cp-pick]').forEach(btn => {
          btn.addEventListener('click', () => {
            const c = state.citySearchResults[parseInt(btn.getAttribute('data-cp-pick'), 10)];
            if (c) applyPickedCity(c, false);
          });
        });
        panel.querySelectorAll('[data-cp-pin]').forEach(btn => {
          btn.addEventListener('click', () => {
            const c = state.citySearchResults[parseInt(btn.getAttribute('data-cp-pin'), 10)];
            if (c) applyPickedCity(c, true);
          });
        });
      };

      const renderResultsOnly = () => {
        if (!panel) return;
        panel.innerHTML = `
          <div class="section-sub">${state.citySearchLoading ? 'Searching worldwide…' : `${state.citySearchResults.length} cities found`}</div>
          <div class="stack" style="gap:6px;">
            ${state.citySearchResults.map((c, idx) => {
              const isPinned = favs.some(f => f.id === c.id);
              const blocked = isSlotEdit && (c.id === Cities.KATHMANDU.id || (state.cityPickerTarget === 'DEFAULT_SLOT_3' && c.id === prefs.defaultSlot2.id));
              return `
                <div class="city-result-item">
                  <button type="button" style="flex:1;text-align:left;" data-cp-pick="${idx}" ${blocked ? 'disabled' : ''}>
                    <div style="font-weight:700;font-size:0.9rem;">${esc(c.englishName)}${c.nepaliName && c.nepaliName !== c.englishName ? ` · ${esc(c.nepaliName)}` : ''}</div>
                    <div class="section-sub">${esc(c.regionLabel)} · ${esc(Cities.formatCoordinates(c))}</div>
                  </button>
                  ${!isSlotEdit ? (
                    isPinned
                      ? `<span class="badge badge-auspicious">Saved</span>`
                      : customCount < Cities.MAX_CUSTOM_FAVORITES
                        ? `<button type="button" class="pill-btn soft" data-cp-pin="${idx}">+ Save</button>`
                        : ''
                  ) : ''}
                </div>
              `;
            }).join('')}
          </div>
        `;
        wireResults();
      };

      if (inp) {
        inp.addEventListener('input', () => {
          state.citySearchQuery = inp.value;
          state.citySearchResults = Cities.WorldCityCatalog.searchOffline(inp.value, 25);
          clearTimeout(citySearchTimer);
          const qNow = inp.value;
          if (qNow.trim().length >= 2) {
            state.citySearchLoading = true;
            renderResultsOnly();
            citySearchTimer = setTimeout(async () => {
              const res = await Cities.WorldCitySearchService.searchByName(qNow);
              if (state.activeModal === 'city-picker' && state.citySearchQuery === qNow) {
                state.citySearchResults = res;
                state.citySearchLoading = false;
                renderResultsOnly();
              }
            }, 260);
          } else {
            state.citySearchLoading = false;
            renderResultsOnly();
          }
        });
      }
      wireResults();
    } else {
      const nameEl = document.getElementById('coord-name');
      const latEl = document.getElementById('coord-lat');
      const lonEl = document.getElementById('coord-lon');
      const autoEl = document.getElementById('coord-autotz');

      const inferIfAuto = () => {
        state.coordDraft.name = nameEl.value;
        state.coordDraft.lat = latEl.value;
        state.coordDraft.lon = lonEl.value;
        const lat = parseFloat(latEl.value);
        const lon = parseFloat(lonEl.value);
        if (state.coordDraft.autoTz && Number.isFinite(lat) && Number.isFinite(lon)) {
          state.coordDraft.tz = Cities.WorldCityCatalog.inferTimeZoneId(lat, lon);
        }
      };

      latEl.addEventListener('change', () => { inferIfAuto(); renderCityPickerModal(); });
      lonEl.addEventListener('change', () => { inferIfAuto(); renderCityPickerModal(); });
      nameEl.addEventListener('input', () => { state.coordDraft.name = nameEl.value; });
      autoEl.addEventListener('change', () => {
        state.coordDraft.autoTz = autoEl.checked;
        inferIfAuto();
        renderCityPickerModal();
      });

      const tzFilt = document.getElementById('coord-tz-filter');
      const tzSel = document.getElementById('coord-tz-select');
      if (tzFilt && tzSel) {
        tzFilt.addEventListener('input', () => {
          state.coordDraft.tzFilter = tzFilt.value;
          const q = tzFilt.value.trim().toLowerCase();
          const list = q ? tzList.filter(t => t.toLowerCase().includes(q)).slice(0, 40) : tzList.slice(0, 40);
          tzSel.innerHTML = list.map(tz => `<option value="${esc(tz)}" ${state.coordDraft.tz === tz ? 'selected' : ''}>${esc(tz)} (${esc(Cities.WorldCityCatalog.formatUtcOffsetLabel(tz))})</option>`).join('');
        });
      }
      if (tzSel) {
        tzSel.addEventListener('change', () => {
          state.coordDraft.tz = tzSel.value;
        });
      }

      const buildCoordCity = () => {
        inferIfAuto();
        const lat = parseFloat(state.coordDraft.lat);
        const lon = parseFloat(state.coordDraft.lon);
        if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lon) || lon < -180 || lon > 180) {
          alert('Enter valid Latitude (-90 to +90) and Longitude (-180 to +180).');
          return null;
        }
        return Cities.customFromCoordinates(state.coordDraft.name, lat, lon, state.coordDraft.tz);
      };

      document.getElementById('btn-coord-apply').addEventListener('click', () => {
        const c = buildCoordCity();
        if (c) applyPickedCity(c, false);
      });
      const pinBtn = document.getElementById('btn-coord-pin');
      if (pinBtn) pinBtn.addEventListener('click', () => {
        const c = buildCoordCity();
        if (c) applyPickedCity(c, true);
      });
    }

    document.getElementById('btn-cp-close').addEventListener('click', closeModal);
  }

  // 5. Settings Modal (Full Parity)
  function openSettingsModal() {
    const themes = [
      { id: 'heritage', name: 'Temple Parchment', ne: 'मन्दिर पाण्डुलिपि', color: '#B71C1C' },
      { id: 'himalayan', name: 'Himalayan Indigo', ne: 'हिमाली नील', color: '#1E3A8A' },
      { id: 'saffron', name: 'Saffron Marigold', ne: 'केसरी सन्ध्या', color: '#C25900' },
      { id: 'forest', name: 'Lumbini Jade', ne: 'लुम्बिनी हरित', color: '#15654B' }
    ];
    const scales = [
      { id: 'small', label: 'Compact (90%)' },
      { id: 'medium', label: 'Standard (100%)' },
      { id: 'large', label: 'Large (115%)' },
      { id: 'xl', label: 'XL (130%)' }
    ];

    openModal(
      'settings',
      'Settings & Appearance',
      `
        <div>
          <div class="section-sub" style="margin-bottom:6px;font-weight:700;">Font Size</div>
          <div class="segmented">
            ${scales.map(s => `<button type="button" class="seg-btn ${prefs.fontScale === s.id ? 'active' : ''}" data-set-scale="${s.id}">${s.label.split(' ')[0]}</button>`).join('')}
          </div>
        </div>

        <div>
          <div class="section-sub" style="margin-bottom:6px;font-weight:700;">Color Theme</div>
          <div class="theme-grid">
            ${themes.map(t => `
              <button type="button" class="theme-swatch-btn ${prefs.themeStyle === t.id ? 'active' : ''}" data-set-theme="${t.id}">
                <span class="swatch-dot" style="background:${t.color};"></span>
                <span>
                  <div style="font-weight:700;font-size:0.84rem;">${t.name}</div>
                  <div class="section-sub">${t.ne}</div>
                </span>
              </button>
            `).join('')}
          </div>
        </div>

        <div>
          <div class="section-sub" style="margin-bottom:6px;font-weight:700;">Appearance Mode</div>
          <div class="segmented">
            <button type="button" class="seg-btn ${prefs.darkMode === 'system' ? 'active' : ''}" data-set-dark="system">System</button>
            <button type="button" class="seg-btn ${prefs.darkMode === 'light' ? 'active' : ''}" data-set-dark="light">Light</button>
            <button type="button" class="seg-btn ${prefs.darkMode === 'dark' ? 'active' : ''}" data-set-dark="dark">Dark</button>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
          <div>
            <div class="section-sub" style="margin-bottom:6px;font-weight:700;">Script Display</div>
            <div class="segmented">
              <button type="button" class="seg-btn ${prefs.scriptMode === 'bilingual' ? 'active' : ''}" data-set-script="bilingual">En/ने</button>
              <button type="button" class="seg-btn ${prefs.scriptMode === 'nepali' ? 'active' : ''}" data-set-script="nepali">नेपाली</button>
              <button type="button" class="seg-btn ${prefs.scriptMode === 'english' ? 'active' : ''}" data-set-script="english">EN</button>
            </div>
          </div>
          <div>
            <div class="section-sub" style="margin-bottom:6px;font-weight:700;">Clock & Temp</div>
            <div style="display:flex;gap:6px;">
              <button type="button" class="pill-btn ${prefs.clockFormat === '12h' ? 'primary' : ''}" style="flex:1;" data-set-clock="12h">12h</button>
              <button type="button" class="pill-btn ${prefs.clockFormat === '24h' ? 'primary' : ''}" style="flex:1;" data-set-clock="24h">24h</button>
              <button type="button" class="pill-btn ${prefs.temperatureUnit === 'c' ? 'primary' : ''}" data-set-unit="c">°C</button>
              <button type="button" class="pill-btn ${prefs.temperatureUnit === 'f' ? 'primary' : ''}" data-set-unit="f">°F</button>
            </div>
          </div>
        </div>

        <div class="divider"></div>

        <div>
          <div class="section-sub" style="margin-bottom:8px;font-weight:700;">Default Favorite Cities</div>
          <div class="stack" style="gap:6px;">
            <div class="toggle-row">
              <span><strong>1. Kathmandu</strong> (Locked Reference)</span>
              <span class="badge badge-gold">🔒 Default</span>
            </div>
            <div class="toggle-row">
              <span><strong>2. ${esc(prefs.defaultSlot2.englishName)}</strong></span>
              <button type="button" class="pill-btn soft" id="btn-edit-slot2">Change</button>
            </div>
            <div class="toggle-row">
              <span><strong>3. ${esc(prefs.defaultSlot3.englishName)}</strong></span>
              <button type="button" class="pill-btn soft" id="btn-edit-slot3">Change</button>
            </div>
          </div>
          <div style="margin-top:8px;">
            <button type="button" class="pill-btn" id="btn-restore-defaults">↺ Restore Honolulu & Melbourne</button>
          </div>
        </div>

        <div class="divider"></div>

        <div>
          <div class="section-sub" style="margin-bottom:8px;font-weight:700;">Weather & Data Saver</div>
          <div class="toggle-row">
            <div>
              <div style="font-weight:700;font-size:0.86rem;">Ultra Data Saver (Manual Only)</div>
              <div class="section-sub">${prefs.weatherSyncMode === 'manual' ? 'Only fetches weather when you tap refresh' : 'Smart 30-min cache per city on demand'}</div>
            </div>
            <label class="switch">
              <input type="checkbox" id="toggle-data-saver" ${prefs.weatherSyncMode === 'manual' ? 'checked' : ''} />
              <span class="slider"></span>
            </label>
          </div>
          <div style="margin-top:8px;">
            <button type="button" class="pill-btn" id="btn-clear-weather-cache">🗑️ Clear Weather Cache</button>
          </div>
        </div>

        <div class="divider"></div>

        <div class="card-subtle" style="text-align:center;">
          <div style="font-weight:700;">Pasupati Panchanga</div>
          <div class="section-sub">Drik Ganita Astronomical Calendar · 2000–2100 BS</div>
          <div class="section-sub" style="margin-top:4px;">APP developed by Pradip Pant using aistudio.</div>
        </div>
      `,
      `<button type="button" class="pill-btn primary" id="btn-set-done">Done</button>`
    );

    modalBody.querySelectorAll('[data-set-scale]').forEach(btn => {
      btn.addEventListener('click', () => {
        prefs.fontScale = btn.getAttribute('data-set-scale');
        persistPrefs(); applyThemeAndPrefs(); openSettingsModal();
      });
    });
    modalBody.querySelectorAll('[data-set-theme]').forEach(btn => {
      btn.addEventListener('click', () => {
        prefs.themeStyle = btn.getAttribute('data-set-theme');
        persistPrefs(); applyThemeAndPrefs(); openSettingsModal();
      });
    });
    modalBody.querySelectorAll('[data-set-dark]').forEach(btn => {
      btn.addEventListener('click', () => {
        prefs.darkMode = btn.getAttribute('data-set-dark');
        persistPrefs(); applyThemeAndPrefs(); openSettingsModal();
      });
    });
    modalBody.querySelectorAll('[data-set-script]').forEach(btn => {
      btn.addEventListener('click', () => {
        prefs.scriptMode = btn.getAttribute('data-set-script');
        persistPrefs(); renderAll(); openSettingsModal();
      });
    });
    modalBody.querySelectorAll('[data-set-clock]').forEach(btn => {
      btn.addEventListener('click', () => {
        prefs.clockFormat = btn.getAttribute('data-set-clock');
        persistPrefs(); renderAll(); openSettingsModal();
      });
    });
    modalBody.querySelectorAll('[data-set-unit]').forEach(btn => {
      btn.addEventListener('click', () => {
        prefs.temperatureUnit = btn.getAttribute('data-set-unit');
        persistPrefs(); updateWeatherDisplay(); openSettingsModal();
      });
    });

    document.getElementById('btn-edit-slot2').addEventListener('click', () => openCityPickerModal('DEFAULT_SLOT_2'));
    document.getElementById('btn-edit-slot3').addEventListener('click', () => openCityPickerModal('DEFAULT_SLOT_3'));
    document.getElementById('btn-restore-defaults').addEventListener('click', () => {
      prefs.defaultSlot2 = { ...Cities.HONOLULU, isDefault: true };
      prefs.defaultSlot3 = { ...Cities.MELBOURNE, isDefault: true };
      persistPrefs();
      renderAll();
      openSettingsModal();
    });

    document.getElementById('toggle-data-saver').addEventListener('change', (e) => {
      prefs.weatherSyncMode = e.target.checked ? 'manual' : 'auto_saver';
      persistPrefs();
      openSettingsModal();
    });
    document.getElementById('btn-clear-weather-cache').addEventListener('click', () => {
      weatherRepo.clearCache();
      state.weather = null;
      updateWeatherDisplay();
      const btn = document.getElementById('btn-clear-weather-cache');
      if (btn) btn.textContent = '✓ Weather Cache Cleared';
    });

    document.getElementById('btn-set-done').addEventListener('click', closeModal);
  }

  // ---------------------------------------------------------------------------
  // Global Event Wiring & Live 1-Second Clock
  // ---------------------------------------------------------------------------

  document.getElementById('btn-script-toggle').addEventListener('click', () => {
    const order = ['bilingual', 'nepali', 'english'];
    prefs.scriptMode = order[(order.indexOf(prefs.scriptMode) + 1) % order.length];
    persistPrefs();
    renderAll();
  });

  document.getElementById('btn-clock-toggle').addEventListener('click', () => {
    prefs.clockFormat = prefs.clockFormat === '12h' ? '24h' : '12h';
    persistPrefs();
    renderAll();
  });

  document.getElementById('btn-open-settings').addEventListener('click', openSettingsModal);

  document.querySelectorAll('.desktop-tab-btn').forEach(btn => {
    btn.addEventListener('click', () => switchTool(btn.getAttribute('data-tool')));
  });

  document.querySelectorAll('.nav-item').forEach(btn => {
    btn.addEventListener('click', () => switchMobileTab(btn.getAttribute('data-mobile-tab')));
  });

  window.addEventListener('resize', syncMobilePanes);

  // Live 1-second local clock (pauses when tab is hidden)
  let lastMinuteBucket = Math.floor(Date.now() / 60000);
  setInterval(() => {
    if (document.hidden) return;
    const now = Date.now();
    const clockEl = document.getElementById('hero-live-clock');
    if (clockEl) {
      clockEl.textContent = formatCityTime(now, state.activeCity, prefs.clockFormat, true);
    }
    const minBucket = Math.floor(now / 60000);
    if (minBucket !== lastMinuteBucket) {
      lastMinuteBucket = minBucket;
      renderTodayPane();
    }
  }, 1000);

  // Initial Boot
  renderAll();
  refreshWeather(false);
})();
