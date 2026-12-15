"use strict";

const STORAGE_KEY = "recipe-meal-planner-v1";
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const MEALS = ["Breakfast", "Lunch", "Dinner"];
const CATEGORIES = ["Breakfast", "Lunch", "Dinner", "Dessert", "Snack"];
const UNITS = ["g", "kg", "ml", "L", "tsp", "tbsp", "cup", "pcs", "pinch"];

const SAMPLE_RECIPES = [
  {
    id: "sample-lemon-pasta",
    title: "Lemon Garlic Pasta",
    category: "Dinner",
    prepMinutes: 10,
    cookMinutes: 20,
    baseServings: 4,
    ingredients: [
      { quantity: 320, unit: "g", name: "spaghetti" },
      { quantity: 2, unit: "tbsp", name: "olive oil" },
      { quantity: 3, unit: "pcs", name: "garlic cloves" },
      { quantity: 1, unit: "pcs", name: "lemon" },
      { quantity: 0.5, unit: "cup", name: "parmesan" }
    ],
    steps: [
      "Cook the spaghetti in well-salted water until al dente.",
      "Warm olive oil in a pan and gently cook the garlic.",
      "Add lemon zest, juice, pasta, and a splash of pasta water.",
      "Toss with parmesan and serve immediately."
    ],
    notes: "Reserve extra pasta water to loosen the sauce."
  },
  {
    id: "sample-overnight-oats",
    title: "Berry Overnight Oats",
    category: "Breakfast",
    prepMinutes: 8,
    cookMinutes: 0,
    baseServings: 2,
    ingredients: [
      { quantity: 1, unit: "cup", name: "rolled oats" },
      { quantity: 1, unit: "cup", name: "milk" },
      { quantity: 0.5, unit: "cup", name: "Greek yogurt" },
      { quantity: 1, unit: "tbsp", name: "chia seeds" },
      { quantity: 0.5, unit: "cup", name: "mixed berries" }
    ],
    steps: [
      "Combine oats, milk, yogurt, and chia seeds.",
      "Chill overnight in a covered container.",
      "Top with berries before serving."
    ],
    notes: "Add a little extra milk if you prefer a looser texture."
  },
  {
    id: "sample-chickpea-bowl",
    title: "Roasted Chickpea Bowl",
    category: "Lunch",
    prepMinutes: 15,
    cookMinutes: 25,
    baseServings: 2,
    ingredients: [
      { quantity: 1, unit: "cup", name: "chickpeas" },
      { quantity: 1, unit: "cup", name: "cooked quinoa" },
      { quantity: 1, unit: "pcs", name: "carrot" },
      { quantity: 0.5, unit: "pcs", name: "cucumber" },
      { quantity: 2, unit: "tbsp", name: "tahini" }
    ],
    steps: [
      "Roast chickpeas at 200 C until crisp.",
      "Slice the carrot and cucumber.",
      "Divide quinoa and vegetables between bowls.",
      "Top with chickpeas and drizzle with tahini."
    ],
    notes: "Add lemon juice to the tahini for a brighter dressing."
  }
];

// State and storage
class StorageAdapter {
  constructor(key) {
    this.key = key;
  }

  load() {
    const raw = window.localStorage.getItem(this.key);
    return raw === null ? null : JSON.parse(raw);
  }

  save(value) {
    window.localStorage.setItem(this.key, JSON.stringify(value));
  }

  clear() {
    window.localStorage.removeItem(this.key);
  }
}

const storage = new StorageAdapter(STORAGE_KEY);
let state = createEmptyState();
let activeCategory = "All";
let searchTerm = "";
let editingRecipeId = null;
let detailRecipeId = null;
let detailTargetServings = 1;
let groceryVisible = false;
let toastTimer = null;

function createEmptyState() {
  return {
    version: 1,
    recipes: [],
    mealPlan: createEmptyMealPlan(),
    preferences: { theme: "light" },
    groceryChecked: []
  };
}

