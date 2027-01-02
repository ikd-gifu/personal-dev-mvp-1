import { describe, expect, it } from "vitest";
import { insertAccount, snapshotAccounts } from "../../../../test/database";
import { createOrGetAccountCommand } from "./account.command.server";

const profile = {
  email: "taro@example.com",
  name: "Taro Yamada",
  provider: "google",
  providerAccountId: "provider-id-1",
  thumbnail: "https://example.com/new.png",
};

describe("新規登録", () => {
  it("アカウントを作成し、最終ログイン日時を記録する", async () => {
    const result = await createOrGetAccountCommand(profile);

    expect(result).toMatchObject({
      email: "taro@example.com",
      firstName: "Taro",
      lastName: "Yamada",
      fullName: "Taro Yamada",
      thumbnail: "https://example.com/new.png",
    });
    const saved = await snapshotAccounts();
    expect(saved).toMatchObject([
      {
        id: result.id,
        email: "taro@example.com",
        firstName: "Taro",
        lastName: "Yamada",
        provider: "google",
        providerAccountId: "provider-id-1",
        thumbnail: "https://example.com/new.png",
        isActive: true,
      },
    ]);
    expect(saved[0].lastLoginAt?.toISOString()).toBe(result.lastLoginAt);
  });

  it.each([
    { name: "Taro Yamada Smith", firstName: "Taro", lastName: "Yamada Smith" },
    { name: "  Taro   Yamada  ", firstName: "Taro", lastName: "Yamada" },
    { name: "山田　太郎", firstName: "山田", lastName: "太郎" },
    { name: "Taro", firstName: "Taro", lastName: "" },
  ])("「$name」を姓名に分割する", async ({ name, firstName, lastName }) => {
    const result = await createOrGetAccountCommand({ ...profile, name });

    expect(result).toMatchObject({ firstName, lastName });
    expect(await snapshotAccounts()).toMatchObject([{ firstName, lastName }]);
  });
});

describe("再ログイン", () => {
  const oldDate = new Date("2026-01-01T00:00:00Z");

  async function setupExisting() {
    return insertAccount({
      email: profile.email,
      firstName: "Old",
      lastName: "Name",
      providerAccountId: "provider-id-old",
      thumbnail: "https://example.com/old.png",
      lastLoginAt: oldDate,
      createdAt: oldDate,
      updatedAt: oldDate,
    });
  }

  it("providerAccountIdが変わっても、同じメールなら同じアカウントになる", async () => {
    const existing = await setupExisting();

    const result = await createOrGetAccountCommand(profile);

    expect(result.id).toBe(existing.id);
    expect(await snapshotAccounts()).toHaveLength(1);
  });

  it("氏名、画像、最終ログイン日時だけを更新する", async () => {
    const existing = await setupExisting();

    await createOrGetAccountCommand(profile);

    const [saved] = await snapshotAccounts();
    expect(saved).toEqual({
      ...existing,
      firstName: "Taro",
      lastName: "Yamada",
      thumbnail: "https://example.com/new.png",
      lastLoginAt: expect.any(Date),
      updatedAt: expect.any(Date),
    });
    expect(saved.lastLoginAt?.getTime()).toBeGreaterThan(oldDate.getTime());
    expect(saved.updatedAt.getTime()).toBeGreaterThan(oldDate.getTime());
  });

  it("画像が送られなければ、今の画像を残す", async () => {
    await setupExisting();

    await createOrGetAccountCommand({ ...profile, thumbnail: undefined });

    expect(await snapshotAccounts()).toMatchObject([
      { thumbnail: "https://example.com/old.png" },
    ]);
  });

  it("他のアカウントは変わらない", async () => {
    await setupExisting();
    const other = await insertAccount();

    await createOrGetAccountCommand(profile);

    expect(await snapshotAccounts()).toContainEqual(other);
  });

  it("氏名が空白だけなら拒否し、DBも変わらない", async () => {
    await setupExisting();
    const before = await snapshotAccounts();

    await expect(
      createOrGetAccountCommand({ ...profile, name: " " }),
    ).rejects.toThrow();

    expect(await snapshotAccounts()).toEqual(before);
  });
});
