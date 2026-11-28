# Weatherly

A responsive weather website built with vanilla HTML, CSS, and JavaScript. Search for any city to see current conditions and a 7-day forecast, powered by the [Open-Meteo](https://open-meteo.com/) API. No API key, build step, or dependencies required.

**Live demo:** https://shmusama1.github.io/Weatherly/


 ![Weather website screenshot](screenshot.jpeg) 

## Features

- Search any city by name
- Current conditions: temperature, "feels like", humidity, wind speed, and a weather icon
- 7-day forecast with daily highs and lows
- Loading and error states (empty input, city not found, network failure)
- Responsive, mobile-first layout
- Automatic dark mode based on system preference
- Accessible markup: labeled search field, live-region updates, visible keyboard focus

## Tech Stack

- **HTML5**: semantic structure
- **CSS3**: custom properties, flexbox, grid, media queries
- **JavaScript (ES6+)**: `fetch`, `async`/`await`, DOM manipulation
- **API:** [Open-Meteo](https://open-meteo.com/) Geocoding and Forecast APIs

## How It Works

1. The user submits a city name.
2. The Geocoding API converts the city name into latitude and longitude.
3. The Forecast API returns current weather and a 7-day forecast for those coordinates.
4. Weather codes are mapped to readable descriptions and icons, and the results are rendered to the page.

## Project Structure

```
weather-website/
├── index.html   # Page structure
├── style.css    # Styles, including responsive layout and dark mode
├── script.js    # API calls, rendering, and event handling
└── README.md
```

## Getting Started

```bash
git clone https://github.com/SHMUSAMA1/Weatherly.git
cd Weatherly
```

Then open `index.html` in your browser. You can also use a local server such as the VS Code Live Server extension. An internet connection is required to fetch weather data.

### Changing the default city

The page loads a default city on startup. To change it, edit the `DEFAULT_CITY` constant at the top of `script.js`.

## API Usage and Attribution

Weather data is provided by [Open-Meteo.com](https://open-meteo.com/) under the [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) license. The free API is intended for non-commercial use and does not require a key. See the [Open-Meteo terms](https://open-meteo.com/en/terms) for current usage limits.

## Future Improvements

- [ ] °C / °F unit toggle
- [ ] Remember the last searched city with `localStorage`
- [ ] "Use my location" with the Geolocation API
- [ ] Hourly forecast
- [ ] City autocomplete suggestions

## License

Weatherly is licensed under the MIT License. See the [LICENSE](LICENSE) file for details.

**Note:** This license covers the Weatherly source code only. Weather data comes from
[Open-Meteo.com](https://open-meteo.com/), whose free API is for non-commercial use.
Anyone using this project commercially must follow Open-Meteo's terms.