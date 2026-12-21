// This file runs on the server, never in a visitor's browser.
const OPENWEATHER_BASE = "https://api.openweathermap.org/data/2.5/";
const ALLOWED_KINDS = new Set(["weather", "forecast"]);

function fail(message, status, extraHeaders = {}) {
    return Response.json({ message }, {
        status,
        headers: { "Cache-Control": "no-store", ...extraHeaders }
    });
}

// Select only fields needed by the dashboard and assistant.
function weatherFields(item) {
    const { temp, temp_min, temp_max, feels_like, humidity, pressure } = item.main;
    const description = String(item.weather[0].description);
    const icon = String(item.weather[0].icon);
    if (!/^\d{2}[dn]$/.test(icon)) throw new Error("Invalid icon");
    return {
        main: { temp, temp_min, temp_max, feels_like, humidity, pressure },
        weather: [{ description, icon }],
        wind: { speed: item.wind.speed }
    };
}

function selectData(data, kind) {
    if (kind === "weather") {
        return {
            name: data.name,
            sys: { country: data.sys.country },
            timezone: data.timezone,
            ...weatherFields(data)
        };
    }

    return {
        list: data.list.slice(0, 40).map(item => ({
            dt: item.dt,
            dt_txt: item.dt_txt,
            pop: item.pop,
            ...weatherFields(item)
        }))
    };
}

// Standard Web Request / Response API; Vercel and our local dev server use this handler.
export async function handleWeatherRequest(request) {
    if (request.method !== "GET") {
        return fail("Only GET requests are allowed.", 405, { Allow: "GET" });
    }

    const params = new URL(request.url).searchParams;
    const kind = params.get("kind");
    const city = (params.get("city") || "").trim();

    // Reject multiple or unknown query parameters, and only allow known operations.
    if (params.getAll("city").length !== 1 ||
        params.getAll("kind").length !== 1 ||
        [...params.keys()].some(key => !["kind", "city"].includes(key)) ||
        !ALLOWED_KINDS.has(kind)) {
        return fail("Invalid weather request. Use kind=weather or kind=forecast.", 400);
    }

    if (!city || city.length > 100 || !/^[\p{L}\p{M}\p{N}\s.,'’-]+$/u.test(city) || /[\r\n\t]/.test(city)) {
        return fail("Please enter a valid city name.", 400);
    }

    const apiKey = process.env.OPENWEATHER_API_KEY?.trim();
    if (!apiKey || apiKey === "YOUR_OPENWEATHER_API_KEY") {
        return fail("Weather service is not configured. Set the server environment variable.", 503);
    }

    const upstream = new URL(kind, OPENWEATHER_BASE);
    upstream.search = new URLSearchParams({
        q: city,
        appid: apiKey,
        units: "metric"
    }).toString();

    try {
        // No redirects to other hosts, and avoid requests hanging indefinitely.
        const response = await fetch(upstream, {
            signal: AbortSignal.timeout(10000),
            redirect: "error"
        });

        if (response.status === 404) return fail("City not found. Please check the spelling.", 404);
        if (response.status === 401 || response.status === 403) {
            return fail("Weather service authorization failed. Check the server configuration.", 503);
        }
        if (response.status === 429) {
            return fail("Weather service is busy. Please try again later.", 429);
        }
        if (!response.ok) return fail("Weather data is temporarily unavailable.", 502);

        // Do not forward raw upstream messages, headers, credentials, or URLs.
        const data = selectData(await response.json(), kind);

        return Response.json(data, {
            headers: { "Cache-Control": "public, max-age=60, s-maxage=120, stale-while-revalidate=60" }
        });

    } catch (error) {
        // Avoid logging upstream URLs/exception messages, which can contain credentials.
        return fail("Weather service could not be reached. Please try again.", 502);
    }
}

// Vercel standalone function entry point.
export default { fetch: handleWeatherRequest };
