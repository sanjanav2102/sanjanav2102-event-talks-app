from flask import Flask, jsonify, render_template, request
import time
from feed_parser import fetch_release_notes

app = Flask(__name__)

# Simple in-memory cache
cache = {
    "data": None,
    "last_fetched": 0
}
CACHE_DURATION_SECS = 300  # 5 minutes cache

def get_release_notes(force_refresh=False):
    now = time.time()
    # Check if cache is valid and not forced to refresh
    if cache["data"] is not None and not force_refresh and (now - cache["last_fetched"] < CACHE_DURATION_SECS):
        return cache["data"], "cache"
    
    # Otherwise fetch live
    live_data = fetch_release_notes()
    cache["data"] = live_data
    cache["last_fetched"] = now
    return live_data, "live"

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/release-notes')
def api_release_notes():
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    try:
        data, source = get_release_notes(force_refresh=force_refresh)
        return jsonify({
            "status": "success",
            "source": source,
            "count": len(data),
            "data": data
        })
    except Exception as e:
        return jsonify({
            "status": "error",
            "message": str(e)
        }), 500

if __name__ == '__main__':
    # Running on port 5000 by default
    app.run(debug=True, host='127.0.0.1', port=5000)
