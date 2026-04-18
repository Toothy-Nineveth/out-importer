import { useEffect, useMemo, useState } from "react";
import type { AbilityKey } from "../../../specs/actor-schema";
import type { SpellFilterState } from "../../../specs/store-interface";
import { useSourceMetadata } from "../../hooks/useDataLoader";
import {
  getQuickSelectedSources,
  getSourceQuickSelectValue,
  type SourceQuickSelectValue,
} from "../../lib/sourceFilters";
import { sourceJsonToAbv, sourceJsonToFull } from "../../lib/sourceMetadata";

interface FilterPanelProps {
  filters: SpellFilterState;
  onFilterChange: <K extends keyof SpellFilterState>(key: K, value: SpellFilterState[K]) => void;
  availableSources: string[];
  availableClasses: string[];
  onReset: () => void;
}

const SPELL_LEVELS = [
  { label: "Cantrip", value: 0 },
  { label: "1st", value: 1 },
  { label: "2nd", value: 2 },
  { label: "3rd", value: 3 },
  { label: "4th", value: 4 },
  { label: "5th", value: 5 },
  { label: "6th", value: 6 },
  { label: "7th", value: 7 },
  { label: "8th", value: 8 },
  { label: "9th", value: 9 },
];

const SCHOOL_OPTIONS = [
  { label: "Abjuration", value: "abj" },
  { label: "Conjuration", value: "con" },
  { label: "Divination", value: "div" },
  { label: "Enchantment", value: "enc" },
  { label: "Evocation", value: "evo" },
  { label: "Illusion", value: "ill" },
  { label: "Necromancy", value: "nec" },
  { label: "Transmutation", value: "trs" },
];

export function FilterPanel({
  availableClasses,
  availableSources,
  filters,
  onFilterChange,
  onReset,
}: FilterPanelProps) {
  return (
    <aside className="flex min-h-0 w-full min-w-0 shrink-0 flex-col border-b border-white/10 bg-black/15 xl:border-b-0 xl:border-r">
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
        <span className="section-title">Filters</span>
        <button
          className="text-xs text-stone-400 transition hover:text-stone-100"
          onClick={onReset}
          type="button"
        >
          Reset
        </button>
      </div>
      <div className="flex-1 space-y-5 overflow-y-auto px-4 py-4">
        <FilterSection title="Sources">
          <SourceFilterControls
            availableSources={availableSources}
            onChange={(value) => onFilterChange("sources", value)}
            selectedSources={filters.sources}
          />
        </FilterSection>

        <FilterSection title="Level">
          <MultiToggleGroup
            options={SPELL_LEVELS.map((option) => ({ label: option.label, value: option.value }))}
            selected={filters.levels}
            onChange={(value) => onFilterChange("levels", value as number[])}
          />
        </FilterSection>

        <FilterSection title="School">
          <MultiToggleGroup
            options={SCHOOL_OPTIONS}
            selected={filters.schools}
            onChange={(value) => onFilterChange("schools", value as string[])}
          />
        </FilterSection>

        <FilterSection title="Class">
          <MultiToggleGroup
            options={availableClasses.map((item) => ({ label: item, value: item.toLowerCase() }))}
            selected={filters.classes}
            onChange={(value) => onFilterChange("classes", value as string[])}
          />
        </FilterSection>

        <FilterSection title="Requirements">
          <div className="space-y-2">
            <BinaryToggle
              label="Concentration"
              value={filters.concentration}
              onChange={(value) => onFilterChange("concentration", value)}
            />
            <BinaryToggle
              label="Ritual"
              value={filters.ritual}
              onChange={(value) => onFilterChange("ritual", value)}
            />
          </div>
        </FilterSection>
      </div>
    </aside>
  );
}

