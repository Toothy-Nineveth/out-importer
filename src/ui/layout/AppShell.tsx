import { Component, useEffect, useMemo, useRef } from "react";
import type { ChangeEvent, ReactNode } from "react";
import type { AbilityKey, FoundryActorJSON, SkillKey } from "../../../specs/actor-schema";
import type { Toast, WizardType } from "../../../specs/store-interface";
import { abilityModifier, ExportValidationError, exportActor, proficiencyBonus, validateActor } from "../../core";
import { useDataLoader } from "../../hooks/useDataLoader";
import { useActorStore } from "../../store/actorStore";
import { useUIStore } from "../../store/uiStore";
import { AbilityBlock, Badge } from "../components";
import { ClassWizard } from "../wizards/ClassWizard";
import { SpellImporter } from "../wizards/SpellImporter";

const SKILL_LABELS: Record<SkillKey, { ability: AbilityKey; label: string }> = {
  acr: { ability: "dex", label: "Acrobatics" },
  ani: { ability: "wis", label: "Animal Handling" },
  arc: { ability: "int", label: "Arcana" },
  ath: { ability: "str", label: "Athletics" },
  dec: { ability: "cha", label: "Deception" },
  his: { ability: "int", label: "History" },
  ins: { ability: "wis", label: "Insight" },
  itm: { ability: "cha", label: "Intimidation" },
  inv: { ability: "int", label: "Investigation" },
  med: { ability: "wis", label: "Medicine" },
  nat: { ability: "int", label: "Nature" },
  per: { ability: "cha", label: "Performance" },
  prc: { ability: "wis", label: "Perception" },
  prf: { ability: "cha", label: "Persuasion" },
  rel: { ability: "int", label: "Religion" },
  slt: { ability: "dex", label: "Sleight of Hand" },
  ste: { ability: "dex", label: "Stealth" },
  sur: { ability: "wis", label: "Survival" },
};

const DAMAGE_TYPE_OPTIONS = [
  "acid",
  "bludgeoning",
  "cold",
  "fire",
  "force",
  "lightning",
  "necrotic",
  "piercing",
  "poison",
  "psychic",
  "radiant",
  "slashing",
  "thunder",
] as const;

const CONDITION_OPTIONS = [
  "blinded",
  "charmed",
  "deafened",
  "diseased",
  "exhaustion",
  "frightened",
  "grappled",
  "incapacitated",
  "invisible",
  "paralyzed",
  "petrified",
  "poisoned",
  "prone",
  "restrained",
  "stunned",
  "unconscious",
] as const;

const SPELLCASTING_OPTIONS: Array<{ label: string; value: FoundryActorJSON["system"]["attributes"]["spellcasting"] }> = [
  { label: "None", value: "" },
  { label: "Intelligence", value: "int" },
  { label: "Wisdom", value: "wis" },
  { label: "Charisma", value: "cha" },
];

