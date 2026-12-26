const $ = (s) => document.querySelector(s),
  el = (id) => $("#" + id),
  esc = (s) =>
    String(s)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;");
const provenance = (provider) =>
  provider === "stripe_test"
    ? "Stripe test · signature verified"
    : provider === "shopify_dev"
      ? "Shopify development · signature verified"
      : "Synthetic / demo";
const time = (n) => new Date(n).toLocaleString(),
  modal = $("dialog");
let key = sessionStorage.relay || "",
  state,
  limit = 25,
  last = "",
  timer,
  revision = 0;
function say(text) {
  el("notice").textContent = text;
  clearTimeout(timer);
  timer = setTimeout(() => (el("notice").textContent = ""), 6000);
}
async function api(path, data) {
  const res = await fetch("/api/" + path, {
    method: data ? "POST" : "GET",
    headers: {
      Authorization: "Bearer " + key,
      "Content-Type": "application/json",
    },
    body: data ? JSON.stringify(data) : undefined,
  });
  const result = await res.json();
  if (!res.ok) {
    if (res.status === 401) {
      key = "";
      state = undefined;
      revision++;
      modal.close();
      el("details").replaceChildren();
      delete sessionStorage.relay;
      el("space").hidden = true;
      el("login").hidden = false;
    }
    throw Error(result.error);
  }
  return result;
}
function render() {
  if (!state) return;
  const view = location.hash.slice(1) || "overview",
    lab = view === "playground";
  document
    .querySelectorAll("nav a")
    .forEach((a) => a.toggleAttribute("aria-current", a.hash === "#" + view));
  el("title").textContent =
    {
      overview: "Delivery overview",
      events: "Events",
      destinations: "Destinations",
      sources: "Sources",
      playground: "Playground",
    }[view] || "Overview";
  el("sources").hidden = view !== "sources";
  el("operations").hidden = view === "sources";
  el("lab").hidden = !lab && view !== "destinations";
  el("send").style.display = lab ? "flex" : "none";
  const { jobs, open, targets } = state;
  const options = targets
    .map(
      (t) =>
        "<label>" +
        t.name +
        '<select data-mode="' +
        t.name +
        '">' +
        ["ok", "fail", "slow"]
          .map(
            (m, i) =>
              '<option value="' +
              m +
              '" ' +
              (m === t.mode ? "selected" : "") +
              ">" +
              ["Healthy · 200", "Fail · 503", "Slow · 3.5s"][i] +
              "</option>",
          )
          .join("") +
        "</select></label>",
    )
    .join("");
  if (last !== options) {
    el("modes").innerHTML = options;
    last = options;
  }
  el("summary").innerHTML =
    view === "overview"
      ? '<div class="stats">' +
        [
          ["Recent events", new Set(jobs.map((j) => j.event)).size],
          ["Delivered", jobs.filter((j) => j.state === "delivered").length],
          ["Retrying", open.filter((j) => j.state === "retry").length],
          ["Needs attention", open.filter((j) => j.state === "failed").length],
        ]
          .map(([k, v]) => "<div>" + k + "<b>" + v + "</b></div>")
          .join("") +
        "</div>"
      : "";
  const failed = open.filter((j) => j.state === "failed").length;
  const alert = failed
    ? failed +
      (failed === 1
        ? " delivery needs attention. "
        : " deliveries need attention. ") +
      "Automatic attempts stopped. Review recovery below."
    : "";
  if (el("attention").textContent !== alert)
    el("attention").textContent = alert;
  document.title = failed
    ? "(" + failed + ") Relay | Needs attention"
    : "Relay | Delivery operations";
  const incidents = targets
    .map((t) => {
      const list = open.filter((j) => j.target === t.name);
      if (!list.length) return "";
      return (
        "<article><div><small>OPEN INCIDENT · " +
        t.name.toUpperCase() +
        "</small><h2>" +
        list.length +
        " outstanding · " +
        list.filter((j) => j.state === "failed").length +
        " exhausted</h2>Oldest event " +
        time(list[0].created) +
        " · Receiver " +
        { ok: "healthy", fail: "failing", slow: "slow" }[t.mode] +
        '</div><button data-review="' +
        t.name +
        '">Review recovery →</button></article>'
      );
    })
    .join("");
  const focus = document.activeElement?.dataset.review;
  el("incidents").innerHTML =
    (open.length === 1000
      ? '<p class="review-warning">Showing the oldest 1,000 unresolved deliveries across destinations; more may exist.</p>'
      : "") + incidents;
  if (focus)
    document
      .querySelector("[data-review=" + focus + "]")
      ?.focus({ preventScroll: true });
  historyRows();
}
function historyRows() {
  if (!state) return;
  const term = el("query").value.toLowerCase(),
    filter = el("filter").value,
    target = el("destination").value;
  const list = state.jobs.filter(
    (j) =>
      (!target || target === j.target) &&
      (!filter || filter === j.state) &&
      (j.event + " " + j.type).toLowerCase().includes(term),
  );
  const rows = list
    .slice(0, limit)
    .map(
      (j) =>
        '<button class="row" data-job="' +
        j.id +
        '"><span class="badge ' +
        j.state +
        '">' +
        j.state +
        "</span><code>" +
        j.event.slice(0, 8) +
        "</code><span>" +
        esc(j.type) +
        '<small class="provenance">' +
        provenance(j.provider) +
        "</small>" +
        "</span><span>" +
        j.target +
        "</span><span>" +
        new Date(j.created).toLocaleTimeString() +
        "</span></button>",
    )
    .join("");
  const focusedJob = document.activeElement?.dataset.job;
  el("rows").innerHTML =
    rows ||
    "<p>" +
      (state.jobs.length
        ? "No matching deliveries."
        : "No deliveries yet. Open the playground to send your first event.") +
      "</p>";
  if (focusedJob)
    document
      .querySelector('[data-job="' + focusedJob + '"]')
      ?.focus({ preventScroll: true });
  el("more").hidden = limit >= list.length;
  el("limit").textContent =
    "Showing " +
    Math.min(limit, list.length) +
    " of " +
    list.length +
    " matches · latest 1,000 deliveries";
}
async function refresh() {
  if (!key) return;
  const rev = ++revision;
  try {
    const next = await api(
      "state" + (state ? "?version=" + state.version : ""),
    );
    if (next.unchanged) return;
    if (rev !== revision) return;
    sessionStorage.relay = key;
    el("login").hidden = true;
    const opening = !state;
    el("space").hidden = false;
    if (opening && location.hash === "#sources") loadSources();
    if (JSON.stringify(next) !== JSON.stringify(state)) {
      state = next;
      render();
    }
  } catch (e) {
    say(e.message);
  }
}
el("login").onsubmit = (e) => {
  e.preventDefault();
  key = el("key").value;
  refresh();
};
el("lock").onclick = () => {
  delete sessionStorage.relay;
  location.reload();
};
async function loadSources() {
  if (!key) return;
  const requestedKey = key;
  el("source-status").textContent = "Loading source configuration…";
  el("retry-sources").hidden = true;
  for (const name of ["stripe", "shopify"])
    el(name + "-status").textContent = "Status unavailable";
  try {
    const sources = await api("sources");
    if (!key || key !== requestedKey) return;
    for (const name of ["stripe", "shopify"]) {
      const enabled = sources[name]?.enabled;
      el(name + "-status").textContent =
        enabled === true
          ? "Configured for test intake"
          : enabled === false
            ? "Disabled"
            : "Status unavailable";
    }
    el("source-status").textContent =
      "Configuration status only; delivery has not been verified here.";
  } catch {
    if (!key || key !== requestedKey) return;
    el("source-status").textContent = "Could not load source configuration.";
    el("retry-sources").hidden = false;
  }
}
el("retry-sources").onclick = loadSources;
window.onhashchange = () => {
  render();
  if (location.hash === "#sources") loadSources();
  window.scrollTo(0, 0);
};
for (const id of ["query", "filter", "destination"])
  el(id).oninput = () => {
    limit = 25;
    historyRows();
  };
