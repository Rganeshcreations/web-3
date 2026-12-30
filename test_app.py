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
def test_decentralized_and_distributed_have_distinct_topologies():
    decentralized = sim.edges(sim.new("decentralized"))
    distributed = sim.edges(sim.new("distributed"))
    assert decentralized != distributed
    # Decentralized has two peer clusters with multiple cross-cluster links.
    assert [1, 4] in decentralized
    assert [2, 5] in decentralized
    # Distributed has a denser mesh with cross-links between the rows.
    assert [0, 2] in distributed
    assert [0, 5] in distributed
