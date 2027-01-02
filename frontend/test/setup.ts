import { afterAll, beforeEach } from "vitest";
import { closeDatabase, resetDatabase } from "./database";

beforeEach(async () => {
  await resetDatabase();
});

afterAll(async () => {
  await closeDatabase();
});
