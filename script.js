/* ==========================================================
   WeatherNow — script.js
   W3: Live Weather from the Open-Meteo API
   ----------------------------------------------------------
   1) Mobile menu
   2) Toast
   3) Theme (dark / light)
   4) Settings + formatters (°C/°F, km/h, 12/24h)
   5) Offline demo DATA + render functions
   6) Live Open-Meteo API (geocoding + forecast) + fallback
   7) Search + saved cities + settings events
   ========================================================== */

(function () {
    'use strict';

    const $ = (selector, root = document) => root.querySelector(selector);
    const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

    /* ------------------------------------------------------
       1) MOBILE MENU
       ------------------------------------------------------ */

    const menuToggle = $('#menuToggle');
    const sidebarNav = $('#sidebarNav');

    if (menuToggle && sidebarNav) {
        menuToggle.addEventListener('click', function () {
            const isOpen = sidebarNav.classList.toggle('show');
            menuToggle.setAttribute('aria-expanded', String(isOpen));
        });

        $$('a', sidebarNav).forEach(function (link) {
            link.addEventListener('click', closeMenu);
        });

        document.addEventListener('keydown', function (event) {
            if (event.key === 'Escape') closeMenu();
        });

        function closeMenu() {
            sidebarNav.classList.remove('show');
            menuToggle.setAttribute('aria-expanded', 'false');
        }
    }

    /* ------------------------------------------------------
       ACTIVE MENU LINK — scroll sath e highlight badlavo
       ------------------------------------------------------ */

    const navLinks = $$('#sidebarNav a');
    const navSections = navLinks
        .map(function (link) { return $(link.getAttribute('href')); })
        .filter(Boolean);

    function updateActiveLink() {
        if (!navSections.length) return;

        let active = navSections[0];

        navSections.forEach(function (section) {
            if (section.getBoundingClientRect().top <= 160) active = section;
        });

        const pageEnd = window.innerHeight + window.scrollY >= document.body.offsetHeight - 4;
        if (pageEnd) active = navSections[navSections.length - 1];

        navLinks.forEach(function (link) {
            link.classList.toggle('active', link.getAttribute('href') === '#' + active.id);
        });
    }

    let scrollScheduled = false;

    window.addEventListener('scroll', function () {
        if (scrollScheduled) return;
        scrollScheduled = true;
        requestAnimationFrame(function () {
            updateActiveLink();
            scrollScheduled = false;
        });
    }, { passive: true });

    navLinks.forEach(function (link) {
        link.addEventListener('click', updateActiveLink);
    });

    updateActiveLink();

    /* ------------------------------------------------------
       2) TOAST
       ------------------------------------------------------ */

    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');
    document.body.appendChild(toast);

    let toastTimer;

    function showToast(message) {
        toast.textContent = message;
        toast.classList.add('is-visible');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(function () {
            toast.classList.remove('is-visible');
        }, 3200);
    }

    /* ------------------------------------------------------
       3) THEME — Dark is the default; Light is temporary.
       Selecting Dark saves the preference in localStorage
       (weathernow:light = '0'), so refreshing keeps Dark.
       ------------------------------------------------------ */

    const themeToggle = $('#theme-toggle');

    if (themeToggle) {
        function setTheme(isLight) {
            themeToggle.checked = isLight;
            document.body.classList.toggle('light', isLight);
        }

        try {
            setTheme(localStorage.getItem('weathernow:light') === '1');
        } catch (error) {
            setTheme(false); // Dark by default
        }

        themeToggle.addEventListener('change', function () {
            setTheme(themeToggle.checked);
            try {
                if (themeToggle.checked) {
                    // Light is only a preview — do not save it.
                    localStorage.removeItem('weathernow:light');
                } else {
                    // Dark choice is remembered via localStorage.
                    localStorage.setItem('weathernow:light', '0');
                }
            } catch (error) { /* storage blocked */ }
        });
    }

    /* ------------------------------------------------------
       4) SETTINGS + FORMATTERS
       ------------------------------------------------------ */

    const DEFAULTS = { temp: 'C', wind: 'km/h', time: '12' };
    const STORAGE_KEY = 'weathernow:settings';

    let settings = Object.assign({}, DEFAULTS);

    try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
        if (saved) settings = Object.assign({}, DEFAULTS, saved);
    } catch (error) { /* broken storage */ }

    const tempSelect = $('#tempUnit');
    const windSelect = $('#windUnit');
    const timeSelect = $('#timeFormat');

    function syncSelects() {
        if (tempSelect) {
            tempSelect.value = settings.temp === 'F' ? 'Fahrenheit (°F)' : 'Celsius (°C)';
        }
        if (windSelect) windSelect.value = settings.wind;
        if (timeSelect) timeSelect.value = settings.time === '24' ? '24 Hours' : '12 Hours';
    }

    function saveSettings() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
        } catch (error) { /* storage blocked */ }
    }

    const pad = (number) => String(number).padStart(2, '0');

    // Base temperature is always Celsius.
    function formatTemp(celsius, showUnit) {
        let value = celsius;
        if (settings.temp === 'F') value = Math.round((celsius * 9) / 5 + 32);
        const unit = showUnit ? (settings.temp === 'F' ? 'F' : 'C') : '';
        return value + '°' + unit;
    }

    // Base wind speed is always km/h.
    function formatWind(kmh) {
        if (settings.wind === 'm/s') return (kmh / 3.6).toFixed(1) + ' m/s';
        if (settings.wind === 'mph') return (kmh * 0.621371).toFixed(1) + ' mph';
        return Math.round(kmh) + ' km/h';
    }

    // Base time is minutes from midnight (0..1439).
    function formatTime(minutes) {
        const hour24 = Math.floor(minutes / 60);
        const minute = minutes % 60;

        if (settings.time === '24') return pad(hour24) + ':' + pad(minute);

        const suffix = hour24 >= 12 ? 'PM' : 'AM';
        const hour12 = hour24 % 12 || 12;
        return pad(hour12) + ':' + pad(minute) + ' ' + suffix;
    }

    /* ------------------------------------------------------
       5) OFFLINE DEMO DATA — base units (°C, km/h, minutes)
       Used as a fallback when the Open-Meteo API is unreachable.
       ------------------------------------------------------ */

    const WEATHER_DATA = {
        ahmedabad: {
            name: 'Ahmedabad',
            country: 'India',
            current: { temp: 28, feels: 30, condition: 'Sunny Day', icon: '☀️' },
            details: { humidity: 65, wind: 12, pressure: 1015, uv: '5 Moderate' },
            hourly: [
                { label: 'Now', time: null, icon: '☀️', temp: 28 },
                { label: '', time: 600, icon: '🌤️', temp: 30 },
                { label: '', time: 720, icon: '☀️', temp: 32 },
                { label: '', time: 840, icon: '☀️', temp: 34 },
                { label: '', time: 960, icon: '🌤️', temp: 31 },
                { label: '', time: 1080, icon: '🌙', temp: 27 }
            ],
            day: { temp: 32, condition: 'Sunny Conditions', sunrise: 405, icon: '☀️ DAY WEATHER' },
            night: { temp: 22, condition: 'Clear Night', sunset: 1095, icon: '🌙 NIGHT WEATHER' },
            forecast: [
                { day: 'Monday', icon: '☀️', condition: 'Sunny', high: 32, low: 22 },
                { day: 'Tuesday', icon: '🌤️', condition: 'Partly Cloudy', high: 31, low: 21 },
                { day: 'Wednesday', icon: '☁️', condition: 'Cloudy', high: 29, low: 20 },
                { day: 'Thursday', icon: '🌧️', condition: 'Rainy', high: 27, low: 19 },
                { day: 'Friday', icon: '🌤️', condition: 'Partly Cloudy', high: 30, low: 21 },
                { day: 'Saturday', icon: '☀️', condition: 'Sunny', high: 33, low: 22 },
                { day: 'Sunday', icon: '☀️', condition: 'Sunny', high: 34, low: 23 }
            ]
        },

        mumbai: {
            name: 'Mumbai',
            country: 'India',
            current: { temp: 30, feels: 33, condition: 'Partly Cloudy', icon: '🌤️' },
            details: { humidity: 74, wind: 18, pressure: 1011, uv: '4 Moderate' },
            hourly: [
                { label: 'Now', time: null, icon: '🌤️', temp: 30 },
                { label: '', time: 600, icon: '☀️', temp: 31 },
                { label: '', time: 720, icon: '☀️', temp: 32 },
                { label: '', time: 840, icon: '🌤️', temp: 33 },
                { label: '', time: 960, icon: '🌧️', temp: 30 },
                { label: '', time: 1080, icon: '🌙', temp: 27 }
            ],
            day: { temp: 31, condition: 'Humid & Cloudy', sunrise: 415, icon: '☀️ DAY WEATHER' },
            night: { temp: 25, condition: 'Light Rain', sunset: 1120, icon: '🌙 NIGHT WEATHER' },
            forecast: [
                { day: 'Monday', icon: '🌤️', condition: 'Partly Cloudy', high: 31, low: 25 },
                { day: 'Tuesday', icon: '🌧️', condition: 'Light Rain', high: 29, low: 24 },
                { day: 'Wednesday', icon: '🌧️', condition: 'Rainy', high: 28, low: 24 },
                { day: 'Thursday', icon: '☁️', condition: 'Cloudy', high: 30, low: 25 },
                { day: 'Friday', icon: '🌤️', condition: 'Partly Cloudy', high: 32, low: 26 },
                { day: 'Saturday', icon: '☀️', condition: 'Sunny', high: 33, low: 26 },
                { day: 'Sunday', icon: '🌤️', condition: 'Partly Cloudy', high: 32, low: 25 }
            ]
        },

        delhi: {
            name: 'Delhi',
            country: 'India',
            current: { temp: 24, feels: 26, condition: 'Cloudy', icon: '☁️' },
            details: { humidity: 58, wind: 9, pressure: 1018, uv: '3 Low' },
            hourly: [
                { label: 'Now', time: null, icon: '☁️', temp: 24 },
                { label: '', time: 600, icon: '🌤️', temp: 26 },
                { label: '', time: 720, icon: '☀️', temp: 29 },
                { label: '', time: 840, icon: '☀️', temp: 28 },
                { label: '', time: 960, icon: '🌤️', temp: 26 },
                { label: '', time: 1080, icon: '🌙', temp: 22 }
            ],
            day: { temp: 29, condition: 'Mostly Cloudy', sunrise: 430, icon: '☀️ DAY WEATHER' },
            night: { temp: 19, condition: 'Clear Night', sunset: 1085, icon: '🌙 NIGHT WEATHER' },
            forecast: [
                { day: 'Monday', icon: '☁️', condition: 'Cloudy', high: 29, low: 19 },
                { day: 'Tuesday', icon: '🌤️', condition: 'Partly Cloudy', high: 30, low: 20 },
                { day: 'Wednesday', icon: '☀️', condition: 'Sunny', high: 32, low: 21 },
                { day: 'Thursday', icon: '🌧️', condition: 'Rainy', high: 26, low: 18 },
                { day: 'Friday', icon: '☁️', condition: 'Cloudy', high: 27, low: 19 },
                { day: 'Saturday', icon: '☀️', condition: 'Sunny', high: 31, low: 20 },
                { day: 'Sunday', icon: '☀️', condition: 'Sunny', high: 33, low: 22 }
            ]
        }
    };

    const DEFAULT_CITY = 'ahmedabad';
    let currentData = WEATHER_DATA[DEFAULT_CITY];

    // Saved cities and their last known temperature/icon (demo or live).
    const CITIES_KEY = 'weathernow:cities';
    const DEFAULT_SAVED_CITIES = ['Ahmedabad', 'Mumbai', 'Delhi'];
    const savedCityState = {};
    Object.keys(WEATHER_DATA).forEach(function (key) {
        const city = WEATHER_DATA[key];
        savedCityState[normalizeCityName(city.name)] = { temp: city.current.temp, icon: city.current.icon };
    });

    function normalizeCityName(name) {
        return String(name || '').trim().replace(/\s+/g, ' ').toLowerCase();
    }

    function escapeHTML(text) {
        return String(text).replace(/[&<>"']/g, function (ch) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
        });
    }

    function loadSavedCities() {
        try {
            const raw = JSON.parse(localStorage.getItem(CITIES_KEY) || 'null');
            if (Array.isArray(raw)) {
                const cleaned = raw.filter(function (item) {
                    return typeof item === 'string' && item.trim();
                }).map(function (item) {
                    return item.trim();
                });
                if (cleaned.length) return cleaned;
                return []; // user removed every city
            }
        } catch (error) { /* broken storage */ }
        return DEFAULT_SAVED_CITIES.slice();
    }

    function saveSavedCities() {
        try {
            localStorage.setItem(CITIES_KEY, JSON.stringify(savedCities));
        } catch (error) { /* storage blocked */ }
    }

    let savedCities = loadSavedCities();

    /* ------------------------------------------------------
       RENDER FUNCTIONS — data -> DOM
       ------------------------------------------------------ */

    function renderCurrent(data) {
        const section = $('.current-weather');
        if (!section) return;

        $('.location', section).textContent = data.name.toUpperCase() + ', ' + data.country.toUpperCase();
        $('h2', section).textContent = formatTemp(data.current.temp, true);
        $('h3', section).textContent = data.current.icon + ' ' + data.current.condition;
        $('p', section).textContent = 'Feels like ' + formatTemp(data.current.feels, true);
        $('.weather-icon', section).textContent = data.current.icon;
    }

    function renderDetails(data) {
        const cards = $$('.details-grid .detail-card');
        if (cards.length < 4) return;

        $('h3', cards[0]).textContent = data.details.humidity + '%';
        $('h3', cards[1]).textContent = formatWind(data.details.wind);
        $('h3', cards[2]).textContent = data.details.pressure + ' hPa';
        $('h3', cards[3]).textContent = data.details.uv;
    }

    function renderHourly(data) {
        const grid = $('.hourly-grid');
        if (!grid) return;

        grid.innerHTML = data.hourly.map(function (item) {
            const label = item.time === null ? item.label : formatTime(item.time);
            return '<div><p>' + label + '</p><span>' + item.icon + '</span><strong>' +
                formatTemp(item.temp, false) + '</strong></div>';
        }).join('');
    }

    function renderDayNight(data) {
        const day = $('.day-card');
        const night = $('.night-card');

        if (day) {
            $('span', day).textContent = data.day.icon;
            $('h2', day).textContent = formatTemp(data.day.temp, true);
            $('p', day).textContent = data.day.condition;
            $('small', day).textContent = 'Sunrise: ' + formatTime(data.day.sunrise);
        }

        if (night) {
            $('span', night).textContent = data.night.icon;
            $('h2', night).textContent = formatTemp(data.night.temp, true);
            $('p', night).textContent = data.night.condition;
            $('small', night).textContent = 'Sunset: ' + formatTime(data.night.sunset);
        }
    }

    function renderForecast(data) {
        const list = $('.forecast-list');
        if (!list) return;

        list.innerHTML = data.forecast.map(function (day) {
            return '<div><strong>' + day.day + '</strong><span>' + day.icon + ' ' + day.condition +
                '</span><b title="Day high / night low">↑' + formatTemp(day.high, false) +
                ' / ↓' + formatTemp(day.low, false) + '</b></div>';
        }).join('');
    }

    const cityGrid = $('.city-grid');

    function renderCityCards() {
        if (!cityGrid) return;

        if (!savedCities.length) {
            cityGrid.innerHTML = '<p class="city-empty">No saved cities yet. Add a city above.</p>';
            return;
        }

        cityGrid.innerHTML = savedCities.map(function (name) {
            const key = normalizeCityName(name);
            const info = savedCityState[key] || { temp: null, icon: '📍' };
            const tempText = info.temp === null ? '—' : info.icon + ' ' + formatTemp(info.temp, true);
            const isActive = currentData && normalizeCityName(currentData.name) === key;
            const safe = escapeHTML(name);

            return '<div class="city-card' + (isActive ? ' is-active' : '') +
                '" role="button" tabindex="0" data-city="' + safe + '">' +
                '<button type="button" class="city-remove" aria-label="Remove ' + safe +
                '" title="Remove city">×</button>' +
                '<strong>' + safe + '</strong><span>' + tempText + '</span></div>';
        }).join('');

        $$('.city-card', cityGrid).forEach(function (card) {
            function activate() {
                loadCity(card.dataset.city);
            }
            card.addEventListener('click', activate);
            card.addEventListener('keydown', function (event) {
                if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    activate();
                }
            });
        });

        $$('.city-remove', cityGrid).forEach(function (button) {
            button.addEventListener('click', function (event) {
                event.stopPropagation();
                removeSavedCity(button.parentElement.dataset.city);
            });
        });
    }

    // Main entry point: take one normalized data object and paint the whole dashboard.
    function renderWeather(data) {
        if (!data) return;

        currentData = data;
        renderCurrent(data);
        renderDetails(data);
        renderHourly(data);
        renderDayNight(data);
        renderForecast(data);
        renderCityCards();
    }

    /* ------------------------------------------------------
       6) LIVE WEATHER — OPEN-METEO API
       Geocoding: geocoding-api.open-meteo.com/v1/search
       Forecast:  api.open-meteo.com/v1/forecast
       ------------------------------------------------------ */

    const GEOCODING_URL = 'https://geocoding-api.open-meteo.com/v1/search';
    const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
    const REQUEST_TIMEOUT = 10000;

    // WMO weather interpretation codes -> icon + condition (day / night).
    const WEATHER_CODES = {
        0:  { icon: '☀️',  nightIcon: '🌙',  condition: 'Sunny Day',          nightCondition: 'Clear Night' },
        1:  { icon: '🌤️', nightIcon: '🌙',  condition: 'Mainly Clear',       nightCondition: 'Mostly Clear' },
        2:  { icon: '⛅',  nightIcon: '☁️', condition: 'Partly Cloudy',      nightCondition: 'Partly Cloudy' },
        3:  { icon: '☁️',  nightIcon: '☁️', condition: 'Overcast',           nightCondition: 'Overcast' },
        45: { icon: '🌫️', nightIcon: '🌫️', condition: 'Foggy',              nightCondition: 'Foggy' },
        48: { icon: '🌫️', nightIcon: '🌫️', condition: 'Rime Fog',           nightCondition: 'Rime Fog' },
        51: { icon: '🌦️', nightIcon: '🌧️', condition: 'Light Drizzle',      nightCondition: 'Light Drizzle' },
        53: { icon: '🌦️', nightIcon: '🌧️', condition: 'Drizzle',            nightCondition: 'Drizzle' },
        55: { icon: '🌧️', nightIcon: '🌧️', condition: 'Heavy Drizzle',      nightCondition: 'Heavy Drizzle' },
        56: { icon: '🌧️', nightIcon: '🌧️', condition: 'Freezing Drizzle',   nightCondition: 'Freezing Drizzle' },
        57: { icon: '🌧️', nightIcon: '🌧️', condition: 'Heavy Freezing Drizzle', nightCondition: 'Heavy Freezing Drizzle' },
        61: { icon: '🌧️', nightIcon: '🌧️', condition: 'Light Rain',         nightCondition: 'Light Rain' },
        63: { icon: '🌧️', nightIcon: '🌧️', condition: 'Rainy',              nightCondition: 'Rainy' },
        65: { icon: '🌧️', nightIcon: '🌧️', condition: 'Heavy Rain',        nightCondition: 'Heavy Rain' },
        66: { icon: '🌧️', nightIcon: '🌧️', condition: 'Freezing Rain',     nightCondition: 'Freezing Rain' },
        67: { icon: '🌧️', nightIcon: '🌧️', condition: 'Heavy Freezing Rain', nightCondition: 'Heavy Freezing Rain' },
        71: { icon: '🌨️', nightIcon: '🌨️', condition: 'Light Snow',         nightCondition: 'Light Snow' },
        73: { icon: '🌨️', nightIcon: '🌨️', condition: 'Snowy',              nightCondition: 'Snowy' },
        75: { icon: '❄️',  nightIcon: '❄️',  condition: 'Heavy Snow',        nightCondition: 'Heavy Snow' },
        77: { icon: '🌨️', nightIcon: '🌨️', condition: 'Snow Grains',        nightCondition: 'Snow Grains' },
        80: { icon: '🌦️', nightIcon: '🌧️', condition: 'Light Rain Showers', nightCondition: 'Light Rain Showers' },
        81: { icon: '🌧️', nightIcon: '🌧️', condition: 'Rain Showers',       nightCondition: 'Rain Showers' },
        82: { icon: '⛈️',  nightIcon: '⛈️',  condition: 'Heavy Rain Showers', nightCondition: 'Heavy Rain Showers' },
        85: { icon: '🌨️', nightIcon: '🌨️', condition: 'Snow Showers',       nightCondition: 'Snow Showers' },
        86: { icon: '❄️',  nightIcon: '❄️',  condition: 'Heavy Snow Showers', nightCondition: 'Heavy Snow Showers' },
        95: { icon: '⛈️',  nightIcon: '⛈️',  condition: 'Thunderstorm',      nightCondition: 'Thunderstorm' },
        96: { icon: '⛈️',  nightIcon: '⛈️',  condition: 'Thunderstorm with Hail', nightCondition: 'Thunderstorm with Hail' },
        99: { icon: '⛈️',  nightIcon: '⛈️',  condition: 'Thunderstorm with Hail', nightCondition: 'Thunderstorm with Hail' }
    };

    function weatherFromCode(code, isDay) {
        const info = WEATHER_CODES[code] || WEATHER_CODES[0];
        return {
            icon: isDay ? info.icon : info.nightIcon,
            condition: isDay ? info.condition : info.nightCondition
        };
    }

    function roundOr(value, fallback) {
        const num = Number(value);
        return Number.isFinite(num) ? Math.round(num) : fallback;
    }

    function uvLabel(uv) {
        const value = Math.max(0, roundOr(uv, 0));
        let label = 'Low';
        if (value >= 11) label = 'Extreme';
        else if (value >= 8) label = 'Very High';
        else if (value >= 6) label = 'High';
        else if (value >= 3) label = 'Moderate';
        return value + ' ' + label;
    }

    // Open-Meteo sends local ISO strings ("2026-12-25T07:17").
    // Read the clock part directly so the browser timezone never shifts it.
    function isoToMinutes(iso) {
        const match = typeof iso === 'string' && iso.match(/T(\d{2}):(\d{2})/);
        return match ? Number(match[1]) * 60 + Number(match[2]) : 0;
    }

    function weekdayName(dateStr) {
        const date = new Date(dateStr + 'T12:00:00');
        return isNaN(date.getTime()) ? dateStr : date.toLocaleDateString('en-US', { weekday: 'long' });
    }

    function makeError(code, message) {
        const error = new Error(message);
        error.code = code;
        return error;
    }

    function fetchJSON(url) {
        // Wrap in a promise so missing fetch/AbortController never throws
        // synchronously and always reaches loadCity's error handler.
        return Promise.resolve().then(function () {
            const controller = new AbortController();
            const timer = setTimeout(function () { controller.abort(); }, REQUEST_TIMEOUT);

            return fetch(url, { signal: controller.signal })
                .then(function (response) {
                    if (!response.ok) throw makeError('NETWORK', 'HTTP ' + response.status);
                    return response.json();
                })
                .catch(function (error) {
                    if (error && error.code === 'NETWORK') throw error;
                    throw makeError('NETWORK', error && error.message ? error.message : 'Network error');
                })
                .then(function (json) {
                    clearTimeout(timer);
                    return json;
                }, function (error) {
                    clearTimeout(timer);
                    throw error;
                });
        });
    }

    function geocodeCity(query) {
        const url = GEOCODING_URL + '?' + new URLSearchParams({
            name: query, count: '5', language: 'en', format: 'json'
        });

        return fetchJSON(url).then(function (json) {
            const results = json && Array.isArray(json.results) ? json.results : [];
            if (!results.length) {
                throw makeError('NOT_FOUND', 'No city found for "' + query + '"');
            }
            return results[0]; // Open-Meteo orders by relevance / population
        });
    }

    // Convert the API response into the same shape as WEATHER_DATA.
    function normalizeForecast(json, place) {
        const current = json && json.current;
        const hourly = json && json.hourly;
        const daily = json && json.daily;

        if (!current || !hourly || !daily || !Array.isArray(daily.time) || !daily.time.length) {
            throw makeError('NETWORK', 'Incomplete forecast response');
        }

        const isDay = current.is_day !== 0;
        const currentWeather = weatherFromCode(current.weather_code, isDay);
        const todayCode = Array.isArray(daily.weather_code) ? daily.weather_code[0] : current.weather_code;
        const dayWeather = weatherFromCode(todayCode, true);
        const nightWeather = weatherFromCode(todayCode, false);

        // Align hourly slots with the city's own local hour.
        const hourPrefix = typeof current.time === 'string' ? current.time.slice(0, 13) : '';
        let start = Array.isArray(hourly.time)
            ? hourly.time.findIndex(function (t) { return typeof t === 'string' && t.slice(0, 13) === hourPrefix; })
            : -1;
        if (start < 0) start = 0;

        const hourlyList = [];
        for (let i = 0; i < 6; i++) {
            const index = start + i * 4; // 6 slots covering roughly the next 20 hours
            if (!hourly.time || index >= hourly.time.length) break;
            const slotWeather = weatherFromCode(
                hourly.weather_code ? hourly.weather_code[index] : 0,
                hourly.is_day ? hourly.is_day[index] !== 0 : true
            );
            hourlyList.push({
                label: i === 0 ? 'Now' : '',
                time: i === 0 ? null : isoToMinutes(hourly.time[index]),
                icon: slotWeather.icon,
                temp: roundOr(hourly.temperature_2m && hourly.temperature_2m[index], 0)
            });
        }

        const forecastList = daily.time.map(function (dateStr, i) {
            const dayInfo = weatherFromCode(daily.weather_code && daily.weather_code[i], true);
            return {
                day: i === 0 ? 'Today' : weekdayName(dateStr),
                icon: dayInfo.icon,
                condition: dayInfo.condition,
                high: roundOr(daily.temperature_2m_max && daily.temperature_2m_max[i], 0),
                low: roundOr(daily.temperature_2m_min && daily.temperature_2m_min[i], 0)
            };
        });

        const pressure = current.surface_pressure != null ? current.surface_pressure : current.pressure_msl;

        return {
            name: place.name,
            country: place.country || place.country_code || '',
            current: {
                temp: roundOr(current.temperature_2m, 0),
                feels: roundOr(current.apparent_temperature, current.temperature_2m),
                condition: currentWeather.condition,
                icon: currentWeather.icon,
                code: current.weather_code
            },
            details: {
                humidity: roundOr(current.relative_humidity_2m, 0),
                wind: roundOr(current.wind_speed_10m, 0),
                pressure: roundOr(pressure, 1013),
                uv: uvLabel(daily.uv_index_max && daily.uv_index_max[0])
            },
            hourly: hourlyList,
            day: {
                temp: roundOr(daily.temperature_2m_max && daily.temperature_2m_max[0], 0),
                condition: dayWeather.condition,
                sunrise: isoToMinutes(daily.sunrise && daily.sunrise[0]),
                icon: '☀️ DAY WEATHER'
            },
            night: {
                temp: roundOr(daily.temperature_2m_min && daily.temperature_2m_min[0], 0),
                condition: nightWeather.condition,
                sunset: isoToMinutes(daily.sunset && daily.sunset[0]),
                icon: '🌙 NIGHT WEATHER'
            },
            forecast: forecastList
        };
    }

    function fetchForecast(place) {
        const url = FORECAST_URL + '?' + new URLSearchParams({
            latitude: place.latitude,
            longitude: place.longitude,
            current: 'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,wind_speed_10m,surface_pressure,pressure_msl',
            hourly: 'temperature_2m,weather_code,is_day',
            daily: 'weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max',
            timezone: 'auto',
            forecast_days: '7'
        });

        return fetchJSON(url).then(function (json) { return normalizeForecast(json, place); });
    }

    /* ------------------------------------------------------
       7) SEARCH + SAVED CITIES + SETTINGS EVENTS
       ------------------------------------------------------ */

    const searchInput = $('#citySearch');
    const searchButton = $('#searchBtn');
    const dataStatus = $('#dataStatus');
    const forecastSource = $('#forecastSource');
    const mainContent = $('.main-content');
    const searchButtonLabel = searchButton ? searchButton.innerHTML : 'Search';
    let lastQuery = WEATHER_DATA[DEFAULT_CITY].name;
    let lastOptions = { silent: true };

    function setStatus(message, kind, showRetry) {
        if (!dataStatus) return;
        dataStatus.textContent = message;
        dataStatus.className = 'data-status' + (kind ? ' is-' + kind : '');

        if (showRetry) {
            const retry = document.createElement('button');
            retry.type = 'button';
            retry.className = 'status-retry';
            retry.textContent = '↻ Retry';
            retry.addEventListener('click', function () {
                loadCity(lastQuery, lastOptions);
            });
            dataStatus.appendChild(retry);
        }
    }

    function setForecastSource(text, isOffline) {
        if (!forecastSource) return;
        forecastSource.textContent = text;
        forecastSource.classList.toggle('is-offline', Boolean(isOffline));
    }

    function setLoading(isLoading) {
        if (searchButton) {
            searchButton.disabled = isLoading;
            searchButton.classList.toggle('is-loading', isLoading);
            searchButton.setAttribute('aria-busy', String(isLoading));
            searchButton.innerHTML = isLoading
                ? '<span class="spinner" aria-hidden="true"></span> Loading...'
                : searchButtonLabel;
        }
        if (mainContent) mainContent.setAttribute('aria-busy', String(isLoading));
    }

    function findCity(query) {
        const key = String(query || '').trim().toLowerCase();
        if (WEATHER_DATA[key]) return key;

        const found = Object.keys(WEATHER_DATA).find(function (cityKey) {
            return WEATHER_DATA[cityKey].name.toLowerCase() === key;
        });

        return found || null;
    }

    let activeRequest = 0;

    function loadCity(query, options) {
        const opts = options || {};
        const trimmed = String(query || '').trim();
        if (!trimmed) return Promise.resolve();

        const requestId = ++activeRequest;
        lastQuery = trimmed;
        lastOptions = opts;
        setLoading(true);
        setForecastSource('Loading Open-Meteo…', false);
        setStatus('Loading live weather for ' + trimmed + '…', 'loading');

        return geocodeCity(trimmed)
            .then(function (place) {
                if (requestId !== activeRequest) return;
                return fetchForecast(place).then(function (data) {
                    if (requestId !== activeRequest) return;

                    data.name = place.name;
                    data.country = place.country || place.country_code || '';

                    const savedKey = normalizeCityName(data.name);
                    if (savedCities.some(function (c) { return normalizeCityName(c) === savedKey; })) {
                        savedCityState[savedKey] = {
                            temp: data.current.temp,
                            icon: data.current.icon
                        };
                    }
                    renderWeather(data);
                    const alertFired = notifyIfNeeded(data);

                    const hasRegion = place.admin1 &&
                        place.admin1.toLowerCase() !== String(place.name).toLowerCase();
                    const region = hasRegion ? place.admin1 + ', ' + data.country : data.country;
                    setForecastSource('● Live · Open-Meteo', false);
                    setStatus('Live weather · Open-Meteo · ' + data.name + (region ? ', ' + region : ''), 'live');
                    if (!opts.silent && !alertFired) {
                        showToast('Live weather loaded for ' + data.name + (region ? ', ' + region : '') + '.');
                    }
                });
            })
            .catch(function (error) {
                if (requestId !== activeRequest) return;

                if (error && error.code === 'NOT_FOUND') {
                    setStatus('City not found: "' + trimmed + '". Try another spelling or a nearby city.', 'error');
                    if (!opts.silent) showToast('City not found. Check the spelling and try again.');
                    return;
                }

                const fallbackKey = findCity(trimmed);
                if (fallbackKey) {
                    const demo = WEATHER_DATA[fallbackKey];
                    renderWeather(demo);
                    setForecastSource('● Offline demo data', true);
                    setStatus('Offline demo data for ' + demo.name + ' · Open-Meteo unavailable', 'error', true);
                    if (!opts.silent) {
                        showToast('Open-Meteo unreachable — showing offline demo data for ' + demo.name + '.');
                    }
                } else {
                    // Keep the last good forecast on screen instead of breaking the page.
                    setForecastSource('● Last loaded data', true);
                    setStatus('Live weather unavailable · showing last loaded data', 'error', true);
                    if (!opts.silent) showToast('Network unavailable. Could not load live weather.');
                }
            })
            .then(function () {
                if (requestId === activeRequest) setLoading(false);
            });
    }

    function runSearch() {
        if (!searchInput) return;

        const query = searchInput.value.trim();

        if (!query) {
            showToast('Please type a city name first.');
            searchInput.focus();
            return;
        }

        searchInput.value = '';
        loadCity(query);
    }

    if (searchButton) searchButton.addEventListener('click', runSearch);

    if (searchInput) {
        searchInput.addEventListener('keydown', function (event) {
            if (event.key === 'Enter') {
                event.preventDefault();
                runSearch();
            }
        });
    }

    /* ------------------------------------------------------
       SAVED CITIES — ADD / REMOVE / SELECT (localStorage)
       ------------------------------------------------------ */

    const cityAddForm = $('#cityAddForm');
    const cityAddInput = $('#cityAddInput');
    const cityAddButton = $('#cityAddBtn');
    const cityAddLabel = cityAddButton ? cityAddButton.innerHTML : '+ Add';

    function setAddLoading(isLoading) {
        if (!cityAddButton) return;
        cityAddButton.disabled = isLoading;
        cityAddButton.classList.toggle('is-loading', isLoading);
        cityAddButton.innerHTML = isLoading
            ? '<span class="spinner" aria-hidden="true"></span> Adding...'
            : cityAddLabel;
    }

    function isCitySaved(name) {
        const key = normalizeCityName(name);
        return savedCities.some(function (city) { return normalizeCityName(city) === key; });
    }

    function addSavedCity(query) {
        const trimmed = String(query || '').trim().replace(/\s+/g, ' ');
        if (!trimmed) return;

        if (isCitySaved(trimmed)) {
            showToast(trimmed + ' is already in Saved Cities.');
            return;
        }

        setAddLoading(true);
        geocodeCity(trimmed)
            .then(function (place) {
                const name = place.name || trimmed;
                if (isCitySaved(name)) {
                    showToast(name + ' is already in Saved Cities.');
                    return;
                }
                savedCities.push(name);
                saveSavedCities();
                renderCityCards();
                showToast(name + ' added to Saved Cities.');
            })
            .catch(function (error) {
                if (error && error.code === 'NOT_FOUND') {
                    showToast('City not found: "' + trimmed + '".');
                    return;
                }
                // Offline: still save the name; live weather loads when online.
                savedCities.push(trimmed);
                saveSavedCities();
                renderCityCards();
                showToast(trimmed + ' saved (live weather loads when online).');
            })
            .then(function () {
                setAddLoading(false);
            });
    }

    function removeSavedCity(name) {
        const key = normalizeCityName(name);
        const before = savedCities.length;
        savedCities = savedCities.filter(function (city) {
            return normalizeCityName(city) !== key;
        });
        if (savedCities.length === before) return;

        saveSavedCities();
        renderCityCards();
        showToast(name + ' removed from Saved Cities.');
    }

    if (cityAddForm && cityAddInput) {
        cityAddForm.addEventListener('submit', function (event) {
            event.preventDefault();
            const value = cityAddInput.value.trim();
            if (!value) {
                showToast('Please type a city name to add.');
                cityAddInput.focus();
                return;
            }
            cityAddInput.value = '';
            addSavedCity(value);
        });
    }

    function refreshWithNewSettings() {
        syncSelects();
        saveSettings();
        renderWeather(currentData);
    }

    if (tempSelect) {
        tempSelect.addEventListener('change', function () {
            settings.temp = tempSelect.value.startsWith('Fahrenheit') ? 'F' : 'C';
            refreshWithNewSettings();
        });
    }

    if (windSelect) {
        windSelect.addEventListener('change', function () {
            settings.wind = windSelect.value;
            refreshWithNewSettings();
        });
    }

    if (timeSelect) {
        timeSelect.addEventListener('change', function () {
            settings.time = timeSelect.value.startsWith('24') ? '24' : '12';
            refreshWithNewSettings();
        });
    }

    /* ------------------------------------------------------
       LIVE WEATHER NOTIFICATIONS (based on Open-Meteo data)
       ------------------------------------------------------ */

    const notifyToggle = $('#notifyToggle');
    const testNotifyButton = $('#testNotify');
    const ALERT_KEY = 'weathernow:last-alert';
    const ALERT_COOLDOWN = 30 * 60 * 1000; // 30 min per city + alert type

    function ensurePermission() {
        if (!('Notification' in window)) return Promise.resolve(false);
        try {
            if (Notification.permission === 'granted') return Promise.resolve(true);
            if (Notification.permission === 'denied' || !Notification.requestPermission) return Promise.resolve(false);
            return Promise.resolve(Notification.requestPermission()).then(function (permission) {
                return permission === 'granted';
            });
        } catch (error) {
            return Promise.resolve(false);
        }
    }

    // Build a real alert from the currently loaded live weather.
    function buildLiveAlert(data) {
        if (!data || !data.current) return null;

        const place = (data.name || 'Your city') + (data.country ? ', ' + data.country : '');
        const temp = formatTemp(data.current.temp, true);
        const today = data.forecast && data.forecast[0];
        const range = today ? ' Today: ↑' + formatTemp(today.high, false) + ' / ↓' + formatTemp(today.low, false) : '';
        const body = place + ' · ' + temp + ', ' + data.current.condition + range;

        const code = data.current.code;
        const wind = data.details ? data.details.wind : 0;
        const uv = parseInt(data.details ? data.details.uv : '0', 10) || 0;

        let title = 'WeatherNow · Live Update';
        let level = 'summary';

        if (code === 95 || code === 96 || code === 99) {
            title = '⛈️ Thunderstorm Alert'; level = 'storm';
        } else if ([65, 67, 75, 82, 86].indexOf(code) !== -1) {
            title = '🌧️ Severe Weather Alert'; level = 'severe';
        } else if (wind >= 35) {
            title = '🌬️ Strong Wind Alert'; level = 'wind';
        } else if (uv >= 8) {
            title = '☀️ High UV Alert'; level = 'uv';
        } else if (data.current.temp >= 40) {
            title = '🌡️ Heat Alert'; level = 'heat';
        } else if (data.current.temp <= 2) {
            title = '❄️ Cold Alert'; level = 'cold';
        } else if ([51, 53, 55, 61, 63, 71, 73, 77, 80, 81, 85].indexOf(code) !== -1) {
            title = '🌧️ Rain / Snow Alert'; level = 'precip';
        }

        return { title: title, body: body, level: level, place: place };
    }

    function fireWeatherNotification(alert, force) {
        if (!alert) return;

        showToast(alert.title + ': ' + alert.body);

        if (!('Notification' in window)) return;
        try {
            const deliver = function () {
                try {
                    new Notification(alert.title, { body: alert.body });
                } catch (error) { /* some browsers block file:// notifications */ }
            };

            if (Notification.permission === 'granted') {
                deliver();
            } else if (force && Notification.permission === 'default' && Notification.requestPermission) {
                ensurePermission().then(function (granted) {
                    if (granted) deliver();
                });
            }
        } catch (error) { /* notifications unavailable */ }
    }

    // Auto-alert only for significant conditions, throttled to avoid spam.
    // Returns true when an alert was delivered (so the generic toast stays quiet).
    function notifyIfNeeded(data) {
        if (!notifyToggle || !notifyToggle.checked) return false;

        const alert = buildLiveAlert(data);
        if (!alert || alert.level === 'summary') return false;

        const key = (data.name || '') + ':' + alert.level;
        try {
            const last = JSON.parse(localStorage.getItem(ALERT_KEY) || 'null');
            if (last && last.key === key && Date.now() - last.time < ALERT_COOLDOWN) return false;
            localStorage.setItem(ALERT_KEY, JSON.stringify({ key: key, time: Date.now() }));
        } catch (error) { /* storage blocked */ }

        fireWeatherNotification(alert, false);
        return true;
    }

    if (notifyToggle) {
        try {
            notifyToggle.checked = localStorage.getItem('weathernow:notify') === '1';
        } catch (error) { /* storage blocked */ }

        notifyToggle.addEventListener('change', function () {
            try {
                localStorage.setItem('weathernow:notify', notifyToggle.checked ? '1' : '0');
            } catch (error) { /* storage blocked */ }

            if (notifyToggle.checked) {
                showToast('Live weather alerts enabled.');
                ensurePermission().then(function () {
                    fireWeatherNotification(buildLiveAlert(currentData), true);
                });
            } else {
                showToast('Weather alerts disabled.');
            }
        });
    }

    if (testNotifyButton) {
        testNotifyButton.addEventListener('click', function () {
            if (!notifyToggle || !notifyToggle.checked) {
                showToast('Enable live weather alerts first.');
                return;
            }
            ensurePermission().then(function () {
                fireWeatherNotification(buildLiveAlert(currentData), true);
            });
        });
    }

    /* ------------------------------------------------------
       START
       ------------------------------------------------------ */

    syncSelects();
    renderWeather(WEATHER_DATA[DEFAULT_CITY]);
    loadCity(WEATHER_DATA[DEFAULT_CITY].name, { silent: true });
})();