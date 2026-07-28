import { useEffect, useMemo, useState } from "react";
import { api } from "./api";
import type {
  AdminAttendanceRecord,
  AdminInternship,
  AdminLogbookRecord,
  AdminOverview,
  AdminUser,
  EntryStatus,
  MentorStudentSummary,
  OfficeRecord,
  PaginationMeta,
  SafeUser,
  TaskPriority,
  TaskRecord,
  TaskStatus,
  TaskStatusHistoryRecord,
} from "@logbook/shared";
import { useToast } from "./toast";
import { Pagination } from "./Pagination";

type BackofficeTab = "overview" | "users" | "internships" | "offices" | "attendance" | "logbook" | "tasks";
type MentorTab = "students" | "logbook" | "attendance" | "tasks";
type PagedTab = "attendance" | "logbook" | "tasks";
type DeleteDialogState = {
  path: string;
  label: string;
  forceAllowed: boolean;
  stage: "confirm" | "force";
  message: string;
} | null;

const ADMIN_TABS: Array<{ id: BackofficeTab; label: string }> = [
  { id: "overview", label: "Ringkasan" },
  { id: "users", label: "Users" },
  { id: "internships", label: "Magang" },
  { id: "offices", label: "Office" },
  { id: "attendance", label: "Presensi" },
  { id: "logbook", label: "Logbook" },
  { id: "tasks", label: "Tugas" },
];

const MENTOR_TABS: Array<{ id: MentorTab; label: string }> = [
  { id: "students", label: "Siswa" },
  { id: "logbook", label: "Logbook" },
  { id: "attendance", label: "Presensi" },
  { id: "tasks", label: "Tugas" },
];

const TASK_STATUSES: Array<{ id: TaskStatus; label: string }> = [
  { id: "backlog", label: "Backlog" },
  { id: "progress", label: "Progress" },
  { id: "review", label: "Review" },
  { id: "done", label: "Done" },
  { id: "blocked", label: "Blocked" },
];

const TASK_PRIORITIES: TaskPriority[] = ["rendah", "sedang", "tinggi"];
const emptyMeta: PaginationMeta = { page: 1, pageSize: 10, total: 0, totalPages: 1 };

const emptyUserForm = {
  nama: "",
  email: "",
  peran: "siswa",
  sekolah: "",
  perusahaan: "",
  password: "",
};

const emptyOfficeForm = {
  nama: "",
  alamat: "",
  latitude: "",
  longitude: "",
  radiusMeter: "100",
};

const emptyInternshipForm = {
  siswaId: "",
  pembimbingId: "",
  officeId: "",
  perusahaan: "FPK Creative",
  posisi: "",
  tanggalMulai: "",
  tanggalSelesai: "",
  targetJam: "520",
};

const emptyTaskForm = {
  siswaId: "",
  title: "",
  description: "",
  priority: "sedang" as TaskPriority,
  status: "backlog" as TaskStatus,
  dueDate: "",
};