el("more").onclick = () => {
  limit += 25;
  historyRows();
};
el("modes").onchange = async (e) => {
  try {
    await api("mode", { target: e.target.dataset.mode, mode: e.target.value });
    await refresh();
  } catch (err) {
    last = "";
    render();
    say(err.message);
  }
};
el("send").onsubmit = async (e) => {
  e.preventDefault();
  const count = Number(el("amount").value),
    type = el("type").value,
    btn = el("send").querySelector("button");
  btn.disabled = true;
  let ok = 0;
  try {
    for (let i = 0; i < count; i += 10) {
      const results = await Promise.allSettled(
        Array.from({ length: Math.min(10, count - i) }, () =>
          api("events", {
            type,
            reference: "demo-" + crypto.randomUUID().slice(0, 8),
            example: true,
          }),
        ),
      );
      ok += results.filter((r) => r.status === "fulfilled").length;
      btn.textContent = ok + " accepted";
    }
  } finally {
    btn.disabled = false;
    btn.textContent = "Send sample";
    say(ok + " of " + count + " acknowledged");
    await refresh();
  }
};
function show(html) {
  el("details").innerHTML = html;
  if (!modal.open) modal.showModal();
}
function review(jobs) {
  const list = jobs.slice(0, 400);
  const remainder = jobs.length - list.length;
  show(
    '<h2 id="dialog-title">Recover ' +
      list.length +
      (list.length === 1 ? " delivery?" : " deliveries?") +
      "</h2><p>Only unresolved deliveries to " +
      list[0].target +
      " will be queued. Relay rechecks their status when you confirm, so the queued count may be lower if automatic retries finish first.</p>" +
      (remainder
        ? '<p class="review-warning">This action includes the oldest 400 shown below. ' +
          remainder +
          " more " +
          (remainder === 1 ? "delivery" : "deliveries") +
          " in the loaded list are outside this preview; review again after this batch.</p>"
        : "") +
      '<p class="review-warning">A timed-out receiver may already have processed an event. Check idempotency before replay.</p>' +
      '<button class="primary" id="confirm">Queue recovery</button><p id="recovery-status" role="status" aria-live="polite"></p><pre>' +
      list.map((j) => j.event + " · " + j.state).join("\n") +
      "</pre>",
  );
  const status = el("recovery-status");
  const isCurrentReview = () => modal.open && status.isConnected;
  el("confirm").onclick = async (e) => {
    e.target.disabled = true;
    e.target.textContent = "Queueing recovery…";
    status.textContent = "Checking the selected deliveries…";
    try {
      const result = await api("replay", { ids: list.map((j) => j.id) });
      if (isCurrentReview()) modal.close();
      const skipped = list.length - result.queued;
      say(
        result.queued +
          (result.queued === 1 ? " delivery queued." : " deliveries queued.") +
          (skipped
            ? " " + skipped + " no longer eligible; check history."
            : ""),
      );
      await refresh();
    } catch (err) {
      if (isCurrentReview()) {
        e.target.textContent = "Outcome unconfirmed";
        status.textContent =
          "Could not confirm recovery. Check delivery history before trying again. " +
          err.message;
      } else {
        say(
          "Could not confirm recovery. Check delivery history before trying again. " +
            err.message,
        );
      }
    }
  };
}

