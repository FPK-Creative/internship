import { useEffect, useMemo, useState } from "react";
import type { NotificationRecord, NotificationsResponse } from "@logbook/shared";
import { api } from "./api";

const BASE = import.meta.env.VITE_API_URL || window.location.origin;

function liveUrl() {
  const url = new URL("/api/notifications/live", BASE);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  return url.toString();
}

function timeLabel(value: number) {
  return new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }).format(value);
}

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationRecord[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">(
    "Notification" in window ? Notification.permission : "unsupported",
  );

  useEffect(() => {
    api<NotificationsResponse>("/api/notifications?pageSize=10").then((data) => {
      setItems(data.notifications);
      setUnreadCount(data.unreadCount);
    }).catch(() => {});

    const ws = new WebSocket(liveUrl());
    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      if (data.type !== "notification") return;
      const notification = data.notification as NotificationRecord;
      setItems((current) => [data.notification, ...current.filter((item) => item.id !== data.notification.id)].slice(0, 10));
      setUnreadCount((count) => count + 1);
      if ("Notification" in window && Notification.permission === "granted") {
        new Notification(notification.title, { body: notification.body });
      }
    };
    return () => ws.close();
  }, []);

  const countLabel = useMemo(() => unreadCount > 99 ? "99+" : String(unreadCount), [unreadCount]);

  async function markRead(item: NotificationRecord) {
    if (!item.readAt) {
      const data = await api<{ notification: NotificationRecord }>(`/api/notifications/${item.id}/read`, { method: "PATCH" });
      setItems((current) => current.map((n) => n.id === item.id ? data.notification : n));
      setUnreadCount((count) => Math.max(0, count - 1));
    }
  }

  async function markAllRead() {
    await api("/api/notifications/read-all", { method: "PATCH" });
    const now = Date.now();
    setItems((current) => current.map((item) => ({ ...item, readAt: item.readAt ?? now })));
    setUnreadCount(0);
  }

  async function enableBrowserNotifications() {
    if (!("Notification" in window) || Notification.permission === "denied") return;
    setPermission(await Notification.requestPermission());
  }

  return (
    <div className="notification-wrap">
      <button className="notification-btn" onClick={() => setOpen((value) => !value)} aria-label="Notifikasi">
        <span aria-hidden="true">!</span>
        {unreadCount > 0 && <span className="notification-count">{countLabel}</span>}
      </button>
      {open && (
        <div className="notification-menu">
          <div className="notification-menu-head">
            <strong>Notifikasi</strong>
            <button className="link-btn" onClick={markAllRead} disabled={unreadCount === 0}>Tandai semua</button>
          </div>
          {permission === "default" && (
            <button className="notification-permission" onClick={enableBrowserNotifications}>Aktifkan notifikasi browser</button>
          )}
          <div className="notification-list">
            {items.length === 0 ? (
              <p className="notification-empty">Belum ada notifikasi.</p>
            ) : items.map((item) => (
              <button key={item.id} className={`notification-item ${item.readAt ? "" : "unread"}`} onClick={() => markRead(item)}>
                <span>
                  <strong>{item.title}</strong>
                  <small>{item.body}</small>
                </span>
                <time>{timeLabel(item.createdAt)}</time>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
