import { useState } from "react";
import { AuthProvider, useAuth } from "./auth";
import { Login } from "./Login";
import { Dashboard } from "./Dashboard";
import { Logbook } from "./Logbook";
import { Attendance } from "./Attendance";
import { Kanban } from "./Kanban";
import { Supervisor } from "./Supervisor";
import { ToastProvider } from "./toast";
import { ProfileDialog } from "./ProfileDialog";
import { NotificationBell } from "./NotificationBell";
import { ConfirmDialog } from "./ConfirmDialog";

function Content() {
  const { user, loading, logout } = useAuth();
  const [tab, setTab] = useState<"ringkasan" | "catatan" | "presensi" | "kanban">("ringkasan");
  const [profileOpen, setProfileOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);

  if (loading) return (
    <div className="app" style={{ padding: 40, textAlign: "center", color: "#9CA3AF" }}>
      <div className="skeleton skel-row" style={{ height: 80, borderRadius: 12 }} />
      <div className="skeleton skel-row" style={{ height: 60, marginTop: 12 }} />
      <div className="skeleton skel-row" style={{ height: 80, marginTop: 12 }} />
    </div>
  );
  if (!user) return <Login />;

  if (user.peran === "siswa") {
    return (
      <div className="app active">
        <div className="header">
          <div className="header-id">
            <div className="avatar" aria-hidden="true">{user.nama.split(" ").slice(0, 2).map(w => w[0]).join("").toUpperCase()}</div>
            <div className="who">
              <p className="greeting greeting-text">Selamat datang</p>
              <p className="name">{user.nama}</p>
              <p className="org">{user.sekolah || "Siswa Magang"} &middot; FPK Creative</p>
            </div>
          </div>
          <div className="header-actions">
            <NotificationBell />
            <button className="logout-btn" onClick={() => setProfileOpen(true)}>Profile</button>
            <button className="logout-btn" onClick={() => setLogoutOpen(true)}>Keluar</button>
          </div>
        </div>

        <nav className="tabs" role="tablist">
          {(["ringkasan", "catatan", "presensi", "kanban"] as const).map(t => (
            <button key={t} className={`tab-btn ${tab === t ? "active" : ""}`} role="tab" aria-selected={tab === t}
              onClick={() => setTab(t)}>{t === "ringkasan" ? "Ringkasan" : t === "catatan" ? "Catatan Harian" : t === "presensi" ? "Presensi" : "Task"}</button>
          ))}
        </nav>

        {tab === "ringkasan" && <Dashboard />}
        {tab === "catatan" && <Logbook />}
        {tab === "presensi" && <Attendance />}
        {tab === "kanban" && <Kanban />}
        <ConfirmDialog
          open={logoutOpen}
          title="Keluar dari akun?"
          description="Kamu akan diarahkan kembali ke halaman masuk dan perlu login lagi untuk melanjutkan."
          confirmLabel="Ya, keluar"
          cancelLabel="Tetap di sini"
          tone="danger"
          onCancel={() => setLogoutOpen(false)}
          onConfirm={() => {
            setLogoutOpen(false);
            void logout();
          }}
        />
        <ProfileDialog open={profileOpen} onClose={() => setProfileOpen(false)} />
      </div>
    );
  }

  // Pembimbing
  return (
    <div className="app app-wide active">
      <div className="header">
        <div className="header-id">
          <div className="avatar" aria-hidden="true">{user.nama.split(" ").slice(0, 2).map(w => w[0]).join("").toUpperCase()}</div>
          <div className="who">
            <p className="greeting greeting-text">Selamat datang</p>
            <p className="name">{user.nama}</p>
            <p className="org">{user.peran === "admin" ? "Administrator" : "Pembimbing Lapangan"} &middot; FPK Creative</p>
          </div>
        </div>
        <div className="header-actions">
          <NotificationBell />
          <button className="logout-btn" onClick={() => setProfileOpen(true)}>Profile</button>
          <button className="logout-btn" onClick={logout}>Keluar</button>
        </div>
      </div>
      <Supervisor user={user} />
      <ConfirmDialog
        open={logoutOpen}
        title="Keluar dari akun?"
        description="Kamu akan diarahkan kembali ke halaman masuk dan perlu login lagi untuk melanjutkan."
        confirmLabel="Ya, keluar"
        cancelLabel="Tetap di sini"
        tone="danger"
        onCancel={() => setLogoutOpen(false)}
        onConfirm={() => {
          setLogoutOpen(false);
          void logout();
        }}
      />
      <ProfileDialog open={profileOpen} onClose={() => setProfileOpen(false)} />
      <footer className="note" style={{ borderTop: "1px solid var(--line)", padding: "14px 24px 22px", fontSize: 11, color: "var(--ink-faint)" }}>
        {user.peran === "admin"
          ? "Kelola data master, review aktivitas siswa, dan jaga integritas data relasional."
          : "Review logbook dan presensi siswa bimbingan dari dashboard ini."}
      </footer>
    </div>
  );
}

export function App() {
  return <ToastProvider><AuthProvider><Content /></AuthProvider></ToastProvider>;
}
