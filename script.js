  /* ========== CONFIG =========== */
        // Replace with your OpenWeatherMap API key:
        const API_KEY = 'c7e7caa91097e0c159d28e280857edfc'; // <- put your key here

        // Lottie JSONs (hosted on LottieFiles CDN or json hosted) — fallback icons used when unavailable
        const LOTTIES = {
            Clear: 'https://assets10.lottiefiles.com/packages/lf20_jbrw3hcz.json',
            Clouds: 'https://assets2.lottiefiles.com/packages/lf20_j1adxtyb.json',
            Rain: 'https://assets2.lottiefiles.com/packages/lf20_j8myq3vg.json',
            Snow: 'https://assets9.lottiefiles.com/packages/lf20_8voca2hz.json',
            Mist: 'https://assets9.lottiefiles.com/packages/lf20_tfb3estd.json',
            Default: 'https://assets8.lottiefiles.com/packages/lf20_tutvdkg0.json'
        };

        /* ======= DOM ======= */
        const searchInput = document.getElementById('searchInput');
        const searchBtn = document.getElementById('searchBtn');
        const geoBtn = document.getElementById('geoBtn');

        const placeEl = document.getElementById('place');
        const localTimeEl = document.getElementById('localTime');
        const tempEl = document.getElementById('temp');
        const descEl = document.getElementById('desc');
        const humidityEl = document.getElementById('humidity');
        const windEl = document.getElementById('wind');
        const windDirEl = document.getElementById('windDir');
        const sunTimesEl = document.getElementById('sunTimes');

        const hourlyList = document.getElementById('hourlyList');
        const daysList = document.getElementById('daysList');
        const lottieContainer = document.getElementById('lottieContainer');
        const unitToggle = document.getElementById('unitToggle');
        const unitLabel = document.getElementById('unitLabel');
        const tips = document.getElementById('tips');

        let currentUnit = 'metric'; // 'metric' => °C, 'imperial' => °F
        let currentWeatherData = null;
        let lottieAnim = null;

        /* ======= UTIL ======= */
        function kToC(k) { return Math.round(k - 273.15) }
        function kToF(k) { return Math.round((k - 273.15) * 9 / 5 + 32) }
        function msToKmh(ms) { return (ms * 3.6).toFixed(1) }
        function unixToLocalTime(ts, tzOffset) { // tzOffset in seconds
            const date = new Date((ts + tzOffset) * 1000);
            return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        }
        function hourLabelFromUnix(ts, tzOffset) {
            const date = new Date((ts + tzOffset) * 1000);
            return date.toLocaleTimeString([], { hour: '2-digit' });
        }

        /* ======= LOTTIE ======= */
        function setLottieFor(main) {
            const key = LOTTIES[main] ? main : 'Default';
            const url = LOTTIES[key];
            // destroy previous
            if (lottieAnim) { lottieAnim.destroy(); lottieAnim = null; }
            lottieAnim = lottie.loadAnimation({
                container: lottieContainer,
                renderer: 'svg',
                loop: true,
                autoplay: true,
                path: url
            });
        }

        /* ======= UI UPDATE ======= */
        function showCurrent(data) {
            currentWeatherData = data;
            const main = data.weather[0].main;
            const desc = data.weather[0].description;
            const tz = data.timezone; // seconds
            placeEl.textContent = `${data.name}, ${data.sys.country}`;
            localTimeEl.textContent = `Local: ${new Date((Date.now() / 1000 + tz) * 1000).toLocaleString([], { hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' })}`;
            // temp according to unit
            const tK = data.main.temp;
            const tempDisplay = (currentUnit === 'metric') ? `${kToC(tK)}°C` : `${kToF(tK)}°F`;
            tempEl.innerHTML = tempDisplay;
            descEl.textContent = desc;
            humidityEl.textContent = `${data.main.humidity}%`;
            windEl.textContent = `${msToKmh(data.wind.speed)} km/h`;
            windDirEl.textContent = `Wind ${data.wind.deg}°`;
            sunTimesEl.textContent = `${unixToLocalTime(data.sys.sunrise, tz)} / ${unixToLocalTime(data.sys.sunset, tz)}`;
            setLottieFor(main);
        }

        /* ======= FORECAST (5-day 3-hour) ======= */
        function showForecast(forecastData, timezone) {
            // hourly next 24 hours (from first forecast point)
            hourlyList.innerHTML = '';
            const nowUnix = Math.floor(Date.now() / 1000);
            // filter next ~24 hours (8 entries of 3-hour = 24 hours)
            const next24 = forecastData.list.filter(item => item.dt >= nowUnix).slice(0, 8);
            next24.forEach(item => {
                const el = document.createElement('div');
                el.className = 'hourCard';
                const t = hourLabelFromUnix(item.dt, timezone);
                const icon = item.weather[0].icon;
                const tempK = item.main.temp;
                const deg = currentUnit === 'metric' ? `${kToC(tempK)}°C` : `${kToF(tempK)}°F`;
                el.innerHTML = `<div class="t">${t}</div>
                    <img src="https://openweathermap.org/img/wn/${icon}@2x.png" alt="${item.weather[0].description}" style="width:46px;height:46px;margin:auto">
                    <div class="deg">${deg}</div>`;
                hourlyList.appendChild(el);
            });

            // days: aggregate by date (daily min/max)
            const daysMap = {};
            forecastData.list.forEach(item => {
                const dateStr = new Date((item.dt + timezone) * 1000).toLocaleDateString();
                if (!daysMap[dateStr]) daysMap[dateStr] = [];
                daysMap[dateStr].push(item);
            });

            const dayKeys = Object.keys(daysMap).slice(0, 5); // next 5 days
            daysList.innerHTML = '';
            dayKeys.forEach(key => {
                const arr = daysMap[key];
                let minK = Infinity, maxK = -Infinity, icon = arr[0].weather[0].icon, main = arr[0].weather[0].main;
                arr.forEach(a => { minK = Math.min(minK, a.main.temp_min); maxK = Math.max(maxK, a.main.temp_max); });
                const min = currentUnit === 'metric' ? `${kToC(minK)}°C` : `${kToF(minK)}°F`;
                const max = currentUnit === 'metric' ? `${kToC(maxK)}°C` : `${kToF(maxK)}°F`;
                // label
                const label = new Date((arr[0].dt + timezone) * 1000).toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });
                const row = document.createElement('div');
                row.className = 'dayRow';
                row.innerHTML = `<div class="leftLabel"><img src="https://openweathermap.org/img/wn/${icon}.png" alt="${main}"><div><div style="font-weight:700">${label}</div><div style="font-size:13px;color:var(--muted)">${main}</div></div></div>
                     <div style="font-weight:700">${max} / <span style="opacity:0.8">${min}</span></div>`;
                daysList.appendChild(row);
            });

        }

        /* ======= FETCH HELPERS ======= */
        async function fetchCurrentByCity(city) {
            const q = encodeURIComponent(city);
            const url = `https://api.openweathermap.org/data/2.5/weather?q=${q}&appid=${API_KEY}`;
            const res = await fetch(url);
            if (!res.ok) throw res;
            return await res.json();
        }
        async function fetchForecastByCity(city) {
            const q = encodeURIComponent(city);
            const url = `https://api.openweathermap.org/data/2.5/forecast?q=${q}&appid=${API_KEY}`;
            const res = await fetch(url);
            if (!res.ok) throw res;
            return await res.json();
        }
        async function fetchCurrentByCoords(lat, lon) {
            const url = `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&appid=${API_KEY}`;
            const res = await fetch(url);
            if (!res.ok) throw res;
            return await res.json();
        }
        async function fetchForecastByCoords(lat, lon) {
            const url = `https://api.openweathermap.org/data/2.5/forecast?lat=${lat}&lon=${lon}&appid=${API_KEY}`;
            const res = await fetch(url);
            if (!res.ok) throw res;
            return await res.json();
        }

        /* ======= MAIN ACTIONS ======= */
        async function searchCity(city) {
            if (!city || !city.trim()) { alert('Enter City Name '); return; }
            try {
                tips.textContent = 'Loading…';
                const current = await fetchCurrentByCity(city);
                showCurrent(current);
                const forecast = await fetchForecastByCity(city);
                showForecast(forecast, forecast.city.timezone);
                tips.textContent = 'Live data from OpenWeatherMap';
                // store last for offline fallback
                localStorage.setItem('lastWeather', JSON.stringify({ current, forecast, ts: Date.now() }));
            } catch (err) {
                tips.textContent = 'Error — check city name or API key';
                console.error(err);
                if (err.status === 404 || (err.status && err.status === 404)) alert('City not found!');
                else alert('Network / API error. Check console.');
                // try offline:
                const last = localStorage.getItem('lastWeather');
                if (last) {
                    const parsed = JSON.parse(last);
                    showCurrent(parsed.current);
                    showForecast(parsed.forecast, parsed.forecast.city.timezone);
                    tips.textContent = 'Showing cached data (offline)';
                }
            }
        }

        async function searchByGeo() {
            if (!navigator.geolocation) { alert('Geolocation unsupported'); return; }
            tips.textContent = 'Fetching location…';
            navigator.geolocation.getCurrentPosition(async pos => {
                try {
                    const lat = pos.coords.latitude, lon = pos.coords.longitude;
                    const current = await fetchCurrentByCoords(lat, lon);
                    showCurrent(current);
                    const forecast = await fetchForecastByCoords(lat, lon);
                    showForecast(forecast, forecast.city.timezone);
                    tips.textContent = 'Live data (geolocation)';
                    localStorage.setItem('lastWeather', JSON.stringify({ current, forecast, ts: Date.now() }));
                } catch (err) {
                    console.error(err);
                    tips.textContent = 'Geo error or API error';
                    alert('Error fetching weather by location.');
                }
            }, err => {
                console.error(err);
                tips.textContent = 'Location denied or unavailable';
                alert('Allow location access or use search.');
            }, { enableHighAccuracy: true, timeout: 10000 });
        }

        /* ======= EVENTS ======= */
        searchBtn.addEventListener('click', () => { searchCity(searchInput.value); });
        searchInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') searchCity(searchInput.value); });
        geoBtn.addEventListener('click', searchByGeo);

        unitToggle.addEventListener('click', () => {
            currentUnit = (currentUnit === 'metric') ? 'imperial' : 'metric';
            unitLabel.textContent = (currentUnit === 'metric') ? '°C' : '°F';
            // if we have currentWeatherData, re-render UI using stored currentWeatherData
            if (currentWeatherData) {
                showCurrent(currentWeatherData);
                // forecast re-render — need to re-fetch to get temps in K again (we store K from API)
                // if we have last cached forecast, re-render using it:
                const last = localStorage.getItem('lastWeather');
                if (last) {
                    const parsed = JSON.parse(last);
                    showForecast(parsed.forecast, parsed.forecast.city.timezone);
                }
            }
        });

        /* ======= On Load: try cached or use default city ======= */
        window.addEventListener('load', () => {
            unitLabel.textContent = (currentUnit === 'metric') ? '°C' : '°F';
            const cached = localStorage.getItem('lastWeather');
            if (cached) {
                try {
                    const parsed = JSON.parse(cached);
                    showCurrent(parsed.current);
                    showForecast(parsed.forecast, parsed.forecast.city.timezone);
                    tips.textContent = 'Showing cached data. Click search for fresh data.';
                    return;
                } catch (e) { }
            }
            // default demo city
            searchCity('Mumbai');
        });

        /* ======= Accessibility: keyboard focus styles (simple) ======= */
        document.addEventListener('keydown', (e) => {
            if (e.key === '/') { e.preventDefault(); searchInput.focus(); }
        });