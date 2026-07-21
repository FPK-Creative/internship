import { useEffect, useState } from "react";
import { useAuth } from "./auth";
import { useToast } from "./toast";

export function ProfileDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user, updateProfile } = useAuth();
  const { pushToast } = useToast();
  const [form, setForm] = useState({
    nama: "",
    email: "",
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user || !open) return;
    setForm({
      nama: user.nama,
      email: user.email,
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    });
    setError("");
  }, [open, user]);

  if (!open || !user) return null;

  async function handleSave() {
    if (!form.nama.trim() || !form.email.trim()) {
      setError("Nama dan email wajib diisi.");
      return;
    }
    if (form.newPassword || form.currentPassword || form.confirmPassword) {
      if (!form.currentPassword || !form.newPassword) {
        setError("Isi password saat ini dan password baru.");
        return;
      }
      if (form.newPassword !== form.confirmPassword) {
        setError("Konfirmasi password baru tidak sama.");
        return;
      }
    }

    setSaving(true);
    setError("");
    try {
      await updateProfile({
        nama: form.nama,
        email: form.email,
        currentPassword: form.currentPassword || undefined,
        newPassword: form.newPassword || undefined,
      });
      pushToast("success", "Profile berhasil diperbarui.");
      onClose();
    } catch (err: any) {
      const message = err.message || "Gagal memperbarui profile.";
      setError(message);
      pushToast("error", message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card profile-modal">
        <p className="section-title" style={{ marginBottom: 8 }}>Profile</p>
        <h3 className="modal-title">Update akun</h3>
        <div className="editor-grid profile-grid">
          <label><span>Nama</span><input value={form.nama} onChange={(e) => setForm({ ...form, nama: e.target.value })} /></label>
          <label><span>Email</span><input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
          <label><span>Password saat ini</span><input type="password" value={form.currentPassword} onChange={(e) => setForm({ ...form, currentPassword: e.target.value })} /></label>
          <label><span>Password baru</span><input type="password" value={form.newPassword} onChange={(e) => setForm({ ...form, newPassword: e.target.value })} /></label>
          <label><span>Konfirmasi password baru</span><input type="password" value={form.confirmPassword} onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })} /></label>
        </div>
        {error && <div className="panel-error" style={{ marginTop: 12 }}>{error}</div>}
        <div className="modal-actions">
          <button className="btn btn-outline" onClick={onClose} disabled={saving}>Batal</button>
          <button className="btn btn-accent" onClick={handleSave} disabled={saving}>Simpan</button>
        </div>
      </div>
    </div>
  );
}
