/* ==========================================================
   WeatherNow — script.js
   W2: Rendering Weather Data with JavaScript
   ----------------------------------------------------------
   1) Mobile menu
   2) Toast
   3) Theme (dark / light)
   4) Settings + formatters (°C/°F, km/h, 12/24h)
   5) Weather DATA + render functions   <-- W2 core
   6) Search + saved cities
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
       3) THEME — body.light class (works in every browser)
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
            setTheme(false);
        }

        themeToggle.addEventListener('change', function () {
            setTheme(themeToggle.checked);
            try {
                localStorage.setItem('weathernow:light', themeToggle.checked ? '1' : '0');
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
       5) WEATHER DATA — base units (W2)
       Add a city here and it automatically appears in search
       and in the saved-cities row.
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

    let currentCity = 'ahmedabad';

    /* ------------------------------------------------------
       RENDER FUNCTIONS — data -> DOM (W2)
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
                '</span><b>' + formatTemp(day.high, false) + ' / ' + formatTemp(day.low, false) + '</b></div>';
        }).join('');
    }

    function highlightCity(cityName) {
        $$('.city-card').forEach(function (card) {
            const name = $('strong', card);
            const isActive = name && name.textContent.trim().toLowerCase() === cityName.toLowerCase();
            card.classList.toggle('is-active', Boolean(isActive));
        });
    }

    // Main entry point: take one data object and paint the whole dashboard.
    function renderWeather(cityKey) {
        const data = WEATHER_DATA[cityKey];
        if (!data) return;

        currentCity = cityKey;
        renderCurrent(data);
        renderDetails(data);
        renderHourly(data);
        renderDayNight(data);
        renderForecast(data);
        highlightCity(data.name);
    }

    /* ------------------------------------------------------
       6) SEARCH + SAVED CITIES + SETTINGS EVENTS
       ------------------------------------------------------ */

    function findCity(query) {
        const key = query.trim().toLowerCase();
        if (WEATHER_DATA[key]) return key;

        const found = Object.keys(WEATHER_DATA).find(function (cityKey) {
            return WEATHER_DATA[cityKey].name.toLowerCase() === key;
        });

        return found || null;
    }

    const searchInput = $('#citySearch');
    const searchButton = $('#searchBtn');

    function runSearch() {
        if (!searchInput) return;

        const query = searchInput.value.trim();

        if (!query) {
            showToast('Please type a city name first.');
            searchInput.focus();
            return;
        }

        const cityKey = findCity(query);

        if (!cityKey) {
            showToast('City not found. Try Ahmedabad, Mumbai or Delhi.');
            return;
        }

        renderWeather(cityKey);
        showToast('Weather data for ' + WEATHER_DATA[cityKey].name + ' rendered with JavaScript.');
        searchInput.value = '';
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

    $$('.city-card').forEach(function (card) {
        function activate() {
            const name = $('strong', card);
            if (!name) return;

            const cityKey = findCity(name.textContent);
            if (cityKey) {
                renderWeather(cityKey);
                showToast(WEATHER_DATA[cityKey].name + ' data loaded.');
            }
        }

        card.addEventListener('click', activate);
        card.addEventListener('keydown', function (event) {
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                activate();
            }
        });
    });

    function refreshWithNewSettings() {
        syncSelects();
        saveSettings();
        renderWeather(currentCity);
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
       DEMO WEATHER NOTIFICATIONS (local only, no API)
       ------------------------------------------------------ */

    const notifyToggle = $('#notifyToggle');
    const testNotifyButton = $('#testNotify');

    if (notifyToggle) {
        try {
            notifyToggle.checked = localStorage.getItem('weathernow:notify') === '1';
        } catch (error) { /* storage blocked */ }

        notifyToggle.addEventListener('change', function () {
            try {
                localStorage.setItem('weathernow:notify', notifyToggle.checked ? '1' : '0');
            } catch (error) { /* storage blocked */ }

            showToast(notifyToggle.checked
                ? 'Demo weather notifications enabled.'
                : 'Weather notifications disabled.');
        });
    }

    function sendDemoNotification() {
        const place = $('.location') ? $('.location').textContent : 'your city';
        const message = 'Demo alert: rain expected this evening in ' + place + '.';

        showToast(message);

        // Browser notification (only when permission is available)
        if ('Notification' in window) {
            try {
                const fire = function () {
                    try {
                        new Notification('WeatherNow - Demo alert', { body: message });
                    } catch (error) { /* some browsers block file:// notifications */ }
                };

                if (Notification.permission === 'granted') {
                    fire();
                } else if (Notification.permission !== 'denied' && Notification.requestPermission) {
                    Notification.requestPermission().then(function (permission) {
                        if (permission === 'granted') fire();
                    });
                }
            } catch (error) { /* notifications unavailable */ }
        }
    }

    if (testNotifyButton) {
        testNotifyButton.addEventListener('click', function () {
            if (!notifyToggle || !notifyToggle.checked) {
                showToast('Enable notifications first.');
                return;
            }
            sendDemoNotification();
        });
    }

    /* ------------------------------------------------------
       START
       ------------------------------------------------------ */

    syncSelects();
    renderWeather(currentCity);
})();
