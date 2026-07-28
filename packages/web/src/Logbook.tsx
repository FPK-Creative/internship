import { useState, useEffect } from "react";
import { api } from "./api";
import type { LogbookEntry, PaginationMeta } from "@logbook/shared";
import { useToast } from "./toast";
import { Pagination } from "./Pagination";

export function Logbook() {
  const { pushToast } = useToast();
  const [entries, setEntries] = useState<LogbookEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ tanggal: "", jamMulai: "", jamSelesai: "", kegiatan: "", kendala: "", solusi: "", output: "" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState<PaginationMeta>({ page: 1, pageSize: 10, total: 0, totalPages: 1 });
  const [selectedEntry, setSelectedEntry] = useState<LogbookEntry | null>(null);

  async function load() {
    try {
      const res = await api<{ entries: LogbookEntry[] } & PaginationMeta>(`/api/logbook?page=${page}&pageSize=10`);
      setEntries(res.entries);
      setMeta({ page: res.page, pageSize: res.pageSize, total: res.total, totalPages: res.totalPages });
    } catch { /* ignore */ } finally { setLoading(false); }
  }

  useEffect(() => { void load(); }, [page]);

  async function handleSave() {
    if (!form.kegiatan.trim()) { setError("Kegiatan wajib diisi"); return; }
    setSaving(true); setError("");
    try {
      await api("/api/logbook", { method: "POST", body: JSON.stringify(form) });
      setShowForm(false);
      setPage(1);
      setForm({ tanggal: "", jamMulai: "", jamSelesai: "", kegiatan: "", kendala: "", solusi: "", output: "" });
      await load();
      pushToast("success", "Catatan harian berhasil disimpan.");
    } catch (err: any) {
      setError(err.message);
      pushToast("error", err.message || "Gagal menyimpan catatan.");
    } finally { setSaving(false); }
  }

  return (
    <section className="tab-content active">
      <div className="section-head">
        <p className="section-title" style={{ margin: 0 }}>Semua Catatan</p>
        <button className="btn btn-accent" onClick={() => setShowForm(!showForm)}>{showForm ? "Batal" : "+ Tambah"}</button>
      </div>

      <div className={`add-form ${showForm ? "open" : ""}`}>
        <div className="field-row">
          <div><label>Tanggal</label><input type="date" value={form.tanggal} onChange={e => setForm({ ...form, tanggal: e.target.value })} /></div>
          <div><label>Jam</label><input type="time" value={form.jamMulai} onChange={e => setForm({ ...form, jamMulai: e.target.value })} /></div>
        </div>
        <div className="full">
          <label>Jam Selesai</label>
          <input type="time" value={form.jamSelesai} onChange={e => setForm({ ...form, jamSelesai: e.target.value })} style={{ marginBottom: 10 }} />
        </div>
        <div className="full">
          <label>Kegiatan</label>
          <textarea value={form.kegiatan} onChange={e => setForm({ ...form, kegiatan: e.target.value })} placeholder="Uraikan kegiatan hari ini..." style={{ minHeight: 72 }} />
        </div>
        <div className="full">
          <label>Kendala (opsional)</label>
          <textarea value={form.kendala} onChange={e => setForm({ ...form, kendala: e.target.value })} />
        </div>
        <div className="full">
          <label>Solusi / Pembelajaran (opsional)</label>
          <textarea value={form.solusi} onChange={e => setForm({ ...form, solusi: e.target.value })} />
        </div>
        <div className="full">
          <label>Hasil / Output (opsional)</label>
          <textarea value={form.output} onChange={e => setForm({ ...form, output: e.target.value })} />
        </div>
        {error && <p className="field-error" style={{ display: "block" }}>{error}</p>}
        <div className="actions">
          <button className="btn btn-outline" onClick={() => setShowForm(false)}>Batal</button>
          <button className="btn btn-accent" onClick={handleSave} disabled={saving}>Simpan</button>
        </div>
      </div>

      <div className="entry-list">
        {loading && <p style={{ color: "#9CA3AF", fontSize: 12.5, padding: 8 }}>Memuat...</p>}
        {!loading && entries.length === 0 && (
          <div className="empty-state">
            <div className="icon">&#128221;</div>
            <p>Belum ada catatan. Tekan "+ Tambah" untuk mulai mencatat.</p>
          </div>
        )}
        {entries.map(e => (
          <button key={e.id} className="entry entry-button" onClick={() => setSelectedEntry(e)}>
            <div className={`dot ${e.status !== "approved" ? e.status : ""}`} />
            <div className="entry-main">
              <div className="entry-top">
                <span className="day">{e.tanggal}</span>
                <span className="time">{e.jamMulai || ""}{e.jamMulai && e.jamSelesai ? " - " : ""}{e.jamSelesai || ""}</span>
              </div>
              <p className="entry-desc">{e.kegiatan}</p>
              <div className={`entry-status ${e.status}`}>
                {e.status === "pending" ? "Menunggu paraf" : e.status === "approved" ? "Disetujui" : "Ditolak"}
              </div>
            </div>
          </button>
        ))}
      </div>
      <Pagination {...meta} disabled={loading} onPageChange={setPage} />

      {selectedEntry && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card modal-card-wide">
            <p className="section-title" style={{ marginBottom: 8 }}>Detail Logbook</p>
            <h3 className="modal-title">{selectedEntry.tanggal}</h3>
            <div className="detail-list">
              <div><strong>Jam</strong><span>{selectedEntry.jamMulai || "-"}{selectedEntry.jamSelesai ? ` - ${selectedEntry.jamSelesai}` : ""}</span></div>
              <div><strong>Kegiatan</strong><span>{selectedEntry.kegiatan}</span></div>
              <div><strong>Kendala</strong><span>{selectedEntry.kendala || "-"}</span></div>
              <div><strong>Solusi</strong><span>{selectedEntry.solusi || "-"}</span></div>
              <div><strong>Output</strong><span>{selectedEntry.output || "-"}</span></div>
              <div><strong>Status</strong><span>{selectedEntry.status}</span></div>
              <div><strong>Catatan review</strong><span>{selectedEntry.catatanRevisi || "-"}</span></div>
            </div>
            <div className="modal-actions">
              <button className="btn btn-accent" onClick={() => setSelectedEntry(null)}>Tutup</button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
