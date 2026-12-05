"use strict";

/* ==========================================================
   Weatherly: script.js (loaded with "defer" from index.html)

   Main flow
     place (typed city OR saved place) -> forecast API -> render

   New in this version
     - °C/°F and km/h/mph toggle (converted locally, no new request)
     - Manual light/dark theme, remembered
     - Recent searches and last city, saved in localStorage
     - Extra details: pressure, visibility, UV, rain chance, sunrise, sunset
     - Sky background that follows the weather and day/night
     - Clear (x) button in the search box

   Data: Open-Meteo (no API key needed)
   ========================================================== */

/* ---------- STEP 1: Config ---------- */
const GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search";
const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";
const DEFAULT_CITY = "Jhang"; // loaded on the very first visit; change it freely
const MAX_RECENT = 5; // how many recent places to keep

// localStorage keys. The "weatherly:" prefix avoids clashing with other sites
// or apps served from the same address during development.
const KEY_UNITS = "weatherly:units";
const KEY_THEME = "weatherly:theme"; // also read by the tiny script in index.html <head>
const KEY_RECENT = "weatherly:recent";

/* ---------- STEP 2: App state ---------- */
// One place to keep everything that can change while the app runs.
const state = {
  units: "metric", // "metric" (°C, km/h) or "imperial" (°F, mph)
  recent: [], // saved places, newest first
  lastResult: null, // { place, forecast }: the last raw API data, kept so a unit
  //                   change can redraw instantly without a new network request
};

// Used to ignore out-of-date responses (see loadWeather).
let requestCounter = 0;

/* ---------- STEP 3: DOM references ---------- */
const form = document.getElementById("search-form");
const cityInput = document.getElementById("city-input");
const searchBtn = document.getElementById("search-btn");
const clearBtn = document.getElementById("clear-btn");
const loadingEl = document.getElementById("loading");
const errorEl = document.getElementById("error");

const unitButtons = document.querySelectorAll(".unit-btn");
const themeToggleBtn = document.getElementById("theme-toggle");
const themeToggleIcon = document.getElementById("theme-toggle-icon");

const recentEl = document.getElementById("recent");
const recentListEl = document.getElementById("recent-list");
const clearRecentBtn = document.getElementById("clear-recent");

const locationNameEl = document.getElementById("location-name");
const currentDateEl = document.getElementById("current-date");
const currentIconEl = document.getElementById("current-icon");
const currentTempEl = document.getElementById("current-temp");
const currentConditionEl = document.getElementById("current-condition");
const currentFeelsLikeEl = document.getElementById("current-feels-like");
const currentHumidityEl = document.getElementById("current-humidity");
const currentWindEl = document.getElementById("current-wind");
const currentPressureEl = document.getElementById("current-pressure");
const currentVisibilityEl = document.getElementById("current-visibility");
const currentUvEl = document.getElementById("current-uv");
const currentRainChanceEl = document.getElementById("current-rain-chance");
const currentSunriseEl = document.getElementById("current-sunrise");
const currentSunsetEl = document.getElementById("current-sunset");
const forecastListEl = document.getElementById("forecast-list");