function formatDate(date: string) {
  return new Date(`${date}T00:00:00`).toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatDateTime(timestamp: number) {
  return new Date(timestamp).toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function statusLabel(status: EntryStatus) {
  if (status === "approved") return "Disetujui";
  if (status === "rejected") return "Ditolak";
  return "Pending";
}

function metric(label: string, value: number, tone?: "warn") {
  return (
    <div className={`admin-metric ${tone === "warn" ? "warn" : ""}`}>
      <div className="admin-metric__value">{value}</div>
      <div className="admin-metric__label">{label}</div>
    </div>
  );
}

export function Supervisor({ user }: { user: SafeUser }) {
  const { pushToast } = useToast();
  const isAdmin = user.peran === "admin";
  const [tab, setTab] = useState<BackofficeTab | MentorTab>(isAdmin ? "overview" : "students");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [selectedStudentId, setSelectedStudentId] = useState<number | null>(null);
  const [pages, setPages] = useState<Record<PagedTab, number>>({ attendance: 1, logbook: 1, tasks: 1 });
  const [pageMeta, setPageMeta] = useState<Record<PagedTab, PaginationMeta>>({
    attendance: emptyMeta,
    logbook: emptyMeta,
    tasks: emptyMeta,
  });

  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [mentorLogbooks, setMentorLogbooks] = useState<AdminLogbookRecord[]>([]);
  const [mentorAttendance, setMentorAttendance] = useState<AdminAttendanceRecord[]>([]);
  const [mentorStudents, setMentorStudents] = useState<MentorStudentSummary[]>([]);
  const [taskItems, setTaskItems] = useState<TaskRecord[]>([]);
  const [taskHistory, setTaskHistory] = useState<TaskStatusHistoryRecord[]>([]);
  const [historyTaskTitle, setHistoryTaskTitle] = useState("");

  const [userEditorOpen, setUserEditorOpen] = useState(false);
  const [editingUserId, setEditingUserId] = useState<number | null>(null);
  const [userForm, setUserForm] = useState(emptyUserForm);

  const [officeEditorOpen, setOfficeEditorOpen] = useState(false);
  const [editingOfficeId, setEditingOfficeId] = useState<number | null>(null);
  const [officeForm, setOfficeForm] = useState(emptyOfficeForm);

  const [internshipEditorOpen, setInternshipEditorOpen] = useState(false);
  const [editingInternshipId, setEditingInternshipId] = useState<number | null>(null);
  const [internshipForm, setInternshipForm] = useState(emptyInternshipForm);

  const [taskEditorOpen, setTaskEditorOpen] = useState(false);
  const [editingTaskId, setEditingTaskId] = useState<number | null>(null);
  const [taskForm, setTaskForm] = useState(emptyTaskForm);
  const [deleteDialog, setDeleteDialog] = useState<DeleteDialogState>(null);
  const [selectedAttendance, setSelectedAttendance] = useState<AdminAttendanceRecord | null>(null);
  const [selectedLogbook, setSelectedLogbook] = useState<AdminLogbookRecord | null>(null);
  const [selectedTask, setSelectedTask] = useState<TaskRecord | null>(null);

  function setListMeta(tabName: PagedTab, meta: PaginationMeta) {
    setPageMeta((items) => ({ ...items, [tabName]: meta }));
  }

  function buildListQuery(tabName: PagedTab, page = pages[tabName]) {
    const params = new URLSearchParams({ page: String(page), pageSize: "10" });
    if (search.trim()) params.set("q", search.trim());
    if (selectedStudentId) params.set("studentId", String(selectedStudentId));
    return params.toString();
  }

  async function loadPagedTab(tabName: PagedTab, page = pages[tabName]) {
    const base = isAdmin ? "/api/admin" : "/api/pembimbing";
    const query = buildListQuery(tabName, page);
    if (tabName === "attendance") {
      const res = await api<{ attendance: AdminAttendanceRecord[] } & PaginationMeta>(`${base}/attendance?${query}`);
      setMentorAttendance(res.attendance);
      setListMeta("attendance", res);
    } else if (tabName === "logbook") {
      const res = await api<{ logbooks: AdminLogbookRecord[] } & PaginationMeta>(`${base}/logbook?${query}`);
      setMentorLogbooks(res.logbooks);
      setListMeta("logbook", res);
    } else {
      const res = await api<{ tasks: TaskRecord[] } & PaginationMeta>(`${base}/tasks?${query}`);
      setTaskItems(res.tasks);
      setListMeta("tasks", res);
    }
  }

  async function loadData() {
    setLoading(true);
    setError("");
    try {
      if (isAdmin) {
        const [data, taskRes] = await Promise.all([
          api<AdminOverview>("/api/admin/overview"),
          api<{ tasks: TaskRecord[] } & PaginationMeta>("/api/admin/tasks?page=1&pageSize=10"),
        ]);
        setOverview(data);
        setTaskItems(taskRes.tasks);
        setListMeta("tasks", taskRes);
      } else {
        const [logbookRes, attendanceRes, studentRes, taskRes] = await Promise.all([
          api<{ logbooks: AdminLogbookRecord[] } & PaginationMeta>("/api/pembimbing/logbook?page=1&pageSize=10"),
          api<{ attendance: AdminAttendanceRecord[] } & PaginationMeta>("/api/pembimbing/attendance?page=1&pageSize=10"),
          api<{ students: MentorStudentSummary[] }>("/api/pembimbing/students"),
          api<{ tasks: TaskRecord[] } & PaginationMeta>("/api/pembimbing/tasks?page=1&pageSize=10"),
        ]);
        setMentorLogbooks(logbookRes.logbooks);
        setMentorAttendance(attendanceRes.attendance);
        setMentorStudents(studentRes.students);
        setTaskItems(taskRes.tasks);
        setListMeta("logbook", logbookRes);
        setListMeta("attendance", attendanceRes);
        setListMeta("tasks", taskRes);
      }
    } catch (err: any) {
      const message = err.message || "Gagal memuat data dashboard.";
      setError(message);
      pushToast("error", message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setTab(isAdmin ? "overview" : "students");
    setSearch("");
    setSelectedStudentId(null);
    setPages({ attendance: 1, logbook: 1, tasks: 1 });
    setTaskHistory([]);
    setHistoryTaskTitle("");
    void loadData();
  }, [isAdmin]);

  useEffect(() => {
    setPages({ attendance: 1, logbook: 1, tasks: 1 });
  }, [search, selectedStudentId]);

  useEffect(() => {
    if (loading || !["attendance", "logbook", "tasks"].includes(tab)) return;
    void loadPagedTab(tab as PagedTab);
  }, [tab, pages.attendance, pages.logbook, pages.tasks, search, selectedStudentId, isAdmin, loading]);

  const users = overview?.users ?? [];
  const offices = overview?.offices ?? [];
  const internships = overview?.internships ?? [];
  const allAttendance = mentorAttendance;
  const allLogbooks = mentorLogbooks;

  const filteredUsers = useMemo(() => {
    const term = search.toLowerCase();
    return users.filter((item) =>
      [item.nama, item.email, item.peran, item.sekolah ?? "", item.perusahaan ?? ""].some((value) =>
        value.toLowerCase().includes(term),
      ),
    );
  }, [search, users]);

  const filteredOffices = useMemo(() => {
    const term = search.toLowerCase();
    return offices.filter((item) =>
      [item.nama, item.alamat ?? ""].some((value) => value.toLowerCase().includes(term)),
    );
  }, [offices, search]);

  const filteredInternships = useMemo(() => {
    const term = search.toLowerCase();
    return internships.filter((item) =>
      [item.siswaNama, item.pembimbingNama, item.perusahaan, item.posisi ?? "", item.officeNama ?? ""].some((value) =>
        value.toLowerCase().includes(term),
      ),
    );
  }, [internships, search]);

  const filteredMentorStudents = useMemo(() => {
    const term = search.toLowerCase();
    return mentorStudents.filter((item) =>
      [item.nama, item.email, item.sekolah ?? "", item.perusahaan ?? ""].some((value) =>
        value.toLowerCase().includes(term),
      ),
    );
  }, [mentorStudents, search]);

  const scopedAttendance = allAttendance;
  const scopedLogbooks = allLogbooks;
  const scopedTasks = taskItems;

  function resetUserEditor() {
    setEditingUserId(null);
    setUserForm(emptyUserForm);
    setUserEditorOpen(false);
  }

  function resetOfficeEditor() {
    setEditingOfficeId(null);
    setOfficeForm(emptyOfficeForm);
    setOfficeEditorOpen(false);
  }

  function resetInternshipEditor() {
    setEditingInternshipId(null);
    setInternshipForm(emptyInternshipForm);
    setInternshipEditorOpen(false);
  }

  function resetTaskEditor() {
    setEditingTaskId(null);
    setTaskForm(emptyTaskForm);
    setTaskEditorOpen(false);
  }

  async function saveUser() {
    setSubmitting(true);
    setError("");
    try {
      const body = {
        ...userForm,
        sekolah: userForm.sekolah || null,
        perusahaan: userForm.perusahaan || null,
        password: userForm.password || undefined,
      };
      if (editingUserId) {
        await api(`/api/admin/users/${editingUserId}`, { method: "PATCH", body: JSON.stringify(body) });
        pushToast("success", "User berhasil diperbarui.");
      } else {
        await api("/api/admin/users", { method: "POST", body: JSON.stringify(body) });
        pushToast("success", "User baru berhasil dibuat.");
      }
      resetUserEditor();
      await loadData();
    } catch (err: any) {
      const message = err.message || "Gagal menyimpan user.";
      setError(message);
      pushToast("error", message);
    } finally {
      setSubmitting(false);
    }
  }

  async function saveOffice() {
    setSubmitting(true);
    setError("");
    try {
      const body = {
        ...officeForm,
        alamat: officeForm.alamat || null,
        latitude: Number(officeForm.latitude),
        longitude: Number(officeForm.longitude),
        radiusMeter: Number(officeForm.radiusMeter),
      };
      if (editingOfficeId) {
        await api(`/api/admin/offices/${editingOfficeId}`, { method: "PATCH", body: JSON.stringify(body) });
        pushToast("success", "Office berhasil diperbarui.");
      } else {
        await api("/api/admin/offices", { method: "POST", body: JSON.stringify(body) });
        pushToast("success", "Office baru berhasil dibuat.");
      }
      resetOfficeEditor();
      await loadData();
    } catch (err: any) {
      const message = err.message || "Gagal menyimpan office.";
      setError(message);
      pushToast("error", message);
    } finally {
      setSubmitting(false);
    }
  }

  async function saveInternship() {
    setSubmitting(true);
    setError("");
    try {
      const body = {
        ...internshipForm,
        siswaId: Number(internshipForm.siswaId),
        pembimbingId: Number(internshipForm.pembimbingId),
        officeId: internshipForm.officeId ? Number(internshipForm.officeId) : null,
        targetJam: Number(internshipForm.targetJam),
        posisi: internshipForm.posisi || null,
      };
      if (editingInternshipId) {
        await api(`/api/admin/internships/${editingInternshipId}`, { method: "PATCH", body: JSON.stringify(body) });
        pushToast("success", "Program magang berhasil diperbarui.");
      } else {
        await api("/api/admin/internships", { method: "POST", body: JSON.stringify(body) });
        pushToast("success", "Program magang berhasil dibuat.");
      }
      resetInternshipEditor();
      await loadData();
    } catch (err: any) {
      const message = err.message || "Gagal menyimpan data magang.";
      setError(message);
      pushToast("error", message);
    } finally {
      setSubmitting(false);
    }
  }

  async function saveTask() {
    setSubmitting(true);
    setError("");
    try {
      const base = isAdmin ? "/api/admin/tasks" : "/api/pembimbing/tasks";
      const body = {
        ...taskForm,
        siswaId: Number(taskForm.siswaId),
        description: taskForm.description || null,
        dueDate: taskForm.dueDate || null,
      };
      if (editingTaskId) {
        await api(`${base}/${editingTaskId}`, { method: "PATCH", body: JSON.stringify(body) });
        pushToast("success", "Tugas berhasil diperbarui.");
      } else {
        await api(base, { method: "POST", body: JSON.stringify(body) });
        pushToast("success", "Tugas berhasil dibuat.");
      }
      resetTaskEditor();
      await loadData();
    } catch (err: any) {
      const message = err.message || "Gagal menyimpan tugas.";
      setError(message);
      pushToast("error", message);
    } finally {
      setSubmitting(false);
    }
  }

  function openDeleteDialog(path: string, label: string, forceAllowed = false) {
    setDeleteDialog({
      path,
      label,
      forceAllowed,
      stage: "confirm",
      message: `Hapus ${label}? Tindakan ini tidak bisa dibatalkan.`,
    });
  }

  async function confirmDelete(force = false) {
    if (!deleteDialog) return;
    setSubmitting(true);
    setError("");
    try {
      const target = force ? `${deleteDialog.path}?force=1` : deleteDialog.path;
      await api(target, { method: "DELETE" });
      setDeleteDialog(null);
      pushToast("success", `${deleteDialog.label} berhasil dihapus.`);
      await loadData();
    } catch (err: any) {
      const message = err.message || `Gagal menghapus ${deleteDialog.label}.`;
      if (!force && deleteDialog.forceAllowed && message.includes("User masih dipakai")) {
        setDeleteDialog({
          ...deleteDialog,
          stage: "force",
          message: `${message} Force delete akan menghapus sesi, data magang, presensi, logbook, tugas, dan relasi pembimbing yang terkait user ini.`,
        });
      } else {
        setDeleteDialog(null);
        setError(message);
        pushToast("error", message);
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function reviewLogbook(logbookId: number, status: EntryStatus, catatanRevisi?: string | null) {
    setSubmitting(true);
    setError("");
    try {
      const base = isAdmin ? "/api/admin/logbook" : "/api/pembimbing/logbook";
      await api(`${base}/${logbookId}`, {
        method: "PATCH",
        body: JSON.stringify({ status, catatanRevisi: catatanRevisi ?? null }),
      });
      pushToast("success", `Logbook berhasil ${status === "approved" ? "disetujui" : "ditolak"}.`);
      setSelectedLogbook(null);
      await loadPagedTab("logbook");
    } catch (err: any) {
      const message = err.message || "Gagal memperbarui status logbook.";
      setError(message);
      pushToast("error", message);
    } finally {
      setSubmitting(false);
    }
  }

  async function updateTaskStatus(taskId: number, status: TaskStatus) {
    setSubmitting(true);
    setError("");
    try {
      const base = isAdmin ? "/api/admin/tasks" : "/api/pembimbing/tasks";
      await api(`${base}/${taskId}/status`, { method: "PATCH", body: JSON.stringify({ status }) });
      pushToast("success", "Status tugas diperbarui.");
      setSelectedTask(null);
      await loadPagedTab("tasks");
    } catch (err: any) {
      const message = err.message || "Gagal memperbarui status tugas.";
      setError(message);
      pushToast("error", message);
    } finally {
      setSubmitting(false);
    }
  }

  async function openTaskHistory(task: TaskRecord) {
    setSubmitting(true);
    setError("");
    try {
      const base = isAdmin ? "/api/admin/tasks" : "/api/pembimbing/tasks";
      const res = await api<{ history: TaskStatusHistoryRecord[] }>(`${base}/${task.id}/history`);
      setTaskHistory(res.history);
      setHistoryTaskTitle(task.title);
    } catch (err: any) {
      const message = err.message || "Gagal memuat riwayat tugas.";
      setError(message);
      pushToast("error", message);
    } finally {
      setSubmitting(false);
    }
  }

  function openUserEditor(item?: AdminUser) {
    if (item) {
      setEditingUserId(item.id);
      setUserForm({
        nama: item.nama,
        email: item.email,
        peran: item.peran,
        sekolah: item.sekolah ?? "",
        perusahaan: item.perusahaan ?? "",
        password: "",
      });
    } else {
      setEditingUserId(null);
      setUserForm(emptyUserForm);
    }
    setUserEditorOpen(true);
  }

  function openOfficeEditor(item?: OfficeRecord) {
    if (item) {
      setEditingOfficeId(item.id);
      setOfficeForm({
        nama: item.nama,
        alamat: item.alamat ?? "",
        latitude: String(item.latitude),
        longitude: String(item.longitude),
        radiusMeter: String(item.radiusMeter),
      });
    } else {
      setEditingOfficeId(null);
      setOfficeForm(emptyOfficeForm);
    }
    setOfficeEditorOpen(true);
  }

  function openInternshipEditor(item?: AdminInternship) {
    if (item) {
      setEditingInternshipId(item.id);
      setInternshipForm({
        siswaId: String(item.siswaId),
        pembimbingId: String(item.pembimbingId),
        officeId: item.officeId ? String(item.officeId) : "",
        perusahaan: item.perusahaan,
        posisi: item.posisi ?? "",
        tanggalMulai: item.tanggalMulai,
        tanggalSelesai: item.tanggalSelesai,
        targetJam: String(item.targetJam),
      });
    } else {
      setEditingInternshipId(null);
      setInternshipForm(emptyInternshipForm);
    }
    setInternshipEditorOpen(true);
  }

  function openTaskEditor(item?: TaskRecord) {
    if (item) {
      setEditingTaskId(item.id);
      setTaskForm({
        siswaId: String(item.siswaId),
        title: item.title,
        description: item.description ?? "",
        priority: item.priority,
        status: item.status,
        dueDate: item.dueDate ?? "",
      });
    } else {
      setEditingTaskId(null);
      setTaskForm({
        ...emptyTaskForm,
        siswaId: selectedStudentId ? String(selectedStudentId) : "",
      });
    }
    setTaskEditorOpen(true);
  }

  const siswaOptions = users.filter((item) => item.peran === "siswa");
  const pembimbingOptions = users.filter((item) => item.peran === "pembimbing" || item.peran === "admin");
  const selectedStudent = mentorStudents.find((item) => item.siswaId === selectedStudentId) ?? null;
  const taskStudentOptions = isAdmin
    ? siswaOptions.map((item) => ({ id: item.id, nama: item.nama }))
    : mentorStudents.map((item) => ({ id: item.siswaId, nama: item.nama }));

  return (
    <section className="tab-content active backoffice">
      <div className="backoffice-head">
        <div>
          <p className="section-title" style={{ marginBottom: 6 }}>
            {isAdmin ? "Admin Dashboard" : "Panel Pembimbing"}
          </p>
          <h2 className="backoffice-title">
            {isAdmin ? "Management data internship" : "Review aktivitas siswa bimbingan"}
          </h2>
        </div>
        <button className="btn btn-outline" onClick={() => void loadData()} disabled={loading || submitting}>
          Muat Ulang
        </button>
      </div>

      <nav className="tabs admin-tabs" role="tablist">
        {(isAdmin ? ADMIN_TABS : MENTOR_TABS).map((item) => (
          <button
            key={item.id}
            className={`tab-btn ${tab === item.id ? "active" : ""}`}
            onClick={() => {
              setTab(item.id);
              setSearch("");
            }}
          >
            {item.label}
          </button>
        ))}
      </nav>

      <div className="backoffice-body">
        {error && <div className="panel-error">{error}</div>}
        {loading && <div className="panel-loading">Memuat dashboard...</div>}

        {!loading && isAdmin && tab === "overview" && overview && (
          <>
            <div className="admin-metrics">
              {metric("Total user", overview.summary.totalUsers)}
              {metric("Siswa aktif", overview.summary.totalSiswa)}
              {metric("Pembimbing", overview.summary.totalPembimbing)}
              {metric("Office", overview.summary.totalOffices)}
              {metric("Presensi", overview.summary.totalAttendance)}
              {metric("Logbook pending", overview.summary.pendingLogbooks, "warn")}
            </div>
            <div className="admin-overview-grid">
              <div className="data-panel">
                <div className="panel-header"><h3>User terbaru</h3></div>
                <div className="mini-list">
                  {overview.users.slice(0, 5).map((item) => (
                    <div key={item.id} className="mini-row">
                      <div><strong>{item.nama}</strong><span>{item.email}</span></div>
                      <span className={`status-pill ${item.peran}`}>{item.peran}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="data-panel">
                <div className="panel-header"><h3>Logbook perlu review</h3></div>
                <div className="mini-list">
                  {overview.logbooks.filter((item) => item.status === "pending").slice(0, 5).map((item) => (
                    <div key={item.id} className="mini-row">
                      <div><strong>{item.siswaNama}</strong><span>{item.kegiatan.slice(0, 64)}</span></div>
                      <button className="btn btn-outline btn-compact" onClick={() => setTab("logbook")}>Buka</button>
                    </div>
                  ))}
                  {overview.summary.pendingLogbooks === 0 && <div className="empty-inline">Tidak ada logbook pending.</div>}
                </div>
              </div>
            </div>
          </>
        )}

        {!loading && !isAdmin && tab === "students" && (
          <div className="data-panel">
            <div className="panel-header">
              <h3>Siswa Bimbingan</h3>
              <input className="panel-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari nama atau email..." />
            </div>
            <div className="student-grid">
              {filteredMentorStudents.map((item) => (
                <button
                  key={item.siswaId}
                  className={`student-card ${selectedStudentId === item.siswaId ? "active" : ""}`}
                  onClick={() => {
                    setSelectedStudentId(item.siswaId);
                    setTab("logbook");
                    setSearch("");
                  }}
                >
                  <div className="student-card__top">
                    <div>
                      <strong>{item.nama}</strong>
                      <span>{item.email}</span>
                    </div>
                    <span className={`status-pill ${item.pendingLogbooks > 0 ? "pending" : "approved"}`}>
                      {item.pendingLogbooks} pending
                    </span>
                  </div>
                  <div className="student-card__meta">
                    <span>{item.sekolah || item.perusahaan || "Siswa magang"}</span>
                    <span>
                      {item.latestAttendanceAt
                        ? `Presensi ${item.latestAttendanceValid ? "valid" : "perlu tinjau"}`
                        : "Belum ada presensi"}
                    </span>
                  </div>
                </button>
              ))}
              {filteredMentorStudents.length === 0 && <div className="empty-inline">Belum ada siswa bimbingan yang cocok.</div>}
            </div>
          </div>
        )}

        {!loading && isAdmin && tab === "users" && (
          <div className="data-panel">
            <div className="panel-header">
              <h3>Users</h3>
              <div className="panel-actions">
                <input className="panel-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari nama, email, role..." />
                <button className="btn btn-accent" onClick={() => openUserEditor()}>+ User</button>
              </div>
            </div>
            {userEditorOpen && (
              <div className="editor-card">
                <div className="editor-grid">
                  <label><span>Nama</span><input value={userForm.nama} onChange={(e) => setUserForm({ ...userForm, nama: e.target.value })} /></label>
                  <label><span>Email</span><input value={userForm.email} onChange={(e) => setUserForm({ ...userForm, email: e.target.value })} /></label>
                  <label><span>Role</span><select value={userForm.peran} onChange={(e) => setUserForm({ ...userForm, peran: e.target.value })}><option value="siswa">siswa</option><option value="pembimbing">pembimbing</option><option value="admin">admin</option></select></label>
                  <label><span>Sekolah</span><input value={userForm.sekolah} onChange={(e) => setUserForm({ ...userForm, sekolah: e.target.value })} /></label>
                  <label><span>Perusahaan</span><input value={userForm.perusahaan} onChange={(e) => setUserForm({ ...userForm, perusahaan: e.target.value })} /></label>
                  <label><span>{editingUserId ? "Password baru" : "Password"}</span><input type="password" value={userForm.password} onChange={(e) => setUserForm({ ...userForm, password: e.target.value })} /></label>
                </div>
                <div className="editor-actions">
                  <button className="btn btn-outline" onClick={resetUserEditor}>Batal</button>
                  <button className="btn btn-accent" onClick={() => void saveUser()} disabled={submitting}>Simpan</button>
                </div>
              </div>
            )}
            <div className="desktop-only table-wrap">
              <table className="data-table">
                <thead><tr><th>Nama</th><th>Role</th><th>Institusi</th><th>Dibuat</th><th /></tr></thead>
                <tbody>
                  {filteredUsers.map((item) => (
                    <tr key={item.id}>
                      <td><strong>{item.nama}</strong><span>{item.email}</span></td>
                      <td><span className={`status-pill ${item.peran}`}>{item.peran}</span></td>
                      <td>{item.sekolah || item.perusahaan || "-"}</td>
                      <td>{formatDateTime(item.createdAt)}</td>
                      <td className="row-actions">
                        <button className="btn-link" onClick={() => openUserEditor(item)}>Edit</button>
                        <button className="btn-link danger" onClick={() => openDeleteDialog(`/api/admin/users/${item.id}`, `user ${item.nama}`, true)}>Hapus</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mobile-only card-list">
              {filteredUsers.map((item) => (
                <div key={item.id} className="record-card">
                  <div className="record-card__top"><div><strong>{item.nama}</strong><span>{item.email}</span></div><span className={`status-pill ${item.peran}`}>{item.peran}</span></div>
                  <div className="record-card__meta">
                    <span>{item.sekolah || item.perusahaan || "-"}</span>
                    <span>Dibuat {formatDateTime(item.createdAt)}</span>
                  </div>
                  <div className="record-card__actions">
                    <button className="btn-link" onClick={() => openUserEditor(item)}>Edit</button>
                    <button className="btn-link danger" onClick={() => openDeleteDialog(`/api/admin/users/${item.id}`, `user ${item.nama}`, true)}>Hapus</button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {!loading && isAdmin && tab === "offices" && (
          <div className="data-panel">
            <div className="panel-header">
              <h3>Offices</h3>
              <div className="panel-actions">
                <input className="panel-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari office atau alamat..." />
                <button className="btn btn-accent" onClick={() => openOfficeEditor()}>+ Office</button>
              </div>
            </div>
            {officeEditorOpen && (
              <div className="editor-card">
                <div className="editor-grid">
                  <label><span>Nama</span><input value={officeForm.nama} onChange={(e) => setOfficeForm({ ...officeForm, nama: e.target.value })} /></label>
                  <label><span>Alamat</span><input value={officeForm.alamat} onChange={(e) => setOfficeForm({ ...officeForm, alamat: e.target.value })} /></label>
                  <label><span>Latitude</span><input value={officeForm.latitude} onChange={(e) => setOfficeForm({ ...officeForm, latitude: e.target.value })} /></label>
                  <label><span>Longitude</span><input value={officeForm.longitude} onChange={(e) => setOfficeForm({ ...officeForm, longitude: e.target.value })} /></label>
                  <label><span>Radius (m)</span><input value={officeForm.radiusMeter} onChange={(e) => setOfficeForm({ ...officeForm, radiusMeter: e.target.value })} /></label>
                </div>
                <div className="editor-actions">
                  <button className="btn btn-outline" onClick={resetOfficeEditor}>Batal</button>
                  <button className="btn btn-accent" onClick={() => void saveOffice()} disabled={submitting}>Simpan</button>
                </div>
              </div>
            )}
            <div className="desktop-only table-wrap">
              <table className="data-table">
                <thead><tr><th>Office</th><th>Koordinat</th><th>Radius</th><th /></tr></thead>
                <tbody>
                  {filteredOffices.map((item) => (
                    <tr key={item.id}>
                      <td><strong>{item.nama}</strong><span>{item.alamat || "-"}</span></td>
                      <td>{item.latitude}, {item.longitude}</td>
                      <td>{item.radiusMeter} m</td>
                      <td className="row-actions">
                        <button className="btn-link" onClick={() => openOfficeEditor(item)}>Edit</button>
                        <button className="btn-link danger" onClick={() => openDeleteDialog(`/api/admin/offices/${item.id}`, `office ${item.nama}`)}>Hapus</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mobile-only card-list">
              {filteredOffices.map((item) => (
                <div key={item.id} className="record-card">
                  <div className="record-card__top"><div><strong>{item.nama}</strong><span>{item.alamat || "-"}</span></div><span className="status-pill approved">{item.radiusMeter} m</span></div>
                  <div className="record-card__meta"><span>{item.latitude}, {item.longitude}</span></div>
                  <div className="record-card__actions">
                    <button className="btn-link" onClick={() => openOfficeEditor(item)}>Edit</button>
                    <button className="btn-link danger" onClick={() => openDeleteDialog(`/api/admin/offices/${item.id}`, `office ${item.nama}`)}>Hapus</button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {!loading && isAdmin && tab === "internships" && (
          <div className="data-panel">
            <div className="panel-header">
              <h3>Program Magang</h3>
              <div className="panel-actions">
                <input className="panel-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari siswa, pembimbing, perusahaan..." />
                <button className="btn btn-accent" onClick={() => openInternshipEditor()}>+ Program</button>
              </div>
            </div>
            {internshipEditorOpen && (
              <div className="editor-card">
                <div className="editor-grid">
                  <label><span>Siswa</span><select value={internshipForm.siswaId} onChange={(e) => setInternshipForm({ ...internshipForm, siswaId: e.target.value })}><option value="">Pilih siswa</option>{siswaOptions.map((item) => <option key={item.id} value={item.id}>{item.nama}</option>)}</select></label>
                  <label><span>Pembimbing</span><select value={internshipForm.pembimbingId} onChange={(e) => setInternshipForm({ ...internshipForm, pembimbingId: e.target.value })}><option value="">Pilih pembimbing</option>{pembimbingOptions.map((item) => <option key={item.id} value={item.id}>{item.nama}</option>)}</select></label>
                  <label><span>Office</span><select value={internshipForm.officeId} onChange={(e) => setInternshipForm({ ...internshipForm, officeId: e.target.value })}><option value="">Tanpa office</option>{offices.map((item) => <option key={item.id} value={item.id}>{item.nama}</option>)}</select></label>
                  <label><span>Perusahaan</span><input value={internshipForm.perusahaan} onChange={(e) => setInternshipForm({ ...internshipForm, perusahaan: e.target.value })} /></label>
                  <label><span>Posisi</span><input value={internshipForm.posisi} onChange={(e) => setInternshipForm({ ...internshipForm, posisi: e.target.value })} /></label>
                  <label><span>Target Jam</span><input value={internshipForm.targetJam} onChange={(e) => setInternshipForm({ ...internshipForm, targetJam: e.target.value })} /></label>
                  <label><span>Tanggal Mulai</span><input type="date" value={internshipForm.tanggalMulai} onChange={(e) => setInternshipForm({ ...internshipForm, tanggalMulai: e.target.value })} /></label>
                  <label><span>Tanggal Selesai</span><input type="date" value={internshipForm.tanggalSelesai} onChange={(e) => setInternshipForm({ ...internshipForm, tanggalSelesai: e.target.value })} /></label>
                </div>
                <div className="editor-actions">
                  <button className="btn btn-outline" onClick={resetInternshipEditor}>Batal</button>
                  <button className="btn btn-accent" onClick={() => void saveInternship()} disabled={submitting}>Simpan</button>
                </div>
              </div>
            )}
            <div className="desktop-only table-wrap">
              <table className="data-table">
                <thead><tr><th>Siswa</th><th>Pembimbing</th><th>Periode</th><th>Target</th><th /></tr></thead>
                <tbody>
                  {filteredInternships.map((item) => (
                    <tr key={item.id}>
                      <td><strong>{item.siswaNama}</strong><span>{item.perusahaan} {item.posisi ? `• ${item.posisi}` : ""}</span></td>
                      <td>{item.pembimbingNama}<span>{item.officeNama || "Tanpa office"}</span></td>
                      <td>{formatDate(item.tanggalMulai)} - {formatDate(item.tanggalSelesai)}</td>
                      <td>{item.targetJam} jam</td>
                      <td className="row-actions">
                        <button className="btn-link" onClick={() => openInternshipEditor(item)}>Edit</button>
                        <button className="btn-link danger" onClick={() => openDeleteDialog(`/api/admin/internships/${item.id}`, `program magang ${item.siswaNama}`)}>Hapus</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mobile-only card-list">
              {filteredInternships.map((item) => (
                <div key={item.id} className="record-card">
                  <div className="record-card__top"><div><strong>{item.siswaNama}</strong><span>{item.perusahaan} {item.posisi ? `• ${item.posisi}` : ""}</span></div><span className="status-pill approved">{item.targetJam} jam</span></div>
                  <div className="record-card__meta"><span>{item.pembimbingNama} • {item.officeNama || "Tanpa office"}</span><span>{formatDate(item.tanggalMulai)} - {formatDate(item.tanggalSelesai)}</span></div>
                  <div className="record-card__actions">
                    <button className="btn-link" onClick={() => openInternshipEditor(item)}>Edit</button>
                    <button className="btn-link danger" onClick={() => openDeleteDialog(`/api/admin/internships/${item.id}`, `program magang ${item.siswaNama}`)}>Hapus</button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {!loading && tab === "attendance" && (
          <div className="data-panel">
            <div className="panel-header">
              <div>
                <h3>{isAdmin ? "Presensi Semua Siswa" : "Presensi Siswa Bimbingan"}</h3>
                {!isAdmin && selectedStudent && <span className="panel-subtitle">Filter siswa: {selectedStudent.nama}</span>}
              </div>
              <input className="panel-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari nama, email, tipe..." />
            </div>
            <div className="desktop-only table-wrap">
              <table className="data-table">
                <thead><tr><th>Siswa</th><th>Waktu</th><th>Status</th><th>Jarak</th>{isAdmin && <th />}</tr></thead>
                <tbody>
                  {scopedAttendance.map((item) => (
                    <tr key={item.id} className="click-row" onClick={() => setSelectedAttendance(item)}>
                      <td><strong>{item.siswaNama}</strong><span>{item.siswaEmail}</span></td>
                      <td>{item.tipe} • {formatDateTime(item.waktu)}</td>
                      <td><span className={`status-pill ${item.statusValid ? "approved" : "rejected"}`}>{item.statusValid ? "Valid" : "Tidak valid"}</span></td>
                      <td>{item.jarakMeter} m</td>
                      {isAdmin && <td className="row-actions"><button className="btn-link danger" onClick={(event) => { event.stopPropagation(); openDeleteDialog(`/api/admin/attendance/${item.id}`, `presensi ${item.siswaNama}`); }}>Hapus</button></td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mobile-only card-list">
              {scopedAttendance.map((item) => (
                <div key={item.id} className="record-card record-button" onClick={() => setSelectedAttendance(item)} role="button" tabIndex={0}>
                  <div className="record-card__top"><div><strong>{item.siswaNama}</strong><span>{item.siswaEmail}</span></div><span className={`status-pill ${item.statusValid ? "approved" : "rejected"}`}>{item.statusValid ? "Valid" : "Review"}</span></div>
                  <div className="record-card__meta"><span>{item.tipe} • {formatDateTime(item.waktu)}</span><span>{item.jarakMeter} m</span></div>
                  {isAdmin && <div className="record-card__actions"><button className="btn-link danger" onClick={(event) => { event.stopPropagation(); openDeleteDialog(`/api/admin/attendance/${item.id}`, `presensi ${item.siswaNama}`); }}>Hapus</button></div>}
                </div>
              ))}
            </div>
            <Pagination {...pageMeta.attendance} disabled={submitting} onPageChange={(nextPage) => setPages((items) => ({ ...items, attendance: nextPage }))} />
          </div>
        )}

        {!loading && tab === "logbook" && (
          <div className="data-panel">
            <div className="panel-header">
              <div>
                <h3>{isAdmin ? "Logbook Siswa" : "Logbook Siswa Bimbingan"}</h3>
                {!isAdmin && selectedStudent && <span className="panel-subtitle">Filter siswa: {selectedStudent.nama}</span>}
              </div>
              <input className="panel-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari siswa, status, kegiatan..." />
            </div>
            <div className="desktop-only table-wrap">
              <table className="data-table">
                <thead><tr><th>Siswa</th><th>Tanggal</th><th>Kegiatan</th><th>Status</th><th /></tr></thead>
                <tbody>
                  {scopedLogbooks.map((item) => (
                    <tr key={item.id} className="click-row" onClick={() => setSelectedLogbook(item)}>
                      <td><strong>{item.siswaNama}</strong><span>{item.siswaEmail}</span></td>
                      <td>{formatDate(item.tanggal)}<span>{item.jamMulai || "-"}{item.jamSelesai ? ` - ${item.jamSelesai}` : ""}</span></td>
                      <td>{item.kegiatan}<span>{item.catatanRevisi || item.output || "-"}</span></td>
                      <td><span className={`status-pill ${item.status}`}>{statusLabel(item.status)}</span></td>
                      <td className="row-actions">
                        <button className="btn-link" onClick={(event) => { event.stopPropagation(); setSelectedLogbook(item); }}>Detail</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mobile-only card-list">
              {scopedLogbooks.map((item) => (
                <div key={item.id} className="record-card record-button" onClick={() => setSelectedLogbook(item)} role="button" tabIndex={0}>
                  <div className="record-card__top"><div><strong>{item.siswaNama}</strong><span>{formatDate(item.tanggal)} • {item.jamMulai || "-"}{item.jamSelesai ? ` - ${item.jamSelesai}` : ""}</span></div><span className={`status-pill ${item.status}`}>{statusLabel(item.status)}</span></div>
                  <div className="record-card__meta"><span>{item.kegiatan}</span><span>{item.catatanRevisi || item.output || "-"}</span></div>
                  <div className="record-card__actions">
                    <span className="btn-link">Detail</span>
                  </div>
                </div>
              ))}
            </div>
            <Pagination {...pageMeta.logbook} disabled={submitting} onPageChange={(nextPage) => setPages((items) => ({ ...items, logbook: nextPage }))} />
          </div>
        )}

        {!loading && tab === "tasks" && (
          <div className="data-panel">
            <div className="panel-header">
              <div>
                <h3>{isAdmin ? "Tugas Semua Siswa" : "Tugas Siswa Bimbingan"}</h3>
                {!isAdmin && selectedStudent && <span className="panel-subtitle">Filter siswa: {selectedStudent.nama}</span>}
              </div>
              <div className="panel-actions">
                <input className="panel-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari siswa, status, tugas..." />
                <button className="btn btn-accent" onClick={() => openTaskEditor()}>+ Tugas</button>
              </div>
            </div>

            {taskEditorOpen && (
              <div className="editor-card">
                <div className="editor-grid">
                  <label><span>Siswa</span><select value={taskForm.siswaId} onChange={(e) => setTaskForm({ ...taskForm, siswaId: e.target.value })}><option value="">Pilih siswa</option>{taskStudentOptions.map((item) => <option key={item.id} value={item.id}>{item.nama}</option>)}</select></label>
                  <label><span>Judul</span><input value={taskForm.title} onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })} /></label>
                  <label><span>Deadline</span><input type="date" value={taskForm.dueDate} onChange={(e) => setTaskForm({ ...taskForm, dueDate: e.target.value })} /></label>
                  <label><span>Prioritas</span><select value={taskForm.priority} onChange={(e) => setTaskForm({ ...taskForm, priority: e.target.value as TaskPriority })}>{TASK_PRIORITIES.map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
                  <label><span>Status</span><select value={taskForm.status} onChange={(e) => setTaskForm({ ...taskForm, status: e.target.value as TaskStatus })}>{TASK_STATUSES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
                  <label className="editor-span-2"><span>Deskripsi</span><input value={taskForm.description} onChange={(e) => setTaskForm({ ...taskForm, description: e.target.value })} /></label>
                </div>
                <div className="editor-actions">
                  <button className="btn btn-outline" onClick={resetTaskEditor}>Batal</button>
                  <button className="btn btn-accent" onClick={() => void saveTask()} disabled={submitting}>Simpan</button>
                </div>
              </div>
            )}

            <div className="desktop-only table-wrap">
              <table className="data-table">
                <thead><tr><th>Siswa</th><th>Tugas</th><th>Deadline</th><th>Status</th><th /></tr></thead>
                <tbody>
                  {scopedTasks.map((item) => (
                    <tr key={item.id} className="click-row" onClick={() => setSelectedTask(item)}>
                      <td><strong>{item.siswaNama}</strong><span>{item.siswaEmail}</span></td>
                      <td><strong>{item.title}</strong><span>{item.description || "-"}</span><span>Dibuat oleh {item.creatorNama}</span></td>
                      <td>{item.dueDate ? formatDate(item.dueDate) : "Tanpa deadline"}<span><span className={`status-pill ${item.priority}`}>{item.priority}</span></span></td>
                      <td>
                        <select className="table-select" value={item.status} onClick={(event) => event.stopPropagation()} onChange={(e) => void updateTaskStatus(item.id, e.target.value as TaskStatus)} disabled={submitting}>
                          {TASK_STATUSES.map((status) => <option key={status.id} value={status.id}>{status.label}</option>)}
                        </select>
                      </td>
                      <td className="row-actions">
                        <button className="btn-link" onClick={(event) => { event.stopPropagation(); setSelectedTask(item); }}>Detail</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {scopedTasks.length === 0 && <div className="empty-inline">Belum ada tugas yang cocok.</div>}
            </div>

            <div className="mobile-only card-list">
              {scopedTasks.map((item) => (
                <div key={item.id} className="record-card record-button" onClick={() => setSelectedTask(item)} role="button" tabIndex={0}>
                  <div className="record-card__top"><div><strong>{item.title}</strong><span>{item.siswaNama}</span></div><span className={`status-pill ${item.priority}`}>{item.priority}</span></div>
                  <div className="record-card__meta">
                    <span>{item.description || "-"}</span>
                    <span>{item.dueDate ? formatDate(item.dueDate) : "Tanpa deadline"} • {item.creatorNama}</span>
                  </div>
                  <select className="table-select" value={item.status} onClick={(event) => event.stopPropagation()} onChange={(e) => void updateTaskStatus(item.id, e.target.value as TaskStatus)} disabled={submitting}>
                    {TASK_STATUSES.map((status) => <option key={status.id} value={status.id}>{status.label}</option>)}
                  </select>
                  <div className="record-card__actions">
                    <span className="btn-link">Detail</span>
                  </div>
                </div>
              ))}
              {scopedTasks.length === 0 && <div className="empty-inline">Belum ada tugas yang cocok.</div>}
            </div>
            <Pagination {...pageMeta.tasks} disabled={submitting} onPageChange={(nextPage) => setPages((items) => ({ ...items, tasks: nextPage }))} />
          </div>
        )}
      </div>

      {selectedAttendance && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <p className="section-title" style={{ marginBottom: 8 }}>Detail Presensi</p>
            <h3 className="modal-title">{selectedAttendance.siswaNama}</h3>
            <div className="detail-list">
              <div><strong>Tipe</strong><span>{selectedAttendance.tipe}</span></div>
              <div><strong>Waktu</strong><span>{formatDateTime(selectedAttendance.waktu)}</span></div>
              <div><strong>Status</strong><span>{selectedAttendance.statusValid ? "Valid" : "Tidak valid"}</span></div>
              <div><strong>Jarak</strong><span>{selectedAttendance.jarakMeter} m</span></div>
              <div><strong>Koordinat</strong><span>{selectedAttendance.latitude}, {selectedAttendance.longitude}</span></div>
            </div>
            <div className="modal-actions">
              {isAdmin && <button className="btn btn-danger" onClick={() => { openDeleteDialog(`/api/admin/attendance/${selectedAttendance.id}`, `presensi ${selectedAttendance.siswaNama}`); setSelectedAttendance(null); }}>Hapus</button>}
              <button className="btn btn-accent" onClick={() => setSelectedAttendance(null)}>Tutup</button>
            </div>
          </div>
        </div>
      )}

      {selectedLogbook && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card modal-card-wide">
            <p className="section-title" style={{ marginBottom: 8 }}>Detail Logbook</p>
            <h3 className="modal-title">{selectedLogbook.siswaNama}</h3>
            <div className="detail-list">
              <div><strong>Tanggal</strong><span>{formatDate(selectedLogbook.tanggal)}</span></div>
              <div><strong>Jam</strong><span>{selectedLogbook.jamMulai || "-"}{selectedLogbook.jamSelesai ? ` - ${selectedLogbook.jamSelesai}` : ""}</span></div>
              <div><strong>Kegiatan</strong><span>{selectedLogbook.kegiatan}</span></div>
              <div><strong>Kendala</strong><span>{selectedLogbook.kendala || "-"}</span></div>
              <div><strong>Solusi</strong><span>{selectedLogbook.solusi || "-"}</span></div>
              <div><strong>Output</strong><span>{selectedLogbook.output || "-"}</span></div>
              <div><strong>Status</strong><span>{statusLabel(selectedLogbook.status)}</span></div>
              <div><strong>Catatan review</strong><span>{selectedLogbook.catatanRevisi || "-"}</span></div>
            </div>
            <div className="modal-actions">
              <button className="btn btn-outline" onClick={() => setSelectedLogbook(null)} disabled={submitting}>Tutup</button>
              <button className="btn btn-accent" onClick={() => void reviewLogbook(selectedLogbook.id, "approved", selectedLogbook.catatanRevisi)} disabled={submitting}>Approve</button>
              <button className="btn btn-accent" onClick={() => { const note = window.prompt("Catatan revisi / alasan penolakan", selectedLogbook.catatanRevisi || ""); void reviewLogbook(selectedLogbook.id, "rejected", note); }} disabled={submitting}>Reject</button>
              {isAdmin && <button className="btn btn-danger" onClick={() => { openDeleteDialog(`/api/admin/logbook/${selectedLogbook.id}`, `logbook ${selectedLogbook.siswaNama}`); setSelectedLogbook(null); }} disabled={submitting}>Hapus</button>}
            </div>
          </div>
        </div>
      )}

      {selectedTask && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card modal-card-wide">
            <p className="section-title" style={{ marginBottom: 8 }}>Detail Tugas</p>
            <h3 className="modal-title">{selectedTask.title}</h3>
            <div className="detail-list">
              <div><strong>Siswa</strong><span>{selectedTask.siswaNama}</span></div>
              <div><strong>Status</strong><span>{TASK_STATUSES.find((item) => item.id === selectedTask.status)?.label}</span></div>
              <div><strong>Prioritas</strong><span>{selectedTask.priority}</span></div>
              <div><strong>Deadline</strong><span>{selectedTask.dueDate ? formatDate(selectedTask.dueDate) : "Tanpa deadline"}</span></div>
              <div><strong>Pembuat</strong><span>{selectedTask.creatorNama}</span></div>
              <div><strong>Deskripsi</strong><span>{selectedTask.description || "-"}</span></div>
            </div>
            <label className="modal-field">
              <span>Status</span>
              <select className="table-select" value={selectedTask.status} onChange={(e) => void updateTaskStatus(selectedTask.id, e.target.value as TaskStatus)} disabled={submitting}>
                {TASK_STATUSES.map((status) => <option key={status.id} value={status.id}>{status.label}</option>)}
              </select>
            </label>
            <div className="modal-actions">
              <button className="btn btn-outline" onClick={() => setSelectedTask(null)} disabled={submitting}>Tutup</button>
              <button className="btn btn-outline" onClick={() => { openTaskEditor(selectedTask); setSelectedTask(null); }} disabled={submitting}>Edit</button>
              <button className="btn btn-accent" onClick={() => { void openTaskHistory(selectedTask); setSelectedTask(null); }} disabled={submitting}>Riwayat</button>
              <button className="btn btn-danger" onClick={() => { openDeleteDialog(`${isAdmin ? "/api/admin/tasks" : "/api/pembimbing/tasks"}/${selectedTask.id}`, `tugas ${selectedTask.title}`); setSelectedTask(null); }} disabled={submitting}>Hapus</button>
            </div>
          </div>
        </div>
      )}

      {historyTaskTitle && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <p className="section-title" style={{ marginBottom: 8 }}>Riwayat Status</p>
            <h3 className="modal-title">{historyTaskTitle}</h3>
            <div className="history-list">
              {taskHistory.map((item) => (
                <div key={item.id} className="history-row">
                  <strong>{TASK_STATUSES.find((status) => status.id === item.toStatus)?.label ?? item.toStatus}</strong>
                  <span>{item.fromStatus ? `Dari ${item.fromStatus}` : "Status awal"} • {item.actorNama} • {formatDateTime(item.createdAt)}</span>
                </div>
              ))}
              {taskHistory.length === 0 && <div className="empty-inline">Belum ada riwayat.</div>}
            </div>
            <div className="modal-actions">
              <button className="btn btn-accent" onClick={() => { setHistoryTaskTitle(""); setTaskHistory([]); }}>Tutup</button>
            </div>
          </div>
        </div>
      )}

      {deleteDialog && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <p className="section-title" style={{ marginBottom: 8 }}>
              {deleteDialog.stage === "force" ? "Force Delete" : "Konfirmasi Hapus"}
            </p>
            <h3 className="modal-title">{deleteDialog.label}</h3>
            <p className="modal-copy">{deleteDialog.message}</p>
            <div className="modal-actions">
              <button className="btn btn-outline" onClick={() => setDeleteDialog(null)} disabled={submitting}>Batal</button>
              {deleteDialog.stage === "force"
                ? <button className="btn btn-danger" onClick={() => void confirmDelete(true)} disabled={submitting}>Force Delete</button>
                : <button className="btn btn-accent" onClick={() => void confirmDelete(false)} disabled={submitting}>Hapus</button>}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
