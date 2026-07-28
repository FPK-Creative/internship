import { useEffect, useState } from "react";
import type { PaginationMeta, TaskRecord, TaskStatus } from "@logbook/shared";
import { api } from "./api";
import { useToast } from "./toast";
import { Pagination } from "./Pagination";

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
  const [tasks, setTasks] = useState<Record<TaskStatus, TaskRecord[]>>({
    backlog: [],
    progress: [],
    review: [],
    done: [],
    blocked: [],
  });
  const [meta, setMeta] = useState<Record<TaskStatus, PaginationMeta>>({
    backlog: { page: 1, pageSize: 10, total: 0, totalPages: 1 },
    progress: { page: 1, pageSize: 10, total: 0, totalPages: 1 },
    review: { page: 1, pageSize: 10, total: 0, totalPages: 1 },
    done: { page: 1, pageSize: 10, total: 0, totalPages: 1 },
    blocked: { page: 1, pageSize: 10, total: 0, totalPages: 1 },
  });
  const [loading, setLoading] = useState(true);
  const [draggedId, setDraggedId] = useState<number | null>(null);
  const [selectedTask, setSelectedTask] = useState<TaskRecord | null>(null);

  async function loadColumn(status: TaskStatus, page = meta[status].page) {
    const res = await api<{ tasks: TaskRecord[] } & PaginationMeta>(`/api/tasks?status=${status}&page=${page}&pageSize=10`);
    setTasks((items) => ({ ...items, [status]: res.tasks }));
    setMeta((items) => ({ ...items, [status]: { page: res.page, pageSize: res.pageSize, total: res.total, totalPages: res.totalPages } }));
  }

  async function loadTasks() {
    setLoading(true);
    try {
      await Promise.all(COLUMNS.map((column) => loadColumn(column.id)));
    } catch (err: any) {
      pushToast("error", err.message || "Gagal memuat tugas.");
    } finally {
      setLoading(false);
    }
  }

  async function moveTask(task: TaskRecord, status: TaskStatus) {
    if (task.status === status) return;
    const previousStatus = task.status;
    try {
      await api<{ task: TaskRecord }>(`/api/tasks/${task.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      await Promise.all([loadColumn(previousStatus), loadColumn(status)]);
      pushToast("success", "Status tugas diperbarui.");
    } catch (err: any) {
      pushToast("error", err.message || "Gagal memperbarui tugas.");
    }
  }

  useEffect(() => {
    void loadTasks();
  }, []);

  const totalTasks = COLUMNS.reduce((sum, column) => sum + meta[column.id].total, 0);

  return (
    <section className="tab-content">
      <div className="section-head">
        <p className="section-title" style={{ margin: 0 }}>Papan Tugas</p>
        <button className="btn btn-outline" onClick={() => void loadTasks()} disabled={loading}>Muat Ulang</button>
      </div>
      {loading && <div className="panel-loading">Memuat tugas...</div>}
      {!loading && totalTasks === 0 && <div className="empty-state"><div className="icon">[]</div><p>Belum ada tugas dari pembimbing.</p></div>}
      {!loading && totalTasks > 0 && (
        <div className="kanban-board">
          {COLUMNS.map((column) => (
            <div
              key={column.id}
              className="kanban-column"
              onDragOver={(event) => event.preventDefault()}
              onDrop={() => {
                const task = COLUMNS.flatMap((item) => tasks[item.id]).find((item) => item.id === draggedId);
                if (task) void moveTask(task, column.id);
                setDraggedId(null);
              }}
            >
              <div className="kanban-column__head">
                <strong>{column.label}</strong>
                <span>{meta[column.id].total}</span>
              </div>
              <div className="kanban-column__cards">
                {tasks[column.id].map((task) => (
                  <article
                    key={task.id}
                    className="kanban-task"
                    draggable
                    onDragStart={() => setDraggedId(task.id)}
                    onDragEnd={() => setDraggedId(null)}
                    onClick={() => setSelectedTask(task)}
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
                          onClick={(event) => { event.stopPropagation(); void moveTask(task, target.id); }}
                          disabled={task.status === target.id}
                        >
                          {target.label}
                        </button>
                      ))}
                    </div>
                  </article>
                ))}
              </div>
              <Pagination {...meta[column.id]} disabled={loading} onPageChange={(nextPage) => void loadColumn(column.id, nextPage)} />
            </div>
          ))}
        </div>
      )}
      {selectedTask && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <p className="section-title" style={{ marginBottom: 8 }}>Detail Tugas</p>
            <h3 className="modal-title">{selectedTask.title}</h3>
            <div className="detail-list">
              <div><strong>Status</strong><span>{COLUMNS.find((item) => item.id === selectedTask.status)?.label}</span></div>
              <div><strong>Prioritas</strong><span>{selectedTask.priority}</span></div>
              <div><strong>Deadline</strong><span>{formatDate(selectedTask.dueDate)}</span></div>
              <div><strong>Pembuat</strong><span>{selectedTask.creatorNama}</span></div>
              <div><strong>Deskripsi</strong><span>{selectedTask.description || "-"}</span></div>
            </div>
            <div className="modal-actions">
              <button className="btn btn-accent" onClick={() => setSelectedTask(null)}>Tutup</button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
