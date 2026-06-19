let papers = [];

function setStatus(msg, loading = false) {
  const bar = document.getElementById("statusBar");
  bar.innerHTML = loading ? `<span class="spinner"></span>${msg}` : msg;
}

function switchTab(name, el) {
  document.querySelectorAll(".tab").forEach((t) => t.classList.remove("active"));
  document.querySelectorAll(".panel").forEach((p) => p.classList.remove("active"));
  el.classList.add("active");
  document.getElementById("panel-" + name).classList.add("active");
}

async function post(url, body) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return res.json();
}

async function searchPapers() {
  const topic = document.getElementById("topicInput").value.trim();
  if (!topic) return;

  setStatus("Fetching papers...", true);
  document.getElementById("emptyState").style.display = "none";
  document.getElementById("papersList").innerHTML = "";
  document.getElementById("searchBtn").disabled = true;

  const data = await post("/api/search", { topic });
  document.getElementById("searchBtn").disabled = false;

  if (data.error) {
    setStatus(`Error: ${data.error}`);
    document.getElementById("emptyState").style.display = "";
    return;
  }

  papers = data.papers || [];
  if (!papers.length) {
    setStatus("No papers found. Try a different topic.");
    document.getElementById("emptyState").style.display = "";
    return;
  }

  setStatus(`Found ${papers.length} papers`);
  renderPapers();
}

function renderPapers() {
  const list = document.getElementById("papersList");
  list.innerHTML = "";

  papers.forEach((p, i) => {
    const authors = (p.authors || [])
      .slice(0, 3)
      .map((a) => a.name)
      .join(", ") + (p.authors?.length > 3 ? " et al." : "");

    const doi = p.externalIds?.DOI || "";
    const card = document.createElement("div");
    card.className = "paper-card";
    card.id = `paper-${i}`;
    card.innerHTML = `
      <div class="paper-title">${p.title}</div>
      <div class="paper-meta">
        ${authors} · ${p.year || "—"} · ${p.venue || "Unknown venue"}
        ${p.citationCount ? `· <span class="badge">${p.citationCount} citations</span>` : ""}
      </div>
      <div class="paper-abstract">${(p.abstract || "")}</div>
      <div class="paper-actions">
        <button class="btn-sm" onclick="summarize(${i})">Summarize</button>
        <button class="btn-sm" onclick="cite(${i})">Cite (APA)</button>
        <button class="btn-sm" onclick="addToReview(${i})">+ Add to review</button>
        ${doi ? `<a class="btn-sm" href="https://doi.org/${doi}" target="_blank" style="text-decoration:none;">View ↗</a>` : ""}
      </div>
      <div id="extra-${i}"></div>
    `;
    list.appendChild(card);
  });
}

async function summarize(i) {
  const extra = document.getElementById(`extra-${i}`);
  disableCardBtns(i, true);
  extra.innerHTML = `<div class="summary-box"><span class="spinner"></span> Summarizing...</div>`;

  const data = await post("/api/summarize", { paper: papers[i] });
  extra.innerHTML = data.error
    ? `<div class="summary-box">Error: ${data.error}</div>`
    : `<div class="summary-box">${data.summary}</div>`;

  disableCardBtns(i, false);
}

async function cite(i) {
  const extra = document.getElementById(`extra-${i}`);
  disableCardBtns(i, true);
  extra.innerHTML = `<div class="citation-box"><span class="spinner"></span> Generating citation...</div>`;

  const data = await post("/api/cite", { paper: papers[i] });
  if (data.error) {
    extra.innerHTML = `<div class="citation-box">Error: ${data.error}</div>`;
  } else {
    extra.innerHTML = `
      <div class="citation-box">
        <button class="copy-small" onclick="copyText('cit-${i}')">Copy</button>
        <span id="cit-${i}">${data.citation}</span>
      </div>`;
  }
  disableCardBtns(i, false);
}

function copyText(id) {
  const text = document.getElementById(id).textContent;
  navigator.clipboard.writeText(text);
}

function addToReview(i) {
  const p = papers[i];
  const authors = (p.authors || [])
    .slice(0, 3)
    .map((a) => a.name)
    .join(", ") + (p.authors?.length > 3 ? " et al." : "");

  const area = document.getElementById("reviewArea");
  const entry = `[${p.year}] ${p.title}\n${authors}\n\n${p.abstract || ""}...`;
  area.value = area.value ? area.value + "\n\n" + entry : entry;

  const tabs = document.querySelectorAll(".tab");
  switchTab("review", tabs[1]);
}

async function generateFullReview() {
  if (!papers.length) { alert("Search for papers first."); return; }

  setStatus("Generating literature review...", true);
  const area = document.getElementById("reviewArea");
  area.value = "Generating...";
  const tabs = document.querySelectorAll(".tab");
  switchTab("review", tabs[1]);

  const topic = document.getElementById("topicInput").value;
  const data = await post("/api/review", { papers, topic });

  area.value = data.error ? `Error: ${data.error}` : data.review;
  setStatus("Literature review ready");
}

function copyReview() {
  navigator.clipboard.writeText(document.getElementById("reviewArea").value);
  setStatus("Copied!");
  setTimeout(() => setStatus(""), 2000);
}

function downloadReview() {
  const text = document.getElementById("reviewArea").value;
  const topic = document.getElementById("topicInput").value || "literature-review";
  const blob = new Blob([text], { type: "text/plain" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = topic.replace(/\s+/g, "-").toLowerCase() + "-review.txt";
  a.click();
}

function clearReview() {
  document.getElementById("reviewArea").value = "";
}

function disableCardBtns(i, state) {
  document.querySelectorAll(`#paper-${i} .btn-sm`).forEach((b) => (b.disabled = state));
}

document.getElementById("topicInput").addEventListener("keydown", (e) => {
  if (e.key === "Enter") searchPapers();
});
