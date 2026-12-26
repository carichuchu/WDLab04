/* =========================================================
   RecipeBox — trạng thái → render → sự kiện → dữ liệu ngoài
   ========================================================= */

/* ---------- Dữ liệu & trạng thái ---------- */
const DATA_URL = "data/recipes.json";
const STORAGE_KEY = "recipebox.recipes";
const API_URL = "https://www.themealdb.com/api/json/v1/1/search.php?s=";

let recipes = [];            // nguồn dữ liệu duy nhất
let apiResults = [];         // kết quả tìm trên TheMealDB
let toastTimer;
const filters = { keyword: "", category: "all", difficulty: "all", favoriteOnly: false, sort: "newest" };

/* ---------- Phần tử DOM ---------- */
const grid = document.querySelector("#recipe-grid");
const stateBox = document.querySelector("#state-box");
const resultCount = document.querySelector("#result-count");
const searchInput = document.querySelector("#search-input");
const categoryFilter = document.querySelector("#category-filter");
const difficultyFilter = document.querySelector("#difficulty-filter");
const favoriteFilter = document.querySelector("#favorite-filter");
const sortSelect = document.querySelector("#sort-select");
const form = document.querySelector("#recipe-form");
const formTitle = document.querySelector("#form-title");
const submitBtn = document.querySelector("#submit-btn");
const servingsOutput = document.querySelector("#servings-output");
const dialog = document.querySelector("#recipe-dialog");
const dialogBody = document.querySelector("#dialog-body");
const exploreForm = document.querySelector("#explore-form");
const exploreInput = document.querySelector("#explore-input");
const exploreState = document.querySelector("#explore-state");
const exploreList = document.querySelector("#explore-list");
const toastBox = document.querySelector("#toast");