function createEmptyMealPlan() {
  const plan = {};
  DAYS.forEach((day) => {
    plan[day] = {};
    MEALS.forEach((meal) => {
      plan[day][meal] = null;
    });
  });
  return plan;
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function initializeState() {
  const stored = storage.load();
  if (stored === null) {
    state = createEmptyState();
    state.recipes = clone(SAMPLE_RECIPES);
    persistState();
  } else {
    state = validateAndNormalizeState(stored);
  }
  applyTheme();
}

function persistState() {
  storage.save(state);
}

function validateAndNormalizeState(value) {
  if (!value || typeof value !== "object" || !Array.isArray(value.recipes)) {
    throw new Error("Stored data is not a valid recipe backup.");
  }
  const normalized = createEmptyState();
  normalized.recipes = value.recipes.map(validateRecipe);
  normalized.mealPlan = normalizeMealPlan(value.mealPlan);
  normalized.preferences = normalizePreferences(value.preferences);
  normalized.groceryChecked = Array.isArray(value.groceryChecked)
    ? value.groceryChecked.filter((key) => typeof key === "string")
    : [];
  return normalized;
}

function validateRecipe(recipe) {
  if (!recipe || typeof recipe !== "object") {
    throw new Error("A recipe entry is invalid.");
  }
  if (typeof recipe.id !== "string" || !recipe.id.trim()) {
    throw new Error("Every recipe needs a valid id.");
  }
  if (typeof recipe.title !== "string" || !recipe.title.trim()) {
    throw new Error("Every recipe needs a title.");
  }
  if (!CATEGORIES.includes(recipe.category)) {
    throw new Error(`"${recipe.title}" has an invalid category.`);
  }
  if (!isNonNegativeInteger(recipe.prepMinutes) || !isNonNegativeInteger(recipe.cookMinutes)) {
    throw new Error(`"${recipe.title}" has invalid time values.`);
  }
  if (!isPositiveInteger(recipe.baseServings)) {
    throw new Error(`"${recipe.title}" has invalid base servings.`);
  }
  if (!Array.isArray(recipe.ingredients) || recipe.ingredients.length === 0) {
    throw new Error(`"${recipe.title}" needs at least one ingredient.`);
  }
  if (!Array.isArray(recipe.steps) || recipe.steps.length === 0) {
    throw new Error(`"${recipe.title}" needs at least one instruction.`);
  }

  const ingredients = recipe.ingredients.map((ingredient) => {
    if (!ingredient || typeof ingredient !== "object") {
      throw new Error(`"${recipe.title}" has an invalid ingredient.`);
    }
    if (!Number.isFinite(ingredient.quantity) || ingredient.quantity <= 0) {
      throw new Error(`"${recipe.title}" has an invalid ingredient quantity.`);
    }
    if (!UNITS.includes(ingredient.unit)) {
      throw new Error(`"${recipe.title}" has an invalid ingredient unit.`);
    }
    if (typeof ingredient.name !== "string" || !ingredient.name.trim()) {
      throw new Error(`"${recipe.title}" has an ingredient without a name.`);
    }
    return {
      quantity: ingredient.quantity,
      unit: ingredient.unit,
      name: ingredient.name.trim()
    };
  });

  const steps = recipe.steps.map((step) => {
    if (typeof step !== "string" || !step.trim()) {
      throw new Error(`"${recipe.title}" has an empty instruction.`);
    }
    return step.trim();
  });

  return {
    id: recipe.id,
    title: recipe.title.trim(),
    category: recipe.category,
    prepMinutes: recipe.prepMinutes,
    cookMinutes: recipe.cookMinutes,
    baseServings: recipe.baseServings,
    ingredients,
    steps,
    notes: typeof recipe.notes === "string" ? recipe.notes.trim() : ""
  };
}

function normalizeMealPlan(plan) {
  const normalized = createEmptyMealPlan();
  if (!plan || typeof plan !== "object") {
    return normalized;
  }
  DAYS.forEach((day) => {
    MEALS.forEach((meal) => {
      const value = plan[day]?.[meal];
      normalized[day][meal] = typeof value === "string" ? value : null;
    });
  });
  return normalized;
}

function normalizePreferences(preferences) {
  return {
    theme: preferences?.theme === "dark" ? "dark" : "light"
  };
}

function isPositiveInteger(value) {
  return Number.isInteger(value) && value >= 1;
}

function isNonNegativeInteger(value) {
  return Number.isInteger(value) && value >= 0;
}

function createId() {
  return globalThis.crypto?.randomUUID
    ? globalThis.crypto.randomUUID()
    : `recipe-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

// Scaling math
function parseQuantity(value) {
  const text = String(value).trim();
  if (!text) {
    return null;
  }
  if (/^\d+(?:\.\d+)?$/.test(text)) {
    const number = Number(text);
    return Number.isFinite(number) && number > 0 ? number : null;
  }

  const mixed = text.match(/^(\d+)\s+(\d+)\/(\d+)$/);
  if (mixed) {
    const denominator = Number(mixed[3]);
    const number = Number(mixed[1]) + Number(mixed[2]) / denominator;
    return denominator > 0 && Number.isFinite(number) && number > 0 ? number : null;
  }

  const fraction = text.match(/^(\d+)\/(\d+)$/);
  if (fraction) {
    const denominator = Number(fraction[2]);
    const number = Number(fraction[1]) / denominator;
    return denominator > 0 && Number.isFinite(number) && number > 0 ? number : null;
  }
  return null;
}

function scaleQuantity(baseQuantity, baseServings, targetServings) {
  return (baseQuantity / baseServings) * targetServings;
}

function formatQuantity(value) {
  if (!Number.isFinite(value)) {
    return "0";
  }
  const rounded = Math.round(value * 1000) / 1000;
  if (Number.isInteger(rounded)) {
    return String(rounded);
  }

  const commonFractions = [
    [0.25, "1/4"],
    [0.333, "1/3"],
    [0.5, "1/2"],
    [0.667, "2/3"],
    [0.75, "3/4"],
    [0.125, "1/8"],
    [0.375, "3/8"],
    [0.625, "5/8"],
    [0.875, "7/8"]
  ];
  const whole = Math.floor(rounded);
  const decimal = rounded - whole;
  const fraction = commonFractions.find(([amount]) => Math.abs(amount - decimal) < 0.008);
  if (fraction) {
    return whole > 0 ? `${whole} ${fraction[1]}` : fraction[1];
  }
  return String(rounded);
}

// DOM rendering
function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) {
    node.className = className;
  }
  if (text !== undefined) {
    node.textContent = text;
  }
  return node;
}

function showToast(message) {
  const toast = document.querySelector("#toast");
  toast.textContent = message;
  toast.hidden = false;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toast.hidden = true;
  }, 3200);
}

function showFormError(selector, message) {
  const node = document.querySelector(selector);
  node.textContent = message;
  node.hidden = false;
}

function hideFormError(selector) {
  const node = document.querySelector(selector);
  node.hidden = true;
  node.textContent = "";
}

function renderRecipes() {
  const grid = document.querySelector("#recipe-grid");
  const empty = document.querySelector("#recipe-empty");
  grid.replaceChildren();

  const filtered = state.recipes.filter((recipe) => {
    const categoryMatches = activeCategory === "All" || recipe.category === activeCategory;
    const searchable = `${recipe.title} ${recipe.ingredients.map((item) => item.name).join(" ")}`.toLowerCase();
    return categoryMatches && searchable.includes(searchTerm.toLowerCase());
  });

  document.querySelector("#recipe-count").textContent = `${filtered.length}`;
  empty.hidden = filtered.length !== 0;

  filtered.forEach((recipe) => {
    const card = element("button", "recipe-card");
    card.type = "button";
    card.dataset.recipeId = recipe.id;
    card.setAttribute("aria-label", `Open ${recipe.title}`);

    const top = element("div");
    top.append(element("span", "category-badge", recipe.category));
    top.append(element("h3", "", recipe.title));
    card.append(top);

    const meta = element("div", "recipe-card-meta");
    meta.append(element("span", "", `${recipe.prepMinutes + recipe.cookMinutes} mins total`));
    meta.append(element("span", "", `${recipe.baseServings} servings`));
    card.append(meta);
    grid.append(card);
  });
}

function renderPlanner() {
  const body = document.querySelector("#planner-body");
  body.replaceChildren();
  const recipeIds = new Set(state.recipes.map((recipe) => recipe.id));

  DAYS.forEach((day) => {
    const row = element("tr");
    row.append(element("td", "", day));
    MEALS.forEach((meal) => {
      const cell = element("td");
      const select = element("select", "planner-select");
      select.dataset.day = day;
      select.dataset.meal = meal;
      select.setAttribute("aria-label", `${day} ${meal}`);

      const emptyOption = element("option", "", "Not planned");
      emptyOption.value = "";
      select.append(emptyOption);

      state.recipes.forEach((recipe) => {
        const option = element("option", "", recipe.title);
        option.value = recipe.id;
        select.append(option);
      });

      const selected = state.mealPlan[day]?.[meal];
      select.value = selected && recipeIds.has(selected) ? selected : "";
      cell.append(select);
      row.append(cell);
    });
    body.append(row);
  });
}

function renderGroceryList() {
  const section = document.querySelector("#grocery-section");
  const list = document.querySelector("#grocery-list");
  const empty = document.querySelector("#grocery-empty");
  section.hidden = !groceryVisible;
  list.replaceChildren();

  if (!groceryVisible) {
    return;
  }

  const aggregate = new Map();
  const recipeMap = new Map(state.recipes.map((recipe) => [recipe.id, recipe]));
  DAYS.forEach((day) => {
    MEALS.forEach((meal) => {
      const recipeId = state.mealPlan[day]?.[meal];
      const recipe = recipeMap.get(recipeId);
      if (!recipe) {
        return;
      }
      recipe.ingredients.forEach((ingredient) => {
        const key = `${ingredient.name.trim().toLowerCase()}|${ingredient.unit}`;
        const existing = aggregate.get(key);
        if (existing) {
          existing.quantity += ingredient.quantity;
        } else {
          aggregate.set(key, {
            key,
            quantity: ingredient.quantity,
            unit: ingredient.unit,
            name: ingredient.name.trim()
          });
        }
      });
    });
  });

  const items = [...aggregate.values()].sort((a, b) => a.name.localeCompare(b.name));
  empty.hidden = items.length !== 0;
  list.hidden = items.length === 0;

  items.forEach((item) => {
    const label = element("label", "grocery-item");
    const checkbox = element("input");
    checkbox.type = "checkbox";
    checkbox.dataset.key = item.key;
    checkbox.checked = state.groceryChecked.includes(item.key);
    if (checkbox.checked) {
      label.classList.add("is-checked");
    }
    const text = element("span", "", `${formatQuantity(item.quantity)} ${item.unit} ${item.name}`);
    label.append(checkbox, text);
    list.append(label);
  });
}

function renderIngredientRows(ingredients) {
  const container = document.querySelector("#ingredient-rows");
  container.replaceChildren();
  const rows = ingredients?.length ? ingredients : [{ quantity: "", unit: "g", name: "" }];
  rows.forEach((ingredient, index) => addIngredientRow(ingredient, index));
}

function addIngredientRow(ingredient = { quantity: "", unit: "g", name: "" }, index) {
  const container = document.querySelector("#ingredient-rows");
  const row = element("div", "ingredient-row");
  row.dataset.index = String(index ?? container.children.length);

  const quantity = element("input");
  quantity.name = "ingredient-quantity";
  quantity.type = "text";
  quantity.inputMode = "decimal";
  quantity.placeholder = "1/2";
  quantity.value = ingredient.quantity === "" ? "" : String(ingredient.quantity);
  quantity.setAttribute("aria-label", "Ingredient quantity");
  quantity.required = true;

  const unit = element("select");
  unit.name = "ingredient-unit";
  unit.setAttribute("aria-label", "Ingredient unit");
  UNITS.forEach((unitName) => {
    const option = element("option", "", unitName);
    option.value = unitName;
    unit.append(option);
  });
  unit.value = ingredient.unit || "g";

  const name = element("input");
  name.name = "ingredient-name";
  name.type = "text";
  name.maxLength = 100;
  name.placeholder = "Ingredient name";
  name.value = ingredient.name || "";
  name.setAttribute("aria-label", "Ingredient name");
  name.required = true;

  const actions = createRowActions("ingredient");
  row.append(quantity, unit, name, actions);
  container.append(row);
  updateRowIndices(container);
}

function renderStepRows(steps) {
  const container = document.querySelector("#step-rows");
  container.replaceChildren();
  const rows = steps?.length ? steps : [""];
  rows.forEach((step, index) => addStepRow(step, index));
}

function addStepRow(step = "", index) {
  const container = document.querySelector("#step-rows");
  const row = element("div", "step-row");
  row.dataset.index = String(index ?? container.children.length);
  const number = element("span", "step-number", String((index ?? container.children.length) + 1));
  const textarea = element("textarea");
  textarea.name = "instruction-step";
  textarea.rows = 2;
  textarea.maxLength = 1000;
  textarea.placeholder = "Describe this step";
  textarea.value = step;
  textarea.setAttribute("aria-label", "Instruction step");
  textarea.required = true;
  const actions = createRowActions("step");
  row.append(number, textarea, actions);
  container.append(row);
  updateRowIndices(container);
}

function createRowActions(type) {
  const actions = element("div", "row-actions");
  const up = element("button", "row-button", "↑");
  up.type = "button";
  up.dataset.action = "up";
  up.dataset.type = type;
  up.setAttribute("aria-label", `Move ${type} up`);
  const down = element("button", "row-button", "↓");
  down.type = "button";
  down.dataset.action = "down";
  down.dataset.type = type;
  down.setAttribute("aria-label", `Move ${type} down`);
  const remove = element("button", "row-button remove", "×");
  remove.type = "button";
  remove.dataset.action = "remove";
  remove.dataset.type = type;
  remove.setAttribute("aria-label", `Remove ${type}`);
  actions.append(up, down, remove);
  return actions;
}

function updateRowIndices(container) {
  [...container.children].forEach((row, index) => {
    row.dataset.index = String(index);
    const number = row.querySelector(".step-number");
    if (number) {
      number.textContent = String(index + 1);
    }
  });
}

function moveRow(container, row, direction) {
  const rows = [...container.children];
  const currentIndex = rows.indexOf(row);
  const targetIndex = currentIndex + direction;
  if (targetIndex < 0 || targetIndex >= rows.length) {
    return;
  }
  container.insertBefore(row, direction < 0 ? rows[targetIndex] : rows[targetIndex].nextSibling);
  updateRowIndices(container);
}

function removeRow(container, row) {
  if (container.children.length === 1) {
    showToast("A recipe needs at least one row.");
    return;
  }
  row.remove();
  updateRowIndices(container);
}

function renderDetail() {
  const recipe = state.recipes.find((item) => item.id === detailRecipeId);
  const content = document.querySelector("#detail-content");
  content.replaceChildren();
  if (!recipe) {
    closeModal("recipe-detail-modal");
    return;
  }

  document.querySelector("#detail-title").textContent = recipe.title;
  const printTitle = element("h2", "print-title", recipe.title);
  content.append(printTitle);
  const meta = element("div", "detail-meta");
  meta.append(
    element("span", "", recipe.category),
    element("span", "", `${recipe.prepMinutes + recipe.cookMinutes} mins total`),
    element("span", "", `Base: ${recipe.baseServings} servings`)
  );
  content.append(meta);

  const scaler = element("div", "scaler");
  const scalerLabel = element("strong", "", "Target servings");
  const controls = element("div", "scaler-controls");
  const minus = element("button", "scale-button", "−");
  minus.type = "button";
  minus.dataset.scale = "minus";
  minus.setAttribute("aria-label", "Decrease servings");
  const servingInput = element("input", "serving-input");
  servingInput.type = "number";
  servingInput.min = "1";
  servingInput.step = "1";
  servingInput.value = String(detailTargetServings);
  servingInput.setAttribute("aria-label", "Target servings");
  const plus = element("button", "scale-button", "+");
  plus.type = "button";
  plus.dataset.scale = "plus";
  plus.setAttribute("aria-label", "Increase servings");
  controls.append(minus, servingInput, plus);

  const chips = element("div", "quick-chips");
  [0.5, 1, 2, 3].forEach((multiplier) => {
    const chip = element("button", "chip", `${multiplier}x`);
    chip.type = "button";
    chip.dataset.multiplier = String(multiplier);
    chip.classList.toggle("is-active", detailTargetServings === recipe.baseServings * multiplier);
    chips.append(chip);
  });
  scaler.append(scalerLabel, controls, chips);
  content.append(scaler);

  const columns = element("div", "detail-columns");
  const ingredientSection = element("section");
  ingredientSection.append(element("h3", "", "Ingredients"));
  const ingredientList = element("ul", "ingredient-list");
  recipe.ingredients.forEach((ingredient) => {
    const item = element("li");
    const label = element("label");
    const checkbox = element("input");
    checkbox.type = "checkbox";
    const scaled = scaleQuantity(ingredient.quantity, recipe.baseServings, detailTargetServings);
    label.append(
      checkbox,
      element("span", "", `${formatQuantity(scaled)} ${ingredient.unit} ${ingredient.name}`)
    );
    item.append(label);
    ingredientList.append(item);
  });
  ingredientSection.append(ingredientList);

  const instructionSection = element("section");
  instructionSection.append(element("h3", "", "Instructions"));
  const stepList = element("ol", "step-list");
  recipe.steps.forEach((step) => stepList.append(element("li", "", step)));
  instructionSection.append(stepList);
  columns.append(ingredientSection, instructionSection);
  content.append(columns);

  if (recipe.notes) {
    const notes = element("div", "detail-notes");
    notes.append(element("strong", "", "Notes"), element("p", "", recipe.notes));
    content.append(notes);
  }
}

function applyTheme() {
  document.documentElement.dataset.theme = state.preferences.theme;
  const button = document.querySelector("#theme-toggle");
  const isDark = state.preferences.theme === "dark";
  button.textContent = isDark ? "Light Theme" : "Dark Theme";
  button.setAttribute("aria-label", isDark ? "Switch to light theme" : "Switch to dark theme");
}

// Form and state actions
function openRecipeForm(recipe = null) {
  editingRecipeId = recipe?.id || null;
  document.querySelector("#recipe-form-title").textContent = recipe ? "Edit Recipe" : "Add New Recipe";
  document.querySelector("#recipe-form").reset();
  hideFormError("#recipe-form-error");

  document.querySelector("#recipe-title").value = recipe?.title || "";
  document.querySelector("#recipe-category").value = recipe?.category || "Breakfast";
  document.querySelector("#recipe-servings").value = recipe ? String(recipe.baseServings) : "4";
  document.querySelector("#recipe-prep").value = recipe ? String(recipe.prepMinutes) : "0";
  document.querySelector("#recipe-cook").value = recipe ? String(recipe.cookMinutes) : "0";
  document.querySelector("#recipe-notes").value = recipe?.notes || "";
  renderIngredientRows(recipe?.ingredients);
  renderStepRows(recipe?.steps);
  openModal("recipe-form-modal");
}

function collectRecipeFromForm() {
  const title = document.querySelector("#recipe-title").value.trim();
  const category = document.querySelector("#recipe-category").value;
  const baseServings = Number(document.querySelector("#recipe-servings").value);
  const prepMinutes = Number(document.querySelector("#recipe-prep").value);
  const cookMinutes = Number(document.querySelector("#recipe-cook").value);
  const notes = document.querySelector("#recipe-notes").value.trim();

  if (!title) {
    throw new Error("A recipe title is required.");
  }
  if (!CATEGORIES.includes(category)) {
    throw new Error("Choose a valid category.");
  }
  if (!isPositiveInteger(baseServings)) {
    throw new Error("Base servings must be a whole number of at least 1.");
  }
  if (!isNonNegativeInteger(prepMinutes) || !isNonNegativeInteger(cookMinutes)) {
    throw new Error("Prep and cook times must be whole numbers of 0 or more.");
  }

  const ingredients = [...document.querySelectorAll(".ingredient-row")].map((row) => {
    const quantityText = row.querySelector('[name="ingredient-quantity"]').value;
    const quantity = parseQuantity(quantityText);
    const unit = row.querySelector('[name="ingredient-unit"]').value;
    const name = row.querySelector('[name="ingredient-name"]').value.trim();
    if (quantity === null) {
      throw new Error(`"${quantityText || "empty"}" is not a valid ingredient quantity.`);
    }
    if (!UNITS.includes(unit) || !name) {
      throw new Error("Each ingredient needs a unit and name.");
    }
    return { quantity, unit, name };
  });

  const steps = [...document.querySelectorAll(".step-row")].map((row) => {
    const step = row.querySelector('[name="instruction-step"]').value.trim();
    if (!step) {
      throw new Error("Every instruction step needs text.");
    }
    return step;
  });

  if (!ingredients.length || !steps.length) {
    throw new Error("Add at least one ingredient and one instruction.");
  }

  return {
    id: editingRecipeId || createId(),
    title,
    category,
    prepMinutes,
    cookMinutes,
    baseServings,
    ingredients,
    steps,
    notes
  };
}

function saveRecipeFromForm(event) {
  event.preventDefault();
  hideFormError("#recipe-form-error");
  try {
    const recipe = collectRecipeFromForm();
    const existingIndex = state.recipes.findIndex((item) => item.id === recipe.id);
    if (existingIndex >= 0) {
      state.recipes[existingIndex] = recipe;
    } else {
      state.recipes.push(recipe);
    }
    persistState();
    closeModal("recipe-form-modal");
    renderAll();
    showToast(existingIndex >= 0 ? "Recipe updated." : "Recipe added.");
  } catch (error) {
    showFormError("#recipe-form-error", error.message);
  }
}

function openDetail(recipeId) {
  const recipe = state.recipes.find((item) => item.id === recipeId);
  if (!recipe) {
    return;
  }
  detailRecipeId = recipeId;
  detailTargetServings = recipe.baseServings;
  renderDetail();
  openModal("recipe-detail-modal");
}

function editCurrentRecipe() {
  const recipe = state.recipes.find((item) => item.id === detailRecipeId);
  if (!recipe) {
    return;
  }
  closeModal("recipe-detail-modal");
  openRecipeForm(recipe);
}

function deleteCurrentRecipe() {
  const recipe = state.recipes.find((item) => item.id === detailRecipeId);
  if (!recipe || !window.confirm(`Delete "${recipe.title}"? This also removes it from the meal plan.`)) {
    return;
  }
  state.recipes = state.recipes.filter((item) => item.id !== recipe.id);
  DAYS.forEach((day) => {
    MEALS.forEach((meal) => {
      if (state.mealPlan[day][meal] === recipe.id) {
        state.mealPlan[day][meal] = null;
      }
    });
  });
  persistState();
  closeModal("recipe-detail-modal");
  renderAll();
  showToast("Recipe deleted.");
}

function saveScaledVersion() {
  const recipe = state.recipes.find((item) => item.id === detailRecipeId);
  if (!recipe || detailTargetServings <= 0) {
    return;
  }
  const scaled = {
    ...clone(recipe),
    id: createId(),
    title: `${recipe.title} (${formatQuantity(detailTargetServings)} servings)`,
    baseServings: detailTargetServings,
    ingredients: recipe.ingredients.map((ingredient) => ({
      ...ingredient,
      quantity: scaleQuantity(ingredient.quantity, recipe.baseServings, detailTargetServings)
    }))
  };
  state.recipes.push(scaled);
  persistState();
  closeModal("recipe-detail-modal");
  renderAll();
  showToast("Scaled recipe saved as a new recipe.");
}

function updatePlanner(event) {
  const select = event.target.closest(".planner-select");
  if (!select) {
    return;
  }
  const { day, meal } = select.dataset;
  state.mealPlan[day][meal] = select.value || null;
  persistState();
  if (groceryVisible) {
    renderGroceryList();
  }
}

function updateGroceryCheck(event) {
  const checkbox = event.target.closest('input[type="checkbox"][data-key]');
  if (!checkbox) {
    return;
  }
  const key = checkbox.dataset.key;
  if (checkbox.checked) {
    if (!state.groceryChecked.includes(key)) {
      state.groceryChecked.push(key);
    }
  } else {
    state.groceryChecked = state.groceryChecked.filter((item) => item !== key);
  }
  checkbox.closest(".grocery-item").classList.toggle("is-checked", checkbox.checked);
  persistState();
}

function generateGroceryList() {
  groceryVisible = true;
  renderGroceryList();
  document.querySelector("#grocery-section").scrollIntoView({ behavior: "smooth", block: "start" });
}

function clearGroceryChecks() {
  state.groceryChecked = [];
  persistState();
  renderGroceryList();
  showToast("Grocery checks cleared.");
}

function exportData() {
  const backup = {
    app: "Recipe & Meal Planner",
    version: 1,
    exportedAt: new Date().toISOString(),
    recipes: state.recipes,
    mealPlan: state.mealPlan,
    preferences: state.preferences,
    groceryChecked: state.groceryChecked
  };
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `recipe-planner-backup-${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  showToast("Backup downloaded.");
}

async function importData(event) {
  event.preventDefault();
  hideFormError("#import-error");
  const file = document.querySelector("#import-file").files[0];
  const mode = document.querySelector('input[name="import-mode"]:checked').value;
  if (!file) {
    showFormError("#import-error", "Choose a JSON backup file.");
    return;
  }
  try {
    const parsed = JSON.parse(await file.text());
    const imported = validateAndNormalizeState(parsed);
    if (mode === "replace") {
      state.recipes = imported.recipes;
      state.mealPlan = imported.mealPlan;
    } else {
      const merged = new Map(state.recipes.map((recipe) => [recipe.id, recipe]));
      imported.recipes.forEach((recipe) => merged.set(recipe.id, recipe));
      state.recipes = [...merged.values()];
      DAYS.forEach((day) => {
        MEALS.forEach((meal) => {
          const incoming = imported.mealPlan[day][meal];
          if (incoming !== null) {
            state.mealPlan[day][meal] = incoming;
          }
        });
      });
    }
    state.preferences = imported.preferences;
    state.groceryChecked = imported.groceryChecked;
    cleanPlanReferences();
    persistState();
    closeModal("import-modal");
    renderAll();
    showToast(mode === "replace" ? "Backup replaced existing recipes." : "Backup merged.");
  } catch (error) {
    showFormError("#import-error", `Import failed: ${error.message}`);
  }
}

function cleanPlanReferences() {
  const recipeIds = new Set(state.recipes.map((recipe) => recipe.id));
  DAYS.forEach((day) => {
    MEALS.forEach((meal) => {
      if (!recipeIds.has(state.mealPlan[day][meal])) {
        state.mealPlan[day][meal] = null;
      }
    });
  });
}

function clearAllData() {
  if (!window.confirm("Clear all recipes, meal plans, and preferences from this browser?")) {
    return;
  }
  storage.clear();
  state = createEmptyState();
  groceryVisible = false;
  activeCategory = "All";
  searchTerm = "";
  document.querySelector("#recipe-search").value = "";
  document.querySelectorAll(".filter-pill").forEach((button) => {
    button.classList.toggle("is-active", button.dataset.category === "All");
    button.setAttribute("aria-pressed", String(button.dataset.category === "All"));
  });
  applyTheme();
  renderAll();
  showToast("All app data cleared.");
}

function renderAll() {
  renderRecipes();
  renderPlanner();
  renderGroceryList();
}

// Modals and event listeners
function openModal(id) {
  const modal = document.querySelector(`#${id}`);
  modal.hidden = false;
  document.body.style.overflow = "hidden";
  const focusTarget = modal.querySelector("input, select, textarea, button");
  window.setTimeout(() => focusTarget?.focus(), 0);
}

function closeModal(id) {
  const modal = document.querySelector(`#${id}`);
  modal.hidden = true;
  if (!document.querySelector(".modal:not([hidden])")) {
    document.body.style.overflow = "";
  }
}

function closeModalOnBackdrop(event) {
  const closeId = event.target.dataset.close;
  if (closeId) {
    closeModal(closeId);
  }
}

function handleEscape(event) {
  if (event.key !== "Escape") {
    return;
  }
  const open = document.querySelector(".modal:not([hidden])");
  if (open) {
    closeModal(open.id);
  }
}

function handleDynamicRowAction(event) {
  const button = event.target.closest("button[data-action]");
  if (!button) {
    return;
  }
  const row = button.closest(".ingredient-row, .step-row");
  const container = row?.parentElement;
  if (!row || !container) {
    return;
  }
  if (button.dataset.action === "up") {
    moveRow(container, row, -1);
  } else if (button.dataset.action === "down") {
    moveRow(container, row, 1);
  } else if (button.dataset.action === "remove") {
    removeRow(container, row);
  }
}

function handleScaling(event) {
  const scaleButton = event.target.closest("button[data-scale]");
  const chip = event.target.closest("button[data-multiplier]");
  const recipe = state.recipes.find((item) => item.id === detailRecipeId);
  if (!recipe) {
    return;
  }
  if (scaleButton) {
    const change = scaleButton.dataset.scale === "minus" ? -1 : 1;
    detailTargetServings = Math.max(1, detailTargetServings + change);
  } else if (chip) {
    detailTargetServings = Math.max(1, Math.round(recipe.baseServings * Number(chip.dataset.multiplier)));
  } else {
    return;
  }
  renderDetail();
}

function handleServingInput(event) {
  if (!event.target.matches(".serving-input")) {
    return;
  }
  const value = Number(event.target.value);
  if (Number.isInteger(value) && value >= 1) {
    detailTargetServings = value;
    renderDetail();
  }
}

function setupEventListeners() {
  document.querySelector("#add-recipe-button").addEventListener("click", () => openRecipeForm());
  document.querySelector("#recipe-form").addEventListener("submit", saveRecipeFromForm);
  document.querySelector("#add-ingredient-button").addEventListener("click", () => addIngredientRow());
  document.querySelector("#add-step-button").addEventListener("click", () => addStepRow());
  document.querySelector("#ingredient-rows").addEventListener("click", handleDynamicRowAction);
  document.querySelector("#step-rows").addEventListener("click", handleDynamicRowAction);

  document.querySelector("#recipe-grid").addEventListener("click", (event) => {
    const card = event.target.closest(".recipe-card");
    if (card) {
      openDetail(card.dataset.recipeId);
    }
  });

  document.querySelector("#recipe-search").addEventListener("input", (event) => {
    searchTerm = event.target.value.trim();
    renderRecipes();
  });
  document.querySelector("#category-filters").addEventListener("click", (event) => {
    const button = event.target.closest(".filter-pill");
    if (!button) {
      return;
    }
    activeCategory = button.dataset.category;
    document.querySelectorAll(".filter-pill").forEach((pill) => {
      const active = pill === button;
      pill.classList.toggle("is-active", active);
      pill.setAttribute("aria-pressed", String(active));
    });
    renderRecipes();
  });

  document.querySelector("#planner-body").addEventListener("change", updatePlanner);
  document.querySelector("#generate-list-button").addEventListener("click", generateGroceryList);
  document.querySelector("#clear-checks-button").addEventListener("click", clearGroceryChecks);
  document.querySelector("#grocery-list").addEventListener("change", updateGroceryCheck);

  document.querySelector("#detail-edit-button").addEventListener("click", editCurrentRecipe);
  document.querySelector("#detail-delete-button").addEventListener("click", deleteCurrentRecipe);
  document.querySelector("#detail-save-scaled-button").addEventListener("click", saveScaledVersion);
  document.querySelector("#detail-print-button").addEventListener("click", () => window.print());
  document.querySelector("#detail-content").addEventListener("click", handleScaling);
  document.querySelector("#detail-content").addEventListener("change", handleServingInput);

  document.querySelector("#export-button").addEventListener("click", exportData);
  document.querySelector("#import-button").addEventListener("click", () => {
    document.querySelector("#import-form").reset();
    hideFormError("#import-error");
    openModal("import-modal");
  });
  document.querySelector("#import-form").addEventListener("submit", importData);
  document.querySelector("#clear-button").addEventListener("click", clearAllData);
  document.querySelector("#theme-toggle").addEventListener("click", () => {
    state.preferences.theme = state.preferences.theme === "dark" ? "light" : "dark";
    persistState();
    applyTheme();
  });

  document.querySelectorAll("[data-close]").forEach((node) => {
    node.addEventListener("click", closeModalOnBackdrop);
  });
  document.addEventListener("keydown", handleEscape);
}

function init() {
  try {
    initializeState();
    setupEventListeners();
    renderAll();
  } catch (error) {
    const main = document.querySelector("#main-content");
    main.replaceChildren();
    const message = element("section", "panel");
    message.append(element("h1", "", "Unable to load local data"));
    message.append(element("p", "", error.message));
    message.append(element("p", "", "The stored data was not changed. Restore or remove the app's localStorage entry to try again."));
    main.append(message);
  }
}

init();
