import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  insertAccount,
  insertNote,
  insertShuffledFields,
  insertTemplate,
} from "../../../../test/database";
import {
  getTemplateByIdQuery,
  listTemplatesQuery,
} from "./template.query.server";

describe("listTemplatesQuery", () => {
  it("更新日時の新しい順で返す", async () => {
    const owner = await insertAccount();
    await insertTemplate(owner.id, {
      name: "2番目",
      updatedAt: new Date("2026-01-02T00:00:00Z"),
    });
    await insertTemplate(owner.id, {
      name: "最新",
      updatedAt: new Date("2026-01-03T00:00:00Z"),
    });
    await insertTemplate(owner.id, {
      name: "最古",
      updatedAt: new Date("2026-01-01T00:00:00Z"),
    });

    const result = await listTemplatesQuery({});

    expect(result.map((template) => template.name)).toEqual([
      "最新",
      "2番目",
      "最古",
    ]);
  });
});

describe("項目の並び順", () => {
  it("一覧と詳細のどちらも、order順で返す", async () => {
    const owner = await insertAccount();
    const template = await insertTemplate(owner.id);
    await insertShuffledFields(template.id);

    const [listed] = await listTemplatesQuery({});
    const detail = await getTemplateByIdQuery({ id: template.id });

    const expected = ["項目1", "項目2", "項目3"];
    expect(listed.fields.map((field) => field.label)).toEqual(expected);
    expect(detail?.fields.map((field) => field.label)).toEqual(expected);
  });
});

describe("listTemplatesQueryの絞り込み", () => {
  async function setup() {
    const owner = await insertAccount();
    const other = await insertAccount();
    await insertTemplate(owner.id, { name: "API設計" });
    await insertTemplate(owner.id, { name: "議事録" });
    await insertTemplate(other.id, { name: "社内API一覧" });

    const listNames = async (
      params: Parameters<typeof listTemplatesQuery>[0],
    ): Promise<string[]> => {
      const result = await listTemplatesQuery(params);
      return result.map((template) => template.name).sort();
    };
    return { owner, other, listNames };
  }

  it("条件がなければ、全員のテンプレートを返す", async () => {
    const { listNames } = await setup();

    expect(await listNames({})).toEqual(
      ["API設計", "議事録", "社内API一覧"].sort(),
    );
  });

  it("qは名前の部分一致で、大文字と小文字を区別しない", async () => {
    const { listNames } = await setup();

    expect(await listNames({ q: "api" })).toEqual(
      ["API設計", "社内API一覧"].sort(),
    );
  });

  it("ownerIdで絞り込む", async () => {
    const { owner, other, listNames } = await setup();

    expect(await listNames({ ownerId: owner.id })).toEqual(
      ["API設計", "議事録"].sort(),
    );
    expect(await listNames({ ownerId: other.id })).toEqual(["社内API一覧"]);
  });

  it("qとownerIdの両方を満たすものだけに絞り込む", async () => {
    const { owner, listNames } = await setup();

    expect(await listNames({ q: "API", ownerId: owner.id })).toEqual([
      "API設計",
    ]);
  });
});

describe("isUsed", () => {
  it("他人の下書きだけで使われていても、使用中として返す", async () => {
    const owner = await insertAccount();
    const other = await insertAccount();
    const used = await insertTemplate(owner.id);
    const unused = await insertTemplate(owner.id);
    await insertNote({
      title: "他人の下書き",
      ownerId: other.id,
      templateId: used.id,
      status: "Draft",
    });

    const listed = await listTemplatesQuery({});
    const isUsedById = Object.fromEntries(
      listed.map((template) => [template.id, template.isUsed]),
    );

    expect(isUsedById).toEqual({ [used.id]: true, [unused.id]: false });
    expect((await getTemplateByIdQuery({ id: used.id }))?.isUsed).toBe(true);
    expect((await getTemplateByIdQuery({ id: unused.id }))?.isUsed).toBe(false);
  });
});

describe("getTemplateByIdQuery", () => {
  it("所有者の表示名を含めて返す", async () => {
    const owner = await insertAccount();
    const template = await insertTemplate(owner.id);

    const result = await getTemplateByIdQuery({ id: template.id });

    expect(result?.owner).toMatchObject({
      id: owner.id,
      firstName: owner.firstName,
      lastName: owner.lastName,
    });
  });

  it("存在しないテンプレートはnullになる", async () => {
    expect(await getTemplateByIdQuery({ id: randomUUID() })).toBeNull();
  });
});
