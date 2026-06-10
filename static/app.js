let allTasks = [];
let currentFilter = "all";
let searchQuery = "";
let activeTag = null;
let currentTags = [];

// ── API ──────────────────────────────────────────
async function api(method, path, body) {
  const res = await fetch(`/api${path}`, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  return res.json();
}

async function loadTasks() {
  allTasks = await api("GET", "/tasks");
  render();
}

// ── Filters ──────────────────────────────────────
function isOverdue(task) {
  if (!task.deadline || task.status === "done") return false;
  return new Date(task.deadline) < new Date(new Date().toDateString());
}

function isDueSoon(task) {
  if (!task.deadline || task.status === "done") return false;
  const diff = (new Date(task.deadline) - new Date()) / (1000*60*60*24);
  return diff >= 0 && diff <= 2;
}

function filteredTasks() {
  return allTasks.filter(t => {
    const tags = t.tags ? t.tags.split(",").map(x => x.trim()).filter(Boolean) : [];

    if (currentFilter === "overdue" && !isOverdue(t)) return false;
    if (currentFilter !== "all" && currentFilter !== "overdue" && t.status !== currentFilter) return false;
    if (activeTag && !tags.includes(activeTag)) return false;

    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      const inTitle = t.title.toLowerCase().includes(q);
      const inDesc = (t.description || "").toLowerCase().includes(q);
      const inTags = tags.some(tag => tag.toLowerCase().includes(q));
      if (!inTitle && !inDesc && !inTags) return false;
    }
    return true;
  });
}

// ── Render ───────────────────────────────────────
function render() {
  const tasks = filteredTasks();

  // Kanban
  ["todo", "doing", "done"].forEach(s => {
    const list = document.getElementById(`list-${s}`);
    const count = document.getElementById(`count-${s}`);
    const colTasks = tasks.filter(t => t.status === s);
    count.textContent = colTasks.length;
    list.innerHTML = colTasks.map(taskCard).join("");
  });

  // Badges
  document.getElementById("badge-all").textContent = allTasks.length;
  ["todo", "doing", "done"].forEach(s => {
    document.getElementById(`badge-${s}`).textContent = allTasks.filter(t => t.status === s).length;
  });
  document.getElementById("badge-overdue").textContent = allTasks.filter(isOverdue).length;

  // Stats
  const total = allTasks.length;
  const done = allTasks.filter(t => t.status === "done").length;
  const pct = total ? Math.round(done / total * 100) : 0;
  document.getElementById("stat-total").textContent = total;
  document.getElementById("stat-done").textContent = done;
  document.getElementById("stat-progress").textContent = pct + "%";
  document.getElementById("progress-fill").style.width = pct + "%";

  // Tag filters in sidebar
  const allTags = [...new Set(allTasks.flatMap(t =>
    t.tags ? t.tags.split(",").map(x => x.trim()).filter(Boolean) : []
  ))];
  const tagList = document.getElementById("tag-filter-list");
  tagList.innerHTML = allTags.map(tag => `
    <button class="tag-filter-btn ${activeTag === tag ? 'active' : ''}" data-tag="${tag}">${tag}</button>
  `).join("");
  tagList.querySelectorAll(".tag-filter-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      activeTag = activeTag === btn.dataset.tag ? null : btn.dataset.tag;
      render();
    });
  });

  attachCardEvents();
}

function taskCard(t) {
  const tags = t.tags ? t.tags.split(",").map(x => x.trim()).filter(Boolean) : [];
  const priorityLabel = { high: "زیاد", medium: "متوسط", low: "کم" }[t.priority];
  const desc = t.description ? `<p class="card-desc">${t.description}</p>` : "";
  const tagsHtml = tags.length ? `<div class="card-tags">${tags.map(tag => `<span class="card-tag">${tag}</span>`).join("")}</div>` : "";

  let deadlineHtml = "";
  if (t.deadline) {
    const overdue = isOverdue(t);
    const soon = isDueSoon(t);
    const cls = overdue ? "overdue" : soon ? "soon" : "";
    const icon = overdue ? "⚠ " : "📅 ";
    deadlineHtml = `<span class="card-deadline ${cls}">${icon}${t.deadline}</span>`;
  }

  return `
    <div class="task-card ${isOverdue(t) ? 'overdue' : ''}" data-id="${t.id}">
      <div class="card-top">
        <span class="card-title">${t.title}</span>
        <div class="card-actions">
          <button class="btn-icon edit" data-id="${t.id}" title="ویرایش">✎</button>
          <button class="btn-icon delete" data-id="${t.id}" title="حذف">✕</button>
        </div>
      </div>
      ${desc}
      ${tagsHtml}
      <div class="card-footer">
        <span class="priority-badge priority-${t.priority}">${priorityLabel}</span>
        ${deadlineHtml}
      </div>
    </div>
  `;
}

function attachCardEvents() {
  document.querySelectorAll(".btn-icon.edit").forEach(btn => {
    btn.addEventListener("click", e => { e.stopPropagation(); openModal(parseInt(btn.dataset.id)); });
  });
  document.querySelectorAll(".btn-icon.delete").forEach(btn => {
    btn.addEventListener("click", e => { e.stopPropagation(); deleteTask(parseInt(btn.dataset.id)); });
  });
}

