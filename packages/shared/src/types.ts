export type Role = "siswa" | "pembimbing" | "admin";
export type EntryStatus = "pending" | "approved" | "rejected";
export type AttendanceType = "masuk" | "keluar";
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

export interface DashboardData {
  totalJam: number;
  targetJam: number;
  hariKe: number;
  totalHari: number;
  hariHadirBulanIni: number;
  recentEntries: LogbookEntry[];
}
