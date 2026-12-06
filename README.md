# Weatherly

![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)
![Built with](https://img.shields.io/badge/built%20with-HTML%20%7C%20CSS%20%7C%20JavaScript-orange)

A weather website with a golden-hour mountain design, built with vanilla HTML, CSS, and JavaScript. Search any city for current conditions and a 7-day forecast, powered by the [Open-Meteo](https://open-meteo.com/) API. No API key, build step, or dependencies required.

**Live demo:** [https://shmusama1.github.io/Weatherly/](https://shmusama1.github.io/Weatherly/)

![Weatherly screenshot](LIGHT.jpeg)
![Weatherly screenshot](DARK.jpeg)

## Features

**Weather**
- Search any city by name, with clear error messages for empty input, unknown cities, and network failures
- Current conditions: temperature, "feels like", humidity, wind speed, pressure, visibility, UV index, chance of rain, sunrise, and sunset
- 7-day forecast with daily highs and lows

**Personalization**
- Unit toggle: °C with km/h, or °F with mph (pressure and visibility convert too). Switching is instant, with no extra request
- Light and dark theme toggle (dark by default)
- Recent searches: your last 5 places appear as quick buttons, and the last city reopens automatically on your next visit
- Clear (x) button in the search box, and the Escape key clears it too
- Your settings are remembered between visits

**Design**
- Golden-hour mountain scene with a glowing sun, built entirely with CSS (gradients and an SVG mask), so there are no image files
- The sky follows the weather and time of day: a sunset sky for clear days, a pale moon at night, and different moods for cloudy, foggy, rainy, snowy, and stormy weather
- Large yellow temperature display, a dark forecast section, and frosted-glass status messages
- Responsive, mobile-first layout: seven forecast columns on desktop, one row per day on phones
- Accessible markup: labeled search field, live-region updates, visible keyboard focus, and keyboard-friendly controls

## Tech Stack

- **HTML5**: semantic structure
- **CSS3**: custom properties, grid, flexbox, `mask`, gradients, media queries
- **JavaScript (ES6+)**: `fetch`, `async`/`await`, DOM manipulation, `localStorage`
- **API:** [Open-Meteo](https://open-meteo.com/) Geocoding and Forecast APIs

## How It Works

1. On load, the app reopens your last searched place from `localStorage`, or loads a default city on your first visit.
2. When you search, the Geocoding API converts the city name into latitude and longitude.
3. The Forecast API returns the current weather, today's details, and the 7-day forecast for those coordinates.
4. The app maps weather codes to descriptions and icons, then renders the results.
5. It also sets `data-weather` and `data-time` attributes on the page, and the CSS turns those into the sky, sun or moon, and mountain colors.
6. Changing units redraws the page from the data already loaded, so no new request is made.

## Project Structure

```
Weatherly/
├── index.html       # Page structure
├── styles.css       # Design: scene, layout, themes, responsive rules
├── script.js        # API calls, rendering, units, theme, recent searches
├── screenshot.jpeg  # Preview image used in this README
├── LICENSE
└── README.md
```

## Getting Started

```bash
git clone https://github.com/SHMUSAMA1/Weatherly.git
cd Weatherly
```

Then open `index.html` in your browser. You can also use a local server such as the VS Code Live Server extension. An internet connection is required to fetch weather data.

### Changing the default city

The page loads a default city on your first visit. To change it, edit the `DEFAULT_CITY` constant at the top of `script.js`.

## Data and Privacy

Weatherly stores three small settings in your browser's `localStorage`: your unit choice, your theme, and your recent places. They never leave your device. The only data sent anywhere is the city name and coordinates sent to Open-Meteo to fetch the weather.

## Browser Support

Works in current versions of Chrome, Edge, Firefox, and Safari. It uses modern CSS and JavaScript features such as custom properties, `mask`, optional chaining (`?.`), and nullish coalescing (`??`).

## API Usage and Attribution

Weather data is provided by [Open-Meteo.com](https://open-meteo.com/) under the [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) license. The free API is intended for non-commercial use and does not require a key. See the [Open-Meteo terms](https://open-meteo.com/en/terms) for current usage limits.

## Acknowledgements

- Weather data by [Open-Meteo.com](https://open-meteo.com/)
- Visual direction inspired by the "Synoptic" weather app concept

## Author

Built by Muhammad Usama ([@SHMUSAMA1](https://github.com/SHMUSAMA1)).

## License

Weatherly is licensed under the MIT License. See the [LICENSE](LICENSE) file for details.

**Note:** This license covers the Weatherly source code only. Weather data comes from [Open-Meteo.com](https://open-meteo.com/), whose free API is for non-commercial use. Anyone using this project commercially must follow Open-Meteo's terms.
