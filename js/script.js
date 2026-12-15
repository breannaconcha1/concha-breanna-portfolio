const loadingState = document.querySelector("#loading-state");
const errorState = document.querySelector("#error-state");
const themeToggle = document.querySelector("#theme-toggle");
const menuToggle = document.querySelector("#menu-toggle");
const primaryNavigation = document.querySelector("#primary-navigation");
const projectCards = document.querySelector("#projects-container");
const projectFilters = document.querySelector("#project-filters");
const emptyResults = document.querySelector("#empty-results");
const backToTop = document.querySelector("#back-to-top");
let projects = [];
let activeFilter = "All";
let searchQuery = "";

function makeElement(tagName, className, text) {
  const element = document.createElement(tagName);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function appendSectionHeading(container, eyebrow, heading) {
  container.replaceChildren(makeElement("p", "eyebrow", eyebrow), makeElement("h2", "section-title", heading));
}

function renderHero(info) {
  const section = document.querySelector("#hero-section");
  const copy = makeElement("div", "hero-copy");
  copy.append(makeElement("p", "eyebrow", info.location || "Portfolio"), makeElement("h1", "hero-title", info.fullName), makeElement("p", "hero-role", info.title), makeElement("p", "hero-tagline", info.tagline));
  const actions = makeElement("div", "hero-actions");
  const projectsLink = makeElement("a", "button-link button-link-primary", "Explore projects");
  projectsLink.href = "#projects-section";
  const contactLink = makeElement("a", "button-link button-link-outline", "Get in touch");
  contactLink.href = "#contact-section";
  actions.append(projectsLink, contactLink);
  copy.append(actions);

  const portraitFrame = makeElement("div", "portrait-frame");
  const image = makeElement("img", "portrait-image");
  image.dataset.lightSrc = info.profileImage;
  image.dataset.darkSrc = info.profileImage;
  image.src = document.documentElement.dataset.theme === "dark" ? image.dataset.darkSrc : image.dataset.lightSrc;
  image.alt = `Portrait of ${info.fullName}`;
  image.addEventListener("error", () => {
    image.remove();
    portraitFrame.classList.add("image-fallback");
    portraitFrame.setAttribute("role", "img");
    portraitFrame.setAttribute("aria-label", `Portrait placeholder for ${info.fullName}`);
  }, { once: true });
  portraitFrame.append(image);
  section.replaceChildren(copy, portraitFrame);
  document.querySelector("#brand-name").textContent = info.fullName;
  document.title = `${info.fullName} | Portfolio`;
}

function renderAbout(info) {
  const section = document.querySelector("#about-section");
  const heading = makeElement("div", "about-heading");
  heading.append(makeElement("p", "eyebrow", "A little about me"), makeElement("h2", "section-title", "Technology with people in mind."));
  const details = makeElement("div", "about-details");
  details.append(makeElement("p", "about-copy", info.aboutMe));
  const location = makeElement("p", "about-location", info.location || "");
  location.prepend(makeElement("span", "detail-mark", "01"));
  details.append(location);
  section.replaceChildren(heading, details);
}

function renderSkills(skillGroups) {
  appendSectionHeading(document.querySelector("#skills-heading"), "What I work with", "Skills & tools");
  document.querySelector("#skills-container").replaceChildren(...skillGroups.map((group, index) => {
    const article = makeElement("article", "skill-group");
    const list = makeElement("ul", "skill-list");
    group.items.forEach((skill) => list.append(makeElement("li", "skill-tag", skill)));
    article.append(makeElement("span", "skill-index", String(index + 1).padStart(2, "0")), makeElement("h3", "skill-category", group.category), list);
    return article;
  }));
}

function renderProjectTools() {
  const search = makeElement("input", "project-search");
  search.type = "search";
  search.placeholder = "Search projects or technologies";
  search.setAttribute("aria-label", "Search projects by title, description, or technology");
  search.addEventListener("input", () => {
    searchQuery = search.value.trim().toLowerCase();
    updateProjectVisibility();
  });
  document.querySelector("#project-tools").replaceChildren(search);
}

function renderFilters() {
  const values = [...new Set(projects.flatMap((project) => [project.category, ...project.technologies]).filter(Boolean))];
  projectFilters.replaceChildren(...["All", ...values].map((filter) => {
    const button = makeElement("button", "filter-button", filter);
    button.type = "button";
    button.setAttribute("aria-pressed", String(filter === activeFilter));
    button.addEventListener("click", () => {
      activeFilter = filter;
      projectFilters.querySelectorAll("button").forEach((item) => item.setAttribute("aria-pressed", String(item === button)));
      updateProjectVisibility();
    });
    return button;
  }));
}

function renderProjects(projectList) {
  projects = projectList;
  appendSectionHeading(document.querySelector("#projects-heading"), "Selected work", "Projects that solve real needs");
  projectCards.replaceChildren(...projects.map((project, index) => {
    const article = makeElement("article", "project-card");
    const searchText = [project.title, project.description, project.category, ...project.technologies].join(" ").toLowerCase();
    article.dataset.search = searchText;
    article.dataset.category = project.category;
    const visual = makeElement("div", "project-visual");
    const image = makeElement("img", "project-image");
    image.src = project.image;
    image.alt = `${project.title} project preview`;
    image.loading = "lazy";
    image.addEventListener("error", () => {
      image.remove();
      visual.classList.add("image-fallback");
      visual.setAttribute("role", "img");
      visual.setAttribute("aria-label", `Preview placeholder for ${project.title}`);
      visual.append(makeElement("span", "fallback-index", String(index + 1).padStart(2, "0")));
    }, { once: true });
    visual.append(image);

    const content = makeElement("div", "project-content");
    const meta = makeElement("div", "project-meta");
    meta.append(makeElement("span", "project-category", project.category), makeElement("span", "project-number", String(index + 1).padStart(2, "0")));
    const title = makeElement("h3", "project-title", project.title);
    const description = makeElement("p", "project-description", project.description);
    const technologies = makeElement("ul", "project-technologies");
    project.technologies.forEach((technology) => technologies.append(makeElement("li", "technology-tag", technology)));
    content.append(meta, title, description, technologies);
    if (project.link) {
      const projectLink = makeElement("a", "button-link button-link-outline", project.linkText || "View project");
      projectLink.href = project.link;
      content.append(projectLink);
    }
    article.append(visual, content);
    return article;
  }));
  renderFilters();
  updateProjectVisibility();
}

function updateProjectVisibility() {
  let visibleCount = 0;
  [...projectCards.children].forEach((card) => {
    const matchesFilter = activeFilter === "All" || card.dataset.category === activeFilter || card.dataset.search.includes(activeFilter.toLowerCase());
    const matchesSearch = !searchQuery || card.dataset.search.includes(searchQuery);
    card.hidden = !(matchesFilter && matchesSearch);
    if (!card.hidden) visibleCount += 1;
  });
  emptyResults.hidden = visibleCount > 0;
}

function renderEducation(educationList) {
  appendSectionHeading(document.querySelector("#education-heading"), "Learning", "Education");
  document.querySelector("#education-container").replaceChildren(...educationList.map((item) => {
    const article = makeElement("article", "education-item");
    const details = makeElement("div", "education-details");
    details.append(makeElement("p", "education-year", item.year), makeElement("h3", "education-program", item.program), makeElement("p", "education-institution", item.institution), makeElement("p", "education-description", item.description));
    article.append(makeElement("span", "education-marker"), details);
    return article;
  }));
}

function renderContact(info, links) {
  const copy = makeElement("div", "contact-copy");
  copy.append(makeElement("p", "eyebrow", "Let’s connect"), makeElement("h2", "contact-title", "Have a thoughtful project in mind?"), makeElement("p", "contact-description", "I’m always open to learning, collaborating, and talking about useful ideas."));
  const email = makeElement("a", "contact-email", info.email);
  email.href = `mailto:${info.email}`;
  copy.append(email);
  const socials = makeElement("div", "social-links");
  links.forEach((item) => {
    const link = makeElement("a", "social-link");
    link.href = item.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.setAttribute("aria-label", item.platform);
    link.append(makeElement("span", "social-icon", item.iconText), makeElement("span", "social-label", item.platform));
    socials.append(link);
  });
  document.querySelector("#contact-container").replaceChildren(copy, socials);
}

function renderFooter(info) {
  document.querySelector("#footer-content").replaceChildren(
    makeElement("span", "footer-name", info.fullName),
    makeElement("span", "footer-note", `© ${new Date().getFullYear()} · Made with care in ${info.location || "the Philippines"}.`)
  );
}

function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  const isDark = theme === "dark";
  const portraitImage = document.querySelector(".portrait-image");
  if (portraitImage) portraitImage.src = portraitImage.dataset.lightSrc;
  themeToggle.setAttribute("aria-label", `Switch to ${isDark ? "light" : "dark"} theme`);
  themeToggle.querySelector("span").textContent = isDark ? "☼" : "◐";
  try { localStorage.setItem("portfolio-theme", theme); } catch { /* Theme remains active for this page view. */ }
}

