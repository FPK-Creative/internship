import { useEffect, useMemo, useState } from "react";
import type { TaskRecord, TaskStatus } from "@logbook/shared";
import { api } from "./api";
import { useToast } from "./toast";

const COLUMNS: Array<{ id: TaskStatus; label: string }> = [
  { id: "backlog", label: "Backlog" },
  { id: "progress", label: "Progress" },
  { id: "review", label: "Review" },
  { id: "done", label: "Done" },
  { id: "blocked", label: "Blocked" },
];

function formatDate(date: string | null) {
  if (!date) return "Tanpa deadline";
  return new Date(`${date}T00:00:00`).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
}

export function Kanban() {
  const { pushToast } = useToast();
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [draggedId, setDraggedId] = useState<number | null>(null);

  async function loadTasks() {
    setLoading(true);
    try {
      const res = await api<{ tasks: TaskRecord[] }>("/api/tasks");
      setTasks(res.tasks);
    } catch (err: any) {
      pushToast("error", err.message || "Gagal memuat tugas.");
    } finally {
      setLoading(false);
    }
  }

  async function moveTask(task: TaskRecord, status: TaskStatus) {
    if (task.status === status) return;
    const previous = tasks;
    setTasks((items) => items.map((item) => item.id === task.id ? { ...item, status, updatedAt: Date.now() } : item));
    try {
      const res = await api<{ task: TaskRecord }>(`/api/tasks/${task.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setTasks((items) => items.map((item) => item.id === task.id ? res.task : item));
      pushToast("success", "Status tugas diperbarui.");
    } catch (err: any) {
      setTasks(previous);
      pushToast("error", err.message || "Gagal memperbarui tugas.");
    }
  }

  useEffect(() => {
    void loadTasks();
  }, []);

  const byStatus = useMemo(() => {
    return new Map(COLUMNS.map((column) => [column.id, tasks.filter((task) => task.status === column.id)]));
  }, [tasks]);

  return (
    <section className="tab-content">
      <div className="section-head">
        <p className="section-title" style={{ margin: 0 }}>Papan Tugas</p>
        <button className="btn btn-outline" onClick={() => void loadTasks()} disabled={loading}>Muat Ulang</button>
      </div>
      {loading && <div className="panel-loading">Memuat tugas...</div>}
      {!loading && tasks.length === 0 && <div className="empty-state"><div className="icon">[]</div><p>Belum ada tugas dari pembimbing.</p></div>}
      {!loading && tasks.length > 0 && (
        <div className="kanban-board">
          {COLUMNS.map((column) => (
            <div
              key={column.id}
              className="kanban-column"
              onDragOver={(event) => event.preventDefault()}
              onDrop={() => {
                const task = tasks.find((item) => item.id === draggedId);
                if (task) void moveTask(task, column.id);
                setDraggedId(null);
              }}
            >
              <div className="kanban-column__head">
                <strong>{column.label}</strong>
                <span>{byStatus.get(column.id)?.length ?? 0}</span>
              </div>
              <div className="kanban-column__cards">
                {(byStatus.get(column.id) ?? []).map((task) => (
                  <article
                    key={task.id}
                    className="kanban-task"
                    draggable
                    onDragStart={() => setDraggedId(task.id)}
                    onDragEnd={() => setDraggedId(null)}
                  >
                    <div className="kanban-task__top">
                      <h3>{task.title}</h3>
                      <span className={`status-pill ${task.priority}`}>{task.priority}</span>
                    </div>
                    {task.description && <p>{task.description}</p>}
                    <div className="kanban-task__meta">
                      <span>{formatDate(task.dueDate)}</span>
                      <span>Dari {task.creatorNama}</span>
                    </div>
                    <div className="kanban-status-actions">
                      {COLUMNS.map((target) => (
                        <button
                          key={target.id}
                          className={`btn-link ${task.status === target.id ? "muted" : ""}`}
                          onClick={() => void moveTask(task, target.id)}
                          disabled={task.status === target.id}
                        >
                          {target.label}
                        </button>
                      ))}
                    </div>
                  </article>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
