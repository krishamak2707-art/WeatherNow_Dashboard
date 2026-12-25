# WeatherNow_Dashboard

A modern weather dashboard built with HTML, CSS and JavaScript.

## Week 3 — Live Weather from the Open-Meteo API

- Search **any city in the world** using Open-Meteo Geocoding + Forecast APIs (free, no API key).
- Live data rendered with JavaScript: temperature, feels like, condition, humidity, wind speed, pressure, UV index, hourly forecast, sunrise/sunset, day/night and 7-day forecast.
- Visible **loading state** (spinner + "Loading..." button) and **error state** (city not found / network unavailable) so the page never looks broken.
- Offline demo data for Ahmedabad, Mumbai and Delhi as a fallback.
- Saved Cities: **add** any city (verified via Open-Meteo Geocoding), **remove** with `×`, and **select** a card to load its live weather. The list is saved in `localStorage`.

## Other features

- Dark / light theme toggle remembered with `localStorage`
- Sticky sidebar menu with active-section highlighting
- Temperature (°C/°F), wind (km/h, m/s, mph) and time (12h/24h) conversion
- Live weather notifications: toggle + test alert based on Open-Meteo data (rain, storm, wind, UV, heat/cold); saved in `localStorage`
- Responsive layout for desktop, tablet and mobile

## Run

In VS Code right-click `index.html` → **Open with Live Server** (or serve the folder with any local HTTP server, e.g. `http://127.0.0.1:5500`).

> **`localStorage` note:** Dark Mode is the default. Choosing Light is a temporary preview, so refreshing the page returns to Dark Mode. Choosing Dark saves `weathernow:light = '0'` in `localStorage`. Unit settings and notification preference are also saved in `localStorage`. Some browsers clear `localStorage` on `file://` pages, so use Live Server (`http://localhost`).

Live API requires an internet connection. If the API is unreachable, the dashboard falls back to offline demo data for the three built-in cities.
