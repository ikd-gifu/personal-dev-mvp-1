import { describe, expect, it } from "vitest";
import {
  insertAccount,
  insertShuffledFields,
  insertTemplate,
} from "../../../../test/database";
import {
  createTemplateCommand,
  editTemplateCommand,
} from "./template.command.server";

describe("createTemplateCommand", () => {
  it("送った順番に関わらず、項目をorder順で返す", async () => {
    const owner = await insertAccount();

    const result = await createTemplateCommand(owner.id, {
      name: "テンプレート",
      fields: [
        { label: "項目3", order: 3, isRequired: false },
        { label: "項目1", order: 1, isRequired: true },
        { label: "項目2", order: 2, isRequired: false },
      ],
    });

    expect(result.fields.map((field) => field.label)).toEqual([
      "項目1",
      "項目2",
      "項目3",
    ]);
  });
});

describe("editTemplateCommand", () => {
  it("送った順番に関わらず、項目を更新後のorder順で返す", async () => {
    const owner = await insertAccount();
    const template = await insertTemplate(owner.id);
    const { first, second, third } = await insertShuffledFields(template.id);

    const result = await editTemplateCommand(
      {
        id: template.id,
        name: "テンプレート",
        fields: [
          { id: first.id, label: "項目1", order: 3, isRequired: true },
          { id: second.id, label: "項目2", order: 2, isRequired: false },
          { id: third.id, label: "項目3", order: 1, isRequired: false },
        ],
      },
      owner.id,
    );

    expect(result.fields.map((field) => field.label)).toEqual([
      "項目3",
      "項目2",
      "項目1",
    ]);
  });
});
