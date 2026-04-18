/**
 * src/core/renderEntries.ts
 *
 * Converts 5etools entry arrays into HTML strings for Foundry item descriptions.
 * Pure function — no DOM, no network, no globals.
 *
 * ADE: Implement the TODO sections. The entry type list is in specs/5etools-schema.ts.
 * Additional entry types are documented in docs/EDGE_CASES.md §EC-10.
 */

export function renderEntries(entries: unknown[]): string {
  if (!entries?.length) return "";
  return entries.map(renderEntry).join("\n");
}

function renderEntry(entry: unknown): string {
  if (typeof entry === "string") {
    return `<p>${renderInlineText(entry)}</p>`;
  }
  if (typeof entry !== "object" || entry === null) return "";

  const e = entry as Record<string, unknown>;

  switch (e.type) {
    case "entries":
      return [
        e.name ? `<h3>${String(e.name)}</h3>` : "",
        renderEntries(e.entries as unknown[]),
      ].filter(Boolean).join("\n");

    case "list":
      return `<ul>${(e.items as unknown[]).map(i => `<li>${renderEntry(i)}</li>`).join("")}</ul>`;

    case "table": {
      const header = (e.colLabels as string[] ?? []).map(c => `<th>${c}</th>`).join("");
      const rows = (e.rows as unknown[][] ?? []).map(
        row => `<tr>${row.map(cell => `<td>${renderEntry(cell)}</td>`).join("")}</tr>`
      ).join("");
      return `<table><thead><tr>${header}</tr></thead><tbody>${rows}</tbody></table>`;
    }

    case "inset":
      return `<blockquote><strong>${e.name ?? ""}</strong>${renderEntries(e.entries as unknown[])}</blockquote>`;

    case "quote":
      return `<blockquote>${renderEntries(e.entries as unknown[])}<footer>— ${e.by ?? ""}</footer></blockquote>`;

    case "section":
      return [
        e.name ? `<h2>${String(e.name)}</h2>` : "<hr/>",
        renderEntries(e.entries as unknown[]),
      ].filter(Boolean).join("\n");

    case "options":
      return [
        e.count ? `<p><em>Choose ${e.count}:</em></p>` : "",
        `<ul>${(e.entries as unknown[]).map(i => `<li>${renderEntry(i)}</li>`).join("")}</ul>`,
      ].filter(Boolean).join("\n");

    case "inline":
      return `<span>${renderEntries(e.entries as unknown[])}</span>`;

    case "abilityDc":
      return `<p><strong>${e.name} save DC</strong> = 8 + proficiency bonus + ${(e.attributes as string[]).join("/")} modifier</p>`;

    case "abilityAttackMod":
      return `<p><strong>${e.name} attack modifier</strong> = proficiency bonus + ${(e.attributes as string[]).join("/")} modifier</p>`;

    case "attack":
      // TODO: render melee/ranged attack entries
      return renderEntries([...(e.attackEntries as unknown[] ?? []), ...(e.hitEntries as unknown[] ?? [])]);

    case "optfeature":
      return `<p><strong>${e.name ?? ""}</strong>${e.entries ? renderEntries(e.entries as unknown[]) : ""}</p>`;

    default:
      // Unknown type: try to render entries if present, otherwise skip
      if (Array.isArray(e.entries)) return renderEntries(e.entries);
      if (typeof e.entry === "string") return `<p>${renderInlineText(e.entry)}</p>`;
      return "";
  }
}

/** Render inline {@tag} syntax to HTML */
export function renderInlineText(text: string): string {
  return text
    // Dice and damage expressions
    .replace(/\{@dice ([^}]+)\}/g, (_, dice) => `<em>${dice}</em>`)
    .replace(/\{@damage ([^}]+)\}/g, (_, dmg) => `<em>${dmg}</em>`)
    .replace(/\{@d20 ([^}]+)\}/g, (_, val) => val.startsWith("-") ? val : `+${val}`)
    .replace(/\{@hit ([^}]+)\}/g, (_, hit) => hit.startsWith("-") ? hit : `+${hit}`)
    .replace(/\{@dc ([^}]+)\}/g, (_, dc) => `DC ${dc}`)
    // Entity links — render name only
    .replace(/\{@spell ([^|}]+)(?:\|[^}]*)?\}/g, (_, name) => `<em>${name}</em>`)
    .replace(/\{@creature ([^|}]+)(?:\|[^}]*)?\}/g, (_, name) => name)
    .replace(/\{@item ([^|}]+)(?:\|[^}]*)?\}/g, (_, name) => `<em>${name}</em>`)
    .replace(/\{@class ([^|}]+)(?:\|[^}]*)?\}/g, (_, name) => name)
    .replace(/\{@subclass ([^|}]+)(?:\|[^}]*)?\}/g, (_, name) => name)
    .replace(/\{@feat ([^|}]+)(?:\|[^}]*)?\}/g, (_, name) => name)
    .replace(/\{@background ([^|}]+)(?:\|[^}]*)?\}/g, (_, name) => name)
    .replace(/\{@race ([^|}]+)(?:\|[^}]*)?\}/g, (_, name) => name)
    // Conditions and game terms
    .replace(/\{@condition ([^|}]+)(?:\|[^}]*)?\}/g, (_, name) => `<strong>${name}</strong>`)
    .replace(/\{@status ([^|}]+)(?:\|[^}]*)?\}/g, (_, name) => `<strong>${name}</strong>`)
    .replace(/\{@skill ([^|}]+)(?:\|[^}]*)?\}/g, (_, name) => name)
    .replace(/\{@sense ([^|}]+)(?:\|[^}]*)?\}/g, (_, name) => name)
    .replace(/\{@action ([^|}]+)(?:\|[^}]*)?\}/g, (_, name) => name)
    // Text formatting
    .replace(/\{@b ([^}]+)\}/g, (_, t) => `<strong>${t}</strong>`)
    .replace(/\{@bold ([^}]+)\}/g, (_, t) => `<strong>${t}</strong>`)
    .replace(/\{@i ([^}]+)\}/g, (_, t) => `<em>${t}</em>`)
    .replace(/\{@italic ([^}]+)\}/g, (_, t) => `<em>${t}</em>`)
    .replace(/\{@u ([^}]+)\}/g, (_, t) => `<u>${t}</u>`)
    .replace(/\{@s ([^}]+)\}/g, (_, t) => `<s>${t}</s>`)
    .replace(/\{@code ([^}]+)\}/g, (_, t) => `<code>${t}</code>`)
    // Scale values / choices (render inner text)
    .replace(/\{@scaledice ([^|}]+)(?:\|[^}]*)?\}/g, (_, dice) => `<em>${dice}</em>`)
    .replace(/\{@scaledamage ([^|}]+)(?:\|[^}]*)?\}/g, (_, dmg) => `<em>${dmg}</em>`)
    // Note / homebrew tags
    .replace(/\{@note ([^}]+)\}/g, (_, note) => `<em class="ve-note">${note}</em>`)
    .replace(/\{@homebrew ([^|}]+)(?:\|[^}]*)?\}/g, (_, name) => name)
    // Fallback: extract the first pipe-delimited segment (usually the display name)
    .replace(/\{@[a-z]+ ([^|}]+)(?:\|[^}]*)?\}/g, (_, name) => name);
}