// ── Tags Input ───────────────────────────────────
function renderTagChips() {
  const wrap = document.getElementById("tags-input-wrap");
  const input = document.getElementById("tag-input");
  wrap.querySelectorAll(".tag-chip").forEach(c => c.remove());
  currentTags.forEach(tag => {
    const chip = document.createElement("span");
    chip.className = "tag-chip";
    chip.innerHTML = `${tag}<button class="tag-chip-remove" data-tag="${tag}">✕</button>`;
    wrap.insertBefore(chip, input);
  });
  wrap.querySelectorAll(".tag-chip-remove").forEach(btn => {
    btn.addEventListener("click", () => {
      currentTags = currentTags.filter(t => t !== btn.dataset.tag);
      renderTagChips();
    });
  });
}

document.getElementById("tag-input").addEventListener("keydown", e => {
  if (e.key === "Enter" || e.key === ",") {
    e.preventDefault();
    const val = e.target.value.trim().replace(",", "");
    if (val && !currentTags.includes(val)) {
      currentTags.push(val);
      renderTagChips();
    }
    e.target.value = "";
  }
  if (e.key === "Backspace" && !e.target.value && currentTags.length) {
    currentTags.pop();
    renderTagChips();
  }
});
document.getElementById("tags-input-wrap").addEventListener("click", () => {
  document.getElementById("tag-input").focus();
});

// ── Modal ────────────────────────────────────────
function openModal(id = null) {
  const modal = document.getElementById("modal-overlay");
  currentTags = [];

  if (id) {
    const t = allTasks.find(x => x.id === id);
    document.getElementById("task-id").value = t.id;
    document.getElementById("task-title").value = t.title;
    document.getElementById("task-desc").value = t.description || "";
    document.getElementById("task-status").value = t.status;
    document.getElementById("task-priority").value = t.priority;
    document.getElementById("task-deadline").value = t.deadline || "";
    currentTags = t.tags ? t.tags.split(",").map(x => x.trim()).filter(Boolean) : [];
    document.getElementById("modal-title").textContent = "ویرایش کار";
  } else {
    document.getElementById("task-id").value = "";
    document.getElementById("task-title").value = "";
    document.getElementById("task-desc").value = "";
    document.getElementById("task-status").value = "todo";
    document.getElementById("task-priority").value = "medium";
    document.getElementById("task-deadline").value = "";
    document.getElementById("modal-title").textContent = "کار جدید";
  }
  renderTagChips();
  modal.classList.remove("hidden");
  document.getElementById("task-title").focus();
}

function closeModal() {
  document.getElementById("modal-overlay").classList.add("hidden");
}

async function saveTask() {
  const id = document.getElementById("task-id").value;
  const title = document.getElementById("task-title").value.trim();
  if (!title) { showToast("عنوان را وارد کنید"); return; }

  // Add any pending tag in input
  const tagInput = document.getElementById("tag-input").value.trim();
  if (tagInput && !currentTags.includes(tagInput)) currentTags.push(tagInput);

  const body = {
    title,
    description: document.getElementById("task-desc").value.trim(),
    status: document.getElementById("task-status").value,
    priority: document.getElementById("task-priority").value,
    deadline: document.getElementById("task-deadline").value,
    tags: currentTags.join(","),
  };

  if (id) {
    await api("PUT", `/tasks/${id}`, body);
    showToast("کار ویرایش شد ✓");
  } else {
    await api("POST", "/tasks", body);
    showToast("کار جدید اضافه شد ✓");
  }
  closeModal();
  loadTasks();
}

async function deleteTask(id) {
  if (!confirm("آیا مطمئنی؟")) return;
  await api("DELETE", `/tasks/${id}`);
  showToast("کار حذف شد");
  loadTasks();
}

// ── Toast ────────────────────────────────────────
function showToast(msg) {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.classList.remove("hidden");
  setTimeout(() => t.classList.add("hidden"), 2500);
}

// ── Events ───────────────────────────────────────
document.getElementById("btn-new").addEventListener("click", () => openModal());
document.getElementById("modal-close").addEventListener("click", closeModal);
document.getElementById("btn-cancel").addEventListener("click", closeModal);
document.getElementById("btn-save").addEventListener("click", saveTask);
document.getElementById("modal-overlay").addEventListener("click", e => {
  if (e.target === document.getElementById("modal-overlay")) closeModal();
});
document.getElementById("search-input").addEventListener("input", e => {
  searchQuery = e.target.value.trim();
  render();
});
document.querySelectorAll(".nav-item").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".nav-item").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    currentFilter = btn.dataset.filter;
    const labels = { all: "همه کارها", todo: "انجام نشده", doing: "در حال انجام", done: "انجام شده", overdue: "سررسید گذشته" };
    document.getElementById("page-title").textContent = labels[currentFilter];
    render();
  });
});
document.addEventListener("keydown", e => {
  if (e.key === "Escape") closeModal();
  if (e.key === "Enter" && !document.getElementById("modal-overlay").classList.contains("hidden")) {
    if (e.target.tagName !== "TEXTAREA" && e.target.id !== "tag-input") saveTask();
  }
});

loadTasks();