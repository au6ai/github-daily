const taskForm = document.querySelector("#task-form");
const taskInput = document.querySelector("#task-input");
const taskList = document.querySelector("#task-list");
const progress = document.querySelector("#progress");
const repoInput = document.querySelector("#repo-input");
const loadRepoButton = document.querySelector("#load-repo");
const issueList = document.querySelector("#issue-list");
const status = document.querySelector("#status");

const todayKey = new Intl.DateTimeFormat("en-CA").format(new Date());
const storageKey = `github-daily:${todayKey}`;

function readTasks() {
  try {
    return JSON.parse(localStorage.getItem(storageKey) || "[]");
  } catch {
    return [];
  }
}

function saveTasks(tasks) {
  localStorage.setItem(storageKey, JSON.stringify(tasks));
  renderTasks();
}

function renderTasks() {
  const tasks = readTasks();
  taskList.replaceChildren();

  if (!tasks.length) {
    const empty = document.createElement("p");
    empty.className = "empty";
    empty.textContent = "لا توجد مهام لهذا اليوم.";
    taskList.append(empty);
  }

  tasks.forEach((task) => {
    const row = document.createElement("div");
    row.className = `task-row${task.done ? " completed" : ""}`;

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = task.done;
    checkbox.addEventListener("change", () => {
      task.done = checkbox.checked;
      saveTasks(tasks);
    });

    const title = document.createElement("span");
    title.className = "task-title";
    title.textContent = task.title;

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "delete-task";
    remove.textContent = "×";
    remove.setAttribute("aria-label", `حذف ${task.title}`);
    remove.addEventListener("click", () => {
      saveTasks(tasks.filter((item) => item.id !== task.id));
    });

    row.append(checkbox, title, remove);
    taskList.append(row);
  });

  const complete = tasks.filter((task) => task.done).length;
  progress.textContent = tasks.length ? `${complete} / ${tasks.length} مكتملة` : "ابدأ يومك";
}

taskForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const title = taskInput.value.trim();
  if (!title) return;

  const tasks = readTasks();
  tasks.unshift({
    id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
    title,
    done: false,
  });
  saveTasks(tasks);
  taskInput.value = "";
  taskInput.focus();
});

async function loadIssues() {
  const repo = repoInput.value.trim().replace(/^https?:\/\/github\.com\//, "").replace(/\/$/, "");
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) {
    status.textContent = "اكتب المستودع بصيغة owner/repository.";
    return;
  }

  loadRepoButton.disabled = true;
  status.textContent = "جارٍ تحميل المشكلات...";
  issueList.replaceChildren();

  try {
    const response = await fetch(`https://api.github.com/repos/${repo}/issues?state=open&per_page=20&sort=updated`);
    if (!response.ok) throw new Error(response.status === 404 ? "المستودع غير موجود" : `تعذّر التحميل (${response.status})`);

    const issues = (await response.json()).filter((issue) => !issue.pull_request);
    localStorage.setItem("github-daily:last-repo", repo);

    if (!issues.length) {
      const empty = document.createElement("p");
      empty.className = "empty";
      empty.textContent = "لا توجد مشكلات مفتوحة.";
      issueList.append(empty);
    }

    issues.forEach((issue) => {
      const row = document.createElement("div");
      row.className = "issue-row";

      const copy = document.createElement("div");
      copy.className = "issue-copy";

      const title = document.createElement("a");
      title.className = "issue-title";
      title.href = issue.html_url;
      title.target = "_blank";
      title.rel = "noopener noreferrer";
      title.textContent = `#${issue.number} ${issue.title}`;

      const meta = document.createElement("span");
      meta.className = "issue-meta";
      meta.textContent = `محدَّث ${new Date(issue.updated_at).toLocaleDateString("ar")}`;
      copy.append(title, meta);

      const add = document.createElement("button");
      add.type = "button";
      add.className = "issue-action";
      add.textContent = "+";
      add.setAttribute("aria-label", `إضافة #${issue.number} للمهمة`);
      add.addEventListener("click", () => {
        const tasks = readTasks();
        const taskTitle = `#${issue.number} ${issue.title}`;
        if (!tasks.some((task) => task.title === taskTitle)) {
          tasks.unshift({
            id: crypto.randomUUID ? crypto.randomUUID() : String(issue.id),
            title: taskTitle,
            done: false,
          });
          saveTasks(tasks);
        }
      });

      row.append(copy, add);
      issueList.append(row);
    });

    status.textContent = `تم تحميل ${issues.length} مشكلات من ${repo}.`;
  } catch (error) {
    status.textContent = error.message;
    const empty = document.createElement("p");
    empty.className = "empty";
    empty.textContent = "تعذّر تحميل المشكلات.";
    issueList.append(empty);
  } finally {
    loadRepoButton.disabled = false;
  }
}

loadRepoButton.addEventListener("click", loadIssues);
repoInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") loadIssues();
});

document.querySelector("#today").textContent = new Intl.DateTimeFormat("ar", {
  weekday: "long",
  day: "numeric",
  month: "long",
}).format(new Date());

const lastRepo = localStorage.getItem("github-daily:last-repo");
if (lastRepo) repoInput.value = lastRepo;

renderTasks();