themeToggle.addEventListener("click", () => setTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark"));
menuToggle.addEventListener("click", () => {
  const expanded = menuToggle.getAttribute("aria-expanded") === "true";
  menuToggle.setAttribute("aria-expanded", String(!expanded));
  menuToggle.setAttribute("aria-label", expanded ? "Open navigation" : "Close navigation");
  primaryNavigation.classList.toggle("is-open", !expanded);
});
primaryNavigation.addEventListener("click", (event) => {
  if (!event.target.closest("a")) return;
  menuToggle.setAttribute("aria-expanded", "false");
  menuToggle.setAttribute("aria-label", "Open navigation");
  primaryNavigation.classList.remove("is-open");
});
backToTop.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));
window.addEventListener("scroll", () => { backToTop.hidden = window.scrollY < 420; }, { passive: true });

function observeNavigation() {
  const sections = [...document.querySelectorAll("main > section[id]")];
  const links = [...primaryNavigation.querySelectorAll("a")];
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      links.forEach((link) => {
        if (link.hash === `#${entry.target.id}`) link.setAttribute("aria-current", "location");
        else link.removeAttribute("aria-current");
      });
    });
  }, { rootMargin: "-30% 0px -60% 0px" });
  sections.forEach((section) => observer.observe(section));
}

async function loadPortfolio() {
  try {
    const response = await fetch("data/portfolio.json", { cache: "no-store" });
    if (!response.ok) throw new Error(`Portfolio request failed: ${response.status}`);
    const data = await response.json();
    renderHero(data.personalInfo);
    renderAbout(data.personalInfo);
    renderSkills(data.skills);
    renderProjectTools();
    renderProjects(data.projects);
    renderEducation(data.education);
    renderContact(data.personalInfo, data.socialLinks);
    renderFooter(data.personalInfo);
    observeNavigation();
    loadingState.hidden = true;
  } catch (error) {
    console.error("Unable to load portfolio data.", error);
    loadingState.hidden = true;
    errorState.hidden = false;
  }
}

try {
  const savedTheme = localStorage.getItem("portfolio-theme");
  setTheme(savedTheme === "dark" ? "dark" : "light");
} catch { setTheme("light"); }
loadPortfolio();
