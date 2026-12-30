const NS = "http://www.w3.org/2000/svg";
const el = (tag, attrs, parent) => {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  return parent.appendChild(e);
};
function lab(root) {
  const $ = s => root.querySelector(s), svg = $("svg"), A = $(".a"), B = $(".b");
  let data, pos = {}, run = 0, paused = false, busy = false;
  const label = i => root.id === "centralized" && i === 0 ? "Server" : "Node " + i;
  function draw() {
    const { nodes } = data.state, mode = root.id, hub = mode === "centralized";
    if (hub) {
      const clients = nodes.filter(n => n.id !== 0);
      clients.forEach((n, k) => {
        const t = 2 * Math.PI * k / clients.length - Math.PI / 2;
        pos[n.id] = [200 + 145 * Math.cos(t), 180 + 135 * Math.sin(t)];
      });
      pos[0] = [200, 180];
    } else if (mode === "decentralized") {
      // Two visible peer communities, each around its own local coordinator.
      const split = Math.ceil(nodes.length / 2);
      const groups = [nodes.slice(0, split), nodes.slice(split)];
      groups.forEach((group, index) => {
        if (!group.length) return;
        const centerX = index === 0 ? 105 : 295;
        pos[group[0].id] = [centerX, 180];
        group.slice(1).forEach((n, k) => {
          const angle = -Math.PI / 2 + k * (Math.PI / Math.max(1, group.length - 1));
          pos[n.id] = [centerX + 62 * Math.cos(angle), 180 + 105 * Math.sin(angle)];
        });
      });
    } else {
      // Distributed nodes are spread across a grid to emphasize a shared mesh,
      // rather than the two-cluster layout used by the decentralized model.
      const columns = 3, rows = Math.ceil(nodes.length / columns);
      nodes.forEach((n, k) => {
        const col = k % columns, row = Math.floor(k / columns);
        pos[n.id] = [75 + col * 125, rows === 1 ? 180 : 85 + row * (190 / (rows - 1))];
      });
    }
    const up = Object.fromEntries(nodes.map(n => [n.id, n.up]));
    svg.innerHTML = "";
    for (const [a, b] of data.edges)
      el("line", { x1: pos[a][0], y1: pos[a][1], x2: pos[b][0], y2: pos[b][1], class: up[a] && up[b] ? "link" : "link off" }, svg);
    for (const n of nodes) {
      const g = el("g", { class: n.up ? "node" : "node off", tabindex: 0, role: "button",
        "aria-label": `Select ${label(n.id)}, ${n.up ? "online" : "failed"}` }, svg);
      const [x, y] = pos[n.id];
      el("circle", { cx: x, cy: y, r: hub && n.id === 0 ? 34 : 24 }, g);
      el("text", { x, y: y + 4 }, g).textContent = label(n.id);
      el("text", { x, y: y + 17 }, g).textContent = n.up ? "" : "failed";
      g.onclick = () => { A.value = n.id; };
      g.onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); A.value = n.id; } };
    }
    for (const [sel, fallback] of [[A, 1], [B, 2]]) {
      if (!sel) continue;
      const old = sel.value;
      sel.innerHTML = nodes.map(n => `<option value="${n.id}">${label(n.id)}</option>`).join("");
      sel.value = nodes.some(n => String(n.id) === old) ? old : nodes[Math.min(fallback, nodes.length - 1)].id;
    }
    const down = nodes.filter(n => !n.up).length;
    $(".status").textContent = hub && !up[0] ? "Service unavailable for all clients" : `${nodes.length - down} online, ${down} failed`;
    $(".parts").textContent = data.state.parts.map(p => p.owner === null ? `Part ${p.id}: lost` :
      `Part ${p.id}: Node ${p.owner}, copy ${p.copy === null ? "none" : "Node " + p.copy}`).join(" | ");
  }
  function travel(hops, id) {
    const dots = hops.map(() => el("circle", { r: 7, class: "packet" }, svg));
    let t = 0, last;
    return new Promise(done => requestAnimationFrame(function frame(now) {
      if (id !== run) return done();
      if (!paused) t += Math.min(now - (last ?? now), 50) / 900;
      last = now;
      hops.forEach(([a, b], k) => {
        const p = Math.min(t, 1);
        dots[k].setAttribute("cx", pos[a][0] + (pos[b][0] - pos[a][0]) * p);
        dots[k].setAttribute("cy", pos[a][1] + (pos[b][1] - pos[a][1]) * p);
      });
      if (t < 1) return requestAnimationFrame(frame);
      dots.forEach(d => d.remove());
      done();
    }));
  }
  const lock = v => { busy = v; root.querySelectorAll("[data-do]").forEach(b => b.disabled = v); };
  async function load() {
    const id = ++run;
    paused = false; $(".pause").textContent = "Pause"; lock(true);
    const next = await (await fetch("/api/" + root.id)).json();
    if (id !== run) return;
    data = next; $(".log").innerHTML = ""; draw(); lock(false);
  }
  async function act(action) {
    if (busy) return;
    let a = +A.value;
    if (action === "server") { action = "toggle"; a = 0; }
    const id = ++run; lock(true);
    try {
      const res = await fetch("/api/act", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ state: data.state, action, a, b: B ? +B.value : null }) });
      if (!res.ok) throw new Error();
      const next = await res.json();
      if (id !== run) return;
      data = next; draw(); $(".log").innerHTML = "";
      for (const s of next.steps) {
        const li = document.createElement("li");
        li.textContent = s.text;
        $(".log").appendChild(li);
        await travel(s.hops.length ? s.hops : [], id);
        if (id !== run) return;
      }
    } catch { $(".status").textContent = "Cannot reach the Python server. Check it is running, then press Reset."; }
    if (id === run) lock(false);
  }
  root.querySelectorAll("[data-do]").forEach(b => b.onclick = () => act(b.dataset.do));
  $(".pause").onclick = e => { paused = !paused; e.target.textContent = paused ? "Play" : "Pause"; };
  $(".reset").onclick = load;
  load();
}
document.querySelectorAll("main section").forEach(lab);
document.querySelectorAll("[data-show]").forEach(btn => btn.onclick = () => {
  document.querySelectorAll("main section").forEach(s => s.hidden = s.id !== btn.dataset.show);
  document.querySelectorAll("[data-show]").forEach(b => b.setAttribute("aria-pressed", b === btn));
  document.getElementById("learn").scrollIntoView({ behavior: "smooth" });
});
