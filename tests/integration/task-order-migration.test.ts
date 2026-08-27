// @vitest-environment node
import { createClient } from "@libsql/client";
import { readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const databasePath = resolve(tmpdir(), `kinder-tasks-order-migration-${process.pid}.db`);
const client = createClient({ url: `file:${databasePath}` });

beforeAll(async () => {
  await client.executeMultiple(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE tasks (
      id TEXT PRIMARY KEY NOT NULL,
      family_id TEXT NOT NULL,
      status TEXT NOT NULL,
      title TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE TABLE task_assignments (
      id TEXT PRIMARY KEY NOT NULL,
      task_id TEXT NOT NULL REFERENCES tasks(id),
      note TEXT NOT NULL
    );
    INSERT INTO tasks (id, family_id, status, title, created_at) VALUES
      ('task-b', 'family-1', 'active', 'Second', 200),
      ('task-a', 'family-1', 'active', 'First tie', 100),
      ('task-c', 'family-1', 'archived', 'Second tie', 100),
      ('task-d', 'family-2', 'active', 'Other family', 50);
    INSERT INTO task_assignments (id, task_id, note) VALUES
      ('assignment-1', 'task-a', 'preserve me');
  `);
  const migration = await readFile(resolve("drizzle/migrations/0007_task-sort-order.sql"), "utf8");
  await client.executeMultiple(migration);
});

afterAll(async () => {
  client.close();
  await Promise.all([
    rm(databasePath, { force: true }),
    rm(`${databasePath}-shm`, { force: true }),
    rm(`${databasePath}-wal`, { force: true }),
  ]);
});

describe("task order migration", () => {
  it("backfills deterministic family positions without replacing related data", async () => {
    const tasks = await client.execute(
      "SELECT id, sort_order FROM tasks ORDER BY family_id, sort_order, id",
    );
    expect(tasks.rows).toEqual([
      expect.objectContaining({ id: "task-a", sort_order: 0 }),
      expect.objectContaining({ id: "task-c", sort_order: 1 }),
      expect.objectContaining({ id: "task-b", sort_order: 2 }),
      expect.objectContaining({ id: "task-d", sort_order: 0 }),
    ]);
    const assignment = await client.execute("SELECT * FROM task_assignments");
    expect(assignment.rows).toEqual([
      expect.objectContaining({ id: "assignment-1", task_id: "task-a", note: "preserve me" }),
    ]);
  });
});
