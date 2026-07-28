import type { TaskPriority, TaskStatus, TaskRecord, TaskStatusHistoryRecord } from "./types";

const status: TaskStatus = "progress";
const priority: TaskPriority = "sedang";

const task: TaskRecord = {
  id: 1,
  siswaId: 2,
  createdBy: 3,
  title: "Buat wireframe",
  description: "Susun draft halaman dashboard.",
  priority,
  status,
  dueDate: "2026-07-31",
  createdAt: 1,
  updatedAt: 2,
  siswaNama: "Anisa",
  siswaEmail: "anisa@email.com",
  creatorNama: "Mentor",
};

const history: TaskStatusHistoryRecord = {
  id: 1,
  taskId: task.id,
  fromStatus: "backlog",
  toStatus: task.status,
  actorId: 3,
  actorNama: "Mentor",
  createdAt: 2,
};

export const taskContract = { task, history };
