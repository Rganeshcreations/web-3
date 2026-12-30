"""Simulation rules. Pure Python: (state, action) -> (new state, animation steps)."""
from collections import deque
import copy

MODES = ("centralized", "decentralized", "distributed")

def new(mode):
    count = 5 if mode == "centralized" else 6   # id 0 is the central server
    return {"mode": mode, "nodes": [{"id": i, "up": True} for i in range(count)], "parts": []}

def name(s, i):
    return "Server" if s["mode"] == "centralized" and i == 0 else f"Node {i}"

def edges(s):
    """Return a topology that reflects each architecture's distinct structure."""
    ids = [n["id"] for n in s["nodes"]]
    if s["mode"] == "centralized":
        return [[0, i] for i in ids if i]

    if len(ids) < 2:
        return []

    if s["mode"] == "decentralized":
        # Two peer clusters. Each has a local hub, but the hubs and
        # selected peers are connected, so neither cluster controls the whole network.
        split = (len(ids) + 1) // 2
        groups = [ids[:split], ids[split:]]
        links = set()
        hubs = []
        for group in groups:
            if not group:
                continue
            hub = group[0]
            hubs.append(hub)
            for peer in group[1:]:
                links.add(tuple(sorted((hub, peer))))
        # Cross-cluster links are carried by multiple peers, not by one
        # central backbone node. This keeps the clusters independently connected.
        if len(groups) == 2:
            for left_peer, right_peer in zip(groups[0][1:], groups[1][1:]):
                links.add(tuple(sorted((left_peer, right_peer))))
        return [list(edge) for edge in sorted(links)]

    # Distributed: a mesh-like layout with ring links and cross-links.
    links = set()
    for index, node_id in enumerate(ids):
        for offset in (1, 2):
            other = ids[(index + offset) % len(ids)]
            if node_id != other:
                links.add(tuple(sorted((node_id, other))))
    return [list(edge) for edge in sorted(links)]

def live(s):
    return [n["id"] for n in s["nodes"] if n["up"]]

def paths(s, start):
    """Shortest path from start to every reachable working node (breadth-first search)."""
    up = set(live(s))
    out, queue = ({start: [start]} if start in up else {}), deque([start] if start in up else [])
    while queue:
        a = queue.popleft()
        for x, y in edges(s):
            b = y if x == a else x if y == a else None
            if b in up and b not in out:
                out[b] = out[a] + [b]
                queue.append(b)
    return out

def step(text, hops=()):
    return {"text": text, "hops": [list(h) for h in hops]}

def repair(s):
    up, steps = live(s), []
    for p in s["parts"]:
        holders = [h for h in (p["owner"], p["copy"]) if h in up]
        if not holders:
            if p["owner"] is not None:
                steps.append(step(f"Part {p['id']} is lost: no working copy. Run the task again."))
            p["owner"] = p["copy"] = None
            continue
        owner = holders[0]
        if owner != p["owner"]:
            steps.append(step(f"Part {p['id']} is reassigned to Node {owner}, which holds its copy."))
        p["owner"] = owner
        if p["copy"] not in up or p["copy"] == owner:
            others = [i for i in up if i != owner]
            p["copy"] = others[p["id"] % len(others)] if others else None
            if others:
                steps.append(step(f"Part {p['id']} is copied to Node {p['copy']}.", [(owner, p["copy"])]))
    return steps

def act(state, action, a=None, b=None):
    s = copy.deepcopy(state)
    mode, ids, up = s["mode"], [n["id"] for n in s["nodes"]], live(s)
    central = mode == "centralized"
    if action == "add":
        if len(ids) >= 10:
            return s, [step("The limit is 10 nodes. Remove one first.")]
        i = max(ids) + 1
        s["nodes"].append({"id": i, "up": True})
        how = "It connects only to the server." if central else "It links to neighbouring peers."
        return s, [step(f"Node {i} joined. {how}")] + repair(s)
    if action in ("remove", "toggle"):
        if a not in ids:
            return s, [step("Choose a node first.")]
        if action == "remove":
            if central and a == 0:
                return s, [step("The server can fail, but removing it would leave no system.")]
            if len(ids) <= 2:
                return s, [step("Keep at least 2 nodes.")]
            s["nodes"] = [n for n in s["nodes"] if n["id"] != a]
            return s, [step(f"{name(s, a)} left the network.")] + repair(s)
        node = next(n for n in s["nodes"] if n["id"] == a)
        node["up"] = not node["up"]
        if central and a == 0:
            msg = "Server recovered. Clients can use the service again." if node["up"] else \
                  "Server failed. Every client loses access: a single point of failure."
        elif node["up"]:
            msg = f"{name(s, a)} recovered and rejoined."
        else:
            msg = f"{name(s, a)} failed. " + ("Other clients are unaffected." if central else "Other nodes keep running.")
        return s, [step(msg)] + repair(s)
    if action == "send":
        if a not in up:
            return s, [step("The sender is offline. Recover it or choose another.")]
        if central:
            if a == 0:
                return s, [step("Choose a client as the sender.")]
            first = step(f"Node {a} sends a request to the server.", [(a, 0)])
            if 0 not in up:
                return s, [first, step("No reply. The server is down, so the request fails.")]
            return s, [first, step("The server checks the request and updates its central database."),
                       step(f"The server replies to Node {a}.", [(0, a)])]
        route = paths(s, a).get(b)
        if a == b or not route:
            return s, [step("Choose a different, working, reachable receiver.")]
        healthy = copy.deepcopy(s)
        for n in healthy["nodes"]:
            n["up"] = True
        note = " This avoids a failed node." if route != paths(healthy, a)[b] else ""
        return s, [step(f"Route: {' to '.join(map(str, route))}.{note}")] + \
                  [step(f"Node {x} passes the message to Node {y}.", [(x, y)]) for x, y in zip(route, route[1:])]
    if action == "consensus" and mode == "decentralized":
        if not up:
            return s, [step("No working nodes. Nothing can be agreed.")]
        src = a if a in up else up[0]
        reach = paths(s, src)
        links = [(p[-2], p[-1]) for p in reach.values() if len(p) > 1]
        ok = len(reach) > len(ids) / 2
        return s, [step(f"Node {src} proposes a new record.", links),
                   step("Each reached node checks it and votes yes.", [(y, x) for x, y in links]),
                   step(f"{len(reach)} of {len(ids)} votes. " + ("Majority reached: the record is accepted."
                        if ok else "No majority: the record is rejected."))]
    if action == "task" and mode == "distributed":
        if not up:
            return s, [step("No working nodes. Recover one first.")]
        s["parts"] = [{"id": k + 1, "owner": up[k % len(up)],
                       "copy": up[(k + 1) % len(up)] if len(up) > 1 else None} for k in range(6)]
        steps = [step("Task: add the numbers 1 to 60, split into 6 parts of 10.")]
        total = 0
        for p in s["parts"]:
            lo = (p["id"] - 1) * 10 + 1
            value = sum(range(lo, lo + 10))
            total += value
            copies = [(p["owner"], p["copy"])] if p["copy"] is not None else []
            steps.append(step(f"Node {p['owner']} adds {lo} to {lo + 9} = {value}" +
                              (f" and copies it to Node {p['copy']}." if copies else "."), copies))
        return s, steps + [step(f"The results are combined: total = {total}.")]
    return s, [step("That action is not available here.")]
