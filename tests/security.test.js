import test from "node:test";
import assert from "node:assert/strict";
import { handleWeatherRequest } from "../api/weather.js";
import { createAppServer } from "../server.js";

const fakeSecret = "FAKE_TEST_SECRET_NEVER_REAL";
const originalFetch = globalThis.fetch;
const originalKey = process.env.OPENWEATHER_API_KEY;
const weather = {
    name:"Guwahati", sys:{country:"IN"}, timezone:19800,
    main:{temp:26,feels_like:28,humidity:72,pressure:1012},
    weather:[{description:"clear sky",icon:"01d"}], wind:{speed:3},
    upstreamExtra:fakeSecret
};
const url = "http://localhost/api/weather?kind=weather&city=Guwahati";

test("server-side credentials, allowed endpoints, redacted errors and failure paths", async () => {
    try {
        let count = 0;
        delete process.env.OPENWEATHER_API_KEY;
        globalThis.fetch = async () => { count++; throw Error("unexpected network"); };
        assert.equal((await handleWeatherRequest(new Request(url))).status, 503);
        assert.equal(count, 0);
        process.env.OPENWEATHER_API_KEY = fakeSecret;
        for (const invalid of [
            "kind=forecast&city=", "kind=https://example.com&city=Delhi",
            "kind=weather&city=Delhi&appid=attack", "kind=weather&city=Delhi&city=Mumbai",
            "kind=weather&city=https%3A%2F%2Fexample.com"
        ]) {
            assert.equal((await handleWeatherRequest(new Request("http://localhost/api/weather?"+invalid))).status,400);
        }
        assert.equal((await handleWeatherRequest(new Request(url,{method:"POST"}))).status,405);
        assert.equal(count,0);
        globalThis.fetch = async (upstream,options) => {
            assert.equal(upstream.hostname,"api.openweathermap.org");
            assert.equal(upstream.pathname,"/data/2.5/weather");
            assert.equal(upstream.searchParams.get("appid"),fakeSecret);
            assert.equal(upstream.searchParams.get("q"),"Guwahati");
            assert.equal(options.redirect,"error");
            return Response.json(weather);
        };
        const response = await handleWeatherRequest(new Request(url));
        assert.equal(response.status,200);
        const body = await response.text();
        assert.match(body,/Guwahati/);
        assert.ok(!body.includes(fakeSecret));
        assert.ok(!body.includes("upstreamExtra"));
        globalThis.fetch = async (upstream) => {
            assert.equal(upstream.pathname,"/data/2.5/forecast");
            return Response.json({list:[{...weather,dt:123,dt_txt:"2026-12-22 12:00:00",pop:.7}]});
        };
        const forecast = await handleWeatherRequest(new Request("http://localhost/api/weather?kind=forecast&city=Guwahati"));
        assert.equal(forecast.status,200);
        assert.equal((await forecast.json()).list[0].pop,.7);
        for (const [upstreamStatus,expected] of [[404,404],[401,503],[429,429],[500,502]]) {
            globalThis.fetch = async () => Response.json({message:fakeSecret},{status:upstreamStatus});
            const result = await handleWeatherRequest(new Request(url));
            assert.equal(result.status,expected);
            assert.ok(!(await result.text()).includes(fakeSecret));
        }
        globalThis.fetch = async () => { throw Error("https://example.com/?appid="+fakeSecret); };
        const failed = await handleWeatherRequest(new Request(url));
        assert.equal(failed.status,502);
        assert.ok(!(await failed.text()).includes(fakeSecret));
    } finally {
        globalThis.fetch = originalFetch;
        if (originalKey === undefined) delete process.env.OPENWEATHER_API_KEY;
        else process.env.OPENWEATHER_API_KEY = originalKey;
    }
});

test("localhost HTTP server serves frontend and blocks private files", async () => {
    const server = createAppServer();
    try {
        await new Promise((resolve,reject) => {server.once("error",reject); server.listen(0,"127.0.0.1",resolve);});
        const base = "http://127.0.0.1:"+server.address().port;
        const home = await originalFetch(base);
        assert.equal(home.status,200);
        assert.match(await home.text(),/type="module"/);
        const client = await originalFetch(base+"/js/weather-api.js");
        assert.equal(client.status,200);
        const source = await client.text();
        assert.match(source,/\/api\/weather/);
        assert.doesNotMatch(source,/appid|OPENWEATHER_API_KEY|openweathermap.org/);
        for (const path of ["/.env.local","/.env.example","/api/weather.js","/js/config.js","/server.js","/package.json","/tests/security.test.js","/%2e%2e%2f.env.local"]) {
            assert.equal((await originalFetch(base+path)).status,404,path);
        }
        const invalid = await originalFetch(base+"/api/weather?kind=invalid&city=Delhi");
        assert.equal(invalid.status,400);
    } finally {
        if (server.listening) await new Promise(resolve => server.close(resolve));
    }
});
