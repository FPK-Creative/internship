import assert from "node:assert/strict";
import { test } from "node:test";
import { paginateArray } from "./src/pagination.ts";

test("paginateArray clamps query params and reports totals", () => {
  const result = paginateArray([1, 2, 3, 4, 5], { page: "2", pageSize: "2" });

  assert.deepEqual(result, {
    items: [3, 4],
    page: 2,
    pageSize: 2,
    total: 5,
    totalPages: 3,
  });
});

test("paginateArray filters by searchable text before slicing", () => {
  const result = paginateArray(
    [
      { name: "Andi", email: "andi@example.test" },
      { name: "Budi", email: "budi@example.test" },
      { name: "Citra", email: "citra@example.test" },
    ],
    { page: "1", pageSize: "10", q: "bud" },
    (item) => [item.name, item.email],
  );

  assert.deepEqual(result.items, [{ name: "Budi", email: "budi@example.test" }]);
  assert.equal(result.total, 1);
  assert.equal(result.totalPages, 1);
});
