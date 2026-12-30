const NS = "http://www.w3.org/2000/svg";
const el = (tag, attrs, parent) => {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  return parent.appendChild(e);
};

function lab(root) {
  const $ = selector => root.querySelector(selector);
  const svg = $("svg"), A = $(".a"), B = $(".b"), targetModeButton = $(".target-mode");
  let data, pos = {}, run = 0, paused = false, busy = false, targetMode = false;

  const label = id => root.id === "centralized" && id === 0 ? "Server" : "Node " + id;
  const setLogMessage = message => {
    const li = document.createElement("li");
    li.textContent = message;
    $(".log").appendChild(li);
  };

  function draw() {
    const { nodes } = data.state;
    const mode = root.id;
    pos = {};
    if (mode === "centralized") {
      const clients = nodes.filter(node => node.id !== 0);
      clients.forEach((node, index) => {
        const angle = 2 * Math.PI * index / clients.length - Math.PI / 2;
        pos[node.id] = [200 + 145 * Math.cos(angle), 180 + 135 * Math.sin(angle)];
      });
      pos[0] = [200, 180];
    } else if (mode === "decentralized") {
      // Two visibly separate peer clusters joined by more than one connection.
      const split = Math.ceil(nodes.length / 2);
      const left = nodes.slice(0, split), right = nodes.slice(split);
      const placeCluster = (group, centerX, hubSide) => {
        group.forEach((node, index) => {
          if (index === 0) pos[node.id] = [centerX, 180];
          else {
            const y = index % 2 === 1 ? 88 : 272;
            const x = centerX + (hubSide === "left" ? -58 : 58);
            pos[node.id] = [x, y];
          }
        });
      };
      placeCluster(left, 112, "left");
      placeCluster(right, 288, "right");
    } else {
      // Distributed nodes form a mesh across the full canvas, not two clusters.
      const columns = 3;
      nodes.forEach((node, index) => {
        const row = Math.floor(index / columns);
        const column = index % columns;
        const rows = Math.ceil(nodes.length / columns);
        const y = rows === 1 ? 180 : 82 + row * (196 / (rows - 1));
        pos[node.id] = [75 + column * 125, y];
      });
    }

    const up = Object.fromEntries(nodes.map(node => [node.id, node.up]));
    svg.innerHTML = "";
    for (const [a, b] of data.edges) {
      el("line", {
        x1: pos[a][0], y1: pos[a][1], x2: pos[b][0], y2: pos[b][1],
        class: up[a] && up[b] ? "link" : "link off"
      }, svg);
    }

    for (const node of nodes) {
      const selected = (A.value !== "" && Number(A.value) === node.id) || (B && B.value !== "" && Number(B.value) === node.id);
      const group = el("g", {
        class: (node.up ? "node" : "node off") + (selected ? " selected" : ""),
        tabindex: 0, role: "button",
        "aria-label": `Select ${label(node.id)}, ${node.up ? "online" : "failed"}`
      }, svg);
      const [x, y] = pos[node.id];
      el("circle", { cx: x, cy: y, r: hub && node.id === 0 ? 34 : 25 }, group);
      el("text", { x, y: y + 3 }, group).textContent = label(node.id);
      el("text", { class: "node-state", x, y: y + 16 }, group).textContent = node.up ? "ONLINE" : "FAILED";
      const choose = () => {
        if (targetMode && B) B.value = node.id;
        else A.value = node.id;
        draw();
      };
      group.addEventListener("click", choose);
      group.addEventListener("keydown", event => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          choose();
        }
      });
    }

    for (const [select, fallback] of [[A, 1], [B, 2]]) {
      if (!select) continue;
      const previous = select.value;
      select.innerHTML = nodes.map(node => {
        const option = document.createElement("option");
        option.value = node.id;
        option.textContent = label(node.id);
        return option.outerHTML;
      }).join("");
      select.value = nodes.some(node => String(node.id) === previous)
        ? previous : nodes[Math.min(fallback, nodes.length - 1)].id;
    }

    const failed = nodes.filter(node => !node.up).length;
    const online = nodes.length - failed;
    const serverDown = hub && !up[0];
    $(".status").textContent = serverDown
      ? "Service unavailable: the central server is offline."
      : `${online} node${online === 1 ? "" : "s"} online · ${failed} failed`;
    $(".status-indicator").style.background = serverDown || failed ? "var(--red)" : "var(--green)";
    $(".metric-nodes").textContent = nodes.length;
    $(".metric-online").textContent = online;
    $(".metric-failed").textContent = failed;
    $(".parts").textContent = data.state.parts.map(part =>
      part.owner === null ? `Part ${part.id}: lost`
        : `Part ${part.id}: Node ${part.owner}, copy ${part.copy === null ? "none" : "Node " + part.copy}`
    ).join(" · ");
  }

  function travel(hops, id) {
    if (!hops.length) return Promise.resolve();
    const dots = hops.map(() => el("circle", { r: 7, class: "packet" }, svg));
    let progress = 0, last;
    return new Promise(resolve => requestAnimationFrame(function frame(now) {
      if (id !== run) {
        dots.forEach(dot => dot.remove());
        return resolve();
      }
      if (!paused) progress += Math.min(now - (last ?? now), 50) / 900;
      last = now;
      hops.forEach(([from, to], index) => {
        const amount = Math.min(progress, 1);
        dots[index].setAttribute("cx", pos[from][0] + (pos[to][0] - pos[from][0]) * amount);
        dots[index].setAttribute("cy", pos[from][1] + (pos[to][1] - pos[from][1]) * amount);
      });
      if (progress < 1) return requestAnimationFrame(frame);
      dots.forEach(dot => dot.remove());
      resolve();
    }));
  }

  const lock = value => {
    busy = value;
    root.querySelectorAll("[data-do]").forEach(button => { button.disabled = value; });
  };

  async function load() {
    const id = ++run;
    paused = false;
    $(".pause").textContent = "Ⅱ Pause";
    lock(true);
    try {
      const response = await fetch("/api/" + root.id);
      if (!response.ok) throw new Error("Could not load this simulation.");
      const next = await response.json();
      if (id !== run) return;
      data = next;
      $(".log").innerHTML = "";
      setLogMessage("Simulation ready. Select a node and choose an action.");
      draw();
    } catch (error) {
      $(".status").textContent = error.message + " Check that the Flask server is running.";
    } finally {
      if (id === run) lock(false);
    }
  }

  async function act(action) {
    if (busy || !data) return;
    let selected = Number(A.value);
    if (action === "server") {
      action = "toggle";
      selected = 0;
    }
    const id = ++run;
    lock(true);
    try {
      const response = await fetch("/api/act", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          state: data.state, action, a: selected,
          b: B ? Number(B.value) : null
        })
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.error || "The simulation action failed.");
      }
      const next = await response.json();
      if (id !== run) return;
      data = next;
      draw();
      $(".log").innerHTML = "";
      for (const step of next.steps) {
        setLogMessage(step.text);
        await travel(step.hops || [], id);
        if (id !== run) return;
      }
    } catch (error) {
      $(".status").textContent = error.message + " Try resetting the simulation.";
    } finally {
      if (id === run) lock(false);
    }
  }

  root.querySelectorAll("[data-do]").forEach(button => {
    button.addEventListener("click", () => act(button.dataset.do));
  });
  A.addEventListener("change", draw);
  if (B) B.addEventListener("change", draw);
  if (targetModeButton) {
    targetModeButton.addEventListener("click", () => {
      targetMode = !targetMode;
      targetModeButton.setAttribute("aria-pressed", String(targetMode));
      targetModeButton.textContent = targetMode ? "Map selection: choose receiver" : "Select receiver on map";
    });
  }
  $(".pause").addEventListener("click", event => {
    paused = !paused;
    event.currentTarget.textContent = paused ? "▶ Play" : "Ⅱ Pause";
  });
  $(".reset").addEventListener("click", load);
  load();
}

document.querySelectorAll(".lesson-panel").forEach(lab);
document.querySelectorAll("[data-show]").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".lesson-panel").forEach(section => {
      section.hidden = section.id !== button.dataset.show;
    });
    document.querySelectorAll("[data-show]").forEach(choice => {
      choice.setAttribute("aria-pressed", String(choice === button));
    });
    document.getElementById("learn").scrollIntoView({ behavior: "smooth", block: "start" });
  });
});
