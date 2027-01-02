import { describe, expect, it } from "vitest";
import {
  insertAccount,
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
