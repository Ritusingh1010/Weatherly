
const weatherForm = document.getElementById("weatherForm");
const cityInput = document.getElementById("cityInput");
const locationBtn = document.getElementById("locationBtn");

const statusMessage = document.getElementById("statusMessage");
const hourlyContainer = document.getElementById("hourlyContainer");
const forecastContainer = document.getElementById("forecastContainer");

// Show status messages
function showMessage(message, isError = false) {
    statusMessage.textContent = message;
    statusMessage.className = isError
        ? "status-message error"
        : "status-message";
}

// Weather emoji based on weather description
function getWeatherEmoji(description) {
    const text = (description || "").toLowerCase();

    if (text.includes("thunder")) return "⛈️";
    if (text.includes("rain") || text.includes("drizzle")) return "🌧️";
    if (text.includes("snow")) return "❄️";
    if (text.includes("cloud")) return "☁️";
    if (text.includes("mist") || text.includes("fog") || text.includes("haze")) return "🌫️";
    if (text.includes("clear")) return "☀️";

    return "🌤️";
}

// Convert Unix timestamp into readable time
function formatSunTime(timestamp) {
    if (!timestamp) return "--:--";

    return new Date(Number(timestamp) * 1000).toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true
    });
}

// Update date and clock
function updateClock() {
    const now = new Date();

    document.getElementById("date").textContent =
        now.toLocaleDateString("en-IN", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric"
        });

    document.getElementById("currentTime").textContent =
        now.toLocaleTimeString("en-IN", {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
            hour12: true
        });
}

updateClock();
setInterval(updateClock, 1000);

// Update current weather on the page
function updateWeatherDisplay(data) {
    document.getElementById("cityName").textContent =
        `${data.city || "Unknown"}${data.country ? ", " + data.country : ""}`;

    document.getElementById("temperature").textContent =
        `${Math.round(Number(data.temperature))}°`;

    document.getElementById("weatherDescription").textContent =
        data.description || "Weather unavailable";

    document.getElementById("humidity").textContent =
        data.humidity != null ? `${data.humidity}%` : "--";

    document.getElementById("wind").textContent =
        data.wind != null ? `${data.wind} km/h` : "--";

    document.getElementById("weatherIcon").textContent =
        getWeatherEmoji(data.description);

    document.getElementById("sunrise").textContent =
        formatSunTime(data.sunrise);

    document.getElementById("sunset").textContent =
        formatSunTime(data.sunset);
}

// Fetch current weather by city
async function getWeather(city) {
    try {
        showMessage("Getting weather for " + city + "...");

        const response = await fetch(
            `/weather?city=${encodeURIComponent(city)}`
        );

        const data = await response.json();

        if (!response.ok || data.error) {
            throw new Error(data.error || "Unable to get weather.");
        }

        updateWeatherDisplay(data);
        showMessage("Weather updated successfully.");

        await Promise.all([
            getHourlyForecast(city),
            getForecast(city)
        ]);

    } catch (error) {
        showMessage(error.message, true);
    }
}

// Fetch upcoming 3-hour forecast intervals
async function getHourlyForecast(city) {
    try {
        hourlyContainer.innerHTML =
            '<p class="loading-text">Loading upcoming forecast...</p>';

        const response = await fetch(
            `/hourly?city=${encodeURIComponent(city)}`
        );

        const data = await response.json();

        if (!response.ok || data.error) {
            throw new Error(data.error || "Forecast unavailable");
        }

        if (!Array.isArray(data) || data.length === 0) {
            throw new Error("No upcoming forecast available.");
        }

        hourlyContainer.innerHTML = "";

        data.forEach(item => {
            const card = document.createElement("div");
            card.className = "hourly-card";

            const time = item.time || "--:--";
            const description = item.description || "Weather";
            const temperature = item.temperature ?? "--";

            card.innerHTML = `
                <p class="hourly-time">${time}</p>
                <div class="hourly-icon">
                    ${getWeatherEmoji(description)}
                </div>
                <p class="hourly-temp">${Math.round(Number(temperature))}°</p>
                <p class="hourly-description">${description}</p>
            `;

            hourlyContainer.appendChild(card);
        });

    } catch (error) {
        hourlyContainer.innerHTML =
            '<p class="loading-text">Unable to load upcoming forecast.</p>';
    }
}

