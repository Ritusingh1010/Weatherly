
from flask import Flask, render_template, request, jsonify
import requests
import os
from dotenv import load_dotenv

load_dotenv()

app = Flask(__name__)

API_KEY = os.getenv("WEATHER_API_KEY")

@app.route("/")
def home():
    return render_template("index.html")


@app.route("/weather")
def get_weather():

    city = request.args.get("city", "").strip()

    if not city:
        return jsonify({"error": "Please enter a city name"}), 400

    if not API_KEY:
        return jsonify({"error": "Weather API key is missing"}), 500

    url = "https://api.openweathermap.org/data/2.5/weather"

    params = {
        "q": city,
        "appid": API_KEY,
        "units": "metric"
    }

    try:
        response = requests.get(url, params=params, timeout=10)

        if response.status_code == 404:
            return jsonify({"error": "City not found. Try another city."}), 404

        response.raise_for_status()

        data = response.json()

        weather = {
            "city": data["name"],
            "country": data["sys"]["country"],
            "temperature": round(data["main"]["temp"]),
            "description": data["weather"][0]["description"].title(),
            "humidity": data["main"]["humidity"],
            "wind": round(data["wind"]["speed"] * 3.6, 1),
            "icon": data["weather"][0]["icon"],
            "sunrise": data["sys"]["sunrise"],
            "sunset": data["sys"]["sunset"],
        }

        return jsonify(weather)

    except requests.exceptions.Timeout:
        return jsonify({"error": "Weather service took too long. Try again."}), 504

    except requests.exceptions.RequestException:
        return jsonify({"error": "Unable to fetch weather data."}), 502

@app.route("/forecast")
def get_forecast():

    city = request.args.get("city", "").strip()

    if not city:
        return jsonify({"error": "Please enter a city"}), 400

    url = "https://api.openweathermap.org/data/2.5/forecast"

    params = {
        "q": city,
        "appid": API_KEY,
        "units": "metric"
    }

    try:
        response = requests.get(url, params=params, timeout=10)
        response.raise_for_status()

        data = response.json()

        daily_forecast = {}

        for item in data["list"]:

            date = item["dt_txt"].split(" ")[0]

            if date not in daily_forecast:
                daily_forecast[date] = item

        forecast = []

        for date, item in list(daily_forecast.items())[:5]:

            forecast.append({
                "date": date,
                "temperature": round(item["main"]["temp"]),
                "humidity": item["main"]["humidity"],
                "description": item["weather"][0]["description"].title(),
                "icon": item["weather"][0]["icon"]
            })

        return jsonify(forecast)

    except requests.exceptions.RequestException:
        return jsonify({"error": "Unable to fetch forecast"}), 502


@app.route("/weather/location")
def get_location_weather():

    lat = request.args.get("lat")
    lon = request.args.get("lon")

    if not lat or not lon:
        return jsonify({"error": "Location coordinates missing"}), 400

    url = "https://api.openweathermap.org/data/2.5/weather"

    params = {
        "lat": lat,
        "lon": lon,
        "appid": API_KEY,
        "units": "metric"
    }

    try:
        response = requests.get(url, params=params, timeout=10)
        response.raise_for_status()

        data = response.json()

        weather = {
            "city": data["name"],
            "country": data["sys"]["country"],
            "temperature": round(data["main"]["temp"]),
            "description": data["weather"][0]["description"].title(),
            "humidity": data["main"]["humidity"],
            "wind": round(data["wind"]["speed"] * 3.6, 1),
            "icon": data["weather"][0]["icon"]
        }

        return jsonify(weather)

    except requests.exceptions.RequestException:
        return jsonify({"error": "Unable to fetch location weather"}), 502

@app.route("/hourly")

def get_hourly():
    city = request.args.get("city", "").strip()

    if not city:
        return jsonify({"error": "Please enter a city"}), 400

    url = "https://api.openweathermap.org/data/2.5/forecast"

    params = {
        "q": city,
        "appid": API_KEY,
        "units": "metric"
    }

    try:
        response = requests.get(url, params=params, timeout=10)
        response.raise_for_status()
        data = response.json()

        hourly = []

        for item in data["list"][:6]:
            hourly.append({
                "time": item["dt_txt"].split(" ")[1][:5],
                "temperature": round(item["main"]["temp"]),
                "humidity": item["main"]["humidity"],
                "description": item["weather"][0]["description"].title(),
                "icon": item["weather"][0]["icon"]
            })

        return jsonify(hourly)

    except requests.exceptions.RequestException:
        return jsonify({"error": "Unable to get forecast"}), 500


