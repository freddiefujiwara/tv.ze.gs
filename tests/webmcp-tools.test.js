import { describe, expect, it, vi } from "vitest";
import { buildWebMcpTools, readButtonGroups } from "../src/webmcp-tools.js";

const PANEL_HTML = `
  <table class="stack-table">
    <tbody>
      <tr>
        <td>Switch</td>
        <td><a href="#" data-api='["switchbot-command", "-d", "device:tv", "-c", "turnOn"]'>On/Off</a></td>
      </tr>
      <tr>
        <td>Volume</td>
        <td>
          <a href="#" data-api='["switchbot-command", "-d", "device:tv", "-c", "volumeSub"]'>-</a>
          <a href="#" data-api='["switchbot-command", "-d", "device:tv", "-c", "volumeAdd"]'>+</a>
        </td>
      </tr>
      <tr>
        <td>Numbers</td>
        <td>
          <a href="#" data-api='["switchbot-tv", "-c", 1]'>1</a>
          <a href="#" data-api='not json'>?</a>
          <a href="#" data-api='{"a":1}'>obj</a>
          <a href="#" data-api='["x", null]'>null</a>
          <a href="#" id="plain">plain</a>
        </td>
      </tr>
      <tr><td>Broken row</td></tr>
    </tbody>
  </table>
`;

const buildDoc = (html = PANEL_HTML) => {
  const doc = window.document.implementation.createHTMLDocument("test");
  doc.body.innerHTML = html;
  return doc;
};

const toolByName = (tools, name) => tools.find((tool) => tool.name === name);

describe("readButtonGroups", () => {
  it("reads labels and remote keys without device ids", () => {
    const groups = readButtonGroups(buildDoc());
    expect(groups).toEqual([
      { group: "Switch", buttons: [{ label: "On/Off", command: "turnOn" }] },
      {
        group: "Volume",
        buttons: [
          { label: "-", command: "volumeSub" },
          { label: "+", command: "volumeAdd" },
        ],
      },
      {
        group: "Numbers",
        buttons: [
          { label: "1", command: "1" },
          { label: "?", command: null },
          { label: "obj", command: null },
          { label: "null", command: null },
        ],
      },
    ]);
    expect(JSON.stringify(groups)).not.toContain("device:tv");
  });

  it("treats a missing label as empty", () => {
    const doc = buildDoc(`<table class="stack-table"><tbody><tr><td></td><td><a data-api='["k"]'></a></td></tr></tbody></table>`);
    expect(readButtonGroups(doc)).toEqual([{ group: "", buttons: [{ label: "", command: "k" }] }]);
  });
});

describe("buildWebMcpTools", () => {
  it("builds read-only tools with schemas", () => {
    const tools = buildWebMcpTools({ doc: buildDoc() });
    expect(tools.map(({ name }) => name)).toEqual(["list_remote_buttons", "get_remote_status"]);
    tools.forEach((tool) => {
      expect(tool.annotations.readOnlyHint).toBe(true);
      expect(tool.inputSchema.type).toBe("object");
    });
  });

  it("works with no arguments", () => {
    expect(buildWebMcpTools()).toHaveLength(2);
  });
});

describe("list_remote_buttons", () => {
  it("lists every group", async () => {
    const result = await toolByName(buildWebMcpTools({ doc: buildDoc() }), "list_remote_buttons").execute();
    expect(result.total).toBe(3);
    expect(result.groups.map(({ group }) => group)).toEqual(["Switch", "Volume", "Numbers"]);
  });

  it("filters by group name", async () => {
    const tool = toolByName(buildWebMcpTools({ doc: buildDoc() }), "list_remote_buttons");
    expect(await tool.execute({ group: " VOL " })).toEqual({
      total: 1,
      groups: [
        {
          group: "Volume",
          buttons: [
            { label: "-", command: "volumeSub" },
            { label: "+", command: "volumeAdd" },
          ],
        },
      ],
    });
    expect((await tool.execute({ group: "nothing" })).total).toBe(0);
  });

  it("returns an error when no buttons are shown", async () => {
    const tool = toolByName(buildWebMcpTools({ doc: buildDoc("<p></p>") }), "list_remote_buttons");
    expect(await tool.execute({})).toEqual({ error: "No remote buttons are shown on this page." });
  });
});

describe("get_remote_status", () => {
  it("reports token state and button counts", async () => {
    const storage = { getItem: vi.fn(() => "secret") };
    const result = await toolByName(buildWebMcpTools({ doc: buildDoc(), storage }), "get_remote_status").execute();
    expect(result).toEqual({ apiTokenSet: true, groupCount: 3, buttonCount: 7, tvPowerKnown: false });
    expect(JSON.stringify(result)).not.toContain("secret");
  });

  it("reports a missing token", async () => {
    const storage = { getItem: vi.fn(() => null) };
    const result = await toolByName(buildWebMcpTools({ doc: buildDoc("<p></p>"), storage }), "get_remote_status").execute({});
    expect(result).toEqual({ apiTokenSet: false, groupCount: 0, buttonCount: 0, tvPowerKnown: false });
  });
});

describe("startup registration", () => {
  it("registers the tools when the browser supports WebMCP", async () => {
    const registered = [];
    const doc = window.document;
    doc.body.innerHTML = PANEL_HTML;
    Object.defineProperty(doc, "modelContext", {
      configurable: true,
      value: { registerTool: (tool, { signal }) => registered.push({ name: tool.name, signal }) },
    });
    const { bootstrapBrowser } = await import("../src/app.js");
    bootstrapBrowser(doc, vi.fn());
    expect(registered.map(({ name }) => name)).toEqual(["list_remote_buttons", "get_remote_status"]);
    expect(registered[0].signal.aborted).toBe(false);
    delete doc.modelContext;
  });
});
