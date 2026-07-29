import { useEffect, useMemo, useRef, useState } from "react";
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
  const [pushEnabled, setPushEnabled] = useState(false);
  const pushEnabledRef = useRef(false);

  useEffect(() => {
    pushEnabledRef.current = pushEnabled;
  }, [pushEnabled]);

  useEffect(() => {
    let ws: WebSocket | null = null;
    let cancelled = false;

    api<NotificationsResponse>("/api/notifications?pageSize=10").then((data) => {
      if (cancelled) return;
      setItems(data.notifications);
      setUnreadCount(data.unreadCount);

      ws = new WebSocket(liveUrl());
      ws.onmessage = (event) => {
        const data = JSON.parse(event.data);
        if (data.type !== "notification") return;
        const notification = data.notification as NotificationRecord;
        setItems((current) => [data.notification, ...current.filter((item) => item.id !== data.notification.id)].slice(0, 10));
        setUnreadCount((count) => count + 1);
        if (!pushEnabledRef.current && "Notification" in window && Notification.permission === "granted") {
          new Notification(notification.title, { body: notification.body });
        }
      };
    }).catch(() => {});

    return () => {
      cancelled = true;
      ws?.close();
    };
  }, []);

  useEffect(() => {
    navigator.serviceWorker?.getRegistration("/sw.js").then(async (registration) => {
      setPushEnabled(Boolean(await registration?.pushManager.getSubscription()));
    }).catch(() => {});
  }, []);

  useEffect(() => {
    function onServiceWorkerMessage(event: MessageEvent) {
      if (event.data?.type === "notification-click" && typeof event.data.href === "string") {
        window.location.href = event.data.href;
      }
    }
    navigator.serviceWorker?.addEventListener("message", onServiceWorkerMessage);
    return () => navigator.serviceWorker?.removeEventListener("message", onServiceWorkerMessage);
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

  function publicKeyBytes(publicKey: string) {
    const padding = "=".repeat((4 - publicKey.length % 4) % 4);
    const base64 = (publicKey + padding).replace(/-/g, "+").replace(/_/g, "/");
    return Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
  }

  async function enableBrowserNotifications() {
    if (!("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window)) return;
    const nextPermission = Notification.permission === "default" ? await Notification.requestPermission() : Notification.permission;
    setPermission(nextPermission);
    if (nextPermission !== "granted") return;

    const [{ publicKey }, registration] = await Promise.all([
      api<{ publicKey: string }>("/api/notifications/push/vapid-public-key"),
      navigator.serviceWorker.register("/sw.js"),
    ]);
    const subscription = await registration.pushManager.getSubscription() ?? await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: publicKeyBytes(publicKey),
    });
    await api("/api/notifications/push/subscribe", {
      method: "POST",
      body: JSON.stringify(subscription.toJSON()),
    });
    setPushEnabled(true);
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
          {permission !== "unsupported" && permission !== "denied" && !pushEnabled && (
            <button className="notification-permission" onClick={enableBrowserNotifications}>
              {permission === "granted" ? "Aktifkan push notification" : "Aktifkan notifikasi browser"}
            </button>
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
