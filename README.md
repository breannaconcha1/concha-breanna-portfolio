# Breanna C. Concha | Personal Portfolio

**Author:** Breanna C. Concha

A responsive, JSON-driven portfolio for the IT 110 Final Project. Portfolio content lives in `data/portfolio.json`; JavaScript fetches that file and builds the page, so content can be updated without editing the HTML structure or rendering code.

## Technologies

- HTML5 semantic elements
- CSS3, including Grid, Flexbox, custom properties, and responsive media queries
- Vanilla JavaScript (ES6+)
- Static JSON data

## Interactive Features

- Responsive hamburger navigation with accessible expanded state
- Dark and light themes persisted in local storage
- Project filters generated from categories and technologies
- Live project search across titles, descriptions, and technology stacks
- Active section navigation indicator and a back-to-top control
- Image fallback presentation when a portfolio image is unavailable

## Run Locally

Because the page loads JSON with `fetch()`, serve this folder over HTTP instead of opening `index.html` directly. For example, from this folder run `python -m http.server 8000`, then visit `http://localhost:8000`.

## Update Portfolio Content

Edit `data/portfolio.json` using valid JSON syntax: use double quotes around keys and string values, and do not leave a trailing comma. Add objects to the `socialLinks`, `skills`, `projects`, or `education` arrays to add corresponding content. Project objects need `title`, `description`, `image`, `technologies`, `category`, and `link`. Put image files in `images/` and keep their paths relative to this folder. Refresh the browser to see changes.

Replace the sample social and project URLs, email address, and image placeholders with your own before publishing.

## Publish

- Public GitHub repository: https://github.com/breannaconcha1/concha-breanna-portfolio
- Live GitHub Pages site: https://breannaconcha1.github.io/concha-breanna-portfolio/

To publish, push this folder to your repository and enable GitHub Pages for the branch and directory containing `index.html`. Relative asset paths allow the site to work under a repository subpath.

## Deployed Screenshots

- [Desktop view](screenshots/desktop-view.png)
- [Mobile view](screenshots/mobile.png)
