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
    {"name": "PM-KISAN Samman Nidhi", "for": "Farmer families",
     "benefit": "₹6,000 per year (in 3 instalments) directly into the bank account",
     "url": "https://pmkisan.gov.in/"},
    {"name": "Ayushman Bharat (PM-JAY)", "for": "Low-income families",
     "benefit": "Free treatment up to ₹5 lakh per year in government/empanelled hospitals",
     "url": "https://pmjay.gov.in/"},
    {"name": "PM Awas Yojana – Gramin", "for": "Families without a permanent house",
     "benefit": "Government assistance to build a permanent house",
     "url": "https://pmayg.nic.in/"},
    {"name": "PM Ujjwala Yojana", "for": "Women (BPL families)",
     "benefit": "Free LPG gas connection",
     "url": "https://www.pmuy.gov.in/"},
    {"name": "PM Fasal Bima Yojana", "for": "Farmers",
     "benefit": "Insurance cover for crop loss at a low premium",
     "url": "https://pmfby.gov.in/"},
    {"name": "Jan Dhan Yojana", "for": "Everyone",
     "benefit": "Zero-balance bank account, RuPay card and insurance",
     "url": "https://pmjdy.gov.in/"},
    {"name": "PM Kisan Maandhan (Pension)", "for": "Small farmers (18-40 years)",
     "benefit": "₹3,000/month pension after the age of 60",
     "url": "https://maandhan.in/"},
    {"name": "e-Shram Card", "for": "Unorganised workers",
     "benefit": "Identity card for workers and access to scheme benefits",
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
        day = "Today" if i == 0 else ("Tomorrow" if i == 1 else date)
        if i < len(rain) and rain[i] is not None and rain[i] >= 10:
            alerts.append(f"🌧️ {day}: heavy rain likely ({rain[i]:.0f} mm) — "
                          "take care with crop/fertiliser work.")
        elif i < len(prob) and prob[i] is not None and prob[i] >= 60:
            alerts.append(f"🌦️ {day}: chance of rain {prob[i]:.0f}%.")
        if i < len(tmax) and tmax[i] is not None and tmax[i] >= 40:
            alerts.append(f"🥵 {day}: extreme heat ({tmax[i]:.0f}°C) — avoid field "
                          "work in the afternoon and keep drinking water.")
        if i < len(tmin) and tmin[i] is not None and tmin[i] <= 4:
            alerts.append(f"🥶 {day}: severe cold/frost ({tmin[i]:.0f}°C) — "
                          "cover crops and livestock.")
        if i < len(wind) and wind[i] is not None and wind[i] >= 40:
            alerts.append(f"💨 {day}: strong wind/storm ({wind[i]:.0f} km/h) — "
                          "stay away from trees and weak thatched roofs.")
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
                "message": "Weather data is not available right now, please try again in a little while.",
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
            "note": "Visit the official website to apply or check your status."}


@router.get("/mandi")
def mandi_bhav(district: str = Query("Bijnor", max_length=60),
               state: str = Query("Uttar Pradesh", max_length=60)):
    api_key = os.getenv("DATA_GOV_IN_API_KEY", "").strip()
    if not api_key:
        return {"status": "not_configured", "configured": False, "prices": [],
                "message": "Mandi prices are not live yet: a free data.gov.in "
                           "API key must be set in the backend "
                           "(DATA_GOV_IN_API_KEY). Until then, no fake "
                           "prices will be shown.",
                "setup_steps": [
                    "Create a free account at data.gov.in and generate an API key.",
                    "In Render, open gramverse-api > Environment and add "
                    "DATA_GOV_IN_API_KEY with that key (never share it in chat).",
                    "Redeploy the backend; real Agmarknet prices will appear here.",
                ]}
    cache_key = f"mandi:{state}:{district}"
    now = time.time()
    if cache_key in _cache and now - _cache[cache_key][0] < 3600:
        return _cache[cache_key][1]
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
                "message": "Mandi prices are not available right now."}
    prices = [{
        "commodity": r.get("commodity"), "market": r.get("market"),
        "min_price": r.get("min_price"), "max_price": r.get("max_price"),
        "modal_price": r.get("modal_price"), "date": r.get("arrival_date"),
    } for r in data.get("records", [])]
    result = {"status": "success", "configured": True,
              "source": "data.gov.in / Agmarknet",
              "district": district, "state": state, "prices": prices}
    _cache[cache_key] = (now, result)
    return result
