import { getCurrentWeather, getWeatherForecast } from "./weather-api.js";
import { state } from "./state.js";

// Select the HTML elements
const searchForm = document.getElementById("searchForm");
const city = document.getElementById("city");
const search = document.getElementById("search");
const status = document.getElementById("status");

const weatherInfo = document.getElementById("weatherInfo");
const cityName = document.getElementById("cityName");
const condition = document.getElementById("condition");
const weatherIcon = document.getElementById("weatherIcon");
const temp = document.getElementById("temp");
const feelsLikeElement = document.getElementById("feelsLike");
const humidity = document.getElementById("humidity");
const wind = document.getElementById("wind");
const pressure = document.getElementById("pressure");
const unitToggle = document.getElementById("unitToggle");

const forecastSection = document.getElementById("forecastSection");
const forecastContainer = document.getElementById("forecastContainer");

let currentTemp = null;
let currentFeelsLike = null;
let currentUnit = "C";

// Search when the form is submitted


export async function getWeather() {
    const cityValue = city.value.trim();

    if (cityValue === "") {
        status.textContent = "Please enter a city name.";
        return;
    }

    status.textContent = "Loading weather...";
    search.disabled = true;

    try {
        const data = await getCurrentWeather(cityValue);
        state.latestWeatherData = data;
        state.latestForecastData = null;
        state.chatWeather = data;
        state.chatForecast = null;
        state.lastWeatherTopic = null;
        state.awaitingCity = null;
        // Store temperature in Celsius
        currentTemp = data.main.temp;
        currentFeelsLike = data.main.feels_like;
        currentUnit = "C";

        // Update city information
        cityName.textContent = `${data.name}, ${data.sys.country}`;
        condition.textContent = data.weather[0].description;

        // Weather icon
        const iconCode = data.weather[0].icon;

        weatherIcon.src =
            `https://openweathermap.org/img/wn/${iconCode}@2x.png`;

        weatherIcon.alt = data.weather[0].description;

        // Weather details
        humidity.textContent = `${data.main.humidity}%`;
        wind.textContent = `${data.wind.speed} m/s`;
        pressure.textContent = `${data.main.pressure} hPa`;

        updateTemperature();

        // Display current weather
        weatherInfo.hidden = false;
        status.textContent = "";

        // Load forecast once
        await getForecast(cityValue);

    } catch (error) {
        status.textContent = error.message;
        console.error("Weather Error:", error);

    } finally {
        search.disabled = false;
    }
}

// Celsius and Fahrenheit conversion
function updateTemperature() {
    if (currentTemp === null) return;

    let temperature = currentTemp;
    let feelsLike = currentFeelsLike;

    if (currentUnit === "F") {
        temperature = (currentTemp * 9 / 5) + 32;
        feelsLike = (currentFeelsLike * 9 / 5) + 32;
    }

    temp.textContent =
        `${Math.round(temperature)}°${currentUnit}`;

    feelsLikeElement.textContent =
        `Feels like: ${Math.round(feelsLike)}°${currentUnit}`;

    unitToggle.textContent =
        currentUnit === "C" ? "Switch to °F" : "Switch to °C";
}

// Temperature toggle button


// Get five-day forecast
async function getForecast(cityValue) {
    try {
        const data = await getWeatherForecast(cityValue);

        state.latestForecastData = data;
        if (state.chatWeather === state.latestWeatherData) state.chatForecast = data;

        // Group forecast entries by date
        const dailyForecasts = {};

        data.list.forEach((item) => {
            const dateKey = item.dt_txt.split(" ")[0];

            if (!dailyForecasts[dateKey]) {
                dailyForecasts[dateKey] = [];
            }

            dailyForecasts[dateKey].push(item);
        });

        // Get five available dates
        const dates = Object.keys(dailyForecasts).slice(0, 5);

        forecastContainer.innerHTML = "";

        dates.forEach((dateKey) => {
            const dayItems = dailyForecasts[dateKey];

            // Find forecast closest to midday
            const representative = dayItems.reduce((closest, item) => {
                const hour = Number(item.dt_txt.split(" ")[1].slice(0, 2));

                const closestHour =
                    Number(closest.dt_txt.split(" ")[1].slice(0, 2));

                return Math.abs(hour - 12) < Math.abs(closestHour - 12)
                    ? item
                    : closest;
            });

            // Calculate minimum and maximum temperatures
            const temperatures = dayItems.map(
                (item) => item.main.temp
            );

            const minTemp = Math.round(Math.min(...temperatures));
            const maxTemp = Math.round(Math.max(...temperatures));

            // Calculate maximum rain probability
            const rainChance = Math.round(
                Math.max(...dayItems.map((item) => item.pop || 0)) * 100
            );

            // Format date
            const date = new Date(`${dateKey}T12:00:00`);

            const dayName = date.toLocaleDateString("en-US", {
                weekday: "short"
            });

            const formattedDate = date.toLocaleDateString("en-US", {
                day: "numeric",
                month: "short"
            });

            // Weather icon
            const iconCode = representative.weather[0].icon;

            // Create forecast card
            const card = document.createElement("article");

            card.className = "forecastCard";

            card.innerHTML = `
                <div>
                    <div class="forecast-day">${dayName}</div>
                    <div class="forecast-date">${formattedDate}</div>
                </div>

                <img
                    src="https://openweathermap.org/img/wn/${iconCode}.png"
                    alt=""
                >

                <div class="forecast-temperatures">
                    ${maxTemp}° / ${minTemp}°
                </div>

                <div class="rain-chance">
                    💧 ${rainChance}%
                </div>
            `;

            card.querySelector("img").alt = representative.weather[0].description;
            forecastContainer.appendChild(card);
        });

        // Display forecast section
        forecastSection.hidden = false;

    } catch (error) {
        forecastSection.hidden = true;

        status.textContent =
            `Current weather loaded, but forecast failed: ${error.message}`;

        console.error("Forecast Error:", error);
    }
}


export function initDashboard() {
    searchForm.addEventListener("submit", (event) => {
        event.preventDefault();
        getWeather();
    });
    unitToggle.addEventListener("click", () => {
        if (currentTemp === null) return;
        currentUnit = currentUnit === "C" ? "F" : "C";
        updateTemperature();
    });
}
