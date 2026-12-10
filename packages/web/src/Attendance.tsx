import { useEffect, useState } from "react";
import { api } from "./api";
import type { AttendancePageData, AttendanceType, StudentAttendanceRecord } from "@logbook/shared";
import { useToast } from "./toast";
import { Pagination } from "./Pagination";
import { ConfirmDialog } from "./ConfirmDialog";

type StatusTone = "idle" | "loading" | "success" | "error";

function formatDateTime(timestamp: number) {
  return new Date(timestamp).toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function Attendance() {
  const { pushToast } = useToast();
  const [time, setTime] = useState(new Date());
  const [data, setData] = useState<AttendancePageData | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState<AttendanceType | null>(null);
  const [statusTone, setStatusTone] = useState<StatusTone>("idle");
  const [statusText, setStatusText] = useState('Tekan "Absen Masuk" untuk mendeteksi lokasi kamu.');
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  const [selectedAttendance, setSelectedAttendance] = useState<StudentAttendanceRecord | null>(null);
  const [pendingType, setPendingType] = useState<AttendanceType | null>(null);

  useEffect(() => {
    const t = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  async function load() {
    setLoading(true);
    setError("");
    try {
      const res = await api<AttendancePageData>(`/api/attendance?page=${page}&pageSize=10`);
      setData(res);
    } catch (err: any) {
      setError(err.message || "Gagal memuat data presensi.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, [page]);

  async function submitAttendance(tipe: AttendanceType, coords: GeolocationCoordinates) {
    const res = await api<{ record: StudentAttendanceRecord }>("/api/attendance", {
      method: "POST",
      body: JSON.stringify({
        tipe,
        latitude: coords.latitude,
        longitude: coords.longitude,
      }),
    });

    const validity = res.record.statusValid
      ? `Dalam radius kantor (${res.record.jarakMeter} m), presensi valid.`
      : `Di luar radius kantor (${res.record.jarakMeter} m), presensi tetap tercatat dan perlu ditinjau.`;
    setStatusTone("success");
    setStatusText(validity);
    pushToast("success", `Presensi ${tipe} berhasil dicatat.`);
  }

  async function handleAttendance(tipe: AttendanceType) {
    if (!navigator.geolocation) {
      setStatusTone("error");
      setStatusText("Browser ini tidak mendukung geolocation.");
      return;
    }

    setSubmitting(tipe);
    setStatusTone("loading");
    setStatusText("Mendeteksi lokasi kamu...");
    setError("");

    await new Promise<void>((resolve) => {
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          try {
            await submitAttendance(tipe, position.coords);
            await load();
          } catch (err: any) {
            setStatusTone("error");
            setStatusText(err.message || "Gagal menyimpan presensi.");
            pushToast("error", err.message || "Gagal menyimpan presensi.");
          } finally {
            setSubmitting(null);
            resolve();
          }
        },
        (geoError) => {
          setStatusTone("error");
          const message = geoError.code === geoError.TIMEOUT
            ? "Lokasi belum didapat. Coba lagi di area dengan sinyal lebih baik."
            : "Tidak dapat mengakses lokasi. Pastikan izin lokasi diaktifkan di browser.";
          setStatusText(message);
          pushToast("error", message);
          setSubmitting(null);
          resolve();
        },
        {
          enableHighAccuracy: false,
          timeout: 8000,
          maximumAge: 60000,
        },
      );
    });
  }

  const days = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
  const months = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

  const hasMasuk = data?.today.hasMasuk ?? false;
  const hasKeluar = data?.today.hasKeluar ?? false;

  return (
    <section className="tab-content active">
      <div className="clock">
        <div className="time mono">{time.toLocaleTimeString("id-ID")}</div>
        <div className="date">{days[time.getDay()]}, {time.getDate()} {months[time.getMonth()]} {time.getFullYear()}</div>
      </div>

      <div className={`geo-status ${statusTone}`}>
        <div className="pulse" aria-hidden="true" />
        <div>
          <strong>Status lokasi</strong>
          <p>{statusText}</p>
        </div>
      </div>

      {data?.office && (
        <div className="attendance-office">
          <strong>{data.office.nama}</strong>
          <span>{data.office.alamat || "Lokasi kantor aktif"}</span>
          <span>Radius valid {data.office.radiusMeter} m</span>
        </div>
      )}

      <div className="presensi-actions">
        <button className="btn btn-accent" onClick={() => setPendingType("masuk")} disabled={loading || submitting !== null || hasMasuk}>
          {submitting === "masuk" ? "Memproses..." : hasMasuk ? "Masuk Tercatat" : "Absen Masuk"}
        </button>
        <button className="btn btn-outline" onClick={() => setPendingType("keluar")} disabled={loading || submitting !== null || hasKeluar}>
          {submitting === "keluar" ? "Memproses..." : hasKeluar ? "Keluar Tercatat" : "Absen Keluar"}
        </button>
      </div>

      <ConfirmDialog
        open={pendingType !== null}
        title={pendingType === "keluar" ? "Catat presensi keluar?" : "Catat presensi masuk?"}
        description="Lokasi perangkat akan diperiksa sebelum presensi disimpan. Pastikan kamu berada di sekitar lokasi kantor."
        confirmLabel={pendingType === "keluar" ? "Ya, absen keluar" : "Ya, absen masuk"}
        onCancel={() => setPendingType(null)}
        onConfirm={() => {
          const tipe = pendingType;
          setPendingType(null);
          if (tipe) void handleAttendance(tipe);
        }}
      />

      {error && <div className="panel-error" style={{ marginBottom: 16 }}>{error}</div>}

      <p className="section-title" style={{ marginTop: 16 }}>Riwayat Hari Ini</p>
      <div className="today-log">
        {loading && <div className="empty-log">Memuat presensi...</div>}
        {!loading && data?.today.records.length === 0 && (
          <div className="empty-log">Belum ada presensi hari ini.</div>
        )}
        {!loading && data?.today.records.map((item) => (
          <button key={item.id} className="attendance-row row-button" onClick={() => setSelectedAttendance(item)}>
            <div>
              <strong>{item.tipe === "masuk" ? "Masuk" : "Keluar"}</strong>
              <span>{formatDateTime(item.waktu)}</span>
            </div>
            <span className={`status-pill ${item.statusValid ? "approved" : "rejected"}`}>
              {item.statusValid ? `${item.jarakMeter} m` : `Review ${item.jarakMeter} m`}
            </span>
          </button>
        ))}
      </div>

      <p className="section-title" style={{ marginTop: 18 }}>Riwayat Terbaru</p>
      <div className="today-log">
        {!loading && data?.recentAttendance.length === 0 && (
          <div className="empty-log">Belum ada riwayat presensi.</div>
        )}
        {!loading && data?.recentAttendance.map((item) => (
          <button key={item.id} className="attendance-row row-button" onClick={() => setSelectedAttendance(item)}>
            <div>
              <strong>{item.tipe === "masuk" ? "Masuk" : "Keluar"} • {item.officeNama}</strong>
              <span>{formatDateTime(item.waktu)}</span>
            </div>
            <span className={`status-pill ${item.statusValid ? "approved" : "rejected"}`}>
              {item.statusValid ? "Valid" : "Perlu tinjau"}
            </span>
          </button>
        ))}
      </div>
      {data && <Pagination page={data.page} total={data.total} totalPages={data.totalPages} disabled={loading} onPageChange={setPage} />}

      {selectedAttendance && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <p className="section-title" style={{ marginBottom: 8 }}>Detail Presensi</p>
            <h3 className="modal-title">{selectedAttendance.tipe === "masuk" ? "Masuk" : "Keluar"}</h3>
            <div className="detail-list">
              <div><strong>Waktu</strong><span>{formatDateTime(selectedAttendance.waktu)}</span></div>
              <div><strong>Office</strong><span>{selectedAttendance.officeNama}</span></div>
              <div><strong>Jarak</strong><span>{selectedAttendance.jarakMeter} m dari radius {selectedAttendance.officeRadiusMeter} m</span></div>
              <div><strong>Status</strong><span>{selectedAttendance.statusValid ? "Valid" : "Perlu tinjau"}</span></div>
              <div><strong>Koordinat</strong><span>{selectedAttendance.latitude}, {selectedAttendance.longitude}</span></div>
            </div>
            <div className="modal-actions">
              <button className="btn btn-accent" type="button" onClick={() => setSelectedAttendance(null)}>Tutup</button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
