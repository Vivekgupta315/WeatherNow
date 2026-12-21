import test from "node:test";
import assert from "node:assert/strict";
import { state } from "../public/js/state.js";
import { getAIResponse } from "../public/js/assistant.js";
import { getCurrentWeather } from "../public/js/weather-api.js";

const weather = {
    name: "Guwahati", sys: { country: "IN" }, timezone: 19800,
    main: { temp: 26, feels_like: 28, humidity: 72, pressure: 1012 },
    wind: { speed: 3 },
    weather: [{ description: "clear sky", icon: "01d" }]
};
const now = new Date();
const tomorrow = new Date(now.getTime() + 24*3600*1000);
const forecast = { list: [{
    dt: Math.floor(tomorrow.getTime()/1000),
    dt_txt: tomorrow.toISOString().slice(0,19).replace("T"," "),
    main: { temp: 28, temp_min: 26, temp_max: 30, feels_like: 29, humidity: 75, pressure: 1010 },
    wind: { speed: 4 },
    weather: [{ description: "light rain", icon: "10d" }],
    pop: .8
}] };

function resetState() {
    Object.keys(state).forEach(key => state[key] = null);
}

function createElement(id = "") {
    const listeners = {};
    return {
        id, value: "", textContent: "", children: [],
        hidden: true, disabled: false, classList: { toggle(){} },
        setAttribute(){},
        addEventListener(name, callback){ listeners[name] = callback; },
        appendChild(child){ this.children.push(child); },
        fire(name, data = {}) { return listeners[name]?.({preventDefault(){}, ...data}); },
        click(){ return this.fire("click"); },
        querySelector(){ return createElement(); }
    };
}

class FakeRecognition {
    static instance;
    constructor(){ FakeRecognition.instance = this; }
    start(){ this.onstart?.(); }
    stop(){ this.onend?.(); }
    abort(){ this.onerror?.({error:"aborted"}); this.onend?.(); }
}

test("assistant module: greetings, scope, definitions, weather context, forecasts", async () => {
    resetState();
    assert.match(await getAIResponse("hello"), /Hello/);
    assert.match(await getAIResponse("how are you today"), /doing great/);
    assert.match(await getAIResponse("write code"), /only answer weather/);
    assert.match(await getAIResponse("what is humidity"), /water vapor/);
    assert.match(await getAIResponse("what is the weather"), /Which city/);
    state.chatWeather = weather;
    state.latestWeatherData = weather;
    state.chatForecast = forecast;
    state.latestForecastData = forecast;
    assert.match(await getAIResponse("hello"), /Hello/);
    assert.match(await getAIResponse("what is the temperature"), /26°C/);
    assert.match(await getAIResponse("should I carry an umbrella"), /No rain/);
    assert.match(await getAIResponse("will it rain tomorrow"), /80%/);
    assert.match(await getAIResponse("what about tomorrow"), /80%/);
    assert.match(await getAIResponse("what is the capital of India"), /only answer weather/);
});

test("browser API module uses only same-origin API and no secret", async () => {
    globalThis.fetch = async (url) => {
        const parsed = new URL(url, "http://localhost");
        assert.equal(parsed.pathname, "/api/weather");
        assert.equal(parsed.searchParams.get("city"), "Guwahati");
        assert.equal(parsed.searchParams.get("kind"), "weather");
        assert.equal(parsed.searchParams.has("appid"), false);
        return {ok: true, json: async () => weather};
    };
    assert.equal((await getCurrentWeather("Guwahati")).name, "Guwahati");
    globalThis.fetch = async () => ({ok:false,status:404,json:async()=>({message:"city not found"})});
    await assert.rejects(getCurrentWeather("invalid"), error => error.status === 404);
});
test("entrypoint: dashboard, chat, button wiring and simulated speech", async () => {
    resetState();
    const elements = {};
    const suggestions = [createElement()];
    suggestions[0].textContent = "Should I carry an umbrella?";
    globalThis.document = {
        getElementById(id){ return elements[id] ??= createElement(id); },
        querySelectorAll(){ return suggestions; },
        createElement(){ return createElement(); }
    };
    const spoken = [];
    globalThis.window = {
        SpeechRecognition: FakeRecognition,
        isSecureContext: true,
        speechSynthesis: { cancel(){}, speak(utterance){ spoken.push(utterance.message); } }
    };
    globalThis.SpeechSynthesisUtterance = class { constructor(message){ this.message=message; } };
    globalThis.fetch = async url => ({
        ok: true,
        json: async () => String(url).includes("kind=forecast") ? forecast : weather
    });

    await import("../public/js/main.js");
    elements.city.value = "Guwahati";
    elements.searchForm.fire("submit");
    await new Promise(resolve => setImmediate(resolve));

    {
        assert.equal(elements.weatherInfo.hidden, false);
        assert.equal(elements.forecastSection.hidden, false);
        assert.match(elements.cityName.textContent, /Guwahati/);
        assert.equal(elements.temp.textContent, "26°C");
        assert.equal(elements.forecastContainer.children.length, 1);
        elements.unitToggle.click();
        assert.equal(elements.temp.textContent, "79°F");
        assert.match(await getAIResponse("weather in Guwahati"), /Guwahati/);
    }

    elements.userQuestion.value = "hello";
    elements.askAI.click();
    await new Promise(resolve => setImmediate(resolve));
    assert.match(elements.chatBox.children.at(-1).textContent, /Hello/);
    assert.match(spoken.at(-1), /Hello/);
    elements.askAI.click();
    assert.equal(elements.askAI.textContent, "Stop");
    assert.match(elements.voiceStatus.textContent, /Listening/);
    FakeRecognition.instance.onresult({
        results: [Object.assign([{transcript:"how are you"}], {isFinal:true})]
    });
    FakeRecognition.instance.onend();
    await new Promise(resolve => setImmediate(resolve));
    assert.match(elements.chatBox.children.at(-1).textContent, /doing great/);
    assert.equal(elements.askAI.textContent, "Ask");
    elements.userQuestion.value = "write code";
    elements.userQuestion.fire("keydown", {key:"Enter"});
    await new Promise(resolve => setImmediate(resolve));
    assert.match(elements.chatBox.children.at(-1).textContent, /only answer weather/);
});
