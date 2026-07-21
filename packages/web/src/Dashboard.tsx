import { useState, useEffect } from "react";
import { api } from "./api";
import type { DashboardData } from "@logbook/shared";

const R = 42, circumference = 2 * Math.PI * R;

export function Dashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api<DashboardData>("/api/dashboard").then(setData).catch(() => {}).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="tab-content active"><p style={{ color: "#9CA3AF", textAlign: "center", padding: 20 }}>Memuat...</p></div>;
  if (!data) return <div className="tab-content active"><p style={{ color: "#B8503F", textAlign: "center", padding: 20 }}>Gagal memuat data. Pastikan kamu terdaftar dalam program magang.</p></div>;

  const pct = Math.min(100, Math.round((data.totalJam / data.targetJam) * 100));
  const offset = circumference - (pct / 100) * circumference;

  return (
    <section className="tab-content active">
      <div className="progress-wrap">
        <div className="ring-box">
          <svg viewBox="0 0 100 100">
            <circle className="ring-bg" cx="50" cy="50" r={R} />
            <circle className="ring-fill" cx="50" cy="50" r={R}
              strokeDasharray={circumference} strokeDashoffset={offset} />
          </svg>
          <div className="ring-label"><span className="pct">{pct}%</span><span className="txt">jam magang</span></div>
        </div>
        <div className="progress-meta">
          <h3>{data.totalJam} dari {data.targetJam} jam</h3>
          <p>Hari ke-{data.hariKe}</p>
          <div className="meta-row"><span>Sisa {data.targetJam - data.totalJam} jam</span></div>
        </div>
      </div>

      <div className="stat-mini">
        <div className="box"><div className="n">{data.totalHari}</div><div className="l">Hari terlaksana</div></div>
        <div className="box"><div className="n">{data.hariHadirBulanIni}</div><div className="l">Hari hadir bulan ini</div></div>
      </div>

      <p className="section-title">Catatan Terbaru</p>
      <div className="entry-list">
        {data.recentEntries.length === 0 && <p style={{ color: "#9CA3AF", fontSize: 12.5, padding: "8px 0" }}>Belum ada catatan.</p>}
        {data.recentEntries.map(e => (
          <div key={e.id} className="entry">
            <div className={`dot ${e.status === "pending" ? "pending" : ""}`} />
            <div className="entry-main">
              <div className="entry-top">
                <span className="day">{e.tanggal}</span>
                {e.jamMulai && <span className="time">{e.jamMulai}{e.jamSelesai ? `-${e.jamSelesai}` : ""}</span>}
              </div>
              <p className="entry-desc">{e.kegiatan.slice(0, 80)}{e.kegiatan.length > 80 ? "..." : ""}</p>
              <div className={`entry-status ${e.status}`}>
                {e.status === "pending" ? "Menunggu paraf" : e.status === "approved" ? "Disetujui" : "Ditolak"}
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
