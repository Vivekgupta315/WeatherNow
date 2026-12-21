# WeatherNow

A responsive weather dashboard with a voice-enabled, conversational weather assistant. Built using vanilla JavaScript ES modules and a Node.js backend that keeps the OpenWeatherMap API credential out of browser code.

## Live Demo

[Visit WeatherNow](https://weather-now-one-swart.vercel.app/)

## Features

- Current weather, temperature, feels-like temperature, humidity, wind and atmospheric pressure.
- Five-day forecast with precipitation probabilities and weather icons.
- Celsius/Fahrenheit temperature conversion for current conditions.
- Responsive dashboard for phones, tablets and desktop browsers.
- Weather-only, rule-based conversational assistant with greetings and contextual follow-up questions.
- Optional browser speech recognition and text-to-speech, with typed input as a fallback.
- Server-side API requests, input validation, error handling and short-term caching.
- Automated tests for core application modules and backend security behavior.

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | HTML5, CSS3, JavaScript ES modules |
| Backend | Node.js, native HTTP and Web APIs |
| Weather data | OpenWeatherMap current weather and 5-day forecast APIs |
| Voice | Web Speech API |
| Testing | Node.js built-in test runner |
| Deployment | Vercel-ready serverless function (deployment done) |

## Architecture

```mermaid
flowchart LR
    U[User] --> F[Responsive frontend]
    F --> B["/api/weather"]
    B --> W[OpenWeatherMap API]
    B -. Reads server-side .-> E[Environment variable]
    W --> B
    B --> F
    F --> A[Rule-based weather assistant]
    A --> U
```

The frontend calls a same-origin backend endpoint. The backend validates requests, reads its private API key from an environment variable, requests weather data from OpenWeatherMap, and returns the fields needed by the interface. The API key is not sent to the browser.

## Project structure

```text
WeatherNow/
├── api/
│   └── weather.js          # Server-side weather endpoint
├── public/
│   ├── index.html          # Application interface
│   ├── weather.css         # Responsive styling
│   └── js/
│       ├── main.js         # Application entry point
│       ├── dashboard.js    # Weather dashboard and forecast
│       ├── weather-api.js  # Same-origin API requests
│       ├── assistant.js    # Weather conversation rules
│       ├── chat.js         # Chat interface and speech synthesis
│       ├── voice.js        # Speech recognition lifecycle
│       └── state.js        # Shared weather and conversation state
├── tests/
│   ├── modules.test.js
│   └── security.test.js
├── .env.example
├── .gitignore
├── package.json
├── server.js               # Local development server
├── vercel.json
└── README.md
```

## Getting started

### Prerequisites

- Node.js 22 or newer
- An OpenWeatherMap API key
- A modern browser (speech recognition support varies)

### 1. Get the project

Download or clone this repository, then open the project folder in VS Code or a terminal.

### 2. Configure the private API key

Create a file named `.env.local` in the project root, using `.env.example` as a template:

```dotenv
OPENWEATHER_API_KEY=your_actual_api_key
```

Never commit or share `.env.local`. This real key is not part of the repository.

### 3. Run locally

```bash
npm run dev
```

Open `http://localhost:3000`. No external npm dependencies need to be installed for this project. The local Node.js development server must be running; a static-only Live Server session cannot serve the backend endpoint.

If PowerShell blocks npm.ps1, use `npm.cmd run dev` or the Command Prompt terminal.

### 4. Try the weather assistant

Example questions:

- "Hello, how are you?"
- "What is the weather in Guwahati?"
- "Will it rain tomorrow?"
- "Should I carry an umbrella?"
- "What is humidity?"

Type a question and click **Ask**, or click the microphone or an empty **Ask** button to speak. Voice input requires a supported browser, microphone permission and a secure context (localhost or HTTPS).

## API endpoint

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/api/weather?kind=weather&city=Guwahati` | Current weather |
| GET | `/api/weather?kind=forecast&city=Guwahati` | Forecast |

Only known weather operations are permitted. The server validates request parameters, uses a fixed upstream host, and returns controlled errors rather than raw upstream error messages.

## Testing

```bash
npm test
```

The five automated test groups cover:

- Weather-assistant scope and context.
- Browser-side requests without an API key.
- Dashboard, chat and simulated speech events.
- Server-side validation and redacted error responses.
- Localhost serving and private-file access restrictions.

The tests use mocked upstream responses and simulated speech events. Real-world weather requests, physical microphone input and browser layout still depend on the running environment.

## Deployment

The project is structured for Vercel: static assets are in `public/` and the serverless endpoint is in `api/`.

When deploying, set the private environment variable `OPENWEATHER_API_KEY` in the hosting service's server-side settings. Do not expose it as a public frontend variable. A live demo URL will be added after deployment.

## Limitations

- The assistant uses predefined weather intents and conversational rules, not an LLM.
- Speech recognition availability varies by browser, operating system and permission settings.
- Public backend requests may consume upstream API quota. Short-term caching is included, but a distributed rate limiter is not implemented.

## Author

**Vivek Kumar Gupta**  
B.Tech Computer Science & Engineering

## Acknowledgements

Weather data and icons are provided by OpenWeatherMap. The project uses the browser's native Web Speech API for optional voice interaction.
