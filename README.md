# BigQuery Release Notes Hub & Tweeter

A premium, modern dark-themed web application built using **Python Flask** and **plain vanilla HTML, CSS, and JavaScript**. This application fetches Google Cloud BigQuery release notes in real-time, splits day-grouped notes into single, category-tagged items, and allows you to search, filter, and draft updates to share on Twitter/X.

## 🚀 Live Demo & Screenshot Mockup
*   **Theme**: Cyberpunk-inspired dark theme with glassmorphism effects.
*   **Category Tags**: Features (Green), Issues (Red), Changes (Amber), Deprecations (Purple).
*   **Circular Progress Composer**: Live preview modal with circular character limits (280-char limit enforcement).

---

## 🛠️ Architecture

```mermaid
graph LR
    A[GCloud Atom RSS Feed] -->|Parser| B[Flask Backend]
    B -->|API JSON Endpoint| C[Web Client JS]
    C -->|Real-time Search| D[Cards Grid]
    C -->|Category Filter| D
    D -->|Compose| E[Draft Modal]
    E -->|Web Intent| F[Twitter / X Share]
```

*   **Caching**: To prevent API rate-limits and optimize load times, the backend caches the feed in-memory for 5 minutes.
*   **Live Bypass**: You can force-refresh the cache anytime using the UI refresh button.
*   **Fail-Safe Fallback**: If offline or if the Google Cloud feeds are down, the application loads offline mock notes to ensure the page remains functional.

---

## 📂 Project Structure

```text
agy-cli-projects/
├── app.py              # Main Flask server with caching & API endpoints
├── feed_parser.py      # Custom Atom feed parser & plain-text text formatter
├── templates/
│   └── index.html      # Responsive HTML structure with accessibilities (ARIA)
├── static/
│   ├── css/
│   │   └── style.css   # Custom CSS layout variables, animations, and typography
│   └── js/
│       └── app.js      # AJAX fetching, search, filter, and tweet composer logic
├── .gitignore          # Preset config for python caches and IDE directories
└── README.md           # Project documentation
```

---

## ⚙️ How to Setup & Run Locally

### Prerequisites
*   Python 3.10+
*   Pip

### 1. Clone the repository
```bash
git clone https://github.com/sanjanav2102/sanjanav2102-event-talks-app.git
cd sanjanav2102-event-talks-app
```

### 2. Install dependencies
```bash
pip install flask requests
```

### 3. Run the application
```bash
python app.py
```

### 4. Open in browser
Open **[http://127.0.0.1:5000](http://127.0.0.1:5000)** in your browser to view the application.

---

## ✨ Features Checklist
- [x] **Granular Atom Parsing**: Splitting dates into separate H3 updates.
- [x] **Real-time Search**: Multi-field search across titles, dates, categories, and plain text.
- [x] **Category Tabs**: Filter by Features, Changes, Issues, or Deprecations.
- [x] **In-Memory Caching**: 5-minute cache lifespan on server with dynamic bypass.
- [x] **X (Twitter) Intent**: Premium preview modal featuring circular progress visualizer and 280-char limitation logic.
- [x] **Offline Fallback**: Offline sample dataset in case the Google Cloud XML feed is unreachable.
