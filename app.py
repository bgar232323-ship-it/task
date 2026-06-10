from flask import Flask, render_template, request, jsonify
import sqlite3
import os

app = Flask(__name__)
DB_PATH = os.path.join(os.path.dirname(__file__), "tasks.db")

def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_db()
    conn.execute("""
        CREATE TABLE IF NOT EXISTS tasks (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            description TEXT DEFAULT '',
            status TEXT DEFAULT 'todo',
            priority TEXT DEFAULT 'medium',
            tags TEXT DEFAULT '',
            deadline TEXT DEFAULT '',
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        )
    """)
    try: conn.execute("ALTER TABLE tasks ADD COLUMN tags TEXT DEFAULT ''")
    except: pass
    try: conn.execute("ALTER TABLE tasks ADD COLUMN deadline TEXT DEFAULT ''")
    except: pass
    conn.commit()
    conn.close()

@app.route("/")
def index():
    return render_template("index.html")

@app.route("/api/tasks", methods=["GET"])
def get_tasks():
    conn = get_db()
    tasks = conn.execute("SELECT * FROM tasks ORDER BY created_at DESC").fetchall()
    conn.close()
    return jsonify([dict(t) for t in tasks])

@app.route("/api/tasks", methods=["POST"])
def create_task():
    data = request.json
    conn = get_db()
    cur = conn.execute(
        "INSERT INTO tasks (title, description, status, priority, tags, deadline) VALUES (?, ?, ?, ?, ?, ?)",
        (data["title"], data.get("description",""), data.get("status","todo"),
         data.get("priority","medium"), data.get("tags",""), data.get("deadline",""))
    )
    conn.commit()
    task = conn.execute("SELECT * FROM tasks WHERE id=?", (cur.lastrowid,)).fetchone()
    conn.close()
    return jsonify(dict(task)), 201

@app.route("/api/tasks/<int:task_id>", methods=["PUT"])
def update_task(task_id):
    data = request.json
    conn = get_db()
    conn.execute(
        "UPDATE tasks SET title=?, description=?, status=?, priority=?, tags=?, deadline=? WHERE id=?",
        (data["title"], data.get("description",""), data["status"],
         data["priority"], data.get("tags",""), data.get("deadline",""), task_id)
    )
    conn.commit()
    task = conn.execute("SELECT * FROM tasks WHERE id=?", (task_id,)).fetchone()
    conn.close()
    return jsonify(dict(task))

@app.route("/api/tasks/<int:task_id>", methods=["DELETE"])
def delete_task(task_id):
    conn = get_db()
    conn.execute("DELETE FROM tasks WHERE id=?", (task_id,))
    conn.commit()
    conn.close()
    return jsonify({"ok": True})

init_db()

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    app.run(host="0.0.0.0", port=port, debug=False)