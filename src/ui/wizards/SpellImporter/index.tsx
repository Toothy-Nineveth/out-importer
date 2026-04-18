import { useEffect, useMemo, useState } from "react";
import type { FiveEtoolsSpell } from "../../../../specs/5etools-schema";
import { renderEntries } from "../../../core/renderEntries";
import { convertSpell } from "../../../converters/convertSpell";
import { useSourceCatalog, useSpellSourceLookup, useSpells } from "../../../hooks/useDataLoader";
import { SPELL_SCHOOL_LABELS } from "../../../lib/imageResolver";
import { sourceJsonToAbv, sourceJsonToFull } from "../../../lib/sourceMetadata";
import { getSpellClassNames, spellMatchesClassFilter } from "../../../lib/spellAccess";
import { useActorStore } from "../../../store/actorStore";
import { useUIStore } from "../../../store/uiStore";
import { Badge, FilterPanel, ItemList, PreviewCard, SearchInput } from "../../components";

const SCHOOL_5E_TO_ABBR: Record<string, keyof typeof SPELL_SCHOOL_LABELS> = {
  A: "abj",
  C: "con",
  D: "div",
  E: "enc",
  EV: "evo",
  I: "ill",
  N: "nec",
  T: "trs",
};

export function SpellImporter() {
  const { addItems, actor } = useActorStore();
  const { spellFilters, setSpellFilter, closeWizard, resetFilters, addToast } = useUIStore();
  const { spells, isLoading, error } = useSpells();
  const availableSources = useSourceCatalog();
  const {
    error: lookupError,
    isLoading: isLookupLoading,
    lookup: spellSourceLookup,
  } = useSpellSourceLookup();
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [previewSpell, setPreviewSpell] = useState<FiveEtoolsSpell | null>(null);

  const spellRecords = useMemo(
    () =>
      spells.map((spell) => ({
        classNames: getSpellClassNames(spell, spellSourceLookup),
        spell,
      })),
    [spellSourceLookup, spells],
  );

  const availableClasses = useMemo(() => {
    const names = new Map<string, string>();

    for (const record of spellRecords) {
      for (const className of record.classNames) {
        names.set(className.toLowerCase(), className);
      }
    }

    return Array.from(names.values()).sort((left, right) => left.localeCompare(right));
  }, [spellRecords]);

  const filteredSpells = useMemo(() => {
    return spellRecords
      .filter(({ spell }) => {
      const school = SCHOOL_5E_TO_ABBR[spell.school];

      if (spellFilters.search && !spell.name.toLowerCase().includes(spellFilters.search.toLowerCase())) {
        return false;
      }
      if (spellFilters.levels.length && !spellFilters.levels.includes(spell.level)) {
        return false;
      }
      if (spellFilters.schools.length && !spellFilters.schools.includes(school)) {
        return false;
      }
      if (!spellMatchesClassFilter(spell, spellSourceLookup, spellFilters.classes)) {
        return false;
      }
      if (spellFilters.sources.length && !spellFilters.sources.includes(spell.source)) {
        return false;
      }
      if (spellFilters.concentration !== null && Boolean(spell.concentration) !== spellFilters.concentration) {
        return false;
      }
      if (spellFilters.ritual !== null && Boolean(spell.ritual) !== spellFilters.ritual) {
        return false;
      }
      return true;
      })
      .map(({ spell }) => spell);
  }, [spellFilters, spellRecords, spellSourceLookup]);

  useEffect(() => {
    if (!previewSpell && filteredSpells.length) {
      setPreviewSpell(filteredSpells[0]);
    }
    if (previewSpell && !filteredSpells.some((spell) => getSpellKey(spell) === getSpellKey(previewSpell))) {
      setPreviewSpell(filteredSpells[0] ?? null);
    }
  }, [filteredSpells, previewSpell]);

  const existingSpellKeys = useMemo(() => {
    return new Set(
      actor.items
        .filter((item) => item.type === "spell")
        .map((item) => `${item.name}|${getItemSourceBook(item)}`),
    );
  }, [actor.items]);

  function toggleSelected(id: string) {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function addSelectedSpells() {
    const selectedSpells = filteredSpells.filter((spell) => selectedIds.has(getSpellKey(spell)));
    if (!selectedSpells.length) return;

    addItems(selectedSpells.map((spell) => convertSpell(spell)));
    addToast({
      durationMs: 3000,
      message: `Added ${selectedSpells.length} spell${selectedSpells.length === 1 ? "" : "s"} to the actor.`,
      type: "success",
    });
    setSelectedIds(new Set());
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
        <div>
          <h2 className="text-lg font-semibold text-stone-100">Spell Importer</h2>
          <p className="mt-1 text-sm text-stone-400">Browse 5etools spells, preview them, and add them directly to the actor.</p>
        </div>
        <button
          className="rounded-full border border-white/10 px-3 py-2 text-xs uppercase tracking-[0.16em] text-stone-400 transition hover:border-white/20 hover:text-stone-100"
          onClick={closeWizard}
          type="button"
        >
          Close
        </button>
      </div>

      <div className="border-b border-white/10 px-4 py-3">
        <SearchInput
          onChange={(value) => setSpellFilter("search", value)}
          placeholder="Search by spell name"
          value={spellFilters.search}
        />
      </div>

      {error ? (
        <div className="border-b border-red-400/20 bg-red-500/10 px-4 py-3 text-sm text-red-100">
          Spell data could not be loaded: {error}
        </div>
      ) : null}

      {lookupError ? (
        <div className="border-b border-amber-400/20 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">
          Spell access data could not be loaded, so class filtering may be incomplete: {lookupError}
        </div>
      ) : null}

      <div className="grid min-h-0 flex-1 grid-cols-1 xl:grid-cols-[18rem_minmax(0,1fr)] min-[1700px]:grid-cols-[18rem_minmax(0,1fr)_20rem]">
        <FilterPanel
          availableClasses={availableClasses}
          availableSources={availableSources}
          filters={spellFilters}
          onFilterChange={setSpellFilter}
          onReset={() => resetFilters("spell")}
        />

        <div className="flex min-h-0 min-w-0 flex-col">
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
            <div className="text-sm text-stone-300">
              {isLoading || isLookupLoading
                ? "Loading spells..."
                : `${filteredSpells.length} spell${filteredSpells.length === 1 ? "" : "s"} shown`}
            </div>
            <div className="text-xs uppercase tracking-[0.16em] text-amber-200/80">
              {selectedIds.size} selected
            </div>
          </div>

          <ItemList
            emptyMessage="No spells match the current filters."
            getKey={getSpellKey}
            isLoading={isLoading || isLookupLoading}
            items={filteredSpells}
            onSelect={(id) => {
              toggleSelected(id);
              const match = filteredSpells.find((spell) => getSpellKey(spell) === id);
              if (match) setPreviewSpell(match);
            }}
            onSelectAll={() =>
              setSelectedIds(
                selectedIds.size === filteredSpells.length
                  ? new Set()
                  : new Set(filteredSpells.map((spell) => getSpellKey(spell))),
              )
            }
            renderRow={(spell, isSelected) => {
              const spellKey = getSpellKey(spell);
              const alreadyAdded = existingSpellKeys.has(spellKey);
              return (
                <>
                  <input
                    checked={isSelected}
                    className="h-4 w-4 accent-amber-500"
                    onChange={() => undefined}
                    type="checkbox"
                  />
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <button
                      className="min-w-0 flex-1 text-left"
                      onClick={(event) => {
                        event.stopPropagation();
                        setPreviewSpell(spell);
                      }}
                      type="button"
                    >
                      <div className="truncate text-sm font-medium text-stone-100">{spell.name}</div>
                      <div className="mt-1 flex items-center gap-2 text-xs text-stone-500">
                        <span>{spell.level === 0 ? "Cantrip" : `Level ${spell.level}`}</span>
                        <span>{SPELL_SCHOOL_LABELS[SCHOOL_5E_TO_ABBR[spell.school]]}</span>
                      </div>
                    </button>
                    <Badge colorKey={spell.source} title={sourceJsonToFull(spell.source)}>
                      {sourceJsonToAbv(spell.source)}
                    </Badge>
                    {spell.concentration ? <Badge>C</Badge> : null}
                    {spell.ritual ? <Badge>R</Badge> : null}
                    {alreadyAdded ? (
                      <span className="rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-100">
                        Added
                      </span>
                    ) : null}
                  </div>
                </>
              );
            }}
            selectedIds={selectedIds}
          />

          <div className="flex items-center justify-between border-t border-white/10 px-4 py-3">
            <span className="text-sm text-stone-400">
              {selectedIds.size === 0
                ? "Select spells to add them to the actor."
                : `${selectedIds.size} spell${selectedIds.size === 1 ? "" : "s"} ready to import.`}
            </span>
            <div className="flex gap-2">
              <button
                className="rounded-full border border-white/10 px-4 py-2 text-xs uppercase tracking-[0.16em] text-stone-300 transition hover:border-white/20 hover:text-stone-100"
                onClick={closeWizard}
                type="button"
              >
                Done
              </button>
              <button
                className="rounded-full bg-amber-600 px-4 py-2 text-xs font-semibold uppercase tracking-[0.16em] text-white transition hover:bg-amber-500 disabled:cursor-not-allowed disabled:opacity-40"
                disabled={selectedIds.size === 0}
                onClick={addSelectedSpells}
                type="button"
              >
                Add Selected
              </button>
            </div>
          </div>
        </div>

        {previewSpell ? (
          <PreviewCard
            className="border-t border-white/10 xl:col-span-2 min-[1700px]:col-span-1 min-[1700px]:border-l min-[1700px]:border-t-0"
            descriptionHtml={renderEntries(previewSpell.entries ?? [])}
            isAdded={existingSpellKeys.has(getSpellKey(previewSpell))}
            metadata={[
              { label: "Level", value: previewSpell.level === 0 ? "Cantrip" : String(previewSpell.level) },
              { label: "School", value: SPELL_SCHOOL_LABELS[SCHOOL_5E_TO_ABBR[previewSpell.school]] },
              {
                label: "Casting Time",
                value: previewSpell.time?.[0] ? `${previewSpell.time[0].number} ${previewSpell.time[0].unit}` : "Special",
              },
              { label: "Range", value: formatSpellRange(previewSpell) },
              {
                label: "Source",
                value: `${sourceJsonToAbv(previewSpell.source)} • ${sourceJsonToFull(previewSpell.source)}${previewSpell.page ? `, p. ${previewSpell.page}` : ""}`,
              },
            ]}
            name={previewSpell.name}
            onAdd={() => addItems([convertSpell(previewSpell)])}
            type="Spell"
          />
        ) : (
          <div className="flex min-h-48 items-center justify-center border-t border-white/10 bg-black/20 px-6 text-center text-sm text-stone-500 xl:col-span-2 min-[1700px]:col-span-1 min-[1700px]:border-l min-[1700px]:border-t-0">
            Pick a spell to preview its description and metadata.
          </div>
        )}
      </div>
    </div>
  );
}

function getSpellKey(spell: FiveEtoolsSpell) {
  return `${spell.name}|${spell.source}`;
}

function getItemSourceBook(item: { system: unknown }) {
  const source = (item.system as { source?: { book?: string } }).source;
  return source?.book ?? "";
}

function formatSpellRange(spell: FiveEtoolsSpell) {
  if (spell.range.type === "self" || spell.range.type === "touch" || spell.range.type === "special") {
    return spell.range.type;
  }

  const distance = spell.range.distance;
  if (!distance) {
    return spell.range.type;
  }

  if (distance.type === "feet" || distance.type === "miles") {
    return `${distance.amount ?? 0} ${distance.type === "feet" ? "ft" : "mi"}`;
  }

  return distance.type;
}
