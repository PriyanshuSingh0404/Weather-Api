const q = document.getElementById("q");
const searchBtn = document.getElementById("searchBtn");
const unitsBtn = document.getElementById("unitsBtn");
const statusEl = document.getElementById("status");

const cityText = document.getElementById("cityText");
const dateText = document.getElementById("dateText");
const tempText = document.getElementById("tempText");
const feelsText = document.getElementById("feelsText");
const humText = document.getElementById("humText");
const windText = document.getElementById("windText");
const precipText = document.getElementById("precipText");

const dailyRow = document.getElementById("dailyRow");
const hoursList = document.getElementById("hoursList");
const tzPill = document.getElementById("tzPill");

// Metric by default
let units = "metric"; // "metric" or "imperial"

// Open-Meteo weather codes → label + simple icon class
function codeToInfo(code) {
  // simple mapping (enough for UI)
  if (code === 0) return { label: "Clear", icon: "sunSmall" };
  if ([1,2,3].includes(code)) return { label: "Partly cloudy", icon: "cloud" };
  if ([45,48].includes(code)) return { label: "Fog", icon: "cloud" };
  if ([51,53,55,56,57].includes(code)) return { label: "Drizzle", icon: "rain" };
  if ([61,63,65,66,67,80,81,82].includes(code)) return { label: "Rain", icon: "rain" };
  if ([71,73,75,77,85,86].includes(code)) return { label: "Snow", icon: "cloud" };
  if ([95,96,99].includes(code)) return { label: "Thunderstorm", icon: "storm" };
  return { label: "Weather", icon: "cloud" };
}

function fmtDateLong(iso, timeZone) {
  const d = new Date(iso);
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone
  }).format(d);
}

function fmtDowShort(iso, timeZone) {
  const d = new Date(iso);
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    timeZone
  }).format(d);
}

function fmtHour(iso, timeZone) {
  const d = new Date(iso);
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    hour12: true,
    timeZone
  }).format(d);
}

function setStatus(msg) {
  statusEl.textContent = msg || "";
}

function unitLabelTemp() {
  return units === "metric" ? "°C" : "°F";
}
function unitLabelWind() {
  return units === "metric" ? "km/h" : "mph";
}

function setUnitsButton() {
  unitsBtn.firstChild.textContent = units === "metric" ? "Metric " : "Imperial ";
}

async function geocodePlace(name) {
  // Open-Meteo Geocoding API
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=1&language=en&format=json`;
  const res = await fetch(url);
  if (!res.ok) throw new Error("Geocoding failed");
  const data = await res.json();
  if (!data.results || data.results.length === 0) throw new Error("Place not found");
  return data.results[0];
}

async function fetchWeather(lat, lon, timezone) {
  // Build weather API url
  const tempUnit = units === "metric" ? "celsius" : "fahrenheit";
  const windUnit = units === "metric" ? "kmh" : "mph";

  const params = new URLSearchParams({
    latitude: lat,
    longitude: lon,
    timezone: timezone || "auto",
    temperature_unit: tempUnit,
    wind_speed_unit: windUnit,
    current: "temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,wind_speed_10m",
    hourly: "temperature_2m,weather_code",
    daily: "weather_code,temperature_2m_max,temperature_2m_min",
    forecast_days: "7"
  });

  const url = `https://api.open-meteo.com/v1/forecast?${params.toString()}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error("Weather fetch failed");
  return await res.json();
}

function renderCurrent(place, weather) {
  const tz = weather.timezone || "UTC";
  tzPill.textContent = tz;

  cityText.textContent = `${place.name}${place.admin1 ? ", " + place.admin1 : ""}${place.country ? ", " + place.country : ""}`;

  // Current date based on current time
  const nowISO = weather.current?.time || new Date().toISOString();
  dateText.textContent = fmtDateLong(nowISO, tz);

  const cur = weather.current;
  if (!cur) return;

  tempText.textContent = `${Math.round(cur.temperature_2m)}°`;
  feelsText.textContent = `${Math.round(cur.apparent_temperature)}°`;
  humText.textContent = `${Math.round(cur.relative_humidity_2m)}%`;
  windText.textContent = `${Math.round(cur.wind_speed_10m)} ${unitLabelWind()}`;
  precipText.textContent = `${Number(cur.precipitation).toFixed(0)} mm`;

  // main icon class
  const info = codeToInfo(cur.weather_code);
  const mainIcon = document.getElementById("mainIcon");
  mainIcon.className = "sunIcon"; // base
  // attach a variant look by adding helper class to wrapper icon itself
  mainIcon.classList.add(info.icon); // uses CSS tiny icon styles
}

function renderDaily(weather) {
  dailyRow.innerHTML = "";
  const tz = weather.timezone || "UTC";

  const t = weather.daily.time;
  const code = weather.daily.weather_code;
  const tmax = weather.daily.temperature_2m_max;
  // const tmin = weather.daily.temperature_2m_min;

  for (let i = 0; i < Math.min(7, t.length); i++) {
    const info = codeToInfo(code[i]);

    const el = document.createElement("div");
    el.className = "day";

    el.innerHTML = `
      <div class="dow">${fmtDowShort(t[i], tz)}</div>
      <div class="dIcon ${info.icon}"></div>
      <div class="dTemp">${Math.round(tmax[i])}°</div>
    `;

    dailyRow.appendChild(el);
  }
}

function renderHourly(weather) {
  hoursList.innerHTML = "";
  const tz = weather.timezone || "UTC";

  const times = weather.hourly.time;
  const temps = weather.hourly.temperature_2m;
  const codes = weather.hourly.weather_code;

  // Start from "now" hour index
  const nowISO = weather.current?.time;
  let startIndex = 0;
  if (nowISO) {
    startIndex = times.indexOf(nowISO);
    if (startIndex < 0) startIndex = 0;
  }

  // show next 8 hours like screenshot
  const count = 8;
  for (let i = startIndex; i < Math.min(times.length, startIndex + count); i++) {
    const info = codeToInfo(codes[i]);

    const row = document.createElement("div");
    row.className = "hourRow";
    row.innerHTML = `
      <div class="hLeft">
        <span class="hIcon ${info.icon}"></span>
        <span>${fmtHour(times[i], tz)}</span>
      </div>
      <div class="hTemp">${Math.round(temps[i])}°</div>
    `;
    hoursList.appendChild(row);
  }
}

async function loadCity(name) {
  try {
    setStatus("Searching…");
    const place = await geocodePlace(name);

    setStatus("Fetching weather…");
    const weather = await fetchWeather(place.latitude, place.longitude, place.timezone);

    renderCurrent(place, weather);
    renderDaily(weather);
    renderHourly(weather);

    setStatus(`Showing results for ${place.name}${place.country ? ", " + place.country : ""}`);
  } catch (err) {
    setStatus(err.message || "Something went wrong");
  }
}

function doSearch() {
  const value = q.value.trim();
  if (!value) return;
  loadCity(value);
}

searchBtn.addEventListener("click", doSearch);
q.addEventListener("keydown", (e) => {
  if (e.key === "Enter") doSearch();
});

unitsBtn.addEventListener("click", () => {
  units = units === "metric" ? "imperial" : "metric";
  setUnitsButton();

  // re-fetch with current city if exists
  const currentCity = cityText.textContent;
  if (currentCity && currentCity !== "—") {
    // better: use input value if present else use displayed
    const query = q.value.trim() || currentCity.split(",")[0];
    loadCity(query);
  }
});

setUnitsButton();

// default load
loadCity("Berlin");
