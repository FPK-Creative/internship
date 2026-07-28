export type Role = "siswa" | "pembimbing" | "admin";
export type EntryStatus = "pending" | "approved" | "rejected";
export type AttendanceType = "masuk" | "keluar";
export type TaskStatus = "backlog" | "progress" | "review" | "done" | "blocked";
export type TaskPriority = "rendah" | "sedang" | "tinggi";
export type NotificationKind = "task_assigned" | "task_status_changed" | "logbook_submitted" | "logbook_reviewed";
export const DEFAULT_OFFICE_RADIUS_M = 100;

export interface SafeUser {
  id: number;
  nama: string;
  email: string;
  peran: Role;
  sekolah: string | null;
  perusahaan: string | null;
}

export interface LogbookEntry {
  id: number;
  siswaId: number;
  tanggal: string;
  jamMulai: string | null;
  jamSelesai: string | null;
  kegiatan: string;
  kendala: string | null;
  solusi: string | null;
  output: string | null;
  status: EntryStatus;
  disetujuiOleh: number | null;
  disetujuiPada: number | null;
  catatanRevisi: string | null;
  createdAt: number;
  updatedAt: number;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface AuthResponse {
  user: SafeUser;
}

export interface ProfileUpdateInput {
  nama: string;
  email: string;
  currentPassword?: string;
  newPassword?: string;
}

export interface ProfileUpdateResponse {
  user: SafeUser;
}

export interface PaginationMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface DashboardData {
  totalJam: number;
  targetJam: number;
  hariKe: number;
  totalHari: number;
  hariHadirBulanIni: number;
  recentEntries: LogbookEntry[];
}

export interface OfficeRecord {
  id: number;
  nama: string;
  alamat: string | null;
  latitude: number;
  longitude: number;
  radiusMeter: number;
}

export interface InternshipRecord {
  id: number;
  siswaId: number;
  pembimbingId: number;
  officeId: number | null;
  perusahaan: string;
  posisi: string | null;
  tanggalMulai: string;
  tanggalSelesai: string;
  targetJam: number;
  createdAt: number;
}

export interface AttendanceRecord {
  id: number;
  siswaId: number;
  tipe: AttendanceType;
  waktu: number;
  latitude: number;
  longitude: number;
  jarakMeter: number;
  statusValid: boolean;
  createdAt: number;
}

export interface TaskRecord {
  id: number;
  siswaId: number;
  createdBy: number;
  title: string;
  description: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  dueDate: string | null;
  createdAt: number;
  updatedAt: number;
  siswaNama: string;
  siswaEmail: string;
  creatorNama: string;
}

export interface TaskStatusHistoryRecord {
  id: number;
  taskId: number;
  fromStatus: TaskStatus | null;
  toStatus: TaskStatus;
  actorId: number;
  actorNama: string;
  createdAt: number;
}

export interface NotificationRecord {
  id: number;
  userId: number;
  kind: NotificationKind;
  title: string;
  body: string;
  href: string | null;
  readAt: number | null;
  createdAt: number;
}

export interface NotificationsResponse extends PaginationMeta {
  notifications: NotificationRecord[];
  unreadCount: number;
}

export interface PushSubscriptionInput {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
}

export interface UpsertTaskInput {
  siswaId: number;
  title: string;
  description?: string | null;
  priority?: TaskPriority;
  status?: TaskStatus;
  dueDate?: string | null;
}

export interface TaskStatusUpdateInput {
  status: TaskStatus;
}

export interface AttendanceOfficeInfo {
  id: number;
  nama: string;
  alamat: string | null;
  radiusMeter: number;
  latitude: number;
  longitude: number;
}

export interface StudentAttendanceRecord extends AttendanceRecord {
  officeNama: string;
  officeRadiusMeter: number;
}

export interface AttendancePageData extends PaginationMeta {
  office: AttendanceOfficeInfo;
  today: {
    tanggal: string;
    hasMasuk: boolean;
    hasKeluar: boolean;
    records: StudentAttendanceRecord[];
  };
  recentAttendance: StudentAttendanceRecord[];
}

export interface AttendanceSubmitInput {
  tipe: AttendanceType;
  latitude: number;
  longitude: number;
}

export interface AdminUser extends SafeUser {
  createdAt: number;
}

export interface AdminOffice extends OfficeRecord {}

export interface AdminInternship extends InternshipRecord {
  siswaNama: string;
  pembimbingNama: string;
  officeNama: string | null;
}

export interface AdminAttendanceRecord extends AttendanceRecord {
  siswaNama: string;
  siswaEmail: string;
}

export interface AdminLogbookRecord extends LogbookEntry {
  siswaNama: string;
  siswaEmail: string;
  approverNama: string | null;
}

export interface MentorStudentSummary {
  siswaId: number;
  nama: string;
  email: string;
  sekolah: string | null;
  perusahaan: string | null;
  pendingLogbooks: number;
  latestAttendanceAt: number | null;
  latestAttendanceValid: boolean | null;
}

export interface UpsertUserInput {
  nama: string;
  email: string;
  peran: Role;
  sekolah?: string | null;
  perusahaan?: string | null;
  password?: string;
}

export interface UpsertOfficeInput {
  nama: string;
  alamat?: string | null;
  latitude: number;
  longitude: number;
  radiusMeter?: number;
}

export interface UpsertInternshipInput {
  siswaId: number;
  pembimbingId: number;
  officeId?: number | null;
  perusahaan: string;
  posisi?: string | null;
  tanggalMulai: string;
  tanggalSelesai: string;
  targetJam: number;
}

export interface LogbookReviewInput {
  status: EntryStatus;
  catatanRevisi?: string | null;
}

export interface AdminOverview {
  summary: {
    totalUsers: number;
    totalSiswa: number;
    totalPembimbing: number;
    totalAdmin: number;
    totalInternships: number;
    totalOffices: number;
    totalAttendance: number;
    totalLogbooks: number;
    pendingLogbooks: number;
  };
  users: AdminUser[];
  internships: AdminInternship[];
  offices: AdminOffice[];
  attendance: AdminAttendanceRecord[];
  logbooks: AdminLogbookRecord[];
}