// Fetch 5-day forecast
async function getForecast(city) {
    try {
        forecastContainer.innerHTML =
            '<p class="loading-text">Loading 5-day forecast...</p>';

        const response = await fetch(
            `/forecast?city=${encodeURIComponent(city)}`
        );

        const data = await response.json();

        if (!response.ok || data.error) {
            throw new Error(data.error || "Unable to load forecast");
        }

        // Accept either an array or an object containing forecast data
        const forecastList = Array.isArray(data)
            ? data
            : (data.forecast || data.list || data.data || []);

        if (!Array.isArray(forecastList) || forecastList.length === 0) {
            throw new Error("No forecast data available");
        }

        // Group forecast entries by date
        const dailyData = {};

        forecastList.forEach(item => {
            const dateValue =
                item.date || item.datetime || item.dt_txt || item.time;

            if (!dateValue) return;

            const date = new Date(
                typeof dateValue === "number"
                    ? dateValue * 1000
                    : dateValue
            );

            if (isNaN(date.getTime())) return;

            const key = date.toLocaleDateString("en-CA");

            const temp = Number(
                item.temperature ??
                item.temp ??
                item.temp_max ??
                item.main?.temp
            );

            if (!dailyData[key]) {
                dailyData[key] = {
                    date,
                    temperatures: [],
                    description: item.description ||
                        item.weather?.[0]?.description || "Weather",
                };
            }

            if (Number.isFinite(temp)) {
                dailyData[key].temperatures.push(temp);
            }
        });

        const days = Object.values(dailyData).slice(0, 5);

        if (days.length === 0) {
            throw new Error("Could not read forecast dates.");
        }

        forecastContainer.innerHTML = "";

        days.forEach(day => {
            const dayName = day.date.toLocaleDateString("en-IN", {
                weekday: "long",
                day: "numeric",
                month: "short"
            });

            const high = day.temperatures.length
                ? Math.round(Math.max(...day.temperatures))
                : "--";

            const low = day.temperatures.length
                ? Math.round(Math.min(...day.temperatures))
                : "--";

            const row = document.createElement("div");
            row.className = "forecast-day";

            row.innerHTML = `
                <p class="forecast-day-name">${dayName}</p>
                <div class="forecast-condition">
                    <span>${getWeatherEmoji(day.description)}</span>
                    ${day.description}
                </div>
                <div></div>
                <p class="forecast-temperatures">
                    ${high}° <small>${low}°</small>
                </p>
            `;

            forecastContainer.appendChild(row);
        });

    } catch (error) {
        forecastContainer.innerHTML =
            '<p class="loading-text">Unable to load 5-day forecast. Check your forecast API response.</p>';
    }
}

// Search form
weatherForm.addEventListener("submit", function(event) {
    event.preventDefault();

    const city = cityInput.value.trim();

    if (city) {
        getWeather(city);
    }
});

// Current location
locationBtn.addEventListener("click", function() {
    if (!navigator.geolocation) {
        showMessage("Your browser does not support location.", true);
        return;
    }

    showMessage("Finding your location...");

    navigator.geolocation.getCurrentPosition(
        async function(position) {
            try {
                const lat = position.coords.latitude;
                const lon = position.coords.longitude;

                const response = await fetch(
                    `/weather/location?lat=${lat}&lon=${lon}`
                );

                const data = await response.json();

                if (!response.ok || data.error) {
                    throw new Error(data.error || "Unable to get location weather.");
                }

                updateWeatherDisplay(data);
                showMessage("Weather updated for your current location.");

                await Promise.all([
                    getHourlyForecast(data.city),
                    getForecast(data.city)
                ]);

            } catch (error) {
                showMessage(error.message, true);
            }
        },
        function() {
            showMessage(
                "Location permission was not granted. Please search for a city.",
                true
            );
        }
    );
});

// Load default city when the app opens
getWeather("Lucknow");

/* =================================
   WEATHERLY FAVOURITE CITIES
================================= */

(function () {
    const favoriteCityInput = document.getElementById("favoriteCityInput");
    const addFavoriteBtn = document.getElementById("addFavoriteBtn");
    const favoritesContainer = document.getElementById("favoritesContainer");

    if (!favoriteCityInput || !addFavoriteBtn || !favoritesContainer) {
        return;
    }

    let favoriteCities = [];

    try {
        favoriteCities = JSON.parse(
            localStorage.getItem("weatherlyFavorites") || "[]"
        );

        if (!Array.isArray(favoriteCities)) {
            favoriteCities = [];
        }
    } catch (error) {
        favoriteCities = [];
    }

    function saveFavoriteCities() {
        localStorage.setItem(
            "weatherlyFavorites",
            JSON.stringify(favoriteCities)
        );
    }

    function displayFavoriteCities() {
        favoritesContainer.innerHTML = "";

        favoriteCities.forEach(function (city, index) {
            const cityCard = document.createElement("div");
            cityCard.className = "favorite-city";

            const openButton = document.createElement("button");
            openButton.className = "favorite-open";
            openButton.textContent = "📍 " + city;

            openButton.addEventListener("click", function () {
                if (typeof getWeather === "function") {
                    getWeather(city);
                } else {
                    alert("Weather function is not available.");
                }
            });

            const removeButton = document.createElement("button");
            removeButton.className = "favorite-remove";
            removeButton.textContent = "✕";
            removeButton.title = "Remove city";

            removeButton.addEventListener("click", function () {
                favoriteCities.splice(index, 1);
                saveFavoriteCities();
                displayFavoriteCities();
            });

            cityCard.appendChild(openButton);
            cityCard.appendChild(removeButton);

            favoritesContainer.appendChild(cityCard);
        });
    }

    function addFavoriteCity() {
        const city = favoriteCityInput.value.trim();

        if (!city) {
            alert("Please enter a city name!");
            return;
        }

        const alreadyExists = favoriteCities.some(function (item) {
            return item.toLowerCase() === city.toLowerCase();
        });

        if (alreadyExists) {
            alert("This city is already saved!");
            return;
        }

        favoriteCities.push(city);
        saveFavoriteCities();
        displayFavoriteCities();

        favoriteCityInput.value = "";
    }

    addFavoriteBtn.addEventListener("click", addFavoriteCity);

    favoriteCityInput.addEventListener("keydown", function (event) {
        if (event.key === "Enter") {
            addFavoriteCity();
        }
    });

    displayFavoriteCities();
})();

/* =================================
   WEATHERLY LIVE AQI FUNCTION
================================= */

async function getAirQuality(city) {
    if (!city) return;

    const aqiValue = document.getElementById("aqiValue");
    const aqiStatus = document.getElementById("aqiStatus");
    const pm25Value = document.getElementById("pm25Value");
    const pm10Value = document.getElementById("pm10Value");
    const no2Value = document.getElementById("no2Value");
    const o3Value = document.getElementById("o3Value");
    const aqiMessage = document.getElementById("aqiMessage");

    if (!aqiValue || !aqiStatus) return;

    aqiMessage.textContent = "Loading air quality...";

    try {
        const response = await fetch(
            `/air-quality?city=${encodeURIComponent(city)}`
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Unable to load AQI");
        }

        aqiValue.textContent = data.aqi;
        aqiStatus.textContent = data.status;

        pm25Value.textContent = data.pm2_5 + " µg/m³";
        pm10Value.textContent = data.pm10 + " µg/m³";
        no2Value.textContent = data.no2 + " µg/m³";
        o3Value.textContent = data.o3 + " µg/m³";

        const colors = {
            1: "#75d6a1",
            2: "#a6d66f",
            3: "#f5c451",
            4: "#f08a55",
            5: "#ed626b"
        };

        const messages = {
            1: "Air quality is good.",
            2: "Air quality is fair.",
            3: "Air quality is moderate.",
            4: "Air quality is poor.",
            5: "Air quality is very poor."
        };

        const selectedColor = colors[data.aqi] || "#ffffff";

        aqiValue.style.color = selectedColor;
        aqiStatus.style.color = selectedColor;

        aqiMessage.textContent =
            messages[data.aqi] || "Air quality information updated.";

    } catch (error) {
        aqiValue.textContent = "--";
        aqiStatus.textContent = "Unavailable";
        aqiMessage.textContent = error.message;
    }
}

/* Automatically update AQI when the displayed city changes */

const cityNameElement = document.getElementById("cityName");

if (cityNameElement) {
    let previousCity = "";

    const cityObserver = new MutationObserver(function () {
        const city = cityNameElement.textContent.trim();

        if (
            city &&
            city !== previousCity &&
            city !== "Search a city"
        ) {
            previousCity = city;
            getAirQuality(city);
        }
    });

    cityObserver.observe(cityNameElement, {
        childList: true,
        characterData: true,
        subtree: true
    });
}

/* =================================
   WEATHERLY ADVANCED WEATHER DETAILS
================================= */

async function getAdvancedWeather(city) {

    if (!city) return;

    const uvValue = document.getElementById("uvValue");
    const visibilityValue = document.getElementById("visibilityValue");
    const pressureValue = document.getElementById("pressureValue");
    const cloudValue = document.getElementById("cloudValue");
    const advancedMessage = document.getElementById("advancedMessage");

    if (!uvValue || !visibilityValue || !pressureValue || !cloudValue) {
        return;
    }

    advancedMessage.textContent = "Loading advanced weather details...";

    try {

        const response = await fetch(
            `/advanced-weather?city=${encodeURIComponent(city)}`
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Unable to load weather details");
        }

        uvValue.textContent =
            data.uv_index !== null && data.uv_index !== undefined
                ? data.uv_index
                : "N/A";

        visibilityValue.textContent = data.visibility + " km";

        pressureValue.textContent = data.pressure + " hPa";

        cloudValue.textContent = data.clouds + "%";

        advancedMessage.textContent =
            "Advanced weather details updated for " + data.city + ".";

    } catch (error) {

        uvValue.textContent = "--";
        visibilityValue.textContent = "--";
        pressureValue.textContent = "--";
        cloudValue.textContent = "--";

        advancedMessage.textContent = error.message;
    }
}

/* Automatically update details when city changes */

const advancedCityElement = document.getElementById("cityName");

if (advancedCityElement) {

    let previousAdvancedCity = "";

    const advancedObserver = new MutationObserver(function () {

        const city = advancedCityElement.textContent.trim();

        if (
            city &&
            city !== previousAdvancedCity &&
            city !== "Search a city"
        ) {
            previousAdvancedCity = city;
            getAdvancedWeather(city);
        }

    });

    advancedObserver.observe(advancedCityElement, {
        childList: true,
        characterData: true,
        subtree: true
    });
}

/* =================================
   WEATHERLY HOURLY TEMPERATURE GRAPH
================================= */

let hourlyTemperatureChart = null;

async function loadHourlyTemperatureChart(city) {

    const canvas = document.getElementById("hourlyTemperatureChart");
    const message = document.getElementById("hourlyChartMessage");

    if (!canvas || !message || !city) return;

    message.textContent = "Loading temperature graph...";

    try {

        const response = await fetch(
            `/hourly?city=${encodeURIComponent(city)}`
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Unable to load hourly data");
        }

        const hourlyData = Array.isArray(data) ? data : data.hourly;

        if (!hourlyData || hourlyData.length === 0) {
            throw new Error("No hourly data available");
        }

        const labels = hourlyData.map(item =>
            item.time || item.dt_txt || item.datetime || ""
        );

        const temperatures = hourlyData.map(item =>
            Number(item.temperature ?? item.temp)
        );

        if (temperatures.some(value => !Number.isFinite(value))) {
            throw new Error("Temperature data format is incorrect");
        }

        if (hourlyTemperatureChart) {
            hourlyTemperatureChart.destroy();
        }

        hourlyTemperatureChart = new Chart(canvas, {

            type: "line",

            data: {
                labels: labels,

                datasets: [{
                    label: "Temperature (°C)",
                    data: temperatures,
                    borderWidth: 3,
                    tension: 0.4,
                    fill: true,
                    pointRadius: 5
                }]
            },

            options: {
                responsive: true,
                maintainAspectRatio: true,

                plugins: {
                    legend: {
                        labels: {
                            color: "#ffffff"
                        }
                    }
                },

                scales: {
                    x: {
                        ticks: {
                            color: "#aab8d0"
                        },
                        grid: {
                            color: "rgba(255,255,255,0.08)"
                        }
                    },

                    y: {
                        ticks: {
                            color: "#aab8d0"
                        },
                        grid: {
                            color: "rgba(255,255,255,0.08)"
                        },
                        title: {
                            display: true,
                            text: "Temperature (°C)",
                            color: "#ffffff"
                        }
                    }
                }
            }
        });

        message.textContent = "Hourly temperature graph for " + city;

    } catch (error) {

        message.textContent = error.message;

    }
}

/* Automatically update graph when city changes */

const graphCityElement = document.getElementById("cityName");

