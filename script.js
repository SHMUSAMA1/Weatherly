"use strict";

/* ==========================================================
   Weatherly: script.js
   Data: Open-Meteo (no API key needed)
   ========================================================== */

const GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search";
const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";
const DEFAULT_CITY = "Jhang";
const MAX_RECENT = 5;

const KEY_UNITS = "weatherly:units";
const KEY_THEME = "weatherly:theme";
const KEY_RECENT = "weatherly:recent";

const state = {
  units: "metric",
  recent: [],
  lastResult: null,
};

let requestCounter = 0;

/* ---------- DOM references ---------- */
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

/* ---------- Weather code lookup ---------- */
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

function weatherGroup(code) {
  if (code === 0 || code === 1) return "clear";
  if (code === 2 || code === 3) return "cloudy";
  if (code === 45 || code === 48) return "fog";
  if (code >= 95) return "storm";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "snow";
  return "rain";
}

function applySkyTheme(code, isDay) {
  document.body.dataset.weather = weatherGroup(code);
  document.body.dataset.time = isDay ? "day" : "night";
}

/* ---------- Storage helpers ---------- */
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
    return [];
  }
}

/* ---------- Formatting helpers ---------- */
const MISSING = "–";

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

function formatClock(isoString) {
  if (!isoString) return MISSING;
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return MISSING;
  return date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

function parseLocalDate(dateString) {
  return new Date(`${dateString}T00:00`);
}

function placeLabel(place) {
  return [...new Set([place.city, place.region, place.country].filter(Boolean))].join(", ");
}

function createEl(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

/* ---------- Loading and error helpers ---------- */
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
  if (error instanceof TypeError) {
    return "Couldn't reach the weather service. Check your internet connection and try again.";
  }
  return error.message || "Something went wrong. Please try again.";
}

/* ---------- API calls ---------- */
async function fetchJson(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`The weather service returned an error (${response.status}).`);
  }
  return response.json();
}

async function geocodeCity(name) {
  const params = new URLSearchParams({ name, count: 1, language: "en", format: "json" });
  const data = await fetchJson(`${GEOCODING_URL}?${params}`);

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
    current:
      "temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code,is_day,pressure_msl",
    hourly: "visibility",
    daily:
      "weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max,precipitation_probability_max",
    timezone: "auto",
    forecast_days: 7,
  });
  return fetchJson(`${FORECAST_URL}?${params}`);
}

/* ---------- Rendering ---------- */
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

  const hourKey = `${current.time.slice(0, 13)}:00`;
  const hourIndex = (forecast.hourly?.time ?? []).indexOf(hourKey);
  const visibility = hourIndex >= 0 ? forecast.hourly.visibility?.[hourIndex] : null;
  currentVisibilityEl.textContent = formatVisibility(visibility, units);

  currentUvEl.textContent = describeUv(daily.uv_index_max?.[0]);
  currentRainChanceEl.textContent = formatPercent(daily.precipitation_probability_max?.[0]);
  currentSunriseEl.textContent = formatClock(daily.sunrise?.[0]);
  currentSunsetEl.textContent = formatClock(daily.sunset?.[0]);
}

function renderForecast(forecast, units) {
  const { daily } = forecast;
  const fragment = document.createDocumentFragment();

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
    fragment.append(li);
  });

  forecastListEl.replaceChildren(fragment);
}

function renderAll({ place, forecast }) {
  renderCurrent(place, forecast, state.units);
  renderForecast(forecast, state.units);
  applySkyTheme(forecast.current.weather_code, forecast.current.is_day !== 0);
}

/* ---------- Features ---------- */
function updateUnitButtons() {
  unitButtons.forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.units === state.units));
  });
}

function setUnits(units) {
  state.units = units;
  writeStorage(KEY_UNITS, units);
  updateUnitButtons();
  if (state.lastResult) renderAll(state.lastResult);
}

function getEffectiveTheme() {
  return document.documentElement.dataset.theme === "light" ? "light" : "dark";
}

function updateThemeButton() {
  const theme = getEffectiveTheme();
  const next = theme === "dark" ? "light" : "dark";
  themeToggleBtn.setAttribute("aria-label", `Switch to ${next} theme`);
  themeToggleIcon.textContent = theme === "dark" ? "☀️" : "🌙";
}

function toggleTheme() {
  const next = getEffectiveTheme() === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = next;
  writeStorage(KEY_THEME, next);
  updateThemeButton();
}

function samePlace(a, b) {
  return Math.abs(a.latitude - b.latitude) < 0.01 && Math.abs(a.longitude - b.longitude) < 0.01;
}

function rememberPlace(place) {
  state.recent = [place, ...state.recent.filter((p) => !samePlace(p, place))].slice(0, MAX_RECENT);
  writeStorage(KEY_RECENT, JSON.stringify(state.recent));
  renderRecent();
}

function renderRecent() {
  recentEl.hidden = state.recent.length === 0;
  const fragment = document.createDocumentFragment();

  state.recent.forEach((place, index) => {
    const li = createEl("li");
    const chip = createEl("button", "chip", place.city);
    chip.type = "button";
    chip.dataset.index = String(index);
    chip.title = placeLabel(place);
    li.append(chip);
    fragment.append(li);
  });

  recentListEl.replaceChildren(fragment);
}

function clearRecent() {
  state.recent = [];
  writeStorage(KEY_RECENT, "[]");
  renderRecent();
}

function updateClearButton() {
  clearBtn.hidden = cityInput.value === "";
}

function clearSearchInput() {
  cityInput.value = "";
  updateClearButton();
  clearError();
  cityInput.focus();
}

/* ---------- Controller ---------- */
async function loadWeather(resolvePlace) {
  const myRequest = ++requestCounter;
  clearError();
  setLoading(true);

  try {
    const place = await resolvePlace();
    const forecast = await getForecast(place.latitude, place.longitude);

    if (myRequest !== requestCounter) return;

    state.lastResult = { place, forecast };
    renderAll(state.lastResult);
    rememberPlace(place);
  } catch (error) {
    if (myRequest === requestCounter) showError(getErrorMessage(error));
  } finally {
    if (myRequest === requestCounter) setLoading(false);
  }
}

const searchByName = (name) => loadWeather(() => geocodeCity(name));
const searchByPlace = (place) => loadWeather(async () => place);

/* ---------- Events and startup ---------- */
form.addEventListener("submit", (event) => {
  event.preventDefault();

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

recentListEl.addEventListener("click", (event) => {
  const chip = event.target.closest("button[data-index]");
  if (!chip) return;
  const place = state.recent[Number(chip.dataset.index)];
  if (place) searchByPlace(place);
});
clearRecentBtn.addEventListener("click", clearRecent);

function startApp() {
  state.units = readStorage(KEY_UNITS) === "imperial" ? "imperial" : "metric";
  state.recent = readRecent();

  updateUnitButtons();
  updateThemeButton();
  renderRecent();

  if (state.recent.length > 0) {
    searchByPlace(state.recent[0]);
  } else {
    searchByName(DEFAULT_CITY);
  }
}

startApp();