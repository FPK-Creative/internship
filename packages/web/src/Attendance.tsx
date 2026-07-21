import { useEffect, useState } from "react";

export function Attendance() {
  const [time, setTime] = useState(new Date());

  useEffect(() => {
    const t = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const days = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
  const months = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

  return (
    <section className="tab-content active">
      <div className="clock">
        <div className="time mono">{time.toLocaleTimeString("id-ID")}</div>
        <div className="date">{days[time.getDay()]}, {time.getDate()} {months[time.getMonth()]} {time.getFullYear()}</div>
      </div>

      <div className="presensi-actions">
        <button className="btn btn-accent" disabled>Absen Masuk</button>
        <button className="btn btn-outline" disabled>Absen Keluar</button>
      </div>
      <p className="section-title" style={{ marginTop: 16 }}>Riwayat Hari Ini</p>
      <div className="today-log"><div className="empty-log">Fitur presensi akan segera tersambung ke API.</div></div>
    </section>
  );
}
