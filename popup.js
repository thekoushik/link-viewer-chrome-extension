// ── Injected into the target page ────────────────────
function extractLinks(config) {
  const rowElements = document.querySelectorAll(config.rowSelector);
  const rows = [];
  console.log(rowElements);
  rowElements.forEach((row) => {
    const anchor = config.anchorSelector ? row.querySelector(config.anchorSelector) : row;
    if (!anchor?.href) return;

    const href = anchor.href;

    const textEl = config.textSelector ? row.querySelector(config.textSelector) : null;
    const text = textEl
      ? textEl.textContent.trim()
      : anchor.textContent.trim();

    const imageEl = config.imageSelector ?  row.querySelector(config.imageSelector) : null;
    const imageSrc = imageEl ? imageEl.src || imageEl.getAttribute("src") : "";

    rows.push({ href, text: text || href, imageSrc });
  });
  return rows;
}

// ── DOM references ──────────────────────────────────
const $status = document.getElementById("status");
const $viewerPanel = document.getElementById("viewer-panel");
const $editorPanel = document.getElementById("editor-panel");
const $configList = document.getElementById("config-list");
const $configForm = document.getElementById("config-form");
const $formTitle = document.getElementById("form-title");
const $configCount = document.querySelector(".config-count");
const $tabs = document.querySelectorAll(".tab");

const fields = {
  url: document.getElementById("f-url"),
  row: document.getElementById("f-row"),
  anchor: document.getElementById("f-anchor"),
  text: document.getElementById("f-text"),
  image: document.getElementById("f-image"),
  ready: document.getElementById("f-ready"),
};

let editingId = null;
let currentTabUrl = "";

// ── Mode switching ──────────────────────────────────
$tabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    const mode = tab.dataset.mode;
    $tabs.forEach((t) => t.classList.remove("active"));
    tab.classList.add("active");

    if (mode === "viewer") {
      $viewerPanel.classList.remove("hidden");
      $editorPanel.classList.add("hidden");
      loadLinks();
    } else {
      $viewerPanel.classList.add("hidden");
      $editorPanel.classList.remove("hidden");
      hideForm();
      renderConfigList();
    }
  });
});

// ── Viewer ──────────────────────────────────────────
function renderTable(rows) {
  const tbody = document.getElementById("links-body");
  tbody.innerHTML = "";

  if (rows.length === 0) {
    $status.textContent = "No links found.";
    return;
  }

  $status.textContent = `${rows.length} link${rows.length === 1 ? "" : "s"} found`;

  rows.forEach(({ href, text, imageSrc }) => {
    const tr = document.createElement("tr");

    const textTd = document.createElement("td");
    const link = document.createElement("a");
    link.href = href;
    link.textContent = text;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    textTd.appendChild(link);

    const maxLen = Math.max(text.length - 3, 1);
    const hrefSpan = document.createElement("span");
    hrefSpan.className = "href-preview";
    hrefSpan.textContent = href.length > maxLen ? href.slice(0, maxLen) + "..." : href;
    textTd.appendChild(hrefSpan);

    const imageTd = document.createElement("td");
    if (imageSrc) {
      const img = document.createElement("img");
      img.src = imageSrc;
      img.alt = text;
      imageTd.appendChild(img);
    } else {
      imageTd.className = "empty-cell";
      imageTd.textContent = "—";
    }

    tr.appendChild(textTd);
    tr.appendChild(imageTd);
    tbody.appendChild(tr);
  });
}

async function loadLinks() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    if (!tab?.id) {
      $status.textContent = "No active tab found.";
      $status.classList.add("error");
      return;
    }

    currentTabUrl = tab.url || "";

    const configs = await StorageHelper.getAll();
    const readyConfigs = configs.filter((c) => c.ready);
    const matched = StorageHelper.findMatch(readyConfigs, tab.url);

    if (!matched) {
      $status.textContent = "No config matches this site.";
      $status.className = "status";
      document.getElementById("links-body").innerHTML = "";
      return;
    }

    $status.textContent = `Matched: ${matched.urlPattern}`;
    $status.className = "status matched";

    const config = {
      rowSelector: matched.rowSelector,
      anchorSelector: matched.anchorSelector,
      textSelector: matched.textSelector,
      imageSelector: matched.imageSelector,
    };

    const [{ result }] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: extractLinks,
      args: [config],
    });

    renderTable(result ?? []);
  } catch (err) {
    $status.textContent = `Error: ${err.message}`;
    $status.className = "status error";
  }
}