if (graphCityElement) {

    let previousGraphCity = "";

    const graphObserver = new MutationObserver(() => {

        const city = graphCityElement.textContent.trim();

        if (city && city !== previousGraphCity) {

            previousGraphCity = city;

            loadHourlyTemperatureChart(city);
        }

    });

    graphObserver.observe(graphCityElement, {
        childList: true,
        characterData: true,
        subtree: true
    });
}

/* =================================
   WEATHERLY 5-DAY TEMPERATURE GRAPH
================================= */

let fiveDayTemperatureChart = null;

async function loadFiveDayTemperatureChart(city) {

    const canvas = document.getElementById("fiveDayTemperatureChart");
    const message = document.getElementById("fiveDayChartMessage");

    if (!canvas || !message || !city) return;

    message.textContent = "Loading 5-day forecast...";

    try {

        const response = await fetch(
            `/forecast?city=${encodeURIComponent(city)}`
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Unable to load forecast");
        }

        if (!Array.isArray(data) || data.length === 0) {
            throw new Error("No forecast data available");
        }

        const labels = data.map(item => item.date);

        const temperatures = data.map(item =>
            Number(item.temperature)
        );

        if (temperatures.some(value => !Number.isFinite(value))) {
            throw new Error("Invalid temperature data");
        }

        if (fiveDayTemperatureChart) {
            fiveDayTemperatureChart.destroy();
        }

        fiveDayTemperatureChart = new Chart(canvas, {

            type: "line",

            data: {
                labels: labels,

                datasets: [{
                    label: "Temperature (°C)",
                    data: temperatures,
                    borderWidth: 3,
                    tension: 0.4,
                    fill: true,
                    pointRadius: 5
                }]
            },

            options: {
                responsive: true,

                plugins: {
                    legend: {
                        labels: {
                            color: "#ffffff"
                        }
                    }
                },

                scales: {
                    x: {
                        ticks: {
                            color: "#aab8d0"
                        },
                        grid: {
                            color: "rgba(255,255,255,0.08)"
                        }
                    },

                    y: {
                        ticks: {
                            color: "#aab8d0"
                        },
                        grid: {
                            color: "rgba(255,255,255,0.08)"
                        },
                        title: {
                            display: true,
                            text: "Temperature (°C)",
                            color: "#ffffff"
                        }
                    }
                }
            }
        });

        message.textContent = "5-day temperature forecast for " + city;

    } catch (error) {

        message.textContent = error.message;

    }
}

/* Automatically update graph when city changes */

const fiveDayCityElement = document.getElementById("cityName");

if (fiveDayCityElement) {

    let previousFiveDayCity = "";

    const fiveDayObserver = new MutationObserver(() => {

        const city = fiveDayCityElement.textContent.trim();

        if (city && city !== previousFiveDayCity) {

            previousFiveDayCity = city;

            loadFiveDayTemperatureChart(city);
        }

    });

    fiveDayObserver.observe(fiveDayCityElement, {
        childList: true,
        characterData: true,
        subtree: true
    });
}

/* =================================
   WEATHERLY HUMIDITY FORECAST GRAPH
================================= */

let humidityChart = null;

async function loadHumidityChart(city) {

    const canvas = document.getElementById("humidityChart");
    const message = document.getElementById("humidityChartMessage");

    if (!canvas || !message || !city) return;

    message.textContent = "Loading humidity forecast...";

    try {

        const response = await fetch(
            `/forecast?city=${encodeURIComponent(city)}`
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Unable to load humidity");
        }

        if (!Array.isArray(data) || data.length === 0) {
            throw new Error("No humidity data available");
        }

        const labels = data.map(item => item.date);

        const humidityValues = data.map(item =>
            Number(item.humidity)
        );

        if (humidityValues.some(value => !Number.isFinite(value))) {
            throw new Error("Invalid humidity data");
        }

        if (humidityChart) {
            humidityChart.destroy();
        }

        humidityChart = new Chart(canvas, {

            type: "line",

            data: {
                labels: labels,

                datasets: [{
                    label: "Humidity (%)",
                    data: humidityValues,
                    borderWidth: 3,
                    tension: 0.4,
                    fill: true,
                    pointRadius: 5
                }]
            },

            options: {
                responsive: true,

                plugins: {
                    legend: {
                        labels: {
                            color: "#ffffff"
                        }
                    }
                },

                scales: {
                    x: {
                        ticks: {
                            color: "#aab8d0"
                        }
                    },

                    y: {
                        min: 0,
                        max: 100,
                        ticks: {
                            color: "#aab8d0"
                        },
                        title: {
                            display: true,
                            text: "Humidity (%)",
                            color: "#ffffff"
                        }
                    }
                }
            }
        });

        message.textContent = "5-day humidity forecast for " + city;

    } catch (error) {

        message.textContent = error.message;

    }
}

