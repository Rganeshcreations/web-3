from flask import Flask, jsonify, render_template, request
import sim

app = Flask(__name__)

# title, definition, (question, answer) pairs, examples, rules
CONTENT = {
 "centralized": ("Centralized", "One central authority runs the service and every client depends on it.",
  [("How does it work?", "Clients send requests to a central server, which processes them and replies."),
   ("Who controls the data?", "The organisation that runs the server."),
   ("Where is the data stored?", "In storage managed centrally, often with backups."),
   ("What if the server fails?", "Without a standby, clients lose access until it recovers.")],
  "Traditional banking systems, centralized social media platforms, classic client-server apps.",
  ["Single central authority", "Centralized decision-making", "The central server controls operations",
   "Easier administration", "Potential single point of failure"]),
 "decentralized": ("Decentralized", "Control is shared by independent participants, with no single boss.",
  [("How does it work?", "Peers talk to each other and each applies the agreed rules."),
   ("Why is there no single controller?", "Participants run their own nodes and can reject invalid data."),
   ("How are decisions made?", "By rules the participants accept, such as voting or a consensus protocol."),
   ("What is consensus?", "Agreement on shared state. The majority vote here is a simplification: Bitcoin uses proof of work and Ethereum uses proof of stake.")],
  "Bitcoin, Ethereum, decentralized governance systems such as DAOs.",
  ["Multiple independent participants", "No single controlling authority", "Shared decision-making",
   "Consensus where applicable", "Less dependence on one authority"]),
 "distributed": ("Distributed", "Several networked computers work together as one system.",
  [("How do nodes communicate?", "By sending messages over a network."),
   ("How is work divided?", "A task is split into parts that different machines process."),
   ("What is replication?", "Keeping copies of data on more than one machine."),
   ("How is fault tolerance achieved?", "With copies, failure detection and reassigning work. It needs deliberate design.")],
  "Distributed databases, cloud infrastructure, distributed file systems, content delivery networks.",
  ["Multiple connected computers", "Shared workload or resources", "Network communication",
   "Data or processing is distributed", "Fault tolerance depends on design"]),
}

def view(state, steps=()):
    return jsonify(state=state, edges=sim.edges(state), steps=list(steps))

@app.get("/")
def home():
    return render_template("index.html", content=CONTENT)

@app.get("/api/<mode>")
def start(mode):
    if mode not in sim.MODES:
        return jsonify(error="Unknown mode"), 404
    return view(sim.new(mode))

@app.post("/api/act")
def act():
    try:
        d = request.get_json()
        if d["state"]["mode"] not in sim.MODES or len(d["state"]["nodes"]) > 10:
            raise ValueError
        return view(*sim.act(d["state"], d["action"], d.get("a"), d.get("b")))
    except (KeyError, TypeError, ValueError, StopIteration):
        return jsonify(error="Invalid request"), 400

if __name__ == "__main__":
    app.run()
