"""Gaon ke roz ke kaam ki jankari — real data, sample nahi.

- Mausam alert: Open-Meteo (bina key, real forecast) se barish/garmi/thand/
  aandhi ka alert banata hai.
- Sarkari yojana: asal yojanaon ki list official website link ke saath.
- Mandi bhav: data.gov.in (Agmarknet) API key env me ho tabhi real bhav;
  bina key ke saaf "not configured" — nakli bhav kabhi nahi dikhate.
"""
import json
import os
import time
import urllib.parse
import urllib.request

from fastapi import APIRouter, Query

router = APIRouter(prefix="/village-info", tags=["Village Info"])

_cache = {}

SCHEMES = [
    {"name": "PM-KISAN Samman Nidhi", "for": "Kisan parivar",
     "benefit": "Saal me ₹6,000 (3 kishton me) seedha bank khate me",
     "url": "https://pmkisan.gov.in/"},
    {"name": "Ayushman Bharat (PM-JAY)", "for": "Garib parivar",
     "benefit": "Saal me ₹5 lakh tak muft ilaaj sarkari/empanelled hospital me",
     "url": "https://pmjay.gov.in/"},
    {"name": "PM Awas Yojana – Gramin", "for": "Kachcha ghar wale parivar",
     "benefit": "Pakka ghar banane ke liye sarkari sahayta",
     "url": "https://pmayg.nic.in/"},
    {"name": "PM Ujjwala Yojana", "for": "Mahilaen (BPL parivar)",
     "benefit": "Muft LPG gas connection",
     "url": "https://www.pmuy.gov.in/"},
    {"name": "PM Fasal Bima Yojana", "for": "Kisan",
     "benefit": "Fasal nuksan par beema suraksha, kam premium",
     "url": "https://pmfby.gov.in/"},
    {"name": "Jan Dhan Yojana", "for": "Sabke liye",
     "benefit": "Zero-balance bank khata, RuPay card aur beema",
     "url": "https://pmjdy.gov.in/"},
    {"name": "PM Kisan Maandhan (Pension)", "for": "Chhote kisan (18–40 saal)",
     "benefit": "60 saal ke baad ₹3,000/mahina pension",
     "url": "https://maandhan.in/"},
    {"name": "e-Shram Card", "for": "Asangathit mazdoor",
     "benefit": "Mazdooron ke liye pehchan card aur yojanaon ka labh",
     "url": "https://eshram.gov.in/"},
]


def _fetch_json(url, timeout=15):
    req = urllib.request.Request(url, headers={"User-Agent": "GramVerse/1.0"})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def build_weather_alerts(daily):
    """Daily forecast se kisan/gaon ke kaam ke alert (pure function, tested)."""
    alerts = []
    rain = daily.get("precipitation_sum") or []
    prob = daily.get("precipitation_probability_max") or []
    tmax = daily.get("temperature_2m_max") or []
    tmin = daily.get("temperature_2m_min") or []
    wind = daily.get("wind_speed_10m_max") or []
    dates = daily.get("time") or []
    for i, date in enumerate(dates[:3]):
        day = "Aaj" if i == 0 else ("Kal" if i == 1 else date)
        if i < len(rain) and rain[i] is not None and rain[i] >= 10:
            alerts.append(f"🌧️ {day} tez barish ki sambhavna ({rain[i]:.0f} mm) — "
                          "fasal/khaad ka kaam sambhal kar karein.")
        elif i < len(prob) and prob[i] is not None and prob[i] >= 60:
            alerts.append(f"🌦️ {day} barish ki sambhavna {prob[i]:.0f}% hai.")
        if i < len(tmax) and tmax[i] is not None and tmax[i] >= 40:
            alerts.append(f"🥵 {day} bahut garmi ({tmax[i]:.0f}°C) — dopahar me "
                          "khet ka kaam taal dein, paani peete rahein.")
        if i < len(tmin) and tmin[i] is not None and tmin[i] <= 4:
            alerts.append(f"🥶 {day} kadake ki thand/pala ({tmin[i]:.0f}°C) — "
                          "fasal aur pashuon ko dhak kar rakhein.")
        if i < len(wind) and wind[i] is not None and wind[i] >= 40:
            alerts.append(f"💨 {day} tez hawa/aandhi ({wind[i]:.0f} km/h) — "
                          "pedon aur kacche chhappar se door rahein.")
    return alerts


@router.get("/weather-alerts")
def weather_alerts(lat: float = Query(29.372, ge=-90, le=90),
                   lon: float = Query(78.135, ge=-180, le=180)):
    key = f"wx:{lat:.2f},{lon:.2f}"
    now = time.time()
    if key in _cache and now - _cache[key][0] < 1800:
        return _cache[key][1]
    url = ("https://api.open-meteo.com/v1/forecast?"
           + urllib.parse.urlencode({
               "latitude": lat, "longitude": lon, "timezone": "auto",
               "forecast_days": 3,
               "daily": "temperature_2m_max,temperature_2m_min,"
                        "precipitation_sum,precipitation_probability_max,"
                        "wind_speed_10m_max",
               "current": "temperature_2m,weather_code,wind_speed_10m"}))
    try:
        data = _fetch_json(url)
    except Exception:
        return {"status": "error", "source": "Open-Meteo",
                "message": "Mausam data abhi nahi mil paya, thodi der baad try karein.",
                "alerts": []}
    daily = data.get("daily") or {}
    result = {
        "status": "success", "source": "Open-Meteo (real forecast)",
        "current": data.get("current"),
        "daily": daily,
        "alerts": build_weather_alerts(daily),
    }
    _cache[key] = (now, result)
    return result


@router.get("/schemes")
def schemes():
    return {"status": "success", "schemes": SCHEMES,
            "note": "Apply/status ke liye official website par jayein."}


@router.get("/mandi")
def mandi_bhav(district: str = Query("Bijnor", max_length=60),
               state: str = Query("Uttar Pradesh", max_length=60)):
    api_key = os.getenv("DATA_GOV_IN_API_KEY", "").strip()
    if not api_key:
        return {"status": "not_configured", "prices": [],
                "message": "Mandi bhav ke liye data.gov.in ki free API key "
                           "backend me lagani hai (DATA_GOV_IN_API_KEY). "
                           "Tab tak nakli bhav nahi dikhaya jayega."}
    # Agmarknet daily mandi prices on data.gov.in
    resource = "9ef84268-d588-465a-a308-a864a43d0070"
    url = (f"https://api.data.gov.in/resource/{resource}?"
           + urllib.parse.urlencode({
               "api-key": api_key, "format": "json", "limit": 50,
               "filters[district]": district, "filters[state]": state}))
    try:
        data = _fetch_json(url)
    except Exception:
        return {"status": "error", "prices": [],
                "message": "Mandi bhav abhi nahi mil paya."}
    prices = [{
        "commodity": r.get("commodity"), "market": r.get("market"),
        "min_price": r.get("min_price"), "max_price": r.get("max_price"),
        "modal_price": r.get("modal_price"), "date": r.get("arrival_date"),
    } for r in data.get("records", [])]
    return {"status": "success", "source": "data.gov.in / Agmarknet",
            "district": district, "prices": prices}