/* ---------- Hàm tiện ích ---------- */
function escapeHTML(text) {
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function formatTime(minutes) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} phút`;
  if (rest === 0) return `${hours} giờ`;
  return `${hours} giờ ${rest} phút`;
}

function toast(message) {
  toastBox.textContent = message;
  toastBox.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (toastBox.hidden = true), 2500);
}

function showState(box, type, message) {
  box.hidden = false;
  box.className = `state ${type}`;
  box.textContent = message;
}

/* ---------- Lọc & sắp xếp ---------- */
function getVisibleRecipes() {
  const keyword = filters.keyword.trim().toLowerCase();

  const result = recipes.filter((r) => {
    const text = `${r.name} ${r.ingredients.join(" ")}`.toLowerCase();
    return text.includes(keyword)
      && (filters.category === "all" || r.category === filters.category)
      && (filters.difficulty === "all" || r.difficulty === filters.difficulty)
      && (!filters.favoriteOnly || r.favorite);
  });

  switch (filters.sort) {
    case "name":
      return result.sort((a, b) => a.name.localeCompare(b.name, "vi"));
    case "time":
      return result.sort((a, b) => a.time - b.time);
    default:                       // mới thêm: id lớn hơn đứng trước
      return result.sort((a, b) => b.id - a.id);
  }
}

/* ---------- Render ---------- */
function createCard(r) {
  return `
    <article class="card" data-id="${Number(r.id)}">
      <div class="card-head">
        <h3>${escapeHTML(r.name)}</h3>
        <button type="button" class="fav ${r.favorite ? "on" : ""}" data-action="favorite" aria-label="Yêu thích">♥</button>
      </div>
      <p>${escapeHTML(r.category)} · ${escapeHTML(r.cuisine)}</p>
      <p>⏱ ${formatTime(r.time)} · ${escapeHTML(r.difficulty)}</p>
      <p>${r.ingredients.length} nguyên liệu</p>
      <div class="actions">
        <button type="button" class="btn" data-action="detail">Chi tiết</button>
        <button type="button" class="btn" data-action="edit">Sửa</button>
        <button type="button" class="btn" data-action="delete">Xóa</button>
      </div>
    </article>`;
}

function renderList() {
  const visible = getVisibleRecipes();
  resultCount.textContent = `${visible.length}/${recipes.length} món`;
  grid.innerHTML = visible.map(createCard).join("");

  if (visible.length === 0) {
    showState(stateBox, "empty", "Không có món nào khớp điều kiện lọc.");
  } else {
    stateBox.hidden = true;
  }
}

function renderStats() {
  const total = recipes.length;
  const sum = recipes.reduce((acc, r) => acc + r.time, 0);
  document.querySelector("#stat-total").textContent = total;
  document.querySelector("#stat-favorite").textContent = recipes.filter((r) => r.favorite).length;
  document.querySelector("#stat-quick").textContent = recipes.filter((r) => r.time <= 30).length;
  document.querySelector("#stat-average").textContent = formatTime(total ? Math.round(sum / total) : 0);
}

// Mỗi khi dữ liệu đổi: lưu rồi vẽ lại
function refresh() {
  saveRecipes();
  renderStats();
  renderList();
}

/* ---------- Fetch & lưu trữ ---------- */
async function loadRecipes() {
  grid.innerHTML = "";
  showState(stateBox, "loading", "Đang tải công thức…");
  try {
    const res = await fetch(DATA_URL);
    if (!res.ok) throw new Error(`mã ${res.status}`);
    recipes = await res.json();
    refresh();
  } catch (error) {
    console.warn("Lỗi tải dữ liệu:", error.message);
    showState(stateBox, "error", `Không tải được dữ liệu (${error.message}). `);
    const retryBtn = document.createElement("button");
    retryBtn.type = "button";
    retryBtn.className = "btn";
    retryBtn.textContent = "Thử lại";
    retryBtn.addEventListener("click", loadRecipes);
    stateBox.append(retryBtn);
  }
}

function saveRecipes() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(recipes));
}

function loadFromStorage() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!Array.isArray(saved)) return false;
    recipes = saved;
    return true;
  } catch {
    return false;
  }
}

/* ---------- Thao tác trên card ---------- */
function openDetail(r) {
  dialogBody.innerHTML = `
    <h2>${escapeHTML(r.name)}</h2>
    <p>${escapeHTML(r.category)} · ${escapeHTML(r.cuisine)} · ${escapeHTML(r.difficulty)}</p>
    <p>⏱ ${formatTime(r.time)} · 👥 ${Number(r.servings)} người</p>
    <h3>Nguyên liệu</h3>
    <ul>${r.ingredients.map((item) => `<li>${escapeHTML(item)}</li>`).join("")}</ul>`;
  dialog.showModal();
}

function deleteRecipe(r) {
  if (!confirm(`Xóa món “${r.name}”?`)) return;
  recipes = recipes.filter((item) => item.id !== r.id);
  if (Number(form.elements.id.value) === r.id) form.reset();   // đang sửa món vừa xóa
  refresh();
  toast("Đã xóa công thức");
}

/* ---------- Form: kiểm tra, thêm, sửa ---------- */
function readForm() {
  const fd = new FormData(form);
  return {
    name: fd.get("name").trim(),
    category: fd.get("category"),
    cuisine: fd.get("cuisine"),
    time: Number(fd.get("time")),
    difficulty: fd.get("difficulty"),
    servings: Number(fd.get("servings")),
    ingredients: fd.get("ingredients").split("\n").map((line) => line.trim()).filter(Boolean),
  };
}

function validate(data) {
  const errors = {};
  if (data.name.length < 2) errors.name = "Tên món cần ít nhất 2 ký tự.";
  if (data.category === "") errors.category = "Hãy chọn loại món.";
  if (data.cuisine === "") errors.cuisine = "Hãy chọn ẩm thực.";
  if (!Number.isInteger(data.time) || data.time < 1 || data.time > 1440) errors.time = "Thời gian là số nguyên từ 1 đến 1440.";
  if (data.difficulty === "") errors.difficulty = "Hãy chọn độ khó.";
  if (data.ingredients.length === 0) errors.ingredients = "Nhập ít nhất 1 nguyên liệu.";
  return errors;
}

function showErrors(errors) {
  form.querySelectorAll(".error").forEach((el) => {
    const field = el.dataset.errorFor;
    el.textContent = errors[field] || "";
    form.elements[field].classList.toggle("invalid", Boolean(errors[field]));
  });
}

function startEdit(r) {
  const fields = form.elements;
  fields.id.value = r.id;
  fields.name.value = r.name;
  fields.category.value = r.category;
  fields.cuisine.value = r.cuisine;
  fields.time.value = r.time;
  fields.difficulty.value = r.difficulty;
  fields.servings.value = r.servings;
  fields.ingredients.value = r.ingredients.join("\n");
  servingsOutput.textContent = r.servings;
  formTitle.textContent = `Sửa công thức: ${r.name}`;
  submitBtn.textContent = "✓ Lưu thay đổi";
  showErrors({});
  document.querySelector("#form-section").scrollIntoView();
  fields.name.focus();
}

/* ---------- Public API: TheMealDB ---------- */
function toRecipe(meal) {
  const ingredients = Array.from({ length: 20 }, (_, i) => meal[`strIngredient${i + 1}`])
    .filter((x) => x && x.trim());
  const asian = ["Chinese", "Japanese", "Thai", "Indian", "Malaysian", "Filipino"];
  const european = ["British", "French", "Italian", "Spanish", "Greek", "Polish", "Irish", "Dutch", "Portuguese"];
  let cuisine = "Khác";
  if (meal.strArea === "Vietnamese") cuisine = "Việt Nam";
  else if (asian.includes(meal.strArea)) cuisine = "Châu Á";
  else if (european.includes(meal.strArea)) cuisine = "Châu Âu";

  return {
    name: meal.strMeal,
    category: meal.strCategory === "Dessert" ? "Tráng miệng" : "Món chính",
    cuisine,
    time: 30,                 // API không có: dùng giá trị mặc định, sửa lại được
    difficulty: "Vừa",
    servings: 2,
    favorite: false,
    ingredients: ingredients.length ? ingredients : ["Chưa rõ"],
  };
}

async function searchMeals(keyword) {
  exploreList.innerHTML = "";
  showState(exploreState, "loading", "Đang tìm trên TheMealDB…");
  try {
    const res = await fetch(API_URL + encodeURIComponent(keyword));
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    apiResults = (json.meals ?? []).slice(0, 8);

    if (apiResults.length === 0) {
      showState(exploreState, "empty", `Không tìm thấy món nào cho “${keyword}”.`);
      return;
    }
    exploreState.hidden = true;
    exploreList.innerHTML = apiResults.map((meal, index) => `
      <li>
        <img src="${escapeHTML(meal.strMealThumb)}/preview" alt="${escapeHTML(meal.strMeal)}">
        <div><strong>${escapeHTML(meal.strMeal)}</strong><br>
          ${escapeHTML(meal.strArea ?? "—")} · ${toRecipe(meal).ingredients.length} nguyên liệu</div>
        <button type="button" class="btn" data-index="${index}">＋ Thêm</button>
      </li>`).join("");
  } catch (error) {
    showState(exploreState, "error", `Không gọi được API (${error.message}). Kiểm tra kết nối mạng.`);
  }
}

/* ---------- Sự kiện ---------- */
searchInput.addEventListener("input", () => {
  filters.keyword = searchInput.value;
  renderList();
});

categoryFilter.addEventListener("click", (event) => {          // delegation 1
  const chip = event.target.closest(".chip");
  if (!chip) return;
  categoryFilter.querySelectorAll(".chip").forEach((c) => c.classList.toggle("active", c === chip));
  filters.category = chip.dataset.category;
  renderList();
});

difficultyFilter.addEventListener("change", () => {
  filters.difficulty = difficultyFilter.value;
  renderList();
});

favoriteFilter.addEventListener("change", () => {
  filters.favoriteOnly = favoriteFilter.checked;
  renderList();
});

sortSelect.addEventListener("change", () => {
  filters.sort = sortSelect.value;
  renderList();
});

grid.addEventListener("click", (event) => {                    // delegation 2
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const id = Number(button.closest(".card").dataset.id);
  const recipe = recipes.find((r) => r.id === id);
  if (!recipe) return;

  const action = button.dataset.action;
  if (action === "favorite") {
    recipe.favorite = !recipe.favorite;
    refresh();
  } else if (action === "detail") openDetail(recipe);
  else if (action === "edit") startEdit(recipe);
  else if (action === "delete") deleteRecipe(recipe);
});

form.addEventListener("input", (event) => {
  const field = event.target.name;
  if (field === "servings") servingsOutput.textContent = event.target.value;
  const errorEl = form.querySelector(`[data-error-for="${field}"]`);
  if (errorEl) {
    errorEl.textContent = "";
    event.target.classList.remove("invalid");
  }
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const data = readForm();
  const errors = validate(data);
  showErrors(errors);
  if (Object.keys(errors).length > 0) {
    form.querySelector(".invalid").focus();
    return;
  }

  const editingId = Number(form.elements.id.value);
  if (editingId) {
    Object.assign(recipes.find((r) => r.id === editingId), data);
    toast(`Đã cập nhật “${data.name}”`);
  } else {
    recipes.push({ id: Date.now(), ...data, favorite: false });
    toast(`Đã thêm “${data.name}”`);
  }
  form.reset();
  refresh();
});

form.addEventListener("reset", () => {
  setTimeout(() => {                       // chờ trình duyệt xóa giá trị xong
    form.elements.id.value = "";
    formTitle.textContent = "Thêm công thức";
    submitBtn.textContent = "＋ Thêm công thức";
    servingsOutput.textContent = form.elements.servings.value;
    showErrors({});
  });
});

exploreForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const keyword = exploreInput.value.trim();
  if (keyword) searchMeals(keyword);
});

exploreList.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-index]");
  if (!button) return;
  const recipe = toRecipe(apiResults[Number(button.dataset.index)]);
  recipes.push({ id: Date.now(), ...recipe });
  button.disabled = true;
  button.textContent = "✓ Đã thêm";
  refresh();
  toast(`Đã thêm “${recipe.name}”`);
});

dialog.addEventListener("click", (event) => {
  if (event.target === dialog) dialog.close();
});

document.addEventListener("keydown", (event) => {
  const isTyping = event.target.matches("input, textarea, select");
  if (event.key === "/" && !isTyping) {
    event.preventDefault();
    searchInput.focus();
  } else if (event.key === "Escape" && !dialog.open) {
    searchInput.value = "";
    filters.keyword = "";
    renderList();
  }
});

document.querySelector("#reset-data").addEventListener("click", () => {
  if (!confirm("Xóa mọi thay đổi và tải lại dữ liệu gốc?")) return;
  localStorage.removeItem(STORAGE_KEY);
  loadRecipes();
});

/* ---------- Khởi động ---------- */
if (loadFromStorage()) refresh();
else loadRecipes();
