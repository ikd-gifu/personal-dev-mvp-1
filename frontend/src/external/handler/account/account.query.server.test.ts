import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { insertAccount } from "../../../../test/database";
import {
  getAccountByEmailQuery,
  getAccountByIdQuery,
} from "./account.query.server";

describe("アカウントの取得", () => {
  it("IDとメールのどちらでも、同じアカウントを取得できる", async () => {
    const account = await insertAccount({
      firstName: "Taro",
      lastName: "Yamada",
      lastLoginAt: new Date("2026-01-02T00:00:00Z"),
    });
    await insertAccount();

    const byId = await getAccountByIdQuery(account.id);
    const byEmail = await getAccountByEmailQuery(account.email);

    expect(byId).toMatchObject({
      id: account.id,
      email: account.email,
      fullName: "Taro Yamada",
      lastLoginAt: "2026-01-02T00:00:00.000Z",
    });
    expect(byEmail).toEqual(byId);
  });

  it("存在しなければnullになる", async () => {
    await insertAccount();

    expect(await getAccountByIdQuery(randomUUID())).toBeNull();
    expect(await getAccountByEmailQuery("none@example.com")).toBeNull();
  });

  it("最終ログイン日時がなければ、更新日時を返す", async () => {
    const account = await insertAccount({
      lastLoginAt: null,
      updatedAt: new Date("2026-01-03T00:00:00Z"),
    });

    const result = await getAccountByIdQuery(account.id);

    expect(result?.lastLoginAt).toBe("2026-01-03T00:00:00.000Z");
  });
});