@app.route("/air-quality")
def get_air_quality():

    city = request.args.get("city", "").strip()

    if not city:
        return jsonify({"error": "Please enter a city name"}), 400

    if not API_KEY:
        return jsonify({"error": "Weather API key is missing"}), 500

    weather_url = "https://api.openweathermap.org/data/2.5/weather"

    weather_params = {
        "q": city,
        "appid": API_KEY
    }

    try:
        # First, get the city's latitude and longitude
        weather_response = requests.get(
            weather_url,
            params=weather_params,
            timeout=10
        )

        if weather_response.status_code == 404:
            return jsonify({"error": "City not found"}), 404

        weather_response.raise_for_status()

        weather_data = weather_response.json()

        lat = weather_data["coord"]["lat"]
        lon = weather_data["coord"]["lon"]

        # Now, get current air quality
        air_url = "https://api.openweathermap.org/data/2.5/air_pollution"

        air_params = {
            "lat": lat,
            "lon": lon,
            "appid": API_KEY
        }

        air_response = requests.get(
            air_url,
            params=air_params,
            timeout=10
        )

        air_response.raise_for_status()

        air_data = air_response.json()

        if not air_data.get("list"):
            return jsonify({"error": "Air quality data unavailable"}), 502

        current = air_data["list"][0]

        aqi = int(current["main"]["aqi"])
        components = current["components"]

        aqi_status = {
            1: "Good",
            2: "Fair",
            3: "Moderate",
            4: "Poor",
            5: "Very Poor"
        }

        result = {
            "city": weather_data["name"],
            "aqi": aqi,
            "status": aqi_status.get(aqi, "Unknown"),
            "pm2_5": round(components.get("pm2_5", 0), 2),
            "pm10": round(components.get("pm10", 0), 2),
            "co": round(components.get("co", 0), 2),
            "no2": round(components.get("no2", 0), 2),
            "o3": round(components.get("o3", 0), 2),
            "so2": round(components.get("so2", 0), 2)
        }

        return jsonify(result)

    except requests.exceptions.Timeout:
        return jsonify({"error": "Air quality service timed out"}), 504

    except requests.exceptions.RequestException:
        return jsonify({"error": "Unable to fetch air quality data"}), 502

    except (KeyError, IndexError, ValueError, TypeError):
        return jsonify({"error": "Invalid air quality data received"}), 502


@app.route("/advanced-weather")
def get_advanced_weather():

    city = request.args.get("city", "").strip()

    if not city:
        return jsonify({"error": "Please enter a city name"}), 400

    try:
        # Get city weather and coordinates
        weather_url = "https://api.openweathermap.org/data/2.5/weather"

        weather_params = {
            "q": city,
            "appid": API_KEY,
            "units": "metric"
        }

        weather_response = requests.get(
            weather_url,
            params=weather_params,
            timeout=10
        )
        weather_response.raise_for_status()

        weather_data = weather_response.json()

        lat = weather_data["coord"]["lat"]
        lon = weather_data["coord"]["lon"]

        # Get UV Index from Open-Meteo
        uv_url = "https://api.open-meteo.com/v1/forecast"

        uv_params = {
            "latitude": lat,
            "longitude": lon,
            "current": "uv_index",
            "timezone": "auto"
        }

        uv_response = requests.get(
            uv_url,
            params=uv_params,
            timeout=10
        )
        uv_response.raise_for_status()

        uv_data = uv_response.json()

        current_uv = uv_data.get("current", {}).get("uv_index")

        result = {
            "city": weather_data["name"],
            "uv_index": current_uv,
            "visibility": round(
                weather_data.get("visibility", 0) / 1000, 1
            ),
            "pressure": weather_data["main"]["pressure"],
            "clouds": weather_data.get("clouds", {}).get("all", 0)
        }

        return jsonify(result)

    except requests.exceptions.Timeout:
        return jsonify({"error": "Weather service timed out"}), 504

    except requests.exceptions.RequestException:
        return jsonify({"error": "Unable to fetch advanced weather data"}), 502

    except (KeyError, TypeError, ValueError):
        return jsonify({"error": "Invalid weather data received"}), 502

# =================================
# WEATHER ALERTS API
# =================================

@app.route("/weather-alerts")
def get_weather_alerts():

    city = request.args.get("city", "").strip()

    if not city:
        return jsonify({"error": "Please enter a city name"}), 400

    if not API_KEY:
        return jsonify({"error": "Weather API key is missing"}), 500

    url = "https://api.openweathermap.org/data/2.5/weather"

    params = {
        "q": city,
        "appid": API_KEY,
        "units": "metric"
    }

    try:
        response = requests.get(url, params=params, timeout=10)
        response.raise_for_status()

        data = response.json()

        temperature = data["main"]["temp"]
        wind_speed = data.get("wind", {}).get("speed", 0)
        description = data["weather"][0]["main"].lower()

        alerts = []

        if temperature >= 40:
            alerts.append({
                "type": "danger",
                "title": "Extreme Heat Alert",
                "message": "Very high temperature. Avoid prolonged outdoor exposure."
            })

        elif temperature >= 35:
            alerts.append({
                "type": "warning",
                "title": "High Temperature Alert",
                "message": "Stay hydrated and take breaks in a cool place."
            })

        if temperature <= 5:
            alerts.append({
                "type": "warning",
                "title": "Cold Weather Alert",
                "message": "Wear warm clothing and stay comfortable."
            })

        if wind_speed >= 15:
            alerts.append({
                "type": "warning",
                "title": "High Wind Alert",
                "message": "Strong winds are possible. Take care outdoors."
            })

        if description in ["rain", "drizzle", "thunderstorm"]:
            alerts.append({
                "type": "warning",
                "title": "Rain Alert",
                "message": "Rain is currently reported. Carry an umbrella if going outside."
            })

        if not alerts:
            alerts.append({
                "type": "success",
                "title": "No Weather Alerts",
                "message": "No alerts based on the current weather conditions."
            })

        return jsonify({
            "city": data["name"],
            "alerts": alerts
        })

    except requests.exceptions.RequestException:
        return jsonify({"error": "Unable to fetch weather alerts"}), 502

if __name__ == "__main__":
    app.run(debug=True)
