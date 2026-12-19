import { getApiToken } from "./token.js";

// Read-only WebMCP tools for the TV remote panel. They only describe the
// buttons the page shows; none of them sends a command to the TV.

const READ_ONLY = { readOnlyHint: true };

const textOf = (element) => String(element.textContent || "").trim();

// The last argument of a button's data-api payload names the remote key
// (turnOn, volumeAdd, youtube, 1 ...). Device ids are never returned.
const commandOf = (link) => {
  try {
    const args = JSON.parse(link.dataset.api);
    const last = Array.isArray(args) ? args.at(-1) : undefined;
    return typeof last === "string" || typeof last === "number" ? String(last) : null;
  } catch {
    return null;
  }
};

/**
 * @param {Document} doc
 * @returns {Array<{ group: string, buttons: Array<{ label: string, command: string | null }> }>}
 */
export const readButtonGroups = (doc) =>
  [...doc.querySelectorAll("table.stack-table tbody tr")].flatMap((row) => {
    const [nameCell, actionCell] = row.querySelectorAll("td");
    if (!nameCell || !actionCell) return [];
    const buttons = [...actionCell.querySelectorAll("a[data-api]")].map((link) => ({
      label: textOf(link),
      command: commandOf(link),
    }));
    return [{ group: textOf(nameCell), buttons }];
  });

/**
 * @param {{ doc: Document, storage?: Storage }} params
 * @returns {Array<Record<string, unknown>>}
 */
export const buildWebMcpTools = ({ doc, storage } = {}) => [
  {
    name: "list_remote_buttons",
    description:
      "List the TV remote buttons on this panel, grouped as on screen (Switch, ShortCut, Volume, Channel, Numbers, Nav). Each button has its label and the remote key it sends (e.g. volumeAdd, youtube, 1). Lists only; it presses nothing.",
    inputSchema: {
      type: "object",
      properties: {
        group: { type: "string", description: "Only groups whose name contains this text (case-insensitive).", maxLength: 30 },
      },
    },
    annotations: READ_ONLY,
    execute: async ({ group = "" } = {}) => {
      const groups = readButtonGroups(doc);
      if (!groups.length) return { error: "No remote buttons are shown on this page." };
      const needle = String(group).trim().toLowerCase();
      const matches = needle ? groups.filter((entry) => entry.group.toLowerCase().includes(needle)) : groups;
      return { total: matches.length, groups: matches };
    },
  },
  {
    name: "get_remote_status",
    description:
      "Tell whether this TV remote panel is ready to send commands (API token saved in this browser) and how many buttons it has. The panel does not know whether the TV is on.",
    inputSchema: { type: "object", properties: {} },
    annotations: READ_ONLY,
    execute: async () => {
      const groups = readButtonGroups(doc);
      return {
        apiTokenSet: Boolean(getApiToken(storage)),
        groupCount: groups.length,
        buttonCount: groups.reduce((sum, entry) => sum + entry.buttons.length, 0),
        tvPowerKnown: false,
      };
    },
  },
];