/* ---------- STEP 4: Weather code lookup (WMO codes used by Open-Meteo) ---------- */
const WEATHER_CODES = {
  0: { text: "Clear sky", icon: "☀️" },
  1: { text: "Mainly clear", icon: "🌤️" },
  2: { text: "Partly cloudy", icon: "⛅" },
  3: { text: "Overcast", icon: "☁️" },
  45: { text: "Fog", icon: "🌫️" },
  48: { text: "Freezing fog", icon: "🌫️" },
  51: { text: "Light drizzle", icon: "🌦️" },
  53: { text: "Drizzle", icon: "🌦️" },
  55: { text: "Heavy drizzle", icon: "🌧️" },
  56: { text: "Light freezing drizzle", icon: "🌧️" },
  57: { text: "Freezing drizzle", icon: "🌧️" },
  61: { text: "Light rain", icon: "🌧️" },
  63: { text: "Rain", icon: "🌧️" },
  65: { text: "Heavy rain", icon: "🌧️" },
  66: { text: "Light freezing rain", icon: "🌧️" },
  67: { text: "Freezing rain", icon: "🌧️" },
  71: { text: "Light snow", icon: "🌨️" },
  73: { text: "Snow", icon: "🌨️" },
  75: { text: "Heavy snow", icon: "❄️" },
  77: { text: "Snow grains", icon: "❄️" },
  80: { text: "Light showers", icon: "🌦️" },
  81: { text: "Showers", icon: "🌧️" },
  82: { text: "Heavy showers", icon: "🌧️" },
  85: { text: "Light snow showers", icon: "🌨️" },
  86: { text: "Heavy snow showers", icon: "🌨️" },
  95: { text: "Thunderstorm", icon: "⛈️" },
  96: { text: "Thunderstorm with hail", icon: "⛈️" },
  99: { text: "Severe thunderstorm with hail", icon: "⛈️" },
};

function describeWeather(code) {
  return WEATHER_CODES[code] ?? { text: "Unknown conditions", icon: "❓" };
}

// Collapses the many weather codes into six groups. Each group has its own sky
// colors in style.css (rules like body[data-weather="rain"]).
function weatherGroup(code) {
  if (code === 0 || code === 1) return "clear";
  if (code === 2 || code === 3) return "cloudy";
  if (code === 45 || code === 48) return "fog";
  if (code >= 95) return "storm";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "snow";
  return "rain"; // drizzle, rain, freezing rain and showers (51 to 67, 80 to 82)
}

// FEATURE: weather and day/night background.
// JavaScript only flips two attributes on <body>; the colors live in CSS.
function applySkyTheme(code, isDay) {
  document.body.dataset.weather = weatherGroup(code);
  document.body.dataset.time = isDay ? "day" : "night";
}

/* ---------- STEP 5: Storage helpers ---------- */
// localStorage can throw (blocked by privacy settings, storage full), so every
// access is wrapped. If storage fails the app still works; it just forgets.
function readStorage(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* Storage unavailable: ignore. */
  }
}

// Anything read back from storage is untrusted (it can be edited or corrupted),
// so we check its shape before using it.
function isValidPlace(place) {
  return (
    Boolean(place) &&
    typeof place.city === "string" &&
    Number.isFinite(place.latitude) &&
    Number.isFinite(place.longitude)
  );
}

