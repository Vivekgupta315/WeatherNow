// Browser-side requests go only to our same-origin backend.
// No OpenWeatherMap credential is included in client JavaScript.
async function requestWeather(kind, city) {
    const params = new URLSearchParams({ kind, city: city.trim() });
    const response = await fetch("/api/weather?" + params.toString());
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
        const error = new Error(body.message || "Unable to load weather.");
        error.status = response.status;
        throw error;
    }
    return body;
}

export function getCurrentWeather(city) {
    return requestWeather("weather", city);
}

export function getWeatherForecast(city) {
    return requestWeather("forecast", city);
}