/* Automatically update humidity graph */

const humidityCityElement = document.getElementById("cityName");

if (humidityCityElement) {

    let previousHumidityCity = "";

    const humidityObserver = new MutationObserver(() => {

        const city = humidityCityElement.textContent.trim();

        if (city && city !== previousHumidityCity) {

            previousHumidityCity = city;

            loadHumidityChart(city);
        }

    });

    humidityObserver.observe(humidityCityElement, {
        childList: true,
        characterData: true,
        subtree: true
    });
}

/* =================================
   WEATHERLY CITY COMPARISON
================================= */

async function compareCityWeather() {

    const cityOne = document.getElementById("cityOne").value.trim();
    const cityTwo = document.getElementById("cityTwo").value.trim();

    const result = document.getElementById("comparisonResult");
    const message = document.getElementById("comparisonMessage");

    if (!cityOne || !cityTwo) {
        message.textContent = "Please enter both city names.";
        result.innerHTML = "";
        return;
    }

    if (cityOne.toLowerCase() === cityTwo.toLowerCase()) {
        message.textContent = "Please enter two different cities.";
        result.innerHTML = "";
        return;
    }

    message.textContent = "Comparing weather...";
    result.innerHTML = "";

    try {

        const [responseOne, responseTwo] = await Promise.all([
            fetch(`/weather?city=${encodeURIComponent(cityOne)}`),
            fetch(`/weather?city=${encodeURIComponent(cityTwo)}`)
        ]);

        const [dataOne, dataTwo] = await Promise.all([
            responseOne.json(),
            responseTwo.json()
        ]);

        if (!responseOne.ok || !responseTwo.ok) {
            throw new Error("Unable to fetch weather for one or both cities.");
        }

        const cities = [dataOne, dataTwo];

        result.innerHTML = cities.map(data => `
            <div class="comparison-card">
                <h3>${data.city}, ${data.country}</h3>
                <p>🌡️ Temperature: ${data.temperature}°C</p>
                <p>🌤️ Weather: ${data.description}</p>
                <p>💧 Humidity: ${data.humidity}%</p>
                <p>💨 Wind: ${data.wind}</p>
            </div>
        `).join("");

        message.textContent =
            `Weather comparison: ${dataOne.city} vs ${dataTwo.city}`;

    } catch (error) {

        result.innerHTML = "";
        message.textContent = error.message;

    }
}

/* Compare button click */

const compareButton = document.getElementById("compareCitiesBtn");

if (compareButton) {
    compareButton.addEventListener("click", compareCityWeather);
}

// =================================
// WEATHER ALERTS JAVASCRIPT
// =================================

async function getWeatherAlerts(city) {

    const container = document.getElementById("weatherAlertsContainer");
    const message = document.getElementById("weatherAlertsMessage");

    if (!container || !city) return;

    container.innerHTML = `
        <p id="weatherAlertsMessage">Checking weather alerts...</p>
    `;

    try {
        const response = await fetch(
            `/weather-alerts?city=${encodeURIComponent(city)}`
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Unable to load alerts.");
        }

        if (!data.alerts || data.alerts.length === 0) {
            container.innerHTML = "<p>No weather alerts available.</p>";
            return;
        }

        container.innerHTML = data.alerts.map(alert => `
            <div class="weather-alert ${alert.type}">
                <h3>${alert.type === "danger" ? "🚨" :
                      alert.type === "warning" ? "⚠️" : "✅"}
                    ${alert.title}
                </h3>
                <p>${alert.message}</p>
            </div>
        `).join("");

    } catch (error) {
        container.innerHTML = `
            <p id="weatherAlertsMessage">${error.message}</p>
        `;
    }
}

// Automatically update alerts when city changes

const alertsCityObserver = new MutationObserver(() => {
    const cityElement = document.getElementById("cityName");

    if (cityElement && cityElement.textContent.trim()) {
        getWeatherAlerts(cityElement.textContent.trim());
    }
});

const alertsCityElement = document.getElementById("cityName");

if (alertsCityElement) {
    alertsCityObserver.observe(alertsCityElement, {
        childList: true,
        characterData: true,
        subtree: true
    });
}
