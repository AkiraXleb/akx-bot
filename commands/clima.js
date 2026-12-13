// .clima Santiago → el tiempo de hoy y los próximos días (open-meteo.com, gratis y sin clave)
const CODES = {
  es: { 0: '☀️ Despejado', 1: '🌤️ Casi despejado', 2: '⛅ Parcial nublado', 3: '☁️ Nublado', 45: '🌫️ Niebla', 48: '🌫️ Niebla', 51: '🌦️ Llovizna', 53: '🌦️ Llovizna', 55: '🌦️ Llovizna', 61: '🌧️ Lluvia débil', 63: '🌧️ Lluvia', 65: '🌧️ Lluvia fuerte', 71: '🌨️ Nieve', 73: '🌨️ Nieve', 75: '❄️ Mucha nieve', 80: '🌦️ Chubascos', 81: '🌧️ Chubascos', 82: '⛈️ Chubascos fuertes', 95: '⛈️ Tormenta', 96: '⛈️ Tormenta', 99: '⛈️ Tormenta' },
  en: { 0: '☀️ Clear', 1: '🌤️ Mostly clear', 2: '⛅ Partly cloudy', 3: '☁️ Cloudy', 45: '🌫️ Fog', 48: '🌫️ Fog', 51: '🌦️ Drizzle', 53: '🌦️ Drizzle', 55: '🌦️ Drizzle', 61: '🌧️ Light rain', 63: '🌧️ Rain', 65: '🌧️ Heavy rain', 71: '🌨️ Snow', 73: '🌨️ Snow', 75: '❄️ Heavy snow', 80: '🌦️ Showers', 81: '🌧️ Showers', 82: '⛈️ Heavy showers', 95: '⛈️ Storm', 96: '⛈️ Storm', 99: '⛈️ Storm' },
};

async function getJson(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

module.exports = {
  name: 'clima',
  aliases: ['weather', 'tiempo'],
  category: 'other',
  i18n: {
    es: {
      summary: 'El clima de cualquier ciudad 🌦️',
      help: '*.clima* — Clima 🌦️\nEscribe la ciudad: *.clima Santiago* · *.clima Buenos Aires* · *.clima Madrid*',
      notfound: '⚠️ No encontré la ciudad "{q}". Prueba con otro nombre.',
      fail: '⚠️ No pude consultar el clima ahora. Intenta en un rato.',
      now: '*{city}*\nAhora: {desc}, *{t}°C* (sensación {feel}°C)\n💧 Humedad {hum}% · 💨 Viento {wind} km/h\n\n*Próximos días*\n{days}',
      day: '{d}: {desc} {min}° / {max}° · 🌧️ {rain}%',
      locale: 'es-CL',
    },
    en: {
      summary: 'Weather for any city 🌦️',
      help: '*.clima* — Weather 🌦️\nType the city: *.clima London* · *.clima New York* · *.clima Tokyo*',
      notfound: '⚠️ I couldn\'t find the city "{q}". Try another name.',
      fail: '⚠️ I couldn\'t get the weather right now. Try again later.',
      now: '*{city}*\nNow: {desc}, *{t}°C* (feels like {feel}°C)\n💧 Humidity {hum}% · 💨 Wind {wind} km/h\n\n*Next days*\n{days}',
      day: '{d}: {desc} {min}° / {max}° · 🌧️ {rain}%',
      locale: 'en-US',
    },
  },
  async run(ctx) {
    const q = ctx.args.trim().slice(0, 80);
    if (!q) return ctx.reply(ctx.t('help'));
    const lang = ctx.lang === 'en' ? 'en' : 'es';
    let place, w;
    try {
      const g = await getJson(`https://geocoding-api.open-meteo.com/v1/search?count=1&language=${lang}&name=${encodeURIComponent(q)}`);
      place = g.results && g.results[0];
      if (!place) return ctx.reply(ctx.t('notfound', { q }));
      w = await getJson(`https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&timezone=auto&forecast_days=4`
        + '&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code'
        + '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max');
    } catch (e) {
      console.error('clima:', e.message);
      return ctx.reply(ctx.t('fail'));
    }
    const C = CODES[lang];
    const desc = (c) => C[c] || C[Math.floor(c / 10) * 10] || '🌡️';
    const r = Math.round;
    const days = w.daily.time.slice(1, 4).map((d, i) => ctx.t('day', {
      d: new Date(d + 'T12:00:00').toLocaleDateString(ctx.t('locale'), { weekday: 'short', day: 'numeric' }),
      desc: desc(w.daily.weather_code[i + 1]), min: r(w.daily.temperature_2m_min[i + 1]), max: r(w.daily.temperature_2m_max[i + 1]),
      rain: w.daily.precipitation_probability_max[i + 1] ?? 0,
    })).join('\n');
    const c = w.current;
    await ctx.reply(ctx.t('now', {
      city: [place.name, place.admin1, place.country].filter(Boolean).filter((x, i, a) => a.indexOf(x) === i).join(', '),
      desc: desc(c.weather_code), t: r(c.temperature_2m), feel: r(c.apparent_temperature), hum: c.relative_humidity_2m, wind: r(c.wind_speed_10m), days,
    }));
  },
};