// ── Editor: Config List ─────────────────────────────
async function renderConfigList() {
  const configs = await StorageHelper.getAll();
  $configCount.textContent = `${configs.length} config${configs.length === 1 ? "" : "s"}`;
  $configList.innerHTML = "";

  if (configs.length === 0) {
    $configList.innerHTML = '<div class="config-empty">No configs yet. Click "+ New Config" to add one.</div>';
    return;
  }

  configs.forEach((c) => {
    const badge = c.ready
      ? '<span class="badge badge-ready">Ready</span>'
      : '<span class="badge badge-draft">Draft</span>';
    const item = document.createElement("div");
    item.className = "config-item";
    item.innerHTML = `
      <div class="config-info">
        <div class="config-url">${badge} ${escapeHtml(c.urlPattern || "(no url)")}</div>
        <div class="config-selectors">row: ${escapeHtml(c.rowSelector || "—")} &middot; anchor: ${escapeHtml(c.anchorSelector || "—")}</div>
      </div>
      <div class="config-actions">
        <button class="btn" data-action="edit" data-id="${c.id}">Edit</button>
        <button class="btn btn-danger" data-action="delete" data-id="${c.id}">Delete</button>
      </div>
    `;
    $configList.appendChild(item);
  });
}

$configList.addEventListener("click", async (e) => {
  const btn = e.target.closest("[data-action]");
  if (!btn) return;

  const { action, id } = btn.dataset;

  if (action === "edit") {
    const configs = await StorageHelper.getAll();
    const config = configs.find((c) => c.id === id);
    if (config) showForm(config);
  }

  if (action === "delete") {
    await StorageHelper.remove(id);
    renderConfigList();
  }
});

// ── Editor: Form ────────────────────────────────────
document.getElementById("btn-new").addEventListener("click", () => showForm(null));
document.getElementById("btn-cancel").addEventListener("click", hideForm);
document.getElementById("btn-save").addEventListener("click", saveForm);

function showForm(config) {
  $configList.classList.add("hidden");
  document.querySelector(".editor-toolbar").classList.add("hidden");
  $configForm.classList.remove("hidden");

  if (config) {
    editingId = config.id;
    $formTitle.textContent = "Edit Config";
    fields.url.value = config.urlPattern || "";
    fields.row.value = config.rowSelector || "";
    fields.anchor.value = config.anchorSelector || "";
    fields.text.value = config.textSelector || "";
    fields.image.value = config.imageSelector || "";
    fields.ready.checked = !!config.ready;
  } else {
    editingId = null;
    $formTitle.textContent = "New Config";
    Object.values(fields).forEach((f) => {
      if (f.type === "checkbox") f.checked = false;
      else f.value = "";
    });
    try {
      // const origin = new URL(currentTabUrl).origin;
      fields.url.value = currentTabUrl;//origin;
    } catch {}
  }

  fields.url.focus();
}

function hideForm() {
  $configForm.classList.add("hidden");
  $configList.classList.remove("hidden");
  document.querySelector(".editor-toolbar").classList.remove("hidden");
  editingId = null;
}

async function saveForm() {
  const urlPattern = fields.url.value.trim();
  const rowSelector = fields.row.value.trim();
  const anchorSelector = fields.anchor.value.trim();
  const ready = fields.ready.checked;

  if (ready && (!urlPattern || !rowSelector)) {
    alert("URL Pattern and Row Selector are required to mark as Ready.");
    return;
  }

  const data = {
    urlPattern,
    rowSelector,
    anchorSelector,
    textSelector: fields.text.value.trim(),
    imageSelector: fields.image.value.trim(),
    ready,
  };

  if (editingId) {
    await StorageHelper.update(editingId, data);
  } else {
    await StorageHelper.add(data);
  }

  hideForm();
  renderConfigList();
}

// ── Helpers ─────────────────────────────────────────
function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

// ── Init ────────────────────────────────────────────
document.addEventListener("DOMContentLoaded", loadLinks);
