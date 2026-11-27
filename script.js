"use strict";

/* ==========================================================
   Weather site logic (loaded with "defer" from index.html)
   Flow: city name -> geocoding API -> coordinates -> forecast API -> render
   Data: Open-Meteo (no API key needed)
   ========================================================== */

/* ---------- Config ---------- */
const GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search";
const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";
const DEFAULT_CITY = "Jhang"; // loaded when the page opens; change it freely

/* ---------- DOM references ---------- */
const form = document.getElementById("search-form");
const cityInput = document.getElementById("city-input");
const searchBtn = document.getElementById("search-btn");
const loadingEl = document.getElementById("loading");
const errorEl = document.getElementById("error");

const locationNameEl = document.getElementById("location-name");
const currentDateEl = document.getElementById("current-date");
const currentIconEl = document.getElementById("current-icon");
const currentTempEl = document.getElementById("current-temp");
const currentConditionEl = document.getElementById("current-condition");
const currentFeelsLikeEl = document.getElementById("current-feels-like");
const currentHumidityEl = document.getElementById("current-humidity");
const currentWindEl = document.getElementById("current-wind");
const forecastListEl = document.getElementById("forecast-list");

/* ---------- Weather code lookup (WMO codes used by Open-Meteo) ---------- */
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

/* ---------- UI state helpers ---------- */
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

/* ---------- API calls (no DOM code in here) ---------- */
async function fetchJson(url) {
    const response = await fetch(url);
    if (!response.ok) {
        throw new Error(`The weather service returned an error (${response.status}).`);
    }
    return response.json();
}

async function geocodeCity(name) {
    // URLSearchParams takes care of encoding spaces and special characters
    const params = new URLSearchParams({
        name,
        count: 1,
        language: "en",
        format: "json",
    });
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
        current: "temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code",
        daily: "weather_code,temperature_2m_max,temperature_2m_min",
        timezone: "auto", // times come back in the searched city's own time zone
        forecast_days: 7,
    });
    return fetchJson(`${FORECAST_URL}?${params}`);
}

/* ---------- Formatting helpers ---------- */
function formatTemp(value, unit) {
    return `${Math.round(value)}${unit}`;
}

// "2026-11-29" alone is parsed as UTC, which can show the wrong day in some
// time zones. Adding a time makes the browser treat it as local time instead.
function parseLocalDate(dateString) {
    return new Date(`${dateString}T00:00`);
}

function createEl(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
}

/* ---------- Rendering (DOM code only, no fetching) ---------- */
function renderCurrent(place, forecast) {
    const { current, current_units: units } = forecast;
    const { text, icon } = describeWeather(current.weather_code);

    // Set removes duplicates, e.g. "Islamabad, Islamabad, Pakistan"
    const placeParts = [...new Set([place.city, place.region, place.country].filter(Boolean))];
    locationNameEl.textContent = placeParts.join(", ");

    currentDateEl.textContent = parseLocalDate(current.time.slice(0, 10)).toLocaleDateString(
        undefined,
        { weekday: "long", day: "numeric", month: "long" }
    );

    currentIconEl.textContent = icon;
    currentTempEl.textContent = formatTemp(current.temperature_2m, units.temperature_2m);
    currentConditionEl.textContent = text;
    currentFeelsLikeEl.textContent = formatTemp(current.apparent_temperature, units.apparent_temperature);
    currentHumidityEl.textContent = `${current.relative_humidity_2m}${units.relative_humidity_2m}`;
    currentWindEl.textContent = `${Math.round(current.wind_speed_10m)} ${units.wind_speed_10m}`;
}

function renderForecast(forecast) {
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
        const max = createEl("span", "temp-max", `${Math.round(daily.temperature_2m_max[i])}°`);
        max.title = "High";
        const min = createEl("span", "temp-min", `${Math.round(daily.temperature_2m_min[i])}°`);
        min.title = "Low";
        temps.append(max, min);

        li.append(time, iconEl, condition, temps);
        forecastListEl.append(li);
    });
}

/* ---------- Controller: ties everything together ---------- */
async function loadWeather(cityName) {
    clearError();
    setLoading(true);

    try {
        const place = await geocodeCity(cityName);
        const forecast = await getForecast(place.latitude, place.longitude);
        renderCurrent(place, forecast);
        renderForecast(forecast);
    } catch (error) {
        showError(getErrorMessage(error));
    } finally {
        setLoading(false); // runs on success and on failure
    }
}

/* ---------- Events and startup ---------- */
form.addEventListener("submit", (event) => {
    event.preventDefault(); // stop the page from reloading

    if (searchBtn.disabled) return; // a request is already running

    const city = cityInput.value.trim();
    if (!city) {
        showError("Enter a city name to search.");
        cityInput.focus();
        return;
    }

    loadWeather(city);
});

loadWeather(DEFAULT_CITY);