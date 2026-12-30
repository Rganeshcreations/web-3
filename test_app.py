import sim
from app import app

def texts(steps): return " ".join(x["text"] for x in steps)

def test_server_failure_blocks_requests():
    s, _ = sim.act(sim.new("centralized"), "toggle", 0)
    assert "request fails" in texts(sim.act(s, "send", 1)[1])

def test_reroute_and_consensus():
    s, _ = sim.act(sim.new("decentralized"), "toggle", 1)
    assert "avoids a failed node" in texts(sim.act(s, "send", 0, 3)[1])
    assert "accepted" in texts(sim.act(s, "consensus")[1])
    for i in (2, 3):
        s, _ = sim.act(s, "toggle", i)
    assert "rejected" in texts(sim.act(s, "consensus")[1])

def test_task_and_recovery():
    s, steps = sim.act(sim.new("distributed"), "task")
    assert "total = 1830" in texts(steps)
    s, _ = sim.act(s, "toggle", 0)
    assert all(p["owner"] not in (None, 0) and p["copy"] not in (None, 0, p["owner"]) for p in s["parts"])

def test_routes():
    c = app.test_client()
    assert c.get("/").status_code == 200
    state = c.get("/api/distributed").json["state"]
    assert len(c.post("/api/act", json={"state": state, "action": "add"}).json["state"]["nodes"]) == 7
    assert c.post("/api/act", json={}).status_code == 400
def test_decentralized_reference_topology_has_four_hubs_and_spokes():
    state = sim.new("decentralized")
    decentralized = sim.edges(state)
    assert len(state["nodes"]) == 16
    # Four hub peers are interconnected; each outer peer attaches to a hub.
    assert [0, 1] in decentralized
    assert [0, 2] in decentralized
    assert [1, 3] in decentralized
    assert [2, 3] in decentralized
    assert [0, 4] in decentralized
    assert [1, 5] in decentralized
    assert [2, 6] in decentralized
    assert [3, 7] in decentralized

def test_decentralized_and_distributed_use_different_topologies():
    assert sim.edges(sim.new("decentralized")) != sim.edges(sim.new("distributed"))

def test_decentralized_sixteen_node_actions_are_accepted():
    c = app.test_client()
    state = c.get("/api/decentralized").json["state"]
    assert len(state["nodes"]) == 16
    response = c.post("/api/act", json={"state": state, "action": "toggle", "a": 4})
    assert response.status_code == 200
    assert response.json["state"]["nodes"][4]["up"] is False

def test_api_rejects_more_than_twenty_nodes():
    c = app.test_client()
    state = c.get("/api/decentralized").json["state"]
    state["nodes"] = state["nodes"] + [{"id": i, "up": True} for i in range(16, 21)]
    response = c.post("/api/act", json={"state": state, "action": "toggle", "a": 4})
    assert response.status_code == 400