export function AppShell() {
  const actor = useActorStore((state) => state.actor);
  const setAbilityProficiency = useActorStore((state) => state.setAbilityProficiency);
  const setAbilityScore = useActorStore((state) => state.setAbilityScore);
  const setAlignment = useActorStore((state) => state.setAlignment);
  const setAppearance = useActorStore((state) => state.setAppearance);
  const setBiography = useActorStore((state) => state.setBiography);
  const setName = useActorStore((state) => state.setName);
  const setPortrait = useActorStore((state) => state.setPortrait);
  const setSkillProficiency = useActorStore((state) => state.setSkillProficiency);
  const patchSystem = useActorStore((state) => state.patchSystem);
  const removeItem = useActorStore((state) => state.removeItem);

  const activeWizard = useUIStore((state) => state.activeWizard);
  const closeWizard = useUIStore((state) => state.closeWizard);
  const removeToast = useUIStore((state) => state.removeToast);
  const toasts = useUIStore((state) => state.toasts);
  const { errors, isBootstrapping, isLoading, loadStatus } = useDataLoader();

  const validationErrors = useMemo(() => validateActor(actor), [actor]);
  const characterLevel = actor.system.details.level
    ?? actor.items
      .filter((item) => item.type === "class")
      .reduce((total, item) => total + Number((item.system as Record<string, unknown>).levels ?? 0), 0);
  const derivedProfBonus = proficiencyBonus(Math.max(characterLevel || 1, 1));

  return (
    <div className="min-h-screen bg-transparent text-stone-100">
      <Toolbar />
      <div className="grid min-h-[calc(100vh-65px)] gap-6 px-4 py-4 xl:grid-cols-[minmax(0,1fr)_30rem]">
        <main className="space-y-6">
          {(isBootstrapping || isLoading) ? (
            <section className="sheet-panel flex items-center justify-between px-5 py-4">
              <div>
                <div className="section-title">Data Sync</div>
                <p className="mt-2 text-sm text-stone-300">
                  {isBootstrapping ? "Bootstrapping 5etools caches..." : "Refreshing cached 5etools data in the background."}
                </p>
              </div>
              <div className="text-xs uppercase tracking-[0.18em] text-amber-200/80">Loading</div>
            </section>
          ) : null}

          <section className="sheet-panel overflow-hidden">
            <div className="grid gap-0 lg:grid-cols-[minmax(0,1fr)_18rem]">
              <div className="space-y-5 p-5">
                <PanelHeading eyebrow="Identity" subtitle="This section is the core actor metadata that Foundry imports directly." title="Character Profile" />
                <div className="grid gap-4 md:grid-cols-2">
                  <LabeledField label="Name">
                    <input className="field-input" onChange={(event) => setName(event.target.value)} type="text" value={actor.name} />
                  </LabeledField>
                  <LabeledField label="Portrait URL">
                    <input className="field-input" onChange={(event) => setPortrait(event.target.value, event.target.value)} placeholder="https://..." type="url" value={actor.img} />
                  </LabeledField>
                  <LabeledField label="Race">
                    <input className="field-input" onChange={(event) => patchSystem({ details: { ...actor.system.details, race: event.target.value } })} type="text" value={actor.system.details.race} />
                  </LabeledField>
                  <LabeledField label="Background">
                    <input className="field-input" onChange={(event) => patchSystem({ details: { ...actor.system.details, background: event.target.value } })} type="text" value={actor.system.details.background} />
                  </LabeledField>
                  <LabeledField label="Alignment">
                    <input className="field-input" onChange={(event) => setAlignment(event.target.value)} type="text" value={actor.system.details.alignment} />
                  </LabeledField>
                  <LabeledField label="Appearance">
                    <input className="field-input" onChange={(event) => setAppearance(event.target.value)} type="text" value={actor.system.details.appearance} />
                  </LabeledField>
                </div>
                <LabeledField label="Biography">
                  <textarea className="field-input min-h-32" onChange={(event) => setBiography(event.target.value)} value={actor.system.details.biography.value} />
                </LabeledField>
              </div>
              <div className="border-t border-white/10 bg-black/25 p-5 lg:border-l lg:border-t-0">
                <div className="overflow-hidden rounded-[1.75rem] border border-white/10 bg-black/30">
                  <img alt={actor.name} className="h-72 w-full object-cover" src={actor.img} />
                </div>
                <div className="mt-5 grid gap-3">
                  <MetricCard label="Level" value={String(characterLevel || 1)} />
                  <MetricCard label="Proficiency" value={`+${actor.system.attributes.prof || derivedProfBonus}`} />
                  <MetricCard label="Items" value={String(actor.items.length)} />
                  <MetricCard label="Warnings" value={String(validationErrors.filter((entry) => entry.severity === "warning").length)} />
                </div>
              </div>
            </div>
          </section>

          <StatsSection actor={actor} characterLevel={characterLevel || 1} derivedProfBonus={derivedProfBonus} patchSystem={patchSystem} />
          <AbilitiesSection actor={actor} setAbilityProficiency={setAbilityProficiency} setAbilityScore={setAbilityScore} />
          <SkillsTraitsSection actor={actor} patchSystem={patchSystem} setSkillProficiency={setSkillProficiency} />
          <ItemsSpellsSection actor={actor} removeItem={removeItem} />
        </main>

        <aside className="sheet-panel min-h-[40rem] overflow-hidden">
          <InspectorPanel activeWizard={activeWizard} actor={actor} errors={errors} loadStatus={loadStatus} validationErrors={validationErrors} />
        </aside>
      </div>

      {activeWizard ? (
        <div className="fixed inset-3 z-30 sm:inset-5">
          <button
            aria-label="Close importer"
            className="absolute inset-0 rounded-[1.75rem] bg-black/70 backdrop-blur-sm"
            onClick={closeWizard}
            type="button"
          />
          <div className="relative mx-auto flex h-full max-w-7xl overflow-hidden rounded-[1.75rem] border border-white/10 bg-[#120d0a]/95 shadow-[0_30px_120px_rgba(0,0,0,0.55)]">
            <WizardPanelBoundary activeWizard={activeWizard} onClose={closeWizard}>
              {activeWizard === "class" ? (
                <ClassWizard />
              ) : activeWizard === "spell" ? (
                <SpellImporter />
              ) : (
                <InspectorPanel activeWizard={activeWizard} actor={actor} errors={errors} loadStatus={loadStatus} validationErrors={validationErrors} />
              )}
            </WizardPanelBoundary>
          </div>
        </div>
      ) : null}

      <ToastStack removeToast={removeToast} toasts={toasts} />
    </div>
  );
}