function readRecent() {
  try {
    const parsed = JSON.parse(readStorage(KEY_RECENT) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter(isValidPlace).slice(0, MAX_RECENT) : [];
  } catch {
    return []; // the saved text was not valid JSON
  }
}

/* ---------- STEP 6: Formatting helpers ---------- */
// The API is always asked for its default units: °C, km/h, hPa and meters.
// These helpers convert from those units to whatever the user has chosen.
const MISSING = "–"; // shown when the API has no value for something

function isMissing(value) {
  return value === null || value === undefined || Number.isNaN(value);
}

function formatTemp(celsius, units, { withUnit = true } = {}) {
  if (isMissing(celsius)) return MISSING;
  const imperial = units === "imperial";
  const value = Math.round(imperial ? (celsius * 9) / 5 + 32 : celsius);
  if (!withUnit) return `${value}°`;
  return `${value}${imperial ? "°F" : "°C"}`;
}

function formatWind(kmh, units) {
  if (isMissing(kmh)) return MISSING;
  return units === "imperial" ? `${Math.round(kmh * 0.621371)} mph` : `${Math.round(kmh)} km/h`;
}

function formatPressure(hpa, units) {
  if (isMissing(hpa)) return MISSING;
  return units === "imperial" ? `${(hpa * 0.02953).toFixed(2)} inHg` : `${Math.round(hpa)} hPa`;
}

function formatVisibility(meters, units) {
  if (isMissing(meters)) return MISSING;
  const imperial = units === "imperial";
  const distance = imperial ? meters / 1609.344 : meters / 1000;
  // Show one decimal for short distances, whole numbers once it is 10 or more
  const text = distance >= 10 ? Math.round(distance) : distance.toFixed(1);
  return `${text} ${imperial ? "mi" : "km"}`;
}

function formatPercent(value) {
  return isMissing(value) ? MISSING : `${Math.round(value)}%`;
}

function describeUv(uv) {
  if (isMissing(uv)) return MISSING;
  const level =
    uv < 3 ? "Low" : uv < 6 ? "Moderate" : uv < 8 ? "High" : uv < 11 ? "Very high" : "Extreme";
  return `${uv.toFixed(1)} · ${level}`;
}

// Sunrise and sunset arrive like "2026-12-05T07:02" with no time-zone suffix.
// With timezone=auto they are already the searched city's own clock time, and
// the browser reads them as plain local time, so the digits are shown unchanged.
function formatClock(isoString) {
  if (!isoString) return MISSING;
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return MISSING;
  return date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

// "2026-12-06" alone is parsed as UTC, which can show the wrong day in some
// time zones. Adding a time makes the browser treat it as local time instead.
function parseLocalDate(dateString) {
  return new Date(`${dateString}T00:00`);
}

function placeLabel(place) {
  // Set removes duplicates, e.g. "Islamabad, Islamabad, Pakistan"
  return [...new Set([place.city, place.region, place.country].filter(Boolean))].join(", ");
}

function createEl(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

/* ---------- STEP 7: Loading and error helpers ---------- */
function setLoading(isLoading) {
  loadingEl.hidden = !isLoading;
  searchBtn.disabled = isLoading;
}

function showError(message) {
  errorEl.textContent = message;
  errorEl.hidden = false;
}

function clearError() {
  errorEl.textContent = "";
  errorEl.hidden = true;
}

function getErrorMessage(error) {
  // fetch() rejects with a TypeError when the network request itself fails
  if (error instanceof TypeError) {
    return "Couldn't reach the weather service. Check your internet connection and try again.";
  }
  return error.message || "Something went wrong. Please try again.";
}

/* ---------- STEP 8: API calls (no DOM code in here) ---------- */
async function fetchJson(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`The weather service returned an error (${response.status}).`);
  }
  return response.json();
}

async function geocodeCity(name) {
  // URLSearchParams takes care of encoding spaces and special characters
  const params = new URLSearchParams({ name, count: 1, language: "en", format: "json" });
  const data = await fetchJson(`${GEOCODING_URL}?${params}`);

  // When nothing matches, the response has no "results" property at all
  if (!data.results || data.results.length === 0) {
    throw new Error(`No city found for "${name}". Check the spelling and try again.`);
  }

  const { name: city, admin1: region, country, latitude, longitude } = data.results[0];
  return { city, region, country, latitude, longitude };
}

async function getForecast(latitude, longitude) {
  const params = new URLSearchParams({
    latitude,
    longitude,
    // "current" = right now. is_day tells us day or night for the sky theme.
    current:
      "temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code,is_day,pressure_msl",
    // "hourly" is only used for visibility; we pick the current hour from it later.
    hourly: "visibility",
    // "daily" gives the forecast list plus today's sunrise, sunset, UV and rain chance.
    daily:
      "weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max,precipitation_probability_max",
    timezone: "auto", // times come back in the searched city's own time zone
    forecast_days: 7,
  });
  return fetchJson(`${FORECAST_URL}?${params}`);
}

/* ---------- STEP 9: Rendering (DOM code only, no fetching) ---------- */
function renderCurrent(place, forecast, units) {
  const { current, daily } = forecast;
  const { text, icon } = describeWeather(current.weather_code);

  locationNameEl.textContent = placeLabel(place);
  currentDateEl.textContent = parseLocalDate(current.time.slice(0, 10)).toLocaleDateString(
    undefined,
    { weekday: "long", day: "numeric", month: "long" }
  );

  currentIconEl.textContent = icon;
  currentTempEl.textContent = formatTemp(current.temperature_2m, units);
  currentConditionEl.textContent = text;
  currentFeelsLikeEl.textContent = formatTemp(current.apparent_temperature, units);
  currentHumidityEl.textContent = formatPercent(current.relative_humidity_2m);
  currentWindEl.textContent = formatWind(current.wind_speed_10m, units);
  currentPressureEl.textContent = formatPressure(current.pressure_msl, units);

  // Visibility only comes as an hourly list. current.time looks like
  // "2026-12-05T14:30", so cut it to the hour and find the matching entry.
  const hourKey = `${current.time.slice(0, 13)}:00`;
  const hourIndex = (forecast.hourly?.time ?? []).indexOf(hourKey);
  const visibility = hourIndex >= 0 ? forecast.hourly.visibility?.[hourIndex] : null;
  currentVisibilityEl.textContent = formatVisibility(visibility, units);

  // Index 0 in every daily list is today
  currentUvEl.textContent = describeUv(daily.uv_index_max?.[0]);
  currentRainChanceEl.textContent = formatPercent(daily.precipitation_probability_max?.[0]);
  currentSunriseEl.textContent = formatClock(daily.sunrise?.[0]);
  currentSunsetEl.textContent = formatClock(daily.sunset?.[0]);
}

function renderForecast(forecast, units) {
  const { daily } = forecast;
  forecastListEl.replaceChildren(); // remove the sample items or the previous search

  daily.time.forEach((date, i) => {
    const { text, icon } = describeWeather(daily.weather_code[i]);

    const li = createEl("li", "forecast-day");

    const time = createEl("time");
    time.dateTime = date;
    time.textContent =
      i === 0 ? "Today" : parseLocalDate(date).toLocaleDateString(undefined, { weekday: "short" });

    const iconEl = createEl("span", "icon", icon);
    iconEl.setAttribute("aria-hidden", "true");

    const condition = createEl("p", "forecast-condition", text);

    const temps = createEl("p", "forecast-temps");
    const max = createEl("span", "temp-max", formatTemp(daily.temperature_2m_max[i], units, { withUnit: false }));
    max.title = "High";
    const min = createEl("span", "temp-min", formatTemp(daily.temperature_2m_min[i], units, { withUnit: false }));
    min.title = "Low";
    temps.append(max, min);

    li.append(time, iconEl, condition, temps);
    forecastListEl.append(li);
  });
}

// Draws everything from one stored result. Because it needs no network, it can
// be called again instantly when the user changes units.
function renderAll({ place, forecast }) {
  renderCurrent(place, forecast, state.units);
  renderForecast(forecast, state.units);
  applySkyTheme(forecast.current.weather_code, forecast.current.is_day !== 0);
}

/* ---------- STEP 10: Features ---------- */

/* FEATURE: unit toggle */
function updateUnitButtons() {
  unitButtons.forEach((button) => {
    // aria-pressed drives both the screen reader state and the CSS highlight
    button.setAttribute("aria-pressed", String(button.dataset.units === state.units));
  });
}

function setUnits(units) {
  state.units = units;
  writeStorage(KEY_UNITS, units);
  updateUnitButtons();
  if (state.lastResult) renderAll(state.lastResult); // no new request needed
}

/* FEATURE: manual light/dark theme */
const systemDarkQuery = window.matchMedia("(prefers-color-scheme: dark)");

// The theme actually in effect: the manual choice if there is one, otherwise the system's
function getEffectiveTheme() {
  const manual = document.documentElement.dataset.theme;
  if (manual === "light" || manual === "dark") return manual;
  return systemDarkQuery.matches ? "dark" : "light";
}

function updateThemeButton() {
  const theme = getEffectiveTheme();
  const next = theme === "dark" ? "light" : "dark";
  themeToggleBtn.setAttribute("aria-label", `Switch to ${next} theme`);
  themeToggleIcon.textContent = theme === "dark" ? "☀️" : "🌙"; // icon of the theme you would switch to
}

function toggleTheme() {
  const next = getEffectiveTheme() === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = next; // CSS reacts to this attribute
  writeStorage(KEY_THEME, next);
  updateThemeButton();
}

/* FEATURE: recent searches (also gives us "remember the last city") */
function samePlace(a, b) {
  return Math.abs(a.latitude - b.latitude) < 0.01 && Math.abs(a.longitude - b.longitude) < 0.01;
}

function rememberPlace(place) {
  // Put this place first, drop any older copy of it, and keep only the newest few
  state.recent = [place, ...state.recent.filter((p) => !samePlace(p, place))].slice(0, MAX_RECENT);
  writeStorage(KEY_RECENT, JSON.stringify(state.recent));
  renderRecent();
}

function renderRecent() {
  recentListEl.replaceChildren();
  recentEl.hidden = state.recent.length === 0; // hide the whole row when empty

  state.recent.forEach((place, index) => {
    const li = createEl("li");
    const chip = createEl("button", "chip", place.city);
    chip.type = "button";
    chip.dataset.index = String(index); // which saved place this button stands for
    chip.title = placeLabel(place); // full name on hover
    li.append(chip);
    recentListEl.append(li);
  });
}

function clearRecent() {
  state.recent = [];
  writeStorage(KEY_RECENT, "[]");
  renderRecent();
}

/* FEATURE: clear (x) button in the search box */
function updateClearButton() {
  clearBtn.hidden = cityInput.value === "";
}

function clearSearchInput() {
  cityInput.value = "";
  updateClearButton();
  clearError();
  cityInput.focus();
}

/* ---------- STEP 11: Controller ---------- */
// "resolvePlace" is a function that returns (or promises) a place. Passing a
// function lets one controller serve two cases: looking up a typed city name,
// or reusing a place we already know.
async function loadWeather(resolvePlace) {
  const myRequest = ++requestCounter; // number this request
  clearError();
  setLoading(true);

  try {
    const place = await resolvePlace();
    const forecast = await getForecast(place.latitude, place.longitude);

    // If the user started another request while we were waiting, a newer
    // request owns the screen now, so this older response is dropped.
    if (myRequest !== requestCounter) return;

    state.lastResult = { place, forecast };
    renderAll(state.lastResult);
    rememberPlace(place);
  } catch (error) {
    if (myRequest === requestCounter) showError(getErrorMessage(error));
  } finally {
    if (myRequest === requestCounter) setLoading(false); // runs on success and failure
  }
}

const searchByName = (name) => loadWeather(() => geocodeCity(name));
const searchByPlace = (place) => loadWeather(async () => place);

/* ---------- STEP 12: Events and startup ---------- */
form.addEventListener("submit", (event) => {
  event.preventDefault(); // stop the page from reloading

  const city = cityInput.value.trim();
  if (!city) {
    showError("Enter a city name to search.");
    cityInput.focus();
    return;
  }

  searchByName(city);
});

cityInput.addEventListener("input", updateClearButton);
cityInput.addEventListener("keydown", (event) => {
  if (event.key === "Escape") clearSearchInput();
});
clearBtn.addEventListener("click", clearSearchInput);

unitButtons.forEach((button) => {
  button.addEventListener("click", () => setUnits(button.dataset.units));
});

themeToggleBtn.addEventListener("click", toggleTheme);
// If the user never picked a theme manually, follow the system when it changes
systemDarkQuery.addEventListener("change", updateThemeButton);

// Event delegation: one listener on the list handles every chip, including
// chips that are created later, instead of attaching a listener to each one.
recentListEl.addEventListener("click", (event) => {
  const chip = event.target.closest("button[data-index]");
  if (!chip) return;
  const place = state.recent[Number(chip.dataset.index)];
  if (place) searchByPlace(place);
});
clearRecentBtn.addEventListener("click", clearRecent);

function startApp() {
  // Restore saved settings
  state.units = readStorage(KEY_UNITS) === "imperial" ? "imperial" : "metric";
  state.recent = readRecent();

  updateUnitButtons();
  updateThemeButton();
  renderRecent();

  // First visit: search the default city. Later visits: reopen the last place.
  if (state.recent.length > 0) {
    searchByPlace(state.recent[0]);
  } else {
    searchByName(DEFAULT_CITY);
  }
}

startApp();