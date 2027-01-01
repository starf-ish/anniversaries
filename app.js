(() => {
  "use strict";

  const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];
  const DAY_MS = 86400000;
  const $ = (id) => document.getElementById(id);

  /* ---------- Helpers ---------- */

  const parseISO = (s) => {
    const [y, m, d] = s.split("-").map(Number);
    return { y, m, d };
  };
  // Day number that ignores time zones and DST (calendar dates only).
  const dayNum = (y, m, d) => Math.floor(Date.UTC(y, m - 1, d) / DAY_MS);
  const todayParts = (now = new Date()) => ({ y: now.getFullYear(), m: now.getMonth() + 1, d: now.getDate() });
  const isLeap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;

  const ordinal = (n) => {
    const s = ["th", "st", "nd", "rd"], v = n % 100;
    return n + (s[(v - 20) % 10] || s[v] || s[0]);
  };
  const initials = (name) => name.split(/[\s-]+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  const fmtDate = ({ y, m, d }) => `${d} ${MONTHS[m - 1].slice(0, 3)} ${y}`;
  const escapeHTML = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const ageOn = (born, { y, m, d }) => {
    let age = y - born.y;
    if (m < born.m || (m === born.m && d < born.d)) age--;
    return age;
  };

  /* ---------- Build the events ---------- */

  const leaders = window.LEADERS.map((l) => ({
    ...l,
    bornP: parseISO(l.born),
    diedP: l.died ? parseISO(l.died) : null,
  }));

  const events = leaders.flatMap((l) => {
    const list = [{ leader: l, type: "birth", date: l.bornP }];
    if (l.diedP) list.push({ leader: l, type: "death", date: l.diedP });
    return list;
  });

  // Next time an event lands on the calendar (today counts).
  function nextOccurrence(ev, today) {
    const t = dayNum(today.y, today.m, today.d);
    let y = today.y;
    for (let i = 0; i < 9; i++, y++) {
      // Feb 29 only exists in leap years.
      if (ev.date.m === 2 && ev.date.d === 29 && !isLeap(y)) continue;
      const n = dayNum(y, ev.date.m, ev.date.d);
      if (n >= t) return { y, m: ev.date.m, d: ev.date.d, days: n - t };
    }
    return null;
  }

  function describe(ev, occ) {
    const l = ev.leader;
    const years = occ.y - ev.date.y;
    if (ev.type === "birth") {
      if (!l.diedP) return `${occ.days === 0 ? "Turns" : "Will turn"} ${years} · born ${fmtDate(ev.date)}`;
      return `${ordinal(years)} birth anniversary · born ${fmtDate(ev.date)}`;
    }
    return `${ordinal(years)} death anniversary · died ${fmtDate(ev.date)}`;
  }

  /* ---------- Clock & year ---------- */

  function renderClock() {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    const ss = String(now.getSeconds()).padStart(2, "0");
    $("time").innerHTML = `${hh}:${mm}<span class="sec">${ss}</span>`;
    $("weekday").textContent = now.toLocaleDateString(undefined, { weekday: "long" });
    $("date").textContent = now.toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" });

    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    const off = -now.getTimezoneOffset();
    const sign = off >= 0 ? "+" : "−";
    const offStr = `UTC${sign}${String(Math.floor(Math.abs(off) / 60)).padStart(2, "0")}:${String(Math.abs(off) % 60).padStart(2, "0")}`;
    $("tz").textContent = `${tz.replace(/_/g, " ")} · ${offStr}`;
  }

  function renderYear() {
    const t = todayParts();
    const start = dayNum(t.y, 1, 1);
    const total = isLeap(t.y) ? 366 : 365;
    const doy = dayNum(t.y, t.m, t.d) - start + 1;

    // ISO week number
    const date = new Date(Date.UTC(t.y, t.m - 1, t.d));
    const dayOfWeek = date.getUTCDay() || 7;
    date.setUTCDate(date.getUTCDate() + 4 - dayOfWeek);
    const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
    const week = Math.ceil(((date - yearStart) / DAY_MS + 1) / 7);

    $("dayOfYear").textContent = doy;
    $("weekNo").textContent = week;
    $("daysLeft").textContent = total - doy;
    const pct = (doy / total) * 100;
    $("yearProgress").style.width = pct.toFixed(1) + "%";
    $("yearPct").textContent = `${pct.toFixed(1)}% of ${t.y} complete`;
  }

  /* ---------- Spotlight (today / next) ---------- */

  let nextTarget = null; // Date at local midnight of the next event

  function renderSpotlight(sorted) {
    const el = $("spotlight");
    const todays = sorted.filter((x) => x.occ.days === 0);

    const itemHTML = ({ ev, occ }) => `
      <div class="spotlight-item">
        <div class="avatar lg ${ev.leader.diedP ? "deceased" : ""}">${initials(ev.leader.name)}</div>
        <div>
          <div class="who">${escapeHTML(ev.leader.name)} <span class="tag ${ev.type}">${ev.type === "birth" ? "Birthday" : "Deathday"}</span></div>
          <div class="muted">${escapeHTML(describe(ev, occ))}</div>
        </div>
      </div>`;

    if (todays.length) {
      nextTarget = null;
      el.classList.add("is-today");
      el.innerHTML = `
        <div>
          <p class="eyebrow">Today</p>
          <h2>${todays.length > 1 ? "Today marks several anniversaries" : todays[0].ev.type === "birth" ? "It's a birthday today" : "It's a deathday today"}</h2>
          <div class="spotlight-list">${todays.map(itemHTML).join("")}</div>
        </div>
        <div class="today-badge" aria-hidden="true">${todays.some((x) => x.ev.type === "birth") ? "🎂" : "🕯️"}</div>`;
      return;
    }

    el.classList.remove("is-today");
    const first = sorted[0];
    const sameDay = sorted.filter((x) => x.occ.days === first.occ.days);
    nextTarget = new Date(first.occ.y, first.occ.m - 1, first.occ.d);
    const when = `${first.occ.d} ${MONTHS[first.occ.m - 1]}`;

    el.innerHTML = `
      <div>
        <p class="eyebrow">Next up · ${when} · in ${first.occ.days} day${first.occ.days === 1 ? "" : "s"}</p>
        <h2>No anniversaries today</h2>
        <div class="spotlight-list">${sameDay.map(itemHTML).join("")}</div>
      </div>
      <div class="countdown" id="countdown" aria-label="Countdown">
        <div><b id="cdD">0</b><span>Days</span></div>
        <div><b id="cdH">0</b><span>Hrs</span></div>
        <div><b id="cdM">0</b><span>Min</span></div>
        <div><b id="cdS">0</b><span>Sec</span></div>
      </div>`;
    tickCountdown();
  }

  function tickCountdown() {
    if (!nextTarget || !$("cdD")) return;
    let diff = Math.max(0, nextTarget - new Date());
    const d = Math.floor(diff / DAY_MS); diff -= d * DAY_MS;
    const h = Math.floor(diff / 3600000); diff -= h * 3600000;
    const m = Math.floor(diff / 60000); diff -= m * 60000;
    const s = Math.floor(diff / 1000);
    $("cdD").textContent = d;
    $("cdH").textContent = String(h).padStart(2, "0");
    $("cdM").textContent = String(m).padStart(2, "0");
    $("cdS").textContent = String(s).padStart(2, "0");
  }

  /* ---------- Timeline ---------- */

  function renderTimeline(sorted) {
    $("timeline").innerHTML = sorted.map(({ ev, occ }) => `
      <li class="${occ.days === 0 ? "today" : ""}">
        <div class="tl-date"><div class="m">${MONTHS[occ.m - 1].slice(0, 3)}</div><div class="d">${occ.d}</div></div>
        <div class="avatar ${ev.leader.diedP ? "deceased" : ""}">${initials(ev.leader.name)}</div>
        <div class="tl-main">
          <div class="who">${escapeHTML(ev.leader.name)}</div>
          <div class="what">${escapeHTML(describe(ev, occ))}</div>
        </div>
        <div class="tl-right">
          <span class="tag ${ev.type}">${ev.type === "birth" ? "Birthday" : "Deathday"}</span>
          <span class="in">${occ.days === 0 ? "Today" : occ.days === 1 ? "Tomorrow" : `in ${occ.days} days`}</span>
        </div>
      </li>`).join("");
  }

  /* ---------- Leaders grid ---------- */

  let filter = "all";

  function renderLeaders() {
    const t = todayParts();
    const list = leaders.filter((l) => filter === "all" || (filter === "living" ? !l.diedP : !!l.diedP));
    $("leaders").innerHTML = list.map((l) => {
      const ageText = l.diedP
        ? `Died aged ${ageOn(l.bornP, l.diedP)}`
        : `Age ${ageOn(l.bornP, t)}`;
      return `
      <article class="card leader">
        <div class="leader-head">
          <div class="avatar lg ${l.diedP ? "deceased" : ""}">${initials(l.name)}</div>
          <div>
            <h3>${escapeHTML(l.name)}</h3>
            <div class="native">${escapeHTML(l.native)}</div>
          </div>
          <span class="status ${l.diedP ? "dead" : "alive"}">${l.diedP ? "Deceased" : "● Living"}</span>
        </div>
        <p class="role">${escapeHTML(l.title)} <span class="muted">· ${escapeHTML(l.country)}</span></p>
        <dl class="facts">
          <div><dt>Born</dt><dd>${fmtDate(l.bornP)}</dd></div>
          <div><dt>${l.diedP ? "Died" : "Age"}</dt><dd>${l.diedP ? fmtDate(l.diedP) : ageText}</dd></div>
        </dl>
        ${l.diedP ? `<p class="muted small" style="margin:0">${ageText}</p>` : ""}
        ${l.note ? `<p class="note">${escapeHTML(l.note)}</p>` : ""}
      </article>`;
    }).join("");
  }

  document.querySelectorAll(".chip").forEach((btn) =>
    btn.addEventListener("click", () => {
      document.querySelectorAll(".chip").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      filter = btn.dataset.filter;
      renderLeaders();
    })
  );

  /* ---------- Date-dependent rendering ---------- */

  let lastDay = null;
  function renderDaily() {
    const t = todayParts();
    const key = `${t.y}-${t.m}-${t.d}`;
    if (key === lastDay) return;
    lastDay = key;

    const sorted = events
      .map((ev) => ({ ev, occ: nextOccurrence(ev, t) }))
      .filter((x) => x.occ)
      .sort((a, b) => a.occ.days - b.occ.days || a.ev.leader.name.localeCompare(b.ev.leader.name));

    renderYear();
    renderSpotlight(sorted);
    renderTimeline(sorted);
    renderLeaders();
  }

  /* ---------- Weather ---------- */

  const WMO = {
    0: ["Clear sky", "☀️", "🌙"], 1: ["Mainly clear", "🌤️", "🌙"], 2: ["Partly cloudy", "⛅", "☁️"], 3: ["Overcast", "☁️", "☁️"],
    45: ["Fog", "🌫️"], 48: ["Rime fog", "🌫️"],
    51: ["Light drizzle", "🌦️"], 53: ["Drizzle", "🌦️"], 55: ["Heavy drizzle", "🌧️"],
    56: ["Freezing drizzle", "🌧️"], 57: ["Freezing drizzle", "🌧️"],
    61: ["Light rain", "🌦️"], 63: ["Rain", "🌧️"], 65: ["Heavy rain", "🌧️"],
    66: ["Freezing rain", "🌧️"], 67: ["Freezing rain", "🌧️"],
    71: ["Light snow", "🌨️"], 73: ["Snow", "🌨️"], 75: ["Heavy snow", "❄️"], 77: ["Snow grains", "🌨️"],
    80: ["Rain showers", "🌦️"], 81: ["Rain showers", "🌧️"], 82: ["Violent showers", "⛈️"],
    85: ["Snow showers", "🌨️"], 86: ["Snow showers", "❄️"],
    95: ["Thunderstorm", "⛈️"], 96: ["Thunderstorm, hail", "⛈️"], 99: ["Thunderstorm, hail", "⛈️"],
  };

  async function loadWeather(lat, lon, place) {
    const body = $("weatherBody");
    body.innerHTML = `<p class="muted">Loading weather…</p>`;
    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
        `&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day` +
        `&daily=temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=1`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(res.status);
      const data = await res.json();
      const c = data.current;
      const info = WMO[c.weather_code] || ["—", "🌡️"];
      const icon = !c.is_day && info[2] ? info[2] : info[1];
      body.innerHTML = `
        <div class="weather-main">
          <span class="weather-icon">${icon}</span>
          <span class="weather-temp">${Math.round(c.temperature_2m)}°</span>
          <div>
            <div class="weather-place">${escapeHTML(place || `${(+lat).toFixed(2)}, ${(+lon).toFixed(2)}`)}</div>
            <div class="muted small">${info[0]}</div>
          </div>
        </div>
        <div class="weather-meta muted small">
          <span>H ${Math.round(data.daily.temperature_2m_max[0])}° · L ${Math.round(data.daily.temperature_2m_min[0])}°</span>
          <span>Feels ${Math.round(c.apparent_temperature)}°</span>
          <span>Humidity ${c.relative_humidity_2m}%</span>
          <span>Wind ${Math.round(c.wind_speed_10m)} km/h</span>
        </div>`;
    } catch (e) {
      body.innerHTML = `<p class="muted">Couldn't load the weather. Try another city.</p>`;
      $("cityForm").classList.remove("hidden");
    }
  }

  async function reverseGeocode(lat, lon) {
    try {
      const r = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`);
      const j = await r.json();
      return [j.city || j.locality, j.countryName].filter(Boolean).join(", ");
    } catch { return ""; }
  }

  async function searchCity(name) {
    const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=1&language=en`);
    const j = await r.json();
    if (!j.results || !j.results.length) return null;
    const p = j.results[0];
    return { lat: p.latitude, lon: p.longitude, place: [p.name, p.country].filter(Boolean).join(", ") };
  }

  function initWeather() {
    const saved = JSON.parse(localStorage.getItem("weatherCity") || "null");
    if (saved) return loadWeather(saved.lat, saved.lon, saved.place);

    const askCity = (msg) => {
      $("weatherBody").innerHTML = `<p class="muted">${msg}</p>`;
      $("cityForm").classList.remove("hidden");
    };
    if (!navigator.geolocation) return askCity("Search for a city to see the weather.");
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude: lat, longitude: lon } = pos.coords;
        const place = await reverseGeocode(lat, lon);
        loadWeather(lat.toFixed(3), lon.toFixed(3), place);
      },
      () => askCity("Location is off. Search for a city instead."),
      { timeout: 8000, maximumAge: 600000 }
    );
  }

  $("changeCity").addEventListener("click", () => {
    $("cityForm").classList.toggle("hidden");
    $("cityInput").focus();
  });

  $("cityForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const q = $("cityInput").value.trim();
    if (!q) return;
    $("weatherBody").innerHTML = `<p class="muted">Searching…</p>`;
    try {
      const hit = await searchCity(q);
      if (!hit) { $("weatherBody").innerHTML = `<p class="muted">No city called “${escapeHTML(q)}” found.</p>`; return; }
      localStorage.setItem("weatherCity", JSON.stringify(hit));
      $("cityForm").classList.add("hidden");
      $("cityInput").value = "";
      loadWeather(hit.lat, hit.lon, hit.place);
    } catch {
      $("weatherBody").innerHTML = `<p class="muted">Search failed. Check your connection.</p>`;
    }
  });

  /* ---------- Theme ---------- */

  function applyTheme(t) {
    document.documentElement.dataset.theme = t;
    $("themeToggle").textContent = t === "dark" ? "☀" : "☾";
  }
  const storedTheme = localStorage.getItem("theme");
  applyTheme(storedTheme || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"));
  $("themeToggle").addEventListener("click", () => {
    const t = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    localStorage.setItem("theme", t);
    applyTheme(t);
  });

  /* ---------- Start ---------- */

  function tick() {
    renderClock();
    renderDaily();
    tickCountdown();
  }
  tick();
  setInterval(tick, 1000);
  initWeather();
  setInterval(() => {
    const s = JSON.parse(localStorage.getItem("weatherCity") || "null");
    if (s) loadWeather(s.lat, s.lon, s.place);
  }, 30 * 60 * 1000);
})();