class WizardPanelBoundary extends Component<{ activeWizard: WizardType | null; children: ReactNode; onClose: () => void }, { hasError: boolean }> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidUpdate(prevProps: Readonly<{ activeWizard: WizardType | null }>) {
    if (prevProps.activeWizard !== this.props.activeWizard && this.state.hasError) {
      this.setState({ hasError: false });
    }
  }

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <div className="flex h-full flex-col">
        <div className="border-b border-white/10 px-5 py-4">
          <div className="section-title">Wizard Error</div>
          <h2 className="mt-2 text-xl font-semibold text-stone-100">The Importer Hit A Render Error</h2>
          <p className="mt-2 text-sm leading-6 text-stone-400">The main sheet is still safe. Close this wizard and reopen it after refreshing the app.</p>
        </div>
        <div className="flex-1 p-5">
          <button className="rounded-full border border-white/10 px-4 py-2 text-xs font-semibold uppercase tracking-[0.16em] text-stone-300 transition hover:border-white/20 hover:text-stone-100" onClick={this.props.onClose} type="button">Close Wizard</button>
        </div>
      </div>
    );
  }
}

function Toolbar() {
  const actor = useActorStore((state) => state.actor);
  const loadFromJSON = useActorStore((state) => state.loadFromJSON);
  const newCharacter = useActorStore((state) => state.newCharacter);
  const openWizard = useUIStore((state) => state.openWizard);
  const rulesVersion = useUIStore((state) => state.rulesVersion);
  const setRulesVersion = useUIStore((state) => state.setRulesVersion);
  const addToast = useUIStore((state) => state.addToast);
  const importRef = useRef<HTMLInputElement>(null);

  function handleExport() {
    try {
      exportActor(actor);
      addToast({ durationMs: 3000, message: `Exported ${actor.name || "actor"}.json`, type: "success" });
    } catch (error) {
      if (error instanceof ExportValidationError) {
        addToast({ durationMs: 7000, message: error.validationErrors.map((entry) => entry.message).join(" "), type: "error" });
      }
    }
  }

  function handleImport(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    void file.text().then((text) => {
      try {
        const parsed = JSON.parse(text) as FoundryActorJSON;
        loadFromJSON(parsed);
        addToast({ durationMs: 3000, message: `Loaded ${parsed.name || "actor"} from JSON.`, type: "success" });
      } catch {
        addToast({ durationMs: 5000, message: "That file is not a valid actor JSON document.", type: "error" });
      } finally {
        event.target.value = "";
      }
    });
  }

  const importButtons: Array<{ label: string; type: WizardType }> = [
    { label: "Class", type: "class" },
    { label: "Spell", type: "spell" },
    { label: "Background", type: "background" },
    { label: "Race", type: "race" },
    { label: "Feat", type: "feat" },
    { label: "Item", type: "item" },
  ];

  return (
    <header className="sticky top-0 z-20 border-b border-white/10 bg-[#120d0a]/90 backdrop-blur">
      <div className="flex flex-wrap items-center gap-3 px-4 py-3">
        <div className="mr-3">
          <div className="text-[11px] uppercase tracking-[0.24em] text-amber-200/70">Plutonium ADE</div>
          <div className="text-lg font-semibold text-stone-100">Actor Editor</div>
        </div>
        <div className="flex flex-wrap gap-2">
          {importButtons.map((button) => (
            <button className="rounded-full border border-white/10 bg-black/20 px-4 py-2 text-xs font-semibold uppercase tracking-[0.16em] text-stone-300 transition hover:border-white/20 hover:bg-black/30 hover:text-stone-100" key={button.type} onClick={() => openWizard(button.type)} type="button">
              Open {button.label}
            </button>
          ))}
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <button className="rounded-full border border-white/10 px-4 py-2 text-xs font-semibold uppercase tracking-[0.16em] text-stone-300 transition hover:border-white/20 hover:text-stone-100" onClick={newCharacter} type="button">New Actor</button>
          <button className="rounded-full border border-white/10 px-4 py-2 text-xs font-semibold uppercase tracking-[0.16em] text-stone-300 transition hover:border-white/20 hover:text-stone-100" onClick={() => importRef.current?.click()} type="button">Load JSON</button>
          <input accept=".json,application/json" className="hidden" onChange={handleImport} ref={importRef} type="file" />
          <div className="flex rounded-full border border-white/10 bg-black/20 p-1">
            {(["2014", "2024"] as const).map((version) => (
              <button className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] transition ${rulesVersion === version ? "bg-amber-600 text-white" : "text-stone-400 hover:text-stone-100"}`} key={version} onClick={() => setRulesVersion(version)} type="button">
                {version}
              </button>
            ))}
          </div>
          <button className="rounded-full bg-amber-600 px-5 py-2 text-xs font-semibold uppercase tracking-[0.16em] text-white transition hover:bg-amber-500" onClick={handleExport} type="button">Export JSON</button>
        </div>
      </div>
    </header>
  );
}

function PanelHeading({ eyebrow, subtitle, title }: { eyebrow: string; subtitle: string; title: string }) {
  return (
    <div>
      <div className="section-title">{eyebrow}</div>
      <h2 className="mt-2 text-2xl font-semibold text-stone-100">{title}</h2>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-stone-400">{subtitle}</p>
    </div>
  );
}

function MetricCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3">
      <div className="text-[11px] uppercase tracking-[0.18em] text-stone-500">{label}</div>
      <div className="mt-2 text-2xl font-semibold text-stone-100">{value}</div>
    </div>
  );
}

function NumberField({ label, onChange, value }: { label: string; onChange: (value: number) => void; value: number }) {
  return <LabeledField label={label}><input className="field-input" onChange={(event) => onChange(Number(event.target.value || 0))} type="number" value={value} /></LabeledField>;
}

function LabeledField({ children, label }: { children: React.ReactNode; label: string }) {
  return <label className="block"><div className="field-label mb-2">{label}</div>{children}</label>;
}

function CommaField({ label, onChange, value }: { label: string; onChange: (value: string[]) => void; value: string[] }) {
  return <LabeledField label={label}><input className="field-input" onChange={(event) => onChange(parseCommaList(event.target.value))} type="text" value={value.join(", ")} /></LabeledField>;
}

function MultiSelectField({ label, onChange, options, value }: { label: string; onChange: (value: string[]) => void; options: readonly string[]; value: string[] }) {
  return (
    <div>
      <div className="field-label mb-2">{label}</div>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => {
          const active = value.includes(option);
          return <button className={`pill-button ${active ? "pill-button-active" : "text-stone-300 hover:border-white/20 hover:bg-white/5"}`} key={option} onClick={() => onChange(active ? value.filter((item) => item !== option) : [...value, option])} type="button">{option}</button>;
        })}
      </div>
    </div>
  );
}

function EmptyState({ body, title }: { body: string; title: string }) {
  return <div className="rounded-2xl border border-dashed border-white/10 bg-black/10 px-5 py-6"><div className="text-sm font-semibold text-stone-200">{title}</div><p className="mt-2 text-sm leading-6 text-stone-500">{body}</p></div>;
}

function StatsSection({
  actor,
  characterLevel,
  derivedProfBonus,
  patchSystem,
}: {
  actor: FoundryActorJSON;
  characterLevel: number;
  derivedProfBonus: number;
  patchSystem: (patch: Record<string, unknown>) => void;
}) {
  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
      <section className="sheet-panel p-5">
        <PanelHeading eyebrow="Stats" subtitle="Manual editing keeps the exported actor shape stable even before the full class/background importers exist." title="Core Statistics" />
        <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <NumberField label="Level" onChange={(value) => patchSystem({ details: { ...actor.system.details, level: value } })} value={actor.system.details.level ?? characterLevel} />
          <NumberField label="Proficiency Bonus" onChange={(value) => patchSystem({ attributes: { ...actor.system.attributes, prof: value } })} value={actor.system.attributes.prof || derivedProfBonus} />
          <NumberField label="Armor Class" onChange={(value) => patchSystem({ attributes: { ...actor.system.attributes, ac: { ...actor.system.attributes.ac, flat: value } } })} value={actor.system.attributes.ac.flat ?? 10} />
          <NumberField label="Speed (ft)" onChange={(value) => patchSystem({ attributes: { ...actor.system.attributes, movement: { ...actor.system.attributes.movement, walk: value } } })} value={actor.system.attributes.movement.walk} />
          <NumberField label="HP Current" onChange={(value) => patchSystem({ attributes: { ...actor.system.attributes, hp: { ...actor.system.attributes.hp, value } } })} value={actor.system.attributes.hp.value} />
          <NumberField label="HP Max" onChange={(value) => patchSystem({ attributes: { ...actor.system.attributes, hp: { ...actor.system.attributes.hp, max: value } } })} value={actor.system.attributes.hp.max} />
          <LabeledField label="Spellcasting Ability">
            <select className="field-input" onChange={(event) => patchSystem({ attributes: { ...actor.system.attributes, spellcasting: event.target.value } })} value={actor.system.attributes.spellcasting}>
              {SPELLCASTING_OPTIONS.map((option) => <option key={option.label} value={option.value}>{option.label}</option>)}
            </select>
          </LabeledField>
          <LabeledField label="Inspiration">
            <button className={`field-input text-left ${actor.system.attributes.inspiration ? "border-amber-400/50 text-amber-100" : ""}`} onClick={() => patchSystem({ attributes: { ...actor.system.attributes, inspiration: !actor.system.attributes.inspiration } })} type="button">
              {actor.system.attributes.inspiration ? "Active" : "Inactive"}
            </button>
          </LabeledField>
        </div>
      </section>

      <section className="sheet-panel p-5">
        <PanelHeading eyebrow="Currency" subtitle="Foundry stores currency on the actor document, so this is easy to edit directly." title="Purse" />
        <div className="mt-5 grid gap-4 sm:grid-cols-5">
          {(["pp", "gp", "ep", "sp", "cp"] as const).map((coin) => (
            <NumberField key={coin} label={coin.toUpperCase()} onChange={(value) => patchSystem({ currency: { ...actor.system.currency, [coin]: value } })} value={actor.system.currency[coin]} />
          ))}
        </div>
      </section>
    </div>
  );
}

function AbilitiesSection({
  actor,
  setAbilityProficiency,
  setAbilityScore,
}: {
  actor: FoundryActorJSON;
  setAbilityProficiency: (ability: AbilityKey, proficient: 0 | 1) => void;
  setAbilityScore: (ability: AbilityKey, value: number) => void;
}) {
  return (
    <section className="sheet-panel p-5">
      <PanelHeading eyebrow="Abilities" subtitle="Ability scores and save proficiencies are already backed by the actor store." title="Ability Scores" />
      <div className="mt-5">
        <AbilityBlock abilities={actor.system.abilities} onChange={setAbilityScore} />
      </div>
      <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {(Object.keys(actor.system.abilities) as AbilityKey[]).map((ability) => (
          <button
            className={`rounded-2xl border px-4 py-3 text-left transition ${actor.system.abilities[ability].proficient ? "border-amber-400/40 bg-amber-500/10 text-amber-100" : "border-white/10 bg-black/20 text-stone-300 hover:border-white/20"}`}
            key={ability}
            onClick={() => setAbilityProficiency(ability, actor.system.abilities[ability].proficient ? 0 : 1)}
            type="button"
          >
            <div className="text-[11px] uppercase tracking-[0.18em] text-stone-500">{ability} save</div>
            <div className="mt-2 text-lg font-semibold">
              {formatModifier(abilityModifier(actor.system.abilities[ability].value) + (actor.system.abilities[ability].proficient ? actor.system.attributes.prof : 0))}
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}

function SkillsTraitsSection({
  actor,
  patchSystem,
  setSkillProficiency,
}: {
  actor: FoundryActorJSON;
  patchSystem: (patch: Record<string, unknown>) => void;
  setSkillProficiency: (skill: SkillKey, value: 0 | 1 | 2) => void;
}) {
  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
      <section className="sheet-panel p-5">
        <PanelHeading eyebrow="Skills" subtitle="This behaves like a compact character-sheet skill editor, with computed bonuses and expertise." title="Skill Proficiencies" />
        <div className="mt-5 grid gap-3 md:grid-cols-2">
          {(Object.entries(SKILL_LABELS) as Array<[SkillKey, { ability: AbilityKey; label: string }]>).map(([skill, meta]) => {
            const skillValue = actor.system.skills[skill]?.value ?? 0;
            const bonus = abilityModifier(actor.system.abilities[meta.ability].value) + skillValue * actor.system.attributes.prof;
            return (
              <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-black/20 px-4 py-3" key={skill}>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium text-stone-100">{meta.label}</div>
                  <div className="mt-1 text-xs uppercase tracking-[0.14em] text-stone-500">{meta.ability.toUpperCase()} • bonus {formatModifier(bonus)}</div>
                </div>
                <select className="field-input w-32" onChange={(event) => setSkillProficiency(skill, Number(event.target.value) as 0 | 1 | 2)} value={skillValue}>
                  <option value={0}>None</option>
                  <option value={1}>Proficient</option>
                  <option value={2}>Expertise</option>
                </select>
              </div>
            );
          })}
        </div>
      </section>

      <section className="sheet-panel p-5">
        <PanelHeading eyebrow="Traits" subtitle="Comma-separated helpers keep this usable even before the more advanced importers are in place." title="Languages And Defenses" />
        <div className="mt-5 space-y-4">
          <LabeledField label="Size">
            <select className="field-input" onChange={(event) => patchSystem({ traits: { ...actor.system.traits, size: event.target.value } })} value={actor.system.traits.size}>
              <option value="tiny">Tiny</option>
              <option value="sm">Small</option>
              <option value="med">Medium</option>
              <option value="lg">Large</option>
              <option value="huge">Huge</option>
              <option value="grg">Gargantuan</option>
            </select>
          </LabeledField>
          <CommaField label="Languages" onChange={(value) => patchSystem({ traits: { ...actor.system.traits, languages: { ...actor.system.traits.languages, value: value as unknown as typeof actor.system.traits.languages.value } } })} value={actor.system.traits.languages.value} />
          <MultiSelectField label="Damage Resistances" onChange={(value) => patchSystem({ traits: { ...actor.system.traits, dr: { ...actor.system.traits.dr, value: value as unknown as typeof actor.system.traits.dr.value } } })} options={DAMAGE_TYPE_OPTIONS} value={actor.system.traits.dr.value} />
          <MultiSelectField label="Damage Immunities" onChange={(value) => patchSystem({ traits: { ...actor.system.traits, di: { ...actor.system.traits.di, value: value as unknown as typeof actor.system.traits.di.value } } })} options={DAMAGE_TYPE_OPTIONS} value={actor.system.traits.di.value} />
          <MultiSelectField label="Condition Immunities" onChange={(value) => patchSystem({ traits: { ...actor.system.traits, ci: { ...actor.system.traits.ci, value: value as unknown as typeof actor.system.traits.ci.value } } })} options={CONDITION_OPTIONS} value={actor.system.traits.ci.value} />
        </div>
      </section>
    </div>
  );
}

function ItemsSpellsSection({ actor, removeItem }: { actor: FoundryActorJSON; removeItem: (itemId: string) => void }) {
  const spellItems = actor.items.filter((item) => item.type === "spell");
  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <section className="sheet-panel p-5">
        <PanelHeading eyebrow="Inventory" subtitle="Imported spells show up here immediately, and other imported item types will land in this same list." title="Items" />
        <div className="mt-5 space-y-3">
          {actor.items.length ? actor.items.map((item) => (
            <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-black/20 px-4 py-3" key={item._id ?? `${item.type}-${item.name}`}>
              <img alt={item.name} className="h-12 w-12 rounded-xl border border-white/10 bg-black/30 object-cover" src={item.img} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="truncate text-sm font-medium text-stone-100">{item.name}</span>
                  <Badge>{item.type}</Badge>
                </div>
                <div className="mt-1 text-xs uppercase tracking-[0.14em] text-stone-500">{getItemSourceBook(item) ?? "Custom"} {getItemSourcePage(item) ? `• p.${getItemSourcePage(item)}` : ""}</div>
              </div>
              {item._id ? <button className="rounded-full border border-white/10 px-3 py-2 text-xs uppercase tracking-[0.16em] text-stone-400 transition hover:border-red-400/40 hover:text-red-100" onClick={() => removeItem(item._id!)} type="button">Remove</button> : null}
            </div>
          )) : <EmptyState body="Use the spell importer or load an existing Foundry actor JSON to populate this list." title="No embedded items yet" />}
        </div>
      </section>

      <section className="sheet-panel p-5">
        <PanelHeading eyebrow="Spells" subtitle="Spell slots remain editable on the actor, and imported spell items stay visible here for quick inspection." title="Spellbook Snapshot" />
        <div className="mt-5 space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {(["spell1", "spell2", "spell3", "spell4", "spell5", "spell6", "spell7", "spell8", "spell9"] as const).map((slotKey) => {
              const slot = actor.system.spells[slotKey];
              return <div className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3" key={slotKey}><div className="text-[11px] uppercase tracking-[0.18em] text-stone-500">{slotKey.replace("spell", "Level ")}</div><div className="mt-2 text-lg font-semibold text-stone-100">{slot ? `${slot.value}/${slot.max}` : "0/0"}</div></div>;
            })}
          </div>
          <div className="space-y-3">
            {spellItems.length ? spellItems.map((item) => (
              <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-black/20 px-4 py-3" key={item._id ?? item.name}>
                <div><div className="text-sm font-medium text-stone-100">{item.name}</div><div className="mt-1 text-xs uppercase tracking-[0.14em] text-stone-500">{String(getSpellLevel(item) === 0 ? "Cantrip" : `Level ${getSpellLevel(item)}`)} • {getSpellSchool(item)}</div></div>
                <Badge>{getItemSourceBook(item) ?? "Spell"}</Badge>
              </div>
            )) : <EmptyState body="Open the spell importer from the toolbar to start filling this panel." title="No spells added yet" />}
          </div>
        </div>
      </section>
    </div>
  );
}

function InspectorPanel({
  activeWizard,
  actor,
  errors,
  loadStatus,
  validationErrors,
}: {
  activeWizard: WizardType | null;
  actor: FoundryActorJSON;
  errors: Record<string, string | undefined>;
  loadStatus: Record<string, string>;
  validationErrors: ReturnType<typeof validateActor>;
}) {
  const unavailableMessage = activeWizard && activeWizard !== "spell"
    ? `${activeWizard} importer is not implemented yet in this pass, so the sheet is acting as the manual editor for that part of the actor.`
    : "The right panel doubles as a build status and export inspector whenever a wizard is not open.";

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-white/10 px-5 py-4">
        <div className="section-title">Inspector</div>
        <h2 className="mt-2 text-xl font-semibold text-stone-100">Build Status And Export Preview</h2>
        <p className="mt-2 text-sm leading-6 text-stone-400">{unavailableMessage}</p>
      </div>
      <div className="flex-1 space-y-6 overflow-y-auto p-5">
        <section className="space-y-3">
          <h3 className="field-label">Validation</h3>
          {validationErrors.length ? validationErrors.map((error) => (
            <div className={`rounded-2xl border px-4 py-3 text-sm ${error.severity === "error" ? "border-red-400/30 bg-red-500/10 text-red-100" : "border-amber-400/30 bg-amber-500/10 text-amber-100"}`} key={`${error.field}-${error.message}`}>
              <div className="font-semibold">{error.field}</div>
              <div className="mt-1 text-sm">{error.message}</div>
            </div>
          )) : <EmptyState body="The current actor shape passes the built-in export validator." title="No validation problems" />}
        </section>
        <section className="space-y-3">
          <h3 className="field-label">Data Cache Status</h3>
          <div className="grid gap-3">
            {Object.entries(loadStatus).map(([key, status]) => (
              <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-black/20 px-4 py-3" key={key}>
                <span className="text-sm text-stone-100">{key}</span>
                <span className="text-xs uppercase tracking-[0.16em] text-stone-400">{status}</span>
              </div>
            ))}
          </div>
          {Object.values(errors).some(Boolean) ? <div className="rounded-2xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm text-red-100">{Object.entries(errors).filter(([, message]) => message).map(([key, message]) => `${key}: ${message}`).join(" ")}</div> : null}
        </section>
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="field-label">Actor JSON Preview</h3>
            <Badge>{actor.items.length} items</Badge>
          </div>
          <pre className="max-h-[32rem] overflow-auto rounded-2xl border border-white/10 bg-black/30 p-4 text-xs leading-6 text-stone-300">{JSON.stringify(actor, null, 2)}</pre>
        </section>
      </div>
    </div>
  );
}

function ToastStack({ removeToast, toasts }: { removeToast: (id: string) => void; toasts: Toast[] }) {
  useEffect(() => {
    const timers = toasts.map((toast) => window.setTimeout(() => removeToast(toast.id), toast.durationMs ?? 4000));
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [removeToast, toasts]);

  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-30 flex w-[26rem] max-w-[calc(100vw-2rem)] flex-col gap-3">
      {toasts.map((toast) => (
        <div
          className={`pointer-events-auto rounded-2xl border px-4 py-3 shadow-lg backdrop-blur ${toast.type === "error" ? "border-red-400/30 bg-red-500/12 text-red-50" : toast.type === "warning" ? "border-amber-400/30 bg-amber-500/12 text-amber-50" : toast.type === "success" ? "border-emerald-400/30 bg-emerald-500/12 text-emerald-50" : "border-white/10 bg-black/35 text-stone-100"}`}
          key={toast.id}
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-[11px] uppercase tracking-[0.18em] opacity-75">{toast.type}</div>
              <div className="mt-1 text-sm leading-6">{toast.message}</div>
            </div>
            <button className="text-xs uppercase tracking-[0.16em] opacity-70 transition hover:opacity-100" onClick={() => removeToast(toast.id)} type="button">Close</button>
          </div>
        </div>
      ))}
    </div>
  );
}

function parseCommaList(value: string): string[] {
  return value.split(",").map((entry) => entry.trim()).filter(Boolean);
}

function formatModifier(value: number): string {
  return value >= 0 ? `+${value}` : String(value);
}

function getItemSourceBook(item: { system: unknown }) {
  return (item.system as { source?: { book?: string } }).source?.book;
}

function getItemSourcePage(item: { system: unknown }) {
  return (item.system as { source?: { page?: string } }).source?.page;
}

function getSpellLevel(item: { system: unknown }) {
  return (item.system as { level?: number }).level ?? 0;
}

function getSpellSchool(item: { system: unknown }) {
  return (item.system as { school?: string }).school ?? "spell";
}
