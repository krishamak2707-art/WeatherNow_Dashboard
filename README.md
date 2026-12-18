# WeatherNow_Dashboard

A responsive weather dashboard built with HTML, CSS and JavaScript.

## W2 — Rendering Weather Data with JavaScript

Weather data is stored in a JavaScript object (`WEATHER_DATA` in `script.js`) and painted into the page with `renderWeather()`. Searching for a city or clicking a saved city re-renders all sections: current weather, detail cards, hourly forecast, day/night, 7-day forecast and saved-city tiles.

Demo cities: Ahmedabad, Mumbai, Delhi.

## Features

- Dark / light theme toggle (remembers choice)
- City search + clickable saved cities
- Temperature (°C/°F), wind (km/h, m/s, mph) and time (12h/24h) conversion
- Demo weather notifications toggle with test alert (local, no API)
- Responsive layout for desktop, tablet and mobile

## Run

Open `index.html` in a browser, or right-click it in VS Code and choose **Open with Live Server**.

> Data is a static demo dataset. To show live weather, connect a weather API (for example Open-Meteo) in `script.js`.