export function SourceFilterControls({
  availableSources,
  onChange,
  selectedSources,
}: {
  availableSources: string[];
  onChange: (value: string[]) => void;
  selectedSources: string[];
}) {
  const { metadata } = useSourceMetadata();
  const [search, setSearch] = useState("");
  const quickSelectValue = useMemo(
    () => getSourceQuickSelectValue(availableSources, selectedSources),
    [availableSources, selectedSources],
  );
  const filteredSources = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();
    return availableSources.filter((source) => {
      if (!normalizedSearch) {
        return true;
      }

      const full = sourceJsonToFull(source).toLowerCase();
      const abbreviation = sourceJsonToAbv(source).toLowerCase();
      return source.toLowerCase().includes(normalizedSearch)
        || full.includes(normalizedSearch)
        || abbreviation.includes(normalizedSearch);
    });
  }, [availableSources, metadata, search]);

  return (
    <div className="space-y-3">
      <label className="block">
        <span className="field-label mb-2 block">Quick Select</span>
        <select
          className="field-input"
          onChange={(event) => {
            const value = event.target.value as SourceQuickSelectValue;
            if (value === "custom") {
              return;
            }

            onChange(getQuickSelectedSources(availableSources, value));
          }}
          value={quickSelectValue}
        >
          <option value="custom">Custom selection</option>
          <option value="all">All sources</option>
          <option value="2014">2014 sources</option>
          <option value="2024">2024 sources</option>
          <option value="clear">Clear selection</option>
        </select>
      </label>

      <SearchInput
        debounceMs={75}
        onChange={setSearch}
        placeholder="Filter sources"
        value={search}
      />

      <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.16em] text-stone-500">
        <span>{filteredSources.length} shown</span>
        <span>{selectedSources.length} selected</span>
      </div>

      <div className="max-h-60 space-y-2 overflow-y-auto pr-1">
        <div className="flex max-w-full flex-wrap gap-2">
          {filteredSources.map((source) => {
            const isActive = selectedSources.includes(source);
            const full = sourceJsonToFull(source);
            return (
              <button
                className={`rounded-2xl border px-3 py-2 text-left text-xs transition ${
                  isActive
                    ? "border-amber-400/50 bg-amber-500/10 text-amber-50"
                    : "border-white/10 bg-black/20 text-stone-300 hover:border-white/20 hover:bg-black/30"
                }`}
                key={source}
                onClick={() => {
                  onChange(
                    isActive
                      ? selectedSources.filter((entry) => entry !== source)
                      : [...selectedSources, source],
                  );
                }}
                title={`${full} (${source})`}
                type="button"
              >
                <div className="font-semibold uppercase tracking-[0.14em]">{sourceJsonToAbv(source)}</div>
                <div className="mt-1 max-w-[10rem] truncate text-[11px] normal-case tracking-normal text-stone-500">
                  {full}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function FilterSection({ children, title }: { children: React.ReactNode; title: string }) {
  return (
    <section className="space-y-2">
      <h3 className="field-label">{title}</h3>
      {children}
    </section>
  );
}

function MultiToggleGroup<TValue extends string | number>({
  onChange,
  options,
  selected,
}: {
  onChange: (value: TValue[]) => void;
  options: Array<TValue | { label: string; value: TValue }>;
  selected: TValue[];
}) {
  return (
    <div className="flex max-w-full flex-wrap gap-2">
      {options.map((option) => {
        const resolved = typeof option === "object" ? option : { label: String(option), value: option };
        const isActive = selected.includes(resolved.value);
        return (
          <button
            className={`pill-button ${isActive ? "pill-button-active" : "text-stone-300 hover:border-white/20 hover:bg-white/5"}`}
            key={String(resolved.value)}
            onClick={() => {
              onChange(
                isActive
                  ? selected.filter((item) => item !== resolved.value)
                  : [...selected, resolved.value],
              );
            }}
            type="button"
          >
            {resolved.label}
          </button>
        );
      })}
    </div>
  );
}

function BinaryToggle({
  label,
  onChange,
  value,
}: {
  label: string;
  onChange: (value: boolean | null) => void;
  value: boolean | null;
}) {
  const labelByState = value === null ? "Any" : value ? "Only" : "Exclude";
  return (
    <button
      className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-stone-200 transition hover:border-white/20 hover:bg-black/30"
      onClick={() => onChange(value === null ? true : value ? false : null)}
      type="button"
    >
      <span>{label}</span>
      <span className="text-xs uppercase tracking-[0.16em] text-stone-400">{labelByState}</span>
    </button>
  );
}

interface ItemListProps<T> {
  items: T[];
  selectedIds: Set<string>;
  onSelect: (id: string) => void;
  onSelectAll: () => void;
  getKey: (item: T) => string;
  renderRow: (item: T, isSelected: boolean) => React.ReactNode;
  isLoading?: boolean;
  emptyMessage?: string;
}

export function ItemList<T>({
  emptyMessage,
  getKey,
  isLoading,
  items,
  onSelect,
  onSelectAll,
  renderRow,
  selectedIds,
}: ItemListProps<T>) {
  if (isLoading) {
    return <div className="flex flex-1 items-center justify-center text-sm text-stone-400">Loading results...</div>;
  }

  if (!items.length) {
    return <div className="flex flex-1 items-center justify-center px-6 text-center text-sm text-stone-500">{emptyMessage ?? "No results found."}</div>;
  }

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-3 py-2 text-xs text-stone-400">
        <span>{items.length} results</span>
        <button className="transition hover:text-stone-200" onClick={onSelectAll} type="button">
          {selectedIds.size === items.length ? "Clear selection" : "Select all"}
        </button>
      </div>
      <div className="flex-1 overflow-y-auto">
        {items.map((item) => {
          const key = getKey(item);
          return (
            <button
              className={`import-row w-full text-left ${selectedIds.has(key) ? "bg-amber-500/10" : ""}`}
              key={key}
              onClick={() => onSelect(key)}
              type="button"
            >
              {renderRow(item, selectedIds.has(key))}
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface PreviewCardProps {
  name: string;
  type: string;
  img?: string;
  descriptionHtml: string;
  metadata?: Array<{ label: string; value: string }>;
  onAdd?: () => void;
  isAdded?: boolean;
  className?: string;
}

export function PreviewCard({
  className,
  descriptionHtml,
  img,
  isAdded,
  metadata,
  name,
  onAdd,
  type,
}: PreviewCardProps) {
  return (
    <aside className={`flex min-h-0 w-full shrink-0 flex-col bg-black/20 ${className ?? "border-l border-white/10 xl:w-80"}`}>
      <div className="border-b border-white/10 p-5">
        <div className="mb-4 overflow-hidden rounded-2xl border border-white/10 bg-black/30">
          {img ? (
            <img alt={name} className="h-40 w-full object-cover" src={img} />
          ) : (
            <div className="flex h-40 items-center justify-center text-sm text-stone-500">{type}</div>
          )}
        </div>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-lg font-semibold text-stone-100">{name}</h3>
            <p className="mt-1 text-xs uppercase tracking-[0.18em] text-stone-500">{type}</p>
          </div>
          {onAdd ? (
            <button
              className="rounded-full bg-amber-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-amber-500 disabled:cursor-not-allowed disabled:opacity-50"
              disabled={isAdded}
              onClick={onAdd}
              type="button"
            >
              {isAdded ? "Added" : "Add"}
            </button>
          ) : null}
        </div>
      </div>
      <div className="flex-1 overflow-y-auto p-5">
        {metadata?.length ? (
          <div className="mb-5 grid gap-2">
            {metadata.map((entry) => (
              <div className="flex items-center justify-between rounded-xl border border-white/10 bg-black/20 px-3 py-2" key={entry.label}>
                <span className="text-xs uppercase tracking-[0.16em] text-stone-500">{entry.label}</span>
                <span className="text-sm text-stone-100">{entry.value}</span>
              </div>
            ))}
          </div>
        ) : null}
        <div
          className="prose-card text-sm leading-6 text-stone-200"
          dangerouslySetInnerHTML={{ __html: descriptionHtml || "<p>No description available.</p>" }}
        />
      </div>
    </aside>
  );
}

export function ProgressSteps({ currentStep, steps }: { currentStep: number; steps: string[] }) {
  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-white/10 px-4 py-3">
      {steps.map((step, index) => (
        <div className="flex items-center gap-2" key={step}>
          <div
            className={`flex h-7 w-7 items-center justify-center rounded-full border text-xs font-semibold ${
              index < currentStep
                ? "border-emerald-400/50 bg-emerald-400/20 text-emerald-100"
                : index === currentStep
                  ? "border-amber-400/60 bg-amber-400/15 text-amber-100"
                  : "border-white/10 text-stone-500"
            }`}
          >
            {index + 1}
          </div>
          <span className={`text-xs uppercase tracking-[0.14em] ${index <= currentStep ? "text-stone-100" : "text-stone-500"}`}>
            {step}
          </span>
        </div>
      ))}
    </div>
  );
}

const ABILITY_LABELS: Record<AbilityKey, string> = {
  cha: "CHA",
  con: "CON",
  dex: "DEX",
  int: "INT",
  str: "STR",
  wis: "WIS",
};

export function AbilityBlock({
  abilities,
  onChange,
  readonly,
}: {
  abilities: Record<AbilityKey, { value: number; proficient?: 0 | 1 }>;
  onChange?: (ability: AbilityKey, value: number) => void;
  readonly?: boolean;
}) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
      {(Object.keys(ABILITY_LABELS) as AbilityKey[]).map((ability) => {
        const value = abilities[ability].value;
        const modifier = Math.floor((value - 10) / 2);
        return (
          <div className="rounded-2xl border border-white/10 bg-black/20 p-3 text-center" key={ability}>
            <div className="text-[11px] uppercase tracking-[0.22em] text-stone-500">{ABILITY_LABELS[ability]}</div>
            <div className="mt-2 text-3xl font-semibold text-stone-100">
              {modifier >= 0 ? `+${modifier}` : modifier}
            </div>
            {readonly ? (
              <div className="mt-2 text-sm text-stone-400">{value}</div>
            ) : (
              <input
                className="field-input mt-3 text-center"
                max={30}
                min={1}
                onChange={(event) => onChange?.(ability, Number(event.target.value))}
                type="number"
                value={value}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

const SOURCE_COLORS: Record<string, string> = {
  DMG: "border-orange-400/25 bg-orange-500/10 text-orange-100",
  PHB: "border-red-400/25 bg-red-500/10 text-red-100",
  SCAG: "border-emerald-400/25 bg-emerald-500/10 text-emerald-100",
  TCE: "border-sky-400/25 bg-sky-500/10 text-sky-100",
  XGE: "border-fuchsia-400/25 bg-fuchsia-500/10 text-fuchsia-100",
};

export function Badge({
  children,
  colorKey,
  title,
}: {
  children: React.ReactNode;
  colorKey?: string;
  title?: string;
}) {
  const text = typeof children === "string" ? children : "";
  const colorClass = SOURCE_COLORS[colorKey ?? text] ?? "border-white/10 bg-white/5 text-stone-300";
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] ${colorClass}`}
      title={title}
    >
      {children}
    </span>
  );
}

export function SearchInput({
  debounceMs = 150,
  onChange,
  placeholder = "Search...",
  value,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  debounceMs?: number;
}) {
  const [internalValue, setInternalValue] = useState(value);

  useEffect(() => {
    setInternalValue(value);
  }, [value]);

  useEffect(() => {
    const timeout = window.setTimeout(() => onChange(internalValue), debounceMs);
    return () => window.clearTimeout(timeout);
  }, [debounceMs, internalValue, onChange]);

  const hasValue = useMemo(() => internalValue.length > 0, [internalValue]);

  return (
    <label className="relative block">
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-stone-500">Search</span>
      <input
        className="field-input pl-16 pr-10"
        onChange={(event) => setInternalValue(event.target.value)}
        placeholder={placeholder}
        type="search"
        value={internalValue}
      />
      {hasValue ? (
        <button
          className="absolute right-3 top-1/2 -translate-y-1/2 text-xs uppercase tracking-[0.16em] text-stone-500 transition hover:text-stone-100"
          onClick={() => {
            setInternalValue("");
            onChange("");
          }}
          type="button"
        >
          Clear
        </button>
      ) : null}
    </label>
  );
}
