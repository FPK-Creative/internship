import type { EntryStatus, NotificationKind, NotificationRecord, TaskStatus } from "@logbook/shared";

type NotificationInput = Omit<NotificationRecord, "id" | "readAt" | "createdAt">;

const STATUS_LABEL: Record<TaskStatus, string> = {
  backlog: "Backlog",
  progress: "Progress",
  review: "Review",
  done: "Selesai",
  blocked: "Terhambat",
};

function item(kind: NotificationKind, userId: number, title: string, body: string, href: string): NotificationInput {
  return { userId, kind, title, body, href };
}

export function taskAssignedNotification(task: { siswaId: number; taskId: number; title: string }) {
  return item("task_assigned", task.siswaId, "Tugas baru", task.title, "/tasks");
}

export function taskStatusChangedNotification(task: { creatorId: number; actorId: number; taskId: number; title: string; status: TaskStatus }) {
  if (task.creatorId === task.actorId) return null;
  return item("task_status_changed", task.creatorId, "Status tugas berubah", `${task.title} -> ${STATUS_LABEL[task.status]}`, "/tasks");
}

export function logbookSubmittedNotification(entry: { pembimbingId: number; entryId: number; siswaNama: string }) {
  return item("logbook_submitted", entry.pembimbingId, "Logbook baru", `${entry.siswaNama} mengirim logbook`, "/logbook");
}

export function logbookReviewedNotification(entry: { siswaId: number; entryId: number; status: EntryStatus }) {
  if (entry.status === "pending") return null;
  const title = entry.status === "approved" ? "Logbook disetujui" : entry.status === "rejected" ? "Logbook ditolak" : "Review logbook diperbarui";
  return item("logbook_reviewed", entry.siswaId, title, "Status logbook Anda diperbarui", "/logbook");
}
