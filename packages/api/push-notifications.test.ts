import assert from "node:assert/strict";
import { test } from "node:test";
import { isExpiredPushSubscription, pushPayload, toWebPushSubscription } from "./src/push-notifications.ts";

test("push helpers build web-push payloads and detect expired endpoints", () => {
  assert.deepEqual(toWebPushSubscription({
    endpoint: "https://push.example/sub",
    p256dh: "key",
    auth: "auth",
  }), {
    endpoint: "https://push.example/sub",
    keys: { p256dh: "key", auth: "auth" },
  });

  assert.deepEqual(pushPayload({
    title: "Tugas baru",
    body: "Wireframe",
    href: "/tasks",
  }), {
    title: "Tugas baru",
    body: "Wireframe",
    href: "/tasks",
  });

  assert.equal(isExpiredPushSubscription({ statusCode: 404 }), true);
  assert.equal(isExpiredPushSubscription({ statusCode: 410 }), true);
  assert.equal(isExpiredPushSubscription({ statusCode: 500 }), false);
});
