import { getCurrentWeather, getWeatherForecast } from "./weather-api.js";
import { state } from "./state.js";

// Classify the question before checking whether a city is selected.
export function classifyQuestion(q) {
    if (/^(?:hi|hello|hey|hii+|good morning|good afternoon|good evening|good night)(?:\s+(?:there|assistant|weather assistant|buddy|friend|sir))?[!?. ]*$/.test(q))
        return "greeting";
    if (/^(?:how are you(?: doing)?(?: today)?|how is it going|what'?s up|how do you do)[!?. ]*$/.test(q))
        return "smalltalk";
    if (/^(?:thanks|thank you|thank you so much|thanks for (?:helping|your help)|thx|okay|ok|cool|great|nice|alright|got it)[!?. ]*$/.test(q))
        return "thanks";
    if (/^(?:bye|goodbye|see you(?: later)?|take care)[!?. ]*$/.test(q))
        return "bye";
    if (/^(?:who are you|what is your name|what can you do|help)[!?. ]*$/.test(q))
        return "intro";

    // These are clearly unrelated requests, even if they contain words such as "cold".
    if (/\b(?:stock market|stocks|bitcoin|coding|programming|write (?:code|an essay|a poem)|recipe|movie|cricket score|politics|mathematics|solve (?:this|a|the)|capital of|who is|who was|joke|song|football|celebrity|population|cold war|hot dog|pressure cooker)\b/.test(q))
        return "other";

    if (/\b(?:what (?:is|are|does)|define|explain|why (?:does|do|is)|how (?:does|do))\b/.test(q)) {
        if (/\b(?:humidity|atmospheric pressure|air pressure|wind chill|heat index|dew point|precipitation|rainbow|monsoon|clouds?|fog|thunderstorms?|rain|snow|wind|weather|temperature)\b/.test(q) &&
            !/\b(?:today|tomorrow|now|currently|here|in|at|for|outside|my city)\b/.test(q))
            if (!/\bwhat (?:is|are) the (?:weather|temperature|humidity|wind|pressure)\b/.test(q)) return "definition";
    }
    if (/\b(?:umbrella|rain(?:s|ing|fall|y)?|drizzle|precipitation|shower(?:s)?|snow(?:s|ing)?|thunderstorm(?:s)?)\b/.test(q)) return "rain";
    if (/\b(?:wear|clothes|clothing|jacket|sweater|outfit)\b/.test(q)) return "clothes";
    if (/\b(?:travel(?:ling|ing)?|trip|outing|picnic|outdoor(?:s)?|go outside|go out|walk|cycling)\b/.test(q)) return "travel";
    if (/\b(?:feels? like|heat index|wind chill)\b/.test(q)) return "feels";
    if (/\b(?:temperature|hot|cold|warm|cool|degrees|heat)\b/.test(q)) return "temperature";
    if (/\b(?:humidity|humid|moisture)\b/.test(q)) return "humidity";
    if (/\b(?:wind|windy|breeze|gusts?)\b/.test(q)) return "wind";
    if (/\b(?:pressure|barometer)\b/.test(q)) return "pressure";
    if (/\b(?:sunny|sunshine|cloudy|clouds|foggy|fog|sky|visibility)\b/.test(q)) return "condition";
    if (/\b(?:weather|forecast|weather conditions|climate)\b/.test(q)) return "weather";
    if (/^(?:(?:and|what about|how about|tomorrow|today|this evening|tonight|next day|later|right now|in the morning)\b)/.test(q) &&
        /^(?:(?:and|what about|how about)\s+)?(?:tomorrow|today|this evening|tonight|next day|later|right now|in the morning)[?! .]*$/.test(q))
        return state.lastWeatherTopic || "weather";
    return "other";
}

function definitionAnswer(q) {
    if (/humidity/.test(q)) return "Humidity describes how much water vapor is in the air. Relative humidity is the percentage of moisture compared with what the air can hold at its current temperature.";
    if (/pressure/.test(q)) return "Atmospheric pressure is the force exerted by the air above us. Changes in it can be associated with changing weather.";
    if (/wind chill|heat index/.test(q)) return "Those describe how weather feels to your body, taking wind or humidity into account alongside the actual temperature.";
    if (/dew point/.test(q)) return "The dew point is the temperature at which air becomes saturated and water vapor begins to condense.";
    if (/rainbow/.test(q)) return "A rainbow forms when sunlight bends, reflects and separates into colors inside water droplets.";
    if (/\brain\b/.test(q)) return "Rain forms when tiny water droplets in clouds combine and become heavy enough to fall to the ground.";
    if (/\bsnow\b/.test(q)) return "Snow forms when water vapor freezes into ice crystals in clouds, which grow and fall when conditions are cold enough.";
    if (/\bwind\b/.test(q)) return "Wind is air moving from areas of higher pressure toward areas of lower pressure, influenced by Earth's rotation and local geography.";
    if (/\btemperature\b/.test(q)) return "Temperature measures how warm or cold the air is, usually in Celsius or Fahrenheit.";
    if (/\bweather\b/.test(q)) return "Weather describes the conditions of the atmosphere at a particular place and time, including temperature, rain, wind and cloud cover.";
    if (/precipitation/.test(q)) return "Precipitation is water falling from clouds, such as rain, snow or hail.";
    if (/monsoon/.test(q)) return "A monsoon is a seasonal change in wind patterns that often brings a rainy season.";
    if (/fog/.test(q)) return "Fog is made of tiny water droplets or ice crystals suspended near the ground, reducing visibility.";
    if (/thunderstorm/.test(q)) return "A thunderstorm is a storm with lightning and thunder, sometimes accompanied by heavy rain or gusty winds.";
    return "Clouds form when water vapor condenses into tiny droplets or ice crystals in the atmosphere.";
}

// Use the city's timezone, not the device timezone, for tomorrow's forecast.
function cityDay(timestamp, timezone) {
    return new Date((timestamp + timezone) * 1000).toISOString().slice(0, 10);
}

export function findPeriod(q, weather, forecast) {
    const offset = weather.timezone || 0;
    const now = Math.floor(Date.now() / 1000);
    const today = cityDay(now, offset);
    const tomorrow = cityDay(now + 86400, offset);
    if (/\b(?:next week|next month|yesterday|last week|next year)\b/.test(q))
        return { unavailable: "I only have current weather and a five-day forecast, not historical or long-range weather." };
    const future = /\b(?:tomorrow|next day|tonight|this evening|later|in the morning|this afternoon|next (?:five|5) days|five[- ]day|5[- ]day|upcoming days|forecast|will|going to|chance|probability)\b/.test(q);
    if (!future) return null;
    const list = (forecast?.list || []).filter(item => item.dt >= now);
    let label = "over the next 24 hours";
    let items = list.filter(item => item.dt <= now + 86400);
    const dayAfterTomorrow = cityDay(now + 172800, offset);
    if (/\bday after tomorrow\b/.test(q)) {
        label = "the day after tomorrow";
        items = list.filter(item => cityDay(item.dt, offset) === dayAfterTomorrow);
    } else if (/\b(?:tomorrow|next day)\b/.test(q)) {
        label = "tomorrow";
        items = list.filter(item => cityDay(item.dt, offset) === tomorrow);
    } else if (/\b(?:tonight|this evening|this afternoon|in the morning)\b/.test(q)) {
        const morning = /morning/.test(q);
        const afternoon = /afternoon/.test(q);
        label = morning ? "this morning" : afternoon ? "this afternoon" : "this evening";
        items = list.filter(item => {
            const hour = new Date((item.dt + offset) * 1000).getUTCHours();
            return cityDay(item.dt, offset) === today && (morning ? hour < 12 : afternoon ? hour >= 12 && hour < 18 : hour >= 18);
        });
    } else if (/\b(?:next (?:five|5) days|five[- ]day|5[- ]day|upcoming days)\b/.test(q)) {
        label = "over the next five days";
        items = list;
    }
    if (!items.length) return { unavailable: "I don't have forecast data for that time yet. Try another time or search for the city again." };
    return {
        label,
        min: Math.round(Math.min(...items.map(i => i.main.temp_min ?? i.main.temp))),
        max: Math.round(Math.max(...items.map(i => i.main.temp_max ?? i.main.temp))),
        feelsMin: Math.round(Math.min(...items.map(i => i.main.feels_like))),
        feelsMax: Math.round(Math.max(...items.map(i => i.main.feels_like))),
        humidityMin: Math.min(...items.map(i => i.main.humidity)),
        humidityMax: Math.max(...items.map(i => i.main.humidity)),
        windMax: Math.max(...items.map(i => i.wind.speed)),
        pressureMin: Math.min(...items.map(i => i.main.pressure)),
        pressureMax: Math.max(...items.map(i => i.main.pressure)),
        probability: Math.round(Math.max(...items.map(i => i.pop || 0)) * 100),
        storm: items.some(i => /thunderstorm/i.test(i.weather[0].description)),
        conditions: [...new Set(items.map(i => i.weather[0].description))].slice(0, 4).join(", ")
    };
}

// A question can refer to the dashboard city or explicitly name a different city.
function extractCity(q) {
    const match = q.match(/\b(?:in|for|at)\s+([\p{L}][\p{L}\s.,'-]*?)(?=\s+(?:today|tomorrow|tonight|right now|now|this evening|this afternoon|please|like|over the next|next week|in the morning)\b|[?!]|$)/iu);
    if (!match) return null;
    const candidate = match[1].trim().replace(/[.,]+$/, "");
    if (/^(?:my city|this city|the city|here|there|the morning|the evening|the afternoon|the next|the air|the weather|your area|my area|the next five days|the next 24 hours|celsius|fahrenheit|a jacket|the day)$/i.test(candidate)) return null;
    return candidate;
}

async function fetchChatWeather(place) {
    const weather = await getCurrentWeather(place);
    let forecast = null;
    try {
        forecast = await getWeatherForecast(place);
    } catch (error) {
        console.warn("Chat forecast unavailable", error);
    }
    state.chatWeather = weather;
    state.chatForecast = forecast;
}

export async function getAIResponse(question) {
    let q = question.toLowerCase().trim().replace(/[’]/g, "'");
    let topic = classifyQuestion(q);
    // Handle greetings followed by actual questions, without treating them as weather queries alone.
    if (topic === "other" || !["greeting","smalltalk","thanks","bye","intro"].includes(topic)) {
        q = q.replace(/^(?:hi|hello|hey|good morning|good afternoon|good evening)[!,.: ]+/, "");
        topic = classifyQuestion(q);
    }
    if (topic === "greeting") return "Hello! 👋 Great to hear from you. How can I help you with the weather today?";
    if (topic === "smalltalk") return "I'm doing great, thanks for asking! How about you? Is there anything you'd like to know about the weather?";
    if (topic === "thanks") return "You're welcome! 😊 Let me know if you have any other weather questions.";
    if (topic === "bye") return "Goodbye! Take care, and have a wonderful day!";
    if (topic === "intro") return "I'm your WeatherNow assistant. I can help with temperatures, rain, forecasts, humidity, wind and weather-related plans.";
    let cityReply = null;
    if (topic === "other" && (state.awaitingCity || state.lastWeatherTopic)) {
        const followup = q.match(/^(?:what about|how about)\s+([\p{L}][\p{L}\s.,'-]{0,45})[?!]?$/iu);
        const shortCity = state.awaitingCity && q.match(/^(?:in |for )?([\p{L}][\p{L}\s.'-]{0,45})[?!]?$/iu);
        const candidate = followup?.[1] || shortCity?.[1];
        if (candidate && !/\b(?:what|who|why|how|tell|write|make|give|code|joke|recipe|movie|music|game|stock|program|capital|sports|cricket|football|math|politics)\b/.test(candidate)) {
            cityReply = candidate.trim();
            topic = state.awaitingCity?.topic || state.lastWeatherTopic;
            if (state.awaitingCity) q = state.awaitingCity.question;
        }
    }
    if (topic === "other") return "I'd love to help, but I can only answer weather-related questions. Ask me about rain, temperatures, forecasts or anything else related to weather.";
    if (topic === "definition") return definitionAnswer(q);

    const requestedCity = cityReply || extractCity(q);
    if (requestedCity && (!state.chatWeather || requestedCity.toLowerCase() !== state.chatWeather.name.toLowerCase())) {
        try { await fetchChatWeather(requestedCity); }
        catch (error) {
            return error.status === 503
                ? "The weather service is not configured or temporarily unavailable. Please try again later."
                : error.status === 404
                ? "I couldn't find that city. Could you check its name and try again?"
                : "I couldn't reach the weather service. Please try again in a moment.";
        }
    }
    const weather = state.chatWeather || state.latestWeatherData;
    if (!weather) {
        state.awaitingCity = { topic, question: q };
        return "Of course! Which city would you like me to check? Search for it above or tell me its name here.";
    }
    state.awaitingCity = null;
    state.lastWeatherTopic = topic;

    const name = weather.name;
    const t = Math.round(weather.main.temp);
    const h = weather.main.humidity;
    const c = weather.weather[0].description;
    const rainy = /rain|drizzle|thunderstorm|snow/i.test(c);
    const storm = /thunderstorm/i.test(c);
    const future = findPeriod(q, weather, state.chatForecast || (weather === state.latestWeatherData ? state.latestForecastData : null));
    if (future?.unavailable) return future.unavailable;
    const degree = v => /\bfahrenheit\b/.test(q) ? Math.round(v * 9 / 5 + 32) + "°F" : v + "°C";
    if (future) {
        const { label, min, max, probability, conditions, windMax } = future;
        const where = "In " + name + " " + label;
        switch (topic) {
            case "rain": return where + ", the highest forecast precipitation chance is " + probability + "%. " + (probability >= 40 ? "I'd carry an umbrella just in case." : "Rain looks less likely, but the forecast may change.");
            case "temperature": return where + ", temperatures are expected to range from " + degree(min) + " to " + degree(max) + ".";
            case "feels": return where + ", it could feel like " + degree(future.feelsMin) + " to " + degree(future.feelsMax) + ".";
            case "humidity": return where + ", humidity is forecast to range from " + future.humidityMin + "% to " + future.humidityMax + "%.";
            case "wind": return where + ", forecast wind speeds reach about " + windMax + " m/s.";
            case "pressure": return where + ", atmospheric pressure is forecast between " + future.pressureMin + " and " + future.pressureMax + " hPa.";
            case "condition": return where + ", the forecast includes " + conditions + ".";
            case "clothes": return where + ", expect " + degree(min) + " to " + degree(max) + ". " + (min < 15 ? "I'd take a jacket." : max >= 30 ? "I'd choose breathable, light clothing." : "Comfortable layers should work.") + (probability >= 40 ? " Bring an umbrella too." : "");
            case "travel": return where + ", expect " + conditions + " and up to " + probability + "% precipitation probability. " + (future.storm ? "Thunderstorms are possible, so check local warnings before travelling." : "Check the latest forecast and local conditions before heading out.");
            default: return where + ", expect " + conditions + ", " + degree(min) + " to " + degree(max) + ", with a maximum precipitation chance of " + probability + "%.";
        }
    }
    switch (topic) {
        case "rain":
            return rainy ? "In " + name + ", the current condition is " + c + ". I'd take an umbrella if you're heading out." : "It's " + c + " in " + name + " right now. No rain is currently reported, but you can ask me about the forecast too.";
        case "temperature": return "It's " + degree(t) + " in " + name + " right now. " + (t >= 30 ? "Quite warm out there!" : t < 15 ? "It's a bit chilly." : "It may feel fairly comfortable.");
        case "feels": return "It feels like " + degree(Math.round(weather.main.feels_like)) + " in " + name + " right now.";
        case "humidity": return "The humidity in " + name + " is " + h + "%. " + (h >= 70 ? "The air may feel quite muggy." : "Humidity is not especially high.");
        case "wind": return "Wind speed in " + name + " is currently " + weather.wind.speed + " meters per second.";
        case "pressure": return "The current atmospheric pressure in " + name + " is " + weather.main.pressure + " hPa.";
        case "condition": return "Right now in " + name + ", the weather is " + c + ".";
        case "clothes":
            return "It's " + degree(t) + " in " + name + ". " + (t >= 30 ? "I'd wear light, breathable clothes." : t >= 20 ? "Comfortable everyday clothes should work." : t >= 10 ? "I'd take a light jacket." : "I'd wear warm layers.") + (rainy ? " Don't forget an umbrella." : "");
        case "travel":
            return "It's " + c + " and " + degree(t) + " in " + name + " right now. " + (storm ? "Check for local weather warnings before heading out." : rainy ? "Rain or other precipitation may affect your plans." : "Check the forecast and local road conditions before you leave.");
        default:
            return "It's currently " + c + " in " + name + ", with a temperature of " + degree(t) + " and " + h + "% humidity. What else would you like to know?";
    }
}

