import assert from "node:assert/strict";
import { test } from "node:test";
import {
  taskAssignedNotification,
  taskStatusChangedNotification,
  logbookReviewedNotification,
  logbookSubmittedNotification,
} from "./src/notification-events.ts";

test("notification helpers target the direct actor only", () => {
  assert.equal(taskAssignedNotification({ siswaId: 2, taskId: 10, title: "Wireframe" }).userId, 2);
  assert.equal(taskStatusChangedNotification({ creatorId: 3, actorId: 2, taskId: 10, title: "Wireframe", status: "review" })?.userId, 3);
  assert.equal(taskStatusChangedNotification({ creatorId: 2, actorId: 2, taskId: 10, title: "Wireframe", status: "review" }), null);
  assert.equal(logbookSubmittedNotification({ pembimbingId: 4, entryId: 8, siswaNama: "Ari" }).userId, 4);
  assert.equal(logbookReviewedNotification({ siswaId: 2, entryId: 8, status: "approved" }).userId, 2);
  assert.equal(logbookReviewedNotification({ siswaId: 2, entryId: 8, status: "pending" }), null);
});
