# Recipe & Meal Planner

A private, zero-backend recipe and meal planning app built with HTML5, CSS3, and vanilla JavaScript.

## Features

- Create, edit, delete, search, and filter recipes
- Dynamic ingredients and step-by-step instructions
- Interactive serving scaler
- Seven-day breakfast, lunch, and dinner planner
- Aggregated grocery list with check-off support
- JSON backup export and schema-validated import
- Printable recipe cards
- Dark and light themes
- Client-side data storage with no server or external API calls

## Run Locally

From the project folder:

```powershell
py -m http.server 8080 --bind 127.0.0.1
```

Open:

```text
http://127.0.0.1:8080
```

## Deploy on GitHub Pages

1. Push this repository to GitHub.
2. Open **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**.
4. Select branch `main` and folder `/ (root)`.
5. Click **Save**.

## Privacy

Recipes, meal plans, preferences, and grocery checks are stored only in the browser's `localStorage`. No account, backend, analytics, API key, or network request is required.