document.onclick = async (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.dataset.review) {
    const jobs = state.open.filter((j) => j.target === b.dataset.review);
    if (jobs.length) review(jobs);
    else refresh();
  }
  if (!b.dataset.job) return;
  const j = state.jobs.find((j) => j.id === b.dataset.job);
  if (!j) return;
  try {
    const { event, attempts } = await api("events/" + j.event);
    show(
      "<small>" +
        time(event.created) +
        '</small><h2 id="dialog-title">' +
        esc(j.type) +
        '</h2><p class="provenance">' +
        provenance(event.provider) +
        "</p><code>" +
        j.event +
        "</code><pre>" +
        esc(JSON.stringify(JSON.parse(event.body), null, 2)) +
        "</pre>" +
        (["retry", "failed"].includes(j.state)
          ? '<button id="retry">Recover ' + j.target + "</button>"
          : "") +
        "<h2>Delivery attempts</h2>" +
        attempts
          .map(
            (a) =>
              "<p><b>" +
              a.target +
              "</b> · " +
              time(a.started) +
              " · " +
              (a.code || "No response") +
              " · " +
              (a.elapsed ?? "—") +
              " ms</p><pre>" +
              esc(a.reply ?? "Pending or interrupted") +
              "</pre>",
          )
          .join(""),
    );
    if (el("retry")) el("retry").onclick = () => review([j]);
  } catch (err) {
    say(err.message);
  }
};
refresh();
setInterval(() => {
  if (!document.hidden) refresh();
}, 5000);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) refresh();
});
