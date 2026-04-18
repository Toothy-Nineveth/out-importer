import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import type { AbilityKey, FoundryActorJSON, FoundryItem, SkillKey } from "../../../../specs/actor-schema";
import type { ASIChoice } from "../../../../specs/converter-interface";
import type { FiveEtoolsClass, FiveEtoolsClassFeature, FiveEtoolsFeat, FiveEtoolsOptionalFeature, FiveEtoolsSpell, FiveEtoolsSubclass } from "../../../../specs/5etools-schema";
import { convertClass, convertFeat, convertItem, convertSpell } from "../../../converters";
import { abilityModifier, proficiencyBonus } from "../../../core";
import { renderEntries } from "../../../core/renderEntries";
import { useSourceCatalog, useSpellSourceLookup } from "../../../hooks/useDataLoader";
import {
  ABILITY_SCORE_LEVELS,
  findSpellByReference,
  getActorTotalLevel,
  getAdditionalSpellReferencesForLevel,
  getClassHitDiceLabel,
  getClassKey,
  getClassSpellTableGroup,
  getFeatureKey,
  getFeaturesForLevel,
  getOptionalFeatureChoiceGroups,
  getOptionalFeatureKey,
  getSpellKey,
  getSpellSelectionMeta,
  getSpellcastingMode,
  getSubclassKey,
  getSubclassUnlockLevel,
  isClassSupportedByWizard,
  matchesSourceFilter,
  PREPARED_CLASS_IDENTIFIERS,
  sortByNameThenSource,
  SPELLBOOK_CLASS_IDENTIFIERS,
  toIdentifier,
} from "../../../lib/classProgression";
import { SPELL_SCHOOL_LABELS } from "../../../lib/imageResolver";
import { sourceJsonToAbv, sourceJsonToFull } from "../../../lib/sourceMetadata";
import { findItemByReference, formatEntryLabel, getStartingEquipmentBlocks, resolveStartingEquipmentCandidates, type StartingEquipmentBlock, type StartingEquipmentEntry } from "../../../lib/startingEquipment";
import { spellMatchesClassAccess } from "../../../lib/spellAccess";
import { useActorStore } from "../../../store/actorStore";
import { useDataStore, useUIStore } from "../../../store/uiStore";
import { Badge, ProgressSteps, PreviewCard, SearchInput, SourceFilterControls } from "../../components";

const TOP_LEVEL_STEPS = ["Setup", "Level Loop"];
const SCHOOL_5E_TO_ABBR: Record<string, keyof typeof SPELL_SCHOOL_LABELS> = { A: "abj", C: "con", D: "div", E: "enc", EV: "evo", I: "ill", N: "nec", T: "trs" };
const HP_MODE_OPTIONS = [
  { label: "Take Average", value: "avg" },
  { label: "Minimum", value: "min" },
  { label: "Maximum", value: "max" },
  { label: "Roll", value: "roll" },
  { label: "Roll (Custom Formula)", value: "custom" },
  { label: "Do Not Increase HP", value: "none" },
] as const;
const STAGE_LABELS = { equipment: "Equipment", features: "Features", hp: "HP", review: "Review", skills: "Skills", spells: "Spells", subclass: "Subclass" } as const;
const ABILITY_OPTIONS: AbilityKey[] = ["str", "dex", "con", "int", "wis", "cha"];
const ABILITY_LABELS: Record<AbilityKey, string> = { cha: "CHA", con: "CON", dex: "DEX", int: "INT", str: "STR", wis: "WIS" };
const SKILL_NAME_TO_KEY: Record<string, SkillKey> = {
  acrobatics: "acr",
  "animal handling": "ani",
  arcana: "arc",
  athletics: "ath",
  deception: "dec",
  history: "his",
  insight: "ins",
  intimidation: "itm",
  investigation: "inv",
  medicine: "med",
  nature: "nat",
  perception: "prc",
  performance: "per",
  persuasion: "prf",
  religion: "rel",
  "sleight of hand": "slt",
  stealth: "ste",
  survival: "sur",
};
const SKILL_LABELS: Record<SkillKey, string> = {
  acr: "Acrobatics",
  ani: "Animal Handling",
  arc: "Arcana",
  ath: "Athletics",
  dec: "Deception",
  his: "History",
  ins: "Insight",
  itm: "Intimidation",
  inv: "Investigation",
  med: "Medicine",
  nat: "Nature",
  per: "Performance",
  prc: "Perception",
  prf: "Persuasion",
  rel: "Religion",
  slt: "Sleight of Hand",
  ste: "Stealth",
  sur: "Survival",
};

type StageType = keyof typeof STAGE_LABELS;
type HpMode = "avg" | "min" | "max" | "roll" | "custom" | "none";
type Phase = "level" | "setup";
type AsiUiChoice = { mode: "asi"; primary: AbilityKey; secondary: AbilityKey; split: boolean } | { mode: "feat"; featKey: string };
type EquipmentSelections = { itemRefs: Record<string, string>; optionKeys: Record<string, string> };
type LevelChoiceState = { autoSpellKeys: string[]; equipment: EquipmentSelections; hpCustomFormula: string; hpMode: HpMode; selectedOptionalFeatureKeys: string[]; selectedSpellKeys: string[] };
type LevelStage = { key: string; type: StageType };
type SpellSelectionCounts = { byLevel: Record<number, number>; cantrips: number; leveled: number; total: number };

export function ClassWizard() {
  const actor = useActorStore((state) => state.actor);
  const addItems = useActorStore((state) => state.addItems);
  const patchSystem = useActorStore((state) => state.patchSystem);
  const recalculateSpellSlots = useActorStore((state) => state.recalculateSpellSlots);
  const updateItem = useActorStore((state) => state.updateItem);
  const addToast = useUIStore((state) => state.addToast);
  const closeWizard = useUIStore((state) => state.closeWizard);

  const classes = useDataStore((state) => state.classes);
  const subclasses = useDataStore((state) => state.subclasses);
  const classFeatures = useDataStore((state) => state.classFeatures);
  const feats = useDataStore((state) => state.feats);
  const items = useDataStore((state) => state.items);
  const optionalFeatures = useDataStore((state) => state.optionalFeatures);
  const spells = useDataStore((state) => state.spells);
  const availableSources = useSourceCatalog();
  const { error: lookupError, isLoading: spellLookupLoading, lookup: spellSourceLookup } = useSpellSourceLookup();

  const [phase, setPhase] = useState<Phase>("setup");
  const [classSearch, setClassSearch] = useState("");
  const [classSourceFilters, setClassSourceFilters] = useState<string[]>([]);
  const [selectedClassKey, setSelectedClassKey] = useState("");
  const [targetLevel, setTargetLevel] = useState(1);
  const [selectedSubclassKey, setSelectedSubclassKey] = useState("");
  const [currentLevel, setCurrentLevel] = useState(1);
  const [currentStageIndex, setCurrentStageIndex] = useState(0);
  const [skillSelections, setSkillSelections] = useState<Set<SkillKey>>(new Set());
  const [asiChoices, setAsiChoices] = useState<Record<number, AsiUiChoice>>({});
  const [levelChoices, setLevelChoices] = useState<Record<number, LevelChoiceState>>({});
  const [spellSearch, setSpellSearch] = useState("");
  const [spellSourceFilters, setSpellSourceFilters] = useState<string[]>([]);
  const [previewSpellKey, setPreviewSpellKey] = useState("");

  const supportedClasses = useMemo(() => classes.filter((cls) => isClassSupportedByWizard(cls) && matchesSourceFilter(cls.source, classSourceFilters)), [classSourceFilters, classes]);
  const filteredClasses = useMemo(() => supportedClasses.filter((cls) => !classSearch || cls.name.toLowerCase().includes(classSearch.toLowerCase())).sort(sortByNameThenSource), [classSearch, supportedClasses]);
  const selectedClass = useMemo(() => supportedClasses.find((cls) => getClassKey(cls) === selectedClassKey) ?? null, [selectedClassKey, supportedClasses]);
  const currentClassItem = useMemo(() => selectedClass ? actor.items.find((item) => item.type === "class" && (item.system as { identifier?: string }).identifier === toIdentifier(selectedClass.name)) ?? null : null, [actor.items, selectedClass]);
  const currentClassLevel = Number((currentClassItem?.system as { levels?: number } | undefined)?.levels ?? 0);
  const existingTotalLevel = getActorTotalLevel(actor);
  const hasAnyClass = actor.items.some((item) => item.type === "class");
  const availableSubclasses = useMemo(() => !selectedClass ? [] : subclasses.filter((subclass) => subclass.className === selectedClass.name && (!subclass.classSource || subclass.classSource === selectedClass.source)).sort(sortByNameThenSource), [selectedClass, subclasses]);
  const selectedSubclass = useMemo(() => availableSubclasses.find((subclass) => getSubclassKey(subclass) === selectedSubclassKey) ?? null, [availableSubclasses, selectedSubclassKey]);
  const classSpellList = useMemo(() => !selectedClass ? [] : spells.filter((spell) => spellMatchesClassAccess(spell, spellSourceLookup, selectedClass, selectedSubclass)).sort((l, r) => l.level - r.level || sortByNameThenSource(l, r)), [selectedClass, selectedSubclass, spellSourceLookup, spells]);
  const existingSpellKeys = useMemo(() => new Set(actor.items.filter((item) => item.type === "spell").map((item) => `${item.name}|${((item.system as { source?: { book?: string } }).source?.book ?? "")}`)), [actor.items]);
  const availableSkillChoices = useMemo(() => Array.from(new Set((selectedClass?.startingProficiencies?.skills?.[0]?.choose?.from ?? []).map(mapSkillNameToKey).filter((skill): skill is SkillKey => Boolean(skill)))), [selectedClass]);
  const requiredSkillCount = selectedClass?.startingProficiencies?.skills?.[0]?.choose?.count ?? 0;
  const startingEquipmentBlocks = useMemo(() => selectedClass ? getStartingEquipmentBlocks(selectedClass) : [], [selectedClass]);
  const knownSpellNameSet = useMemo(() => new Set([...actor.items.filter((item) => item.type === "spell").map((item) => item.name.toLowerCase()), ...Object.values(levelChoices).flatMap((choice) => [...choice.selectedSpellKeys.map((key) => key.split("|")[0].toLowerCase()), ...choice.autoSpellKeys.map((key) => key.split("|")[0].toLowerCase())])]), [actor.items, levelChoices]);
  const currentStages = useMemo(() => buildLevelStages({ availableSubclasses, classFeatures, currentClassLevel, currentLevel, hasAnyClass, knownSpellNameSet, optionalFeatures, requiredSkillCount, selectedClass, selectedSubclass, startingEquipmentBlocks }), [availableSubclasses, classFeatures, currentClassLevel, currentLevel, hasAnyClass, knownSpellNameSet, optionalFeatures, requiredSkillCount, selectedClass, selectedSubclass, startingEquipmentBlocks]);
  const currentStage = currentStages[currentStageIndex] ?? null;
  const currentChoice = useMemo(() => getOrCreateLevelChoice(levelChoices[currentLevel]), [currentLevel, levelChoices]);
  const currentLevelFeatures = useMemo(() => !selectedClass ? [] : getFeaturesForLevel({ classFeatures, cls: selectedClass, level: currentLevel, subclass: selectedSubclass }), [classFeatures, currentLevel, selectedClass, selectedSubclass]);
  const currentLevelOptionalGroups = useMemo(() => !selectedClass ? [] : getOptionalFeatureChoiceGroups({ cls: selectedClass, currentLevel: currentLevel - 1, knownSpellNames: knownSpellNameSet, optionalFeatures, subclass: selectedSubclass, targetLevel: currentLevel }), [currentLevel, knownSpellNameSet, optionalFeatures, selectedClass, selectedSubclass]);
  const currentLevelSpellMeta = useMemo(() => !selectedClass ? null : getSpellSelectionMeta({ actorAbilityScores: getProjectedAbilityValues(actor, asiChoices, currentLevel - 1), currentLevel: currentLevel - 1, selectedClass, selectedSubclass, targetLevel: currentLevel }), [actor, asiChoices, currentLevel, selectedClass, selectedSubclass]);
  const currentLevelAutoSpells = useMemo(() => !selectedClass || !currentLevelSpellMeta ? [] : [...getAdditionalSpellReferencesForLevel({ entity: selectedClass, nextLevel: currentLevel, nextSpellLevel: currentLevelSpellMeta.spellLevelHigh, previousLevel: currentLevel - 1, previousSpellLevel: currentLevelSpellMeta.spellLevelLow }), ...(selectedSubclass ? getAdditionalSpellReferencesForLevel({ entity: selectedSubclass, nextLevel: currentLevel, nextSpellLevel: currentLevelSpellMeta.spellLevelHigh, previousLevel: currentLevel - 1, previousSpellLevel: currentLevelSpellMeta.spellLevelLow }) : [])], [currentLevel, currentLevelSpellMeta, selectedClass, selectedSubclass]);
  const currentLevelAutoSpellEntries = useMemo(() => currentLevelAutoSpells.map((ref) => { const spell = findSpellByReference(classSpellList, ref.source ? `${ref.name}|${ref.source}` : ref.name) ?? findSpellByReference(spells, ref.source ? `${ref.name}|${ref.source}` : ref.name); return spell ? { ref, spell } : null; }).filter((entry): entry is { ref: (typeof currentLevelAutoSpells)[number]; spell: FiveEtoolsSpell } => Boolean(entry)), [classSpellList, currentLevelAutoSpells, spells]);
  const currentLevelManualSpells = useMemo(() => !currentLevelSpellMeta ? [] : classSpellList.filter((spell) => spell.level === 0 ? currentLevelSpellMeta.cantripDelta > 0 : spell.level <= currentLevelSpellMeta.spellLevelHigh), [classSpellList, currentLevelSpellMeta]);
  const filteredCurrentLevelSpells = useMemo(() => currentLevelManualSpells.filter((spell) => (!spellSearch || spell.name.toLowerCase().includes(spellSearch.toLowerCase())) && (!spellSourceFilters.length || spellSourceFilters.includes(spell.source))), [currentLevelManualSpells, spellSearch, spellSourceFilters]);
  const currentPreviewSpell = useMemo(() => filteredCurrentLevelSpells.find((spell) => getSpellKey(spell) === previewSpellKey) ?? filteredCurrentLevelSpells[0] ?? currentLevelAutoSpellEntries[0]?.spell ?? null, [currentLevelAutoSpellEntries, filteredCurrentLevelSpells, previewSpellKey]);
  const spellTableGroup = useMemo(() => selectedClass ? getClassSpellTableGroup(selectedClass, selectedSubclass) : null, [selectedClass, selectedSubclass]);
  const spellSelectionCounts = useMemo(() => getSpellSelectionCounts(currentChoice, classSpellList), [classSpellList, currentChoice]);
  const spellRequirements = useMemo(() => getSpellRequirements(currentLevelSpellMeta), [currentLevelSpellMeta]);
  const currentHpGainPreview = useMemo(() => selectedClass ? getHpGainForLevel(actor, selectedClass, currentLevel, currentChoice, currentClassLevel, hasAnyClass) : 0, [actor, currentChoice, currentClassLevel, currentLevel, hasAnyClass, selectedClass]);

  useEffect(() => {
    if (currentPreviewSpell) setPreviewSpellKey(getSpellKey(currentPreviewSpell));
  }, [currentPreviewSpell]);

  useEffect(() => {
    if (selectedSubclassKey && !availableSubclasses.some((subclass) => getSubclassKey(subclass) === selectedSubclassKey)) {
      setSelectedSubclassKey("");
    }
  }, [availableSubclasses, selectedSubclassKey]);

  useEffect(() => {
    if (currentStage?.type !== "spells" || !currentLevelAutoSpellEntries.length) return;
    setLevelChoices((current) => ({ ...current, [currentLevel]: { ...getOrCreateLevelChoice(current[currentLevel]), autoSpellKeys: Array.from(new Set(currentLevelAutoSpellEntries.map((entry) => getSpellKey(entry.spell)))) } }));
  }, [currentLevel, currentLevelAutoSpellEntries, currentStage]);

  function setLevelChoice(level: number, updater: (current: LevelChoiceState) => LevelChoiceState) {
    setLevelChoices((current) => ({ ...current, [level]: updater(getOrCreateLevelChoice(current[level])) }));
  }

  function handleSelectClass(cls: FiveEtoolsClass) {
    const existingLevel = Number(((actor.items.find((item) => item.type === "class" && (item.system as { identifier?: string }).identifier === toIdentifier(cls.name))?.system as { levels?: number } | undefined)?.levels ?? 0));
    setSelectedClassKey(getClassKey(cls));
    setSelectedSubclassKey("");
    setTargetLevel(Math.max(existingLevel + 1, 1));
    setCurrentLevel(Math.max(existingLevel + 1, 1));
    setCurrentStageIndex(0);
    setSkillSelections(new Set());
    setAsiChoices({});
    setLevelChoices({});
    setSpellSearch("");
    setSpellSourceFilters([]);
  }

  function handleBack() {
    if (phase === "setup") return closeWizard();
    if (currentStageIndex > 0) return setCurrentStageIndex((value) => value - 1);
    if (currentLevel > Math.max(currentClassLevel + 1, 1)) {
      setCurrentLevel((value) => value - 1);
      return setCurrentStageIndex(0);
    }
    setPhase("setup");
  }

  function canAdvance() {
    if (phase === "setup") return Boolean(selectedClass) && targetLevel > currentClassLevel;
    if (!currentStage) return false;
    if (currentStage.type === "skills") return skillSelections.size === requiredSkillCount;
    if (currentStage.type === "equipment") return validateEquipmentStage(currentChoice.equipment, startingEquipmentBlocks, items);
    if (currentStage.type === "subclass") return Boolean(selectedSubclassKey);
    if (currentStage.type === "spells") return validateSpellStage(currentChoice, classSpellList, currentLevelSpellMeta);
    if (currentStage.type === "features") return validateFeatureStage(currentLevel, currentChoice, currentLevelOptionalGroups, asiChoices, feats);
    return true;
  }

  function handleNext() {
    if (phase === "setup") {
      setPhase("level");
      setCurrentLevel(Math.max(currentClassLevel + 1, 1));
      setCurrentStageIndex(0);
      return;
    }
    if (!canAdvance()) return;
    if (currentStageIndex < currentStages.length - 1) return setCurrentStageIndex((value) => value + 1);
    if (currentLevel < targetLevel) {
      setCurrentLevel((value) => value + 1);
      setCurrentStageIndex(0);
      return;
    }
    handleImport();
  }

  function handleImport() {
    if (!selectedClass) return;
    const selectedOptionalFeatureEntries = aggregateSelectedOptionalFeatures(levelChoices, optionalFeatures);
    const selectedFeatureEntries = aggregateClassFeatures(targetLevel, currentClassLevel, selectedClass, selectedSubclass, classFeatures);
    const selectedEquipmentItems = aggregateSelectedEquipmentItems(levelChoices, startingEquipmentBlocks, items);
    const manualSpells = aggregateManualSpells(levelChoices, classSpellList).filter((spell) => !existingSpellKeys.has(getSpellKey(spell)));
    const autoSpells = aggregateAutoSpells(levelChoices, [...classSpellList, ...spells]).filter((spell) => !existingSpellKeys.has(getSpellKey(spell)) && !manualSpells.some((entry) => getSpellKey(entry) === getSpellKey(spell)));
    const converterAsiChoices = buildAsiConversionChoices(asiChoices, feats);
    const result = convertClass(selectedClass, { asiChoices: converterAsiChoices, classFeatures: selectedFeatureEntries, currentLevel: currentClassLevel, selectedEquipmentItems, selectedOptionalFeatures: selectedOptionalFeatureEntries, selectedSpells: manualSpells, subclass: selectedSubclass ?? undefined, targetLevel });
    const cleanedSystemPatch = sanitizeClassSystemPatch(result.actorSystemUpdates, actor.items.filter((item) => item.type === "class").length, currentClassLevel);
    const abilityValuePatch = buildAbilityValuePatch(actor, asiChoices);
    const hpPatch = buildHpPatch(actor, selectedClass, currentClassLevel, levelChoices, hasAnyClass);
    const newTotalLevel = existingTotalLevel + (targetLevel - currentClassLevel);
    const skillPatch = !hasAnyClass && currentClassLevel === 0 && skillSelections.size ? { skills: Object.fromEntries(Array.from(skillSelections).map((skill) => [skill, { ...actor.system.skills[skill], value: 1 }])) } : {};
    patchSystem({ ...cleanedSystemPatch, ...skillPatch, abilities: { ...(cleanedSystemPatch.abilities as Record<string, unknown> | undefined), ...abilityValuePatch }, attributes: { ...actor.system.attributes, ...(cleanedSystemPatch.attributes as Record<string, unknown> | undefined), ...hpPatch, prof: proficiencyBonus(Math.max(newTotalLevel, 1)) }, details: { ...actor.system.details, ...(cleanedSystemPatch.details as Record<string, unknown> | undefined), level: newTotalLevel } });
    if (currentClassItem?._id) updateItem(currentClassItem._id, { flags: result.classItem.flags, img: result.classItem.img, name: result.classItem.name, system: result.classItem.system });
    else addItems([result.classItem]);
    if (result.subclassItem) {
      const existingSubclass = actor.items.find((item) => item.type === "subclass" && (item.system as { classIdentifier?: string }).classIdentifier === toIdentifier(selectedClass.name));
      if (existingSubclass?._id) updateItem(existingSubclass._id, { flags: result.subclassItem.flags, img: result.subclassItem.img, name: result.subclassItem.name, system: result.subclassItem.system });
      else addItems([result.subclassItem]);
    }
    addItems([...result.items.filter((item) => item.type !== "class" && item.type !== "subclass"), ...autoSpells.map((spell) => convertSpell(spell, { isAlwaysPrepared: true, isPrepared: true, parentClassName: selectedClass.name, parentClassSource: selectedClass.source, parentSubclassName: selectedSubclass?.name, parentSubclassSource: selectedSubclass?.source, preparationMode: getPreparationModeForIdentifier(toIdentifier(selectedClass.name)) }))]);
    recalculateSpellSlots();
    if (autoSpells.length) addToast({ durationMs: 5000, message: `Automatically added ${autoSpells.length} subclass or feature spell${autoSpells.length === 1 ? "" : "s"}.`, type: "success" });
    addToast({ durationMs: 5000, message: `${selectedClass.name} imported through level ${targetLevel}.`, type: "success" });
    closeWizard();
  }

  function renderSetup(): ReactNode {
    return (
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.2fr)_22rem]">
        <section className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
            <SearchInput onChange={setClassSearch} placeholder="Search classes" value={classSearch} />
            <SourceFilterControls availableSources={availableSources} onChange={setClassSourceFilters} selectedSources={classSourceFilters} />
          </div>

          <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
            {filteredClasses.map((cls) => {
              const isActive = selectedClassKey === getClassKey(cls);
              const spellMode = getSpellcastingMode(cls);
              return (
                <button
                  className={`rounded-3xl border p-4 text-left transition ${isActive ? "border-amber-400/50 bg-amber-500/10" : "border-white/10 bg-black/20 hover:border-white/20 hover:bg-black/30"}`}
                  key={getClassKey(cls)}
                  onClick={() => handleSelectClass(cls)}
                  type="button"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-base font-semibold text-stone-100">{cls.name}</div>
                      <div className="mt-1 text-xs uppercase tracking-[0.18em] text-stone-500">{getClassHitDiceLabel(cls)}</div>
                    </div>
                    <Badge colorKey={cls.source} title={sourceJsonToFull(cls.source)}>
                      {sourceJsonToAbv(cls.source)}
                    </Badge>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-2 text-sm text-stone-300">
                    <WizardInfo label="Subclass" value={`Lv ${getSubclassUnlockLevel(cls)}`} />
                    <WizardInfo label="Casting" value={spellMode === "none" ? "No" : spellMode} />
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        <section className="rounded-3xl border border-white/10 bg-black/20 p-5">
          <PanelTitle eyebrow="Selection" title={selectedClass ? selectedClass.name : "Pick a class"} />
          {selectedClass ? (
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-3">
                <SummaryStat label="Current Class Level" value={String(currentClassLevel)} />
                <SummaryStat label="Actor Total Level" value={String(existingTotalLevel)} />
                <SummaryStat label="Hit Die" value={getClassHitDiceLabel(selectedClass)} />
                <SummaryStat label="Subclass Unlock" value={`Level ${getSubclassUnlockLevel(selectedClass)}`} />
              </div>

              <NumberInput label="Target Level" max={20} min={Math.max(currentClassLevel + 1, 1)} onChange={setTargetLevel} value={targetLevel} />

              <div className="rounded-2xl border border-white/10 bg-black/20 p-4 text-sm text-stone-300">
                <div className="field-label">Import Summary</div>
                <p className="mt-2 leading-6 text-stone-400">
                  The wizard will walk from level {Math.max(currentClassLevel + 1, 1)} through level {targetLevel}, asking for each level&apos;s HP, subclass, spells, features, and review choices in sequence.
                </p>
              </div>
            </div>
          ) : (
            <p className="mt-3 text-sm leading-6 text-stone-400">
              Choose a supported class on the left to begin the level-by-level import flow.
            </p>
          )}
        </section>
      </div>
    );
  }
  function renderLevelStage(): ReactNode {
    if (!selectedClass || !currentStage) return null;

    const isAsiLevel = ABILITY_SCORE_LEVELS.includes(currentLevel as (typeof ABILITY_SCORE_LEVELS)[number]);
    const currentAsiChoice = asiChoices[currentLevel];

    if (currentStage.type === "hp") {
      return (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_18rem]">
          <section className="space-y-5 rounded-3xl border border-white/10 bg-black/20 p-5">
            <PanelTitle eyebrow={`Level ${currentLevel}`} title="Hit Points Increase Mode" />
            <p className="text-sm leading-6 text-stone-400">
              Choose how HP should increase for this level. The first level of a primary class is treated as max hit die plus Constitution.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              {HP_MODE_OPTIONS.map((option) => (
                <button
                  className={`rounded-2xl border px-4 py-3 text-left transition ${currentChoice.hpMode === option.value ? "border-amber-400/50 bg-amber-500/10" : "border-white/10 bg-black/20 hover:border-white/20"}`}
                  key={option.value}
                  onClick={() => setLevelChoice(currentLevel, (choice) => ({ ...choice, hpMode: option.value }))}
                  type="button"
                >
                  <div className="text-sm font-medium text-stone-100">{option.label}</div>
                </button>
              ))}
            </div>
            {currentChoice.hpMode === "custom" ? (
              <label className="block">
                <span className="field-label mb-2 block">Custom Roll Formula</span>
                <input className="field-input" onChange={(event) => setLevelChoice(currentLevel, (choice) => ({ ...choice, hpCustomFormula: event.target.value }))} placeholder="Example: 1d8 + 2" type="text" value={currentChoice.hpCustomFormula} />
              </label>
            ) : null}
          </section>
          <aside className="space-y-3 rounded-3xl border border-white/10 bg-black/20 p-5">
            <PanelTitle eyebrow="Preview" title="HP Outcome" />
            <SummaryStat label="Gain This Level" value={currentHpGainPreview >= 0 ? `+${currentHpGainPreview}` : String(currentHpGainPreview)} />
            <SummaryStat label="Projected Max HP" value={String(actor.system.attributes.hp.max + currentHpGainPreview)} />
            <SummaryStat label="Con Modifier" value={String(abilityModifier(actor.system.abilities.con.value))} />
          </aside>
        </div>
      );
    }

    if (currentStage.type === "skills") {
      return (
        <section className="rounded-3xl border border-white/10 bg-black/20 p-5">
          <PanelTitle eyebrow={`Level ${currentLevel}`} title="Skill Proficiencies" />
          <p className="mt-2 text-sm leading-6 text-stone-400">Choose {requiredSkillCount} class skill proficienc{requiredSkillCount === 1 ? "y" : "ies"}.</p>
          <div className="mt-5 flex flex-wrap gap-2">
            {availableSkillChoices.map((skill) => {
              const isActive = skillSelections.has(skill);
              const disabled = !isActive && skillSelections.size >= requiredSkillCount;
              return (
                <button
                  className={`pill-button ${isActive ? "pill-button-active" : "text-stone-300 hover:border-white/20 hover:bg-white/5"} ${disabled ? "cursor-not-allowed opacity-40" : ""}`}
                  disabled={disabled}
                  key={skill}
                  onClick={() => setSkillSelections((current) => {
                    const next = new Set(current);
                    if (next.has(skill)) next.delete(skill);
                    else if (next.size < requiredSkillCount) next.add(skill);
                    return next;
                  })}
                  type="button"
                >
                  {SKILL_LABELS[skill]}
                </button>
              );
            })}
          </div>
        </section>
      );
    }

    if (currentStage.type === "equipment") {
      return (
        <section className="rounded-3xl border border-white/10 bg-black/20 p-5">
          <PanelTitle eyebrow={`Level ${currentLevel}`} title="Starting Equipment" />
          <p className="mt-2 text-sm leading-6 text-stone-400">
            Resolve the class&apos;s starting gear choices. Fixed items are included automatically, and broad categories prompt you to choose the exact item to convert.
          </p>
          <div className="mt-5 space-y-4">
            {startingEquipmentBlocks.map((block) => {
              const selectedOptionKey = currentChoice.equipment.optionKeys[block.id] ?? block.options[0]?.key ?? "_";
              const selectedOption = block.options.find((option) => option.key === selectedOptionKey) ?? block.options[0];
              return (
                <div className="rounded-2xl border border-white/10 bg-black/20 p-4" key={block.id}>
                  <div className="field-label mb-3">{block.mode === "choice" ? "Choose one option" : "Included"}</div>
                  <div className="space-y-3">
                    {block.options.map((option) => (
                      <button
                        className={`w-full rounded-2xl border px-4 py-3 text-left transition ${selectedOptionKey === option.key ? "border-amber-400/50 bg-amber-500/10" : "border-white/10 bg-black/20 hover:border-white/20"}`}
                        key={option.key}
                        onClick={() => setLevelChoice(currentLevel, (choice) => ({ ...choice, equipment: { ...choice.equipment, optionKeys: { ...choice.equipment.optionKeys, [block.id]: option.key } } }))}
                        type="button"
                      >
                        <div className="text-sm text-stone-100">{option.label}</div>
                      </button>
                    ))}
                  </div>
                  {selectedOption?.entries.some((entry) => entry.kind === "equipmentType") ? (
                    <div className="mt-4 grid gap-4">
                      {selectedOption.entries.filter((entry) => entry.kind === "equipmentType").map((entry, index) => {
                        const candidates = resolveStartingEquipmentCandidates(entry, items);
                        const entryId = `${block.id}:${selectedOption.key}:${index}`;
                        return (
                          <label className="block" key={entryId}>
                            <span className="field-label mb-2 block">{formatEntryLabel(entry)}</span>
                            <select className="field-input" onChange={(event) => setLevelChoice(currentLevel, (choice) => ({ ...choice, equipment: { ...choice.equipment, itemRefs: { ...choice.equipment.itemRefs, [entryId]: event.target.value } } }))} value={currentChoice.equipment.itemRefs[entryId] ?? ""}>
                              <option value="">Select item</option>
                              {candidates.map((candidate) => <option key={`${candidate.name}|${candidate.source}`} value={`${candidate.name}|${candidate.source}`}>{candidate.name} ({candidate.source})</option>)}
                            </select>
                          </label>
                        );
                      })}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </section>
      );
    }

    if (currentStage.type === "subclass") {
      return (
        <section className="rounded-3xl border border-white/10 bg-black/20 p-5">
          <PanelTitle eyebrow={`Level ${currentLevel}`} title={selectedClass.subclassTitle ?? "Subclass"} />
          <p className="mt-2 text-sm leading-6 text-stone-400">Pick the subclass that should apply from level {currentLevel} onward.</p>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {availableSubclasses.map((subclass) => {
              const active = selectedSubclassKey === getSubclassKey(subclass);
              return (
                <button
                  className={`rounded-3xl border p-4 text-left transition ${active ? "border-amber-400/50 bg-amber-500/10" : "border-white/10 bg-black/20 hover:border-white/20 hover:bg-black/30"}`}
                  key={getSubclassKey(subclass)}
                  onClick={() => setSelectedSubclassKey(getSubclassKey(subclass))}
                  type="button"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-base font-semibold text-stone-100">{subclass.name}</div>
                      <div className="mt-1 text-xs uppercase tracking-[0.18em] text-stone-500">{subclass.shortName}</div>
                    </div>
                    <Badge>{subclass.source}</Badge>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      );
    }

    if (currentStage.type === "spells") {
      const selectedSpellSet = new Set(currentChoice.selectedSpellKeys);
      const fixedLevelSummaries = Object.entries(spellRequirements.fixedByLevel).filter(([, count]) => count > 0).map(([level, count]) => `${count} level ${level}`);
      return (
        <div className="space-y-5">
          {lookupError ? <div className="rounded-2xl border border-amber-400/20 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">Spell access data is incomplete: {lookupError}</div> : null}
          {!!currentLevelAutoSpellEntries.length ? <div className="rounded-2xl border border-emerald-400/20 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-100">Automatically added this level: {currentLevelAutoSpellEntries.map((entry) => entry.spell.name).join(", ")}.</div> : null}
          <div className="grid min-h-0 gap-5 xl:grid-cols-[18rem_minmax(0,1fr)] min-[1700px]:grid-cols-[18rem_minmax(0,1fr)_22rem]">
            <aside className="space-y-4 rounded-3xl border border-white/10 bg-black/20 p-4">
              <PanelTitle eyebrow={`Level ${currentLevel}`} title="Spell Filters" />
              <SearchInput onChange={setSpellSearch} placeholder="Search spells" value={spellSearch} />
              <SourceFilterControls availableSources={availableSources} onChange={setSpellSourceFilters} selectedSources={spellSourceFilters} />
            </aside>
            <section className="min-h-0 rounded-3xl border border-white/10 bg-black/20">
              <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
                <div>
                  <div className="text-sm font-medium text-stone-100">Available Spells</div>
                  <div className="text-xs text-stone-500">{spellLookupLoading ? "Loading access data..." : `${filteredCurrentLevelSpells.length} result${filteredCurrentLevelSpells.length === 1 ? "" : "s"}`}</div>
                </div>
                <button className="text-xs uppercase tracking-[0.16em] text-stone-400 transition hover:text-stone-100" onClick={() => setLevelChoice(currentLevel, (choice) => ({ ...choice, selectedSpellKeys: [] }))} type="button">Clear</button>
              </div>
              <div className="grid grid-cols-[minmax(0,1.4fr)_7rem_7rem_8rem_6rem] gap-2 border-b border-white/10 px-4 py-2 text-[11px] uppercase tracking-[0.18em] text-stone-500">
                <span>Name</span><span>Time</span><span>School</span><span>Range</span><span>Source</span>
              </div>
              <div className="max-h-[32rem] overflow-y-auto">
                {filteredCurrentLevelSpells.length ? filteredCurrentLevelSpells.map((spell) => {
                  const key = getSpellKey(spell);
                  const active = selectedSpellSet.has(key);
                  const alreadyAdded = existingSpellKeys.has(key);
                  return (
                    <button
                      className={`grid w-full grid-cols-[minmax(0,1.4fr)_7rem_7rem_8rem_6rem] gap-2 border-b border-white/5 px-4 py-3 text-left transition ${active ? "bg-amber-500/10" : "hover:bg-white/5"}`}
                      key={key}
                      onClick={() => {
                        setPreviewSpellKey(key);
                        setLevelChoice(currentLevel, (choice) => ({ ...choice, selectedSpellKeys: choice.selectedSpellKeys.includes(key) ? choice.selectedSpellKeys.filter((entry) => entry !== key) : [...choice.selectedSpellKeys, key] }));
                      }}
                      type="button"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium text-stone-100">{spell.name}</div>
                        <div className="mt-1 text-xs text-stone-500">{spell.level === 0 ? "Cantrip" : `Level ${spell.level}`}{alreadyAdded ? " • already on actor" : ""}</div>
                      </div>
                      <div className="text-sm text-stone-300">{formatCastingTime(spell)}</div>
                      <div className="text-sm text-stone-300">{SPELL_SCHOOL_LABELS[SCHOOL_5E_TO_ABBR[spell.school]]}</div>
                      <div className="text-sm text-stone-300">{formatSpellRange(spell)}</div>
                      <div className="text-sm text-stone-300" title={sourceJsonToFull(spell.source)}>{sourceJsonToAbv(spell.source)}</div>
                    </button>
                  );
                }) : <div className="px-4 py-8 text-center text-sm text-stone-500">No spells match the current filters.</div>}
              </div>
            </section>
            <div className="min-h-0 rounded-3xl border border-white/10 bg-black/20">
              <div className="space-y-4 border-b border-white/10 p-4">
                <PanelTitle eyebrow="Quota" title="This Level's Spell Choices" />
                <div className="grid grid-cols-2 gap-3">
                  <SummaryStat label="Cantrips to Learn" value={String(spellRequirements.cantrips)} />
                  <SummaryStat label="Spells to Learn" value={String(spellRequirements.leveled)} />
                  <SummaryStat label="Selected Cantrips" value={String(spellSelectionCounts.cantrips)} />
                  <SummaryStat label="Selected Spells" value={String(spellSelectionCounts.leveled)} />
                </div>
                {fixedLevelSummaries.length ? <div className="rounded-2xl border border-white/10 bg-black/20 p-3 text-sm text-stone-300">Fixed selections required: {fixedLevelSummaries.join(", ")}.</div> : null}
              </div>
              {spellTableGroup ? (
                <div className="border-b border-white/10 p-4">
                  <div className="field-label mb-3">Class Spell Table</div>
                  <div className="overflow-x-auto">
                    <table className="min-w-full text-left text-sm">
                      <thead className="text-stone-500">
                        <tr><th className="pb-2 pr-3 font-medium">Level</th>{spellTableGroup.colLabels.map((label, index) => <th className="pb-2 pr-3 font-medium" key={`${label}-${index}`}>{label}</th>)}</tr>
                      </thead>
                      <tbody>
                        {(spellTableGroup.rowsSpellProgression ?? spellTableGroup.rows ?? []).map((row, index) => (
                          <tr className={index + 1 === currentLevel ? "text-amber-100" : "text-stone-300"} key={`row-${index}`}>
                            <td className="border-t border-white/5 py-2 pr-3 font-medium">{index + 1}</td>
                            {row.map((cell, cellIndex) => <td className="border-t border-white/5 py-2 pr-3" key={`cell-${index}-${cellIndex}`}>{String(cell)}</td>)}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : null}
              {currentPreviewSpell ? <PreviewCard className="w-full border-l-0 xl:col-span-2 min-[1700px]:col-span-1" descriptionHtml={renderEntries(currentPreviewSpell.entries ?? [])} isAdded={selectedSpellSet.has(getSpellKey(currentPreviewSpell))} metadata={[{ label: "Level", value: currentPreviewSpell.level === 0 ? "Cantrip" : String(currentPreviewSpell.level) }, { label: "School", value: SPELL_SCHOOL_LABELS[SCHOOL_5E_TO_ABBR[currentPreviewSpell.school]] }, { label: "Cast Time", value: formatCastingTime(currentPreviewSpell) }, { label: "Range", value: formatSpellRange(currentPreviewSpell) }, { label: "Source", value: `${sourceJsonToAbv(currentPreviewSpell.source)} • ${sourceJsonToFull(currentPreviewSpell.source)}${currentPreviewSpell.page ? `, p. ${currentPreviewSpell.page}` : ""}` }]} name={currentPreviewSpell.name} onAdd={() => {
                const key = getSpellKey(currentPreviewSpell);
                setLevelChoice(currentLevel, (choice) => ({ ...choice, selectedSpellKeys: choice.selectedSpellKeys.includes(key) ? choice.selectedSpellKeys.filter((entry) => entry !== key) : [...choice.selectedSpellKeys, key] }));
              }} type="Spell" /> : null}
            </div>
          </div>
        </div>
      );
    }

    if (currentStage.type === "features") {
      return (
        <section className="rounded-3xl border border-white/10 bg-black/20 p-5">
          <PanelTitle eyebrow={`Level ${currentLevel}`} title="Class Features and Choices" />
          {currentLevelFeatures.length ? <div className="mt-5 grid gap-4 xl:grid-cols-2">{currentLevelFeatures.map((feature) => <article className="rounded-2xl border border-white/10 bg-black/20 p-4" key={getFeatureKey(feature)}><div className="flex items-start justify-between gap-3"><div><div className="text-sm font-semibold text-stone-100">{feature.name}</div><div className="mt-1 text-xs uppercase tracking-[0.18em] text-stone-500">{feature.subclassShortName ? `${feature.className} / ${feature.subclassShortName}` : feature.className}</div></div><Badge colorKey={feature.source} title={sourceJsonToFull(feature.source)}>{sourceJsonToAbv(feature.source)}</Badge></div><div className="prose-card mt-3 text-sm leading-6 text-stone-300" dangerouslySetInnerHTML={{ __html: renderEntries(feature.entries ?? []) }} /></article>)}</div> : <div className="mt-5 rounded-2xl border border-white/10 bg-black/20 p-4 text-sm text-stone-400">No passive class features were detected for this level beyond the explicit choices below.</div>}
          {currentLevelOptionalGroups.length ? <div className="mt-5 space-y-4">{currentLevelOptionalGroups.map((group) => {
            const selectedForGroup = currentChoice.selectedOptionalFeatureKeys.filter((key) => group.options.some((option) => getOptionalFeatureKey(option) === key));
            return <div className="rounded-2xl border border-white/10 bg-black/20 p-4" key={group.key}><div className="flex items-center justify-between gap-3"><div><div className="text-sm font-semibold text-stone-100">{group.name}</div><div className="mt-1 text-xs uppercase tracking-[0.18em] text-stone-500">Choose {group.count} of {group.options.length}</div></div><div className="text-xs text-stone-400">{selectedForGroup.length}/{group.count}</div></div><div className="mt-4 grid gap-3 sm:grid-cols-2">{group.options.map((option) => {
              const key = getOptionalFeatureKey(option);
              const active = selectedForGroup.includes(key);
              const disabled = !active && selectedForGroup.length >= group.count;
              return <button className={`rounded-2xl border p-4 text-left transition ${active ? "border-amber-400/50 bg-amber-500/10" : "border-white/10 bg-black/20 hover:border-white/20"} ${disabled ? "cursor-not-allowed opacity-40" : ""}`} disabled={disabled} key={key} onClick={() => setLevelChoice(currentLevel, (choice) => {
                const groupKeys = new Set(group.options.map((entry) => getOptionalFeatureKey(entry)));
                const next = choice.selectedOptionalFeatureKeys.filter((entry) => !groupKeys.has(entry));
                const nextGroup = active ? selectedForGroup.filter((entry) => entry !== key) : [...selectedForGroup, key];
                return { ...choice, selectedOptionalFeatureKeys: [...next, ...nextGroup] };
              })} type="button"><div className="flex items-start justify-between gap-3"><div className="text-sm font-semibold text-stone-100">{option.name}</div><Badge>{option.source}</Badge></div><div className="prose-card mt-3 line-clamp-4 text-sm leading-6 text-stone-300" dangerouslySetInnerHTML={{ __html: renderEntries(option.entries ?? []) }} /></button>;
            })}</div></div>;
          })}</div> : null}
          {isAsiLevel ? <div className="mt-5 rounded-2xl border border-white/10 bg-black/20 p-4"><div className="text-sm font-semibold text-stone-100">Ability Score Improvement</div><div className="mt-4 flex flex-wrap gap-2"><button className={`pill-button ${currentAsiChoice?.mode !== "feat" ? "pill-button-active" : "text-stone-300 hover:border-white/20 hover:bg-white/5"}`} onClick={() => setAsiChoices((current) => ({ ...current, [currentLevel]: current[currentLevel]?.mode === "asi" ? current[currentLevel] : { mode: "asi", primary: "str", secondary: "dex", split: true } }))} type="button">Increase abilities</button><button className={`pill-button ${currentAsiChoice?.mode === "feat" ? "pill-button-active" : "text-stone-300 hover:border-white/20 hover:bg-white/5"}`} onClick={() => setAsiChoices((current) => ({ ...current, [currentLevel]: { featKey: current[currentLevel]?.mode === "feat" ? current[currentLevel].featKey : "", mode: "feat" } }))} type="button">Take a feat</button></div>{currentAsiChoice?.mode === "feat" ? <label className="mt-4 block"><span className="field-label mb-2 block">Feat</span><select className="field-input" onChange={(event) => setAsiChoices((current) => ({ ...current, [currentLevel]: { featKey: event.target.value, mode: "feat" } }))} value={currentAsiChoice.featKey}><option value="">Select feat</option>{feats.sort(sortByNameThenSource).map((feat) => <option key={`${feat.name}|${feat.source}`} value={`${feat.name}|${feat.source}`}>{feat.name} ({feat.source})</option>)}</select></label> : <div className="mt-4 grid gap-4 md:grid-cols-2"><label className="block"><span className="field-label mb-2 block">Primary Ability</span><select className="field-input" onChange={(event) => setAsiChoices((current) => ({ ...current, [currentLevel]: { mode: "asi", primary: event.target.value as AbilityKey, secondary: current[currentLevel]?.mode === "asi" ? current[currentLevel].secondary : "dex", split: current[currentLevel]?.mode === "asi" ? current[currentLevel].split : true } }))} value={currentAsiChoice?.mode === "asi" ? currentAsiChoice.primary : "str"}>{ABILITY_OPTIONS.map((ability) => <option key={ability} value={ability}>{ABILITY_LABELS[ability]}</option>)}</select></label><label className="block"><span className="field-label mb-2 block">Secondary Ability</span><select className="field-input" onChange={(event) => setAsiChoices((current) => ({ ...current, [currentLevel]: { mode: "asi", primary: current[currentLevel]?.mode === "asi" ? current[currentLevel].primary : "str", secondary: event.target.value as AbilityKey, split: current[currentLevel]?.mode === "asi" ? current[currentLevel].split : true } }))} value={currentAsiChoice?.mode === "asi" ? currentAsiChoice.secondary : "dex"}>{ABILITY_OPTIONS.map((ability) => <option key={ability} value={ability}>{ABILITY_LABELS[ability]}</option>)}</select></label><button className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-left text-sm text-stone-200 transition hover:border-white/20" onClick={() => setAsiChoices((current) => { const existing = current[currentLevel]?.mode === "asi" ? current[currentLevel] : { mode: "asi" as const, primary: "str" as AbilityKey, secondary: "dex" as AbilityKey, split: true }; return { ...current, [currentLevel]: { ...existing, split: !existing.split } }; })} type="button">{currentAsiChoice?.mode === "asi" && !currentAsiChoice.split ? "Applying +2 to one ability" : "Split as +1 / +1"}</button></div>}</div> : null}
        </section>
      );
    }

    const selectedEquipmentSummary = summarizeEquipmentChoice(currentChoice.equipment, startingEquipmentBlocks, items);
    const selectedOptionalFeatures = currentChoice.selectedOptionalFeatureKeys.map((key) => optionalFeatures.find((feature) => getOptionalFeatureKey(feature) === key)?.name).filter((name): name is string => Boolean(name));
    const selectedSpellNames = currentChoice.selectedSpellKeys.map((key) => classSpellList.find((spell) => getSpellKey(spell) === key)?.name).filter((name): name is string => Boolean(name));
    return (
      <section className="rounded-3xl border border-white/10 bg-black/20 p-5">
        <PanelTitle eyebrow={`Level ${currentLevel}`} title="Review This Level" />
        <div className="mt-5 grid gap-4 xl:grid-cols-2">
          <div className="rounded-2xl border border-white/10 bg-black/20 p-4"><div className="field-label">HP</div><div className="mt-2 text-sm text-stone-300">{HP_MODE_OPTIONS.find((option) => option.value === currentChoice.hpMode)?.label ?? "Take Average"} ({currentHpGainPreview >= 0 ? `+${currentHpGainPreview}` : currentHpGainPreview} HP)</div></div>
          {skillSelections.size ? <div className="rounded-2xl border border-white/10 bg-black/20 p-4"><div className="field-label">Skills</div><div className="mt-2 text-sm text-stone-300">{Array.from(skillSelections).map((skill) => SKILL_LABELS[skill]).join(", ")}</div></div> : null}
          {selectedSubclass ? <div className="rounded-2xl border border-white/10 bg-black/20 p-4"><div className="field-label">Subclass</div><div className="mt-2 text-sm text-stone-300">{selectedSubclass.name}</div></div> : null}
          {selectedEquipmentSummary.length ? <div className="rounded-2xl border border-white/10 bg-black/20 p-4"><div className="field-label">Equipment</div><div className="mt-2 text-sm text-stone-300">{selectedEquipmentSummary.join(", ")}</div></div> : null}
          {(selectedSpellNames.length || currentChoice.autoSpellKeys.length) ? <div className="rounded-2xl border border-white/10 bg-black/20 p-4"><div className="field-label">Spells</div><div className="mt-2 text-sm text-stone-300">{[...selectedSpellNames, ...currentChoice.autoSpellKeys.map((key) => spells.find((spell) => getSpellKey(spell) === key)?.name).filter((name): name is string => Boolean(name))].join(", ")}</div></div> : null}
          {(currentLevelFeatures.length || selectedOptionalFeatures.length || currentAsiChoice) ? <div className="rounded-2xl border border-white/10 bg-black/20 p-4"><div className="field-label">Features and Choices</div><div className="mt-2 space-y-2 text-sm text-stone-300">{currentLevelFeatures.length ? <div>{currentLevelFeatures.map((feature) => feature.name).join(", ")}</div> : null}{selectedOptionalFeatures.length ? <div>Selected: {selectedOptionalFeatures.join(", ")}</div> : null}{currentAsiChoice?.mode === "feat" ? <div>Feat: {feats.find((feat) => `${feat.name}|${feat.source}` === currentAsiChoice.featKey)?.name ?? "Unselected"}</div> : null}{currentAsiChoice?.mode === "asi" ? <div>ASI: {currentAsiChoice.split ? `${ABILITY_LABELS[currentAsiChoice.primary]} +1, ${ABILITY_LABELS[currentAsiChoice.secondary]} +1` : `${ABILITY_LABELS[currentAsiChoice.primary]} +2`}</div> : null}</div></div> : null}
        </div>
      </section>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
        <div>
          <h2 className="text-lg font-semibold text-stone-100">Class Import Wizard</h2>
          <p className="mt-1 text-sm text-stone-400">Import one level at a time with HP, subclass, spell, equipment, and feature choices exposed as you go.</p>
        </div>
        <button className="rounded-full border border-white/10 px-3 py-2 text-xs uppercase tracking-[0.16em] text-stone-400 transition hover:border-white/20 hover:text-stone-100" onClick={closeWizard} type="button">Close</button>
      </div>
      <ProgressSteps currentStep={phase === "setup" ? 0 : 1} steps={TOP_LEVEL_STEPS} />
      {phase === "level" ? (
        <div className="border-b border-white/10 px-5 py-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs uppercase tracking-[0.18em] text-stone-500">Current Level</div>
              <div className="mt-1 text-lg font-semibold text-stone-100">{selectedClass?.name} level {currentLevel}</div>
              <div className="mt-1 text-sm text-stone-400">{getStageDescription(currentStage)}</div>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <SummaryStat label="Target Level" value={String(targetLevel)} />
              <SummaryStat label="Stage" value={`${currentStageIndex + 1}/${Math.max(currentStages.length, 1)}`} />
              <SummaryStat label="Subclass" value={selectedSubclass?.shortName ?? "Pending"} />
              <SummaryStat label="Spell Mode" value={selectedClass ? getSpellcastingMode(selectedClass, selectedSubclass) : "none"} />
            </div>
          </div>
          <div className="mt-4">
            <ProgressSteps currentStep={currentStageIndex} steps={currentStages.map((stage) => STAGE_LABELS[stage.type])} />
          </div>
        </div>
      ) : null}
      <div className="flex-1 overflow-y-auto p-5">{phase === "setup" ? renderSetup() : renderLevelStage()}</div>
      <div className="flex items-center justify-between border-t border-white/10 px-5 py-4">
        <button className="rounded-full border border-white/10 px-4 py-2 text-xs uppercase tracking-[0.16em] text-stone-300 transition hover:border-white/20 hover:text-stone-100" onClick={handleBack} type="button">{phase === "setup" ? "Cancel" : "Back"}</button>
        <button className="rounded-full bg-amber-600 px-4 py-2 text-xs font-semibold uppercase tracking-[0.16em] text-white transition hover:bg-amber-500 disabled:cursor-not-allowed disabled:opacity-40" disabled={!canAdvance()} onClick={handleNext} type="button">{phase === "setup" ? "Begin Level Import" : currentLevel === targetLevel && currentStageIndex === currentStages.length - 1 ? "Import Class" : currentStageIndex === currentStages.length - 1 ? `Confirm Level ${currentLevel}` : "Next"}</button>
      </div>
    </div>
  );
}

function buildLevelStages(args: {
  availableSubclasses: FiveEtoolsSubclass[];
  classFeatures: FiveEtoolsClassFeature[];
  currentClassLevel: number;
  currentLevel: number;
  hasAnyClass: boolean;
  knownSpellNameSet: Set<string>;
  optionalFeatures: FiveEtoolsOptionalFeature[];
  requiredSkillCount: number;
  selectedClass: FiveEtoolsClass | null;
  selectedSubclass: FiveEtoolsSubclass | null;
  startingEquipmentBlocks: StartingEquipmentBlock[];
}) {
  const { availableSubclasses, classFeatures, currentClassLevel, currentLevel, hasAnyClass, knownSpellNameSet, optionalFeatures, requiredSkillCount, selectedClass, selectedSubclass, startingEquipmentBlocks } = args;
  if (!selectedClass) return [] satisfies LevelStage[];

  const stages: LevelStage[] = [{ key: `hp-${currentLevel}`, type: "hp" }];
  const isInitialPrimaryClass = !hasAnyClass && currentClassLevel === 0 && currentLevel === 1;
  if (isInitialPrimaryClass && requiredSkillCount > 0) stages.push({ key: `skills-${currentLevel}`, type: "skills" });
  if (isInitialPrimaryClass && startingEquipmentBlocks.length) stages.push({ key: `equipment-${currentLevel}`, type: "equipment" });
  if (availableSubclasses.length && currentLevel === getSubclassUnlockLevel(selectedClass) && !selectedSubclass) stages.push({ key: `subclass-${currentLevel}`, type: "subclass" });

  const additionalSpellRefs = [
    ...getAdditionalSpellReferencesForLevel({ entity: selectedClass, nextLevel: currentLevel, nextSpellLevel: 9, previousLevel: currentLevel - 1, previousSpellLevel: 0 }),
    ...(selectedSubclass ? getAdditionalSpellReferencesForLevel({ entity: selectedSubclass, nextLevel: currentLevel, nextSpellLevel: 9, previousLevel: currentLevel - 1, previousSpellLevel: 0 }) : []),
  ];
  if (getSpellcastingMode(selectedClass, selectedSubclass) !== "none" || additionalSpellRefs.length) stages.push({ key: `spells-${currentLevel}`, type: "spells" });

  const features = getFeaturesForLevel({ classFeatures, cls: selectedClass, level: currentLevel, subclass: selectedSubclass });
  const featureGroups = getOptionalFeatureChoiceGroups({ cls: selectedClass, currentLevel: currentLevel - 1, knownSpellNames: knownSpellNameSet, optionalFeatures, subclass: selectedSubclass, targetLevel: currentLevel });
  if (features.length || featureGroups.length || ABILITY_SCORE_LEVELS.includes(currentLevel as (typeof ABILITY_SCORE_LEVELS)[number])) stages.push({ key: `features-${currentLevel}`, type: "features" });

  stages.push({ key: `review-${currentLevel}`, type: "review" });
  return stages;
}

function getOrCreateLevelChoice(choice?: LevelChoiceState): LevelChoiceState {
  return choice ?? { autoSpellKeys: [], equipment: { itemRefs: {}, optionKeys: {} }, hpCustomFormula: "", hpMode: "avg", selectedOptionalFeatureKeys: [], selectedSpellKeys: [] };
}

function validateEquipmentStage(selections: EquipmentSelections, blocks: StartingEquipmentBlock[], items: ReturnType<typeof useDataStore.getState>["items"]) {
  return blocks.every((block) => {
    const optionKey = selections.optionKeys[block.id] ?? block.options[0]?.key;
    const option = block.options.find((entry) => entry.key === optionKey) ?? block.options[0];
    if (!option) return false;
    return option.entries.every((entry, index) => {
      if (entry.kind !== "equipmentType") return true;
      const candidates = resolveStartingEquipmentCandidates(entry, items);
      if (!candidates.length) return true;
      return Boolean(selections.itemRefs[`${block.id}:${option.key}:${index}`]);
    });
  });
}

function validateSpellStage(choice: LevelChoiceState, spellPool: FiveEtoolsSpell[], meta: ReturnType<typeof getSpellSelectionMeta> | null) {
  const requirements = getSpellRequirements(meta);
  if (!requirements.total) return true;
  const counts = getSpellSelectionCounts(choice, spellPool);
  if (counts.cantrips !== requirements.cantrips) return false;
  if (counts.leveled !== requirements.leveled) return false;
  return Object.entries(requirements.fixedByLevel).every(([level, count]) => (counts.byLevel[Number(level)] ?? 0) >= count);
}

function validateFeatureStage(level: number, choice: LevelChoiceState, groups: ReturnType<typeof getOptionalFeatureChoiceGroups>, asiChoices: Record<number, AsiUiChoice>, feats: FiveEtoolsFeat[]) {
  const groupsValid = groups.every((group) => choice.selectedOptionalFeatureKeys.filter((key) => group.options.some((option) => getOptionalFeatureKey(option) === key)).length === group.count);
  if (!groupsValid) return false;
  if (!ABILITY_SCORE_LEVELS.includes(level as (typeof ABILITY_SCORE_LEVELS)[number])) return true;
  const asiChoice = asiChoices[level];
  if (!asiChoice) return false;
  if (asiChoice.mode === "feat") return feats.some((feat) => `${feat.name}|${feat.source}` === asiChoice.featKey);
  return Boolean(asiChoice.primary && (!asiChoice.split || asiChoice.secondary));
}

function aggregateSelectedOptionalFeatures(levelChoices: Record<number, LevelChoiceState>, optionalFeatures: FiveEtoolsOptionalFeature[]) {
  return Array.from(new Set(Object.values(levelChoices).flatMap((choice) => choice.selectedOptionalFeatureKeys)))
    .map((key) => optionalFeatures.find((feature) => getOptionalFeatureKey(feature) === key) ?? null)
    .filter((feature): feature is FiveEtoolsOptionalFeature => Boolean(feature));
}

function aggregateClassFeatures(targetLevel: number, currentClassLevel: number, selectedClass: FiveEtoolsClass, selectedSubclass: FiveEtoolsSubclass | null, classFeatures: FiveEtoolsClassFeature[]) {
  const features = new Map<string, FiveEtoolsClassFeature>();
  for (let level = currentClassLevel + 1; level <= targetLevel; level += 1) {
    getFeaturesForLevel({ classFeatures, cls: selectedClass, level, subclass: selectedSubclass }).forEach((feature) => features.set(getFeatureKey(feature), feature));
  }
  return Array.from(features.values()).sort((left, right) => left.level - right.level || sortByNameThenSource(left, right));
}

function aggregateSelectedEquipmentItems(levelChoices: Record<number, LevelChoiceState>, blocks: StartingEquipmentBlock[], items: ReturnType<typeof useDataStore.getState>["items"]) {
  const converted: FoundryItem[] = [];
  Object.values(levelChoices).forEach((choice) => {
    blocks.forEach((block) => {
      const optionKey = choice.equipment.optionKeys[block.id] ?? block.options[0]?.key;
      const option = block.options.find((entry) => entry.key === optionKey) ?? block.options[0];
      option?.entries.forEach((entry, index) => {
        const resolved = resolveEquipmentEntry(block, option.key, index, entry, choice.equipment, items);
        if (resolved) converted.push(convertItem(resolved.item, { quantity: entry.quantity }));
      });
    });
  });
  return converted;
}

function aggregateManualSpells(levelChoices: Record<number, LevelChoiceState>, spellPool: FiveEtoolsSpell[]) {
  return Array.from(new Set(Object.values(levelChoices).flatMap((choice) => choice.selectedSpellKeys)))
    .map((key) => spellPool.find((spell) => getSpellKey(spell) === key) ?? null)
    .filter((spell): spell is FiveEtoolsSpell => Boolean(spell));
}

function aggregateAutoSpells(levelChoices: Record<number, LevelChoiceState>, spellPool: FiveEtoolsSpell[]) {
  return Array.from(new Set(Object.values(levelChoices).flatMap((choice) => choice.autoSpellKeys)))
    .map((key) => spellPool.find((spell) => getSpellKey(spell) === key) ?? null)
    .filter((spell): spell is FiveEtoolsSpell => Boolean(spell));
}

function buildAsiConversionChoices(asiChoices: Record<number, AsiUiChoice>, feats: FiveEtoolsFeat[]) {
  const converted: Record<number, ASIChoice> = {};
  Object.entries(asiChoices).forEach(([level, choice]) => {
    if (choice.mode === "feat") {
      const feat = feats.find((entry) => `${entry.name}|${entry.source}` === choice.featKey);
      if (feat) converted[Number(level)] = { featItem: convertFeat(feat), type: "feat" };
      return;
    }
    converted[Number(level)] = { assignments: choice.split ? { [choice.primary]: 1, [choice.secondary]: 1 } : { [choice.primary]: 2 }, type: "asi" };
  });
  return converted;
}

function buildAbilityValuePatch(actor: FoundryActorJSON, asiChoices: Record<number, AsiUiChoice>) {
  const totals: Record<AbilityKey, number> = {
    cha: actor.system.abilities.cha.value,
    con: actor.system.abilities.con.value,
    dex: actor.system.abilities.dex.value,
    int: actor.system.abilities.int.value,
    str: actor.system.abilities.str.value,
    wis: actor.system.abilities.wis.value,
  };
  Object.values(asiChoices).forEach((choice) => {
    if (choice.mode !== "asi") return;
    totals[choice.primary] += choice.split ? 1 : 2;
    if (choice.split) totals[choice.secondary] += 1;
  });
  return Object.fromEntries(ABILITY_OPTIONS.map((ability) => [ability, { ...actor.system.abilities[ability], value: totals[ability] }]));
}

function sanitizeClassSystemPatch(actorSystemUpdates: Record<string, unknown>, existingClassCount: number, currentClassLevel: number) {
  const patch = structuredClone(actorSystemUpdates);
  if (existingClassCount > 0 && currentClassLevel === 0) {
    delete (patch as { abilities?: unknown }).abilities;
    if (patch.details && typeof patch.details === "object") delete (patch.details as Record<string, unknown>).originalClass;
  }
  return patch;
}

function buildHpPatch(actor: FoundryActorJSON, selectedClass: FiveEtoolsClass, currentClassLevel: number, levelChoices: Record<number, LevelChoiceState>, hasAnyClass: boolean) {
  let hpGain = 0;
  const targetLevel = Math.max(...Object.keys(levelChoices).map((entry) => Number(entry)).filter((entry) => Number.isFinite(entry)), currentClassLevel);
  for (let level = currentClassLevel + 1; level <= targetLevel; level += 1) hpGain += getHpGainForLevel(actor, selectedClass, level, getOrCreateLevelChoice(levelChoices[level]), currentClassLevel, hasAnyClass);
  return { hp: { ...actor.system.attributes.hp, formula: `${selectedClass.hd.number}d${selectedClass.hd.faces}`, max: actor.system.attributes.hp.max + hpGain, value: actor.system.attributes.hp.value + hpGain } };
}

function getHpGainForLevel(actor: FoundryActorJSON, selectedClass: FiveEtoolsClass, level: number, choice: LevelChoiceState, currentClassLevel: number, hasAnyClass: boolean) {
  const hdCount = selectedClass.hd.number ?? 1;
  const hdFaces = selectedClass.hd.faces ?? 0;
  const conMod = abilityModifier(actor.system.abilities.con.value);
  const isFirstPrimaryLevel = level === 1 && currentClassLevel === 0 && !hasAnyClass;
  if (isFirstPrimaryLevel) return hdCount * hdFaces + conMod;
  switch (choice.hpMode) {
    case "min": return hdCount + conMod;
    case "max": return hdCount * hdFaces + conMod;
    case "roll": return rollDice(hdCount, hdFaces) + conMod;
    case "custom": return evaluateCustomHpFormula(choice.hpCustomFormula || `${hdCount}d${hdFaces}`) + conMod;
    case "none": return 0;
    case "avg":
    default: return Math.ceil(hdCount * ((hdFaces + 1) / 2)) + conMod;
  }
}

function getProjectedAbilityValues(actor: FoundryActorJSON, asiChoices: Record<number, AsiUiChoice>, upToLevel: number) {
  const totals: Partial<Record<string, number>> = { cha: actor.system.abilities.cha.value, con: actor.system.abilities.con.value, dex: actor.system.abilities.dex.value, int: actor.system.abilities.int.value, str: actor.system.abilities.str.value, wis: actor.system.abilities.wis.value };
  Object.entries(asiChoices).forEach(([level, choice]) => {
    if (Number(level) > upToLevel || choice.mode !== "asi") return;
    totals[choice.primary] = (totals[choice.primary] ?? 10) + (choice.split ? 1 : 2);
    if (choice.split) totals[choice.secondary] = (totals[choice.secondary] ?? 10) + 1;
  });
  return totals;
}

function getSpellSelectionCounts(choice: LevelChoiceState, spellPool: FiveEtoolsSpell[]): SpellSelectionCounts {
  const selected = choice.selectedSpellKeys.map((key) => spellPool.find((spell) => getSpellKey(spell) === key) ?? null).filter((spell): spell is FiveEtoolsSpell => Boolean(spell));
  const byLevel = selected.reduce<Record<number, number>>((accumulator, spell) => {
    accumulator[spell.level] = (accumulator[spell.level] ?? 0) + 1;
    return accumulator;
  }, {});
  return { byLevel, cantrips: byLevel[0] ?? 0, leveled: selected.filter((spell) => spell.level > 0).length, total: selected.length };
}

function getSpellRequirements(meta: ReturnType<typeof getSpellSelectionMeta> | null) {
  const fixedByLevel = Object.fromEntries((meta?.fixedSpellDelta ?? []).map((count, index) => [index + 1, count] as const).filter(([, count]) => count > 0));
  const fixedTotal = Object.values(fixedByLevel).reduce((total, count) => total + count, 0);
  return { cantrips: meta?.cantripDelta ?? 0, fixedByLevel, leveled: (meta?.spellsKnownDelta ?? 0) + fixedTotal, total: (meta?.cantripDelta ?? 0) + (meta?.spellsKnownDelta ?? 0) + fixedTotal };
}

function getStageDescription(stage: LevelStage | null) {
  if (!stage) return "Resolve the current level's choices.";
  switch (stage.type) {
    case "hp": return "Choose how hit points should increase at this level.";
    case "skills": return "Pick the class skill proficiencies granted at level 1.";
    case "equipment": return "Resolve the class's starting equipment package.";
    case "subclass": return "Select the subclass or patron gained at this level.";
    case "spells": return "Choose cantrips and spells, and review automatic spell grants.";
    case "features": return "Handle optional features, invocations, and ASI or feat choices.";
    case "review": return "Confirm the selections made for this level before continuing.";
    default: return "Resolve the current level's choices.";
  }
}

function getPreparationModeForIdentifier(identifier: string) {
  if (identifier === "warlock") return "pact" as const;
  if (SPELLBOOK_CLASS_IDENTIFIERS.has(identifier) || PREPARED_CLASS_IDENTIFIERS.has(identifier)) return "prepared" as const;
  return "always" as const;
}

function formatCastingTime(spell: FiveEtoolsSpell) {
  if (!spell.time?.length) return "Special";
  return `${spell.time[0].number} ${spell.time[0].unit}`;
}

function formatSpellRange(spell: FiveEtoolsSpell) {
  if (spell.range.type === "self" || spell.range.type === "touch" || spell.range.type === "special") return spell.range.type;
  const distance = spell.range.distance;
  if (!distance) return spell.range.type;
  if (distance.type === "feet" || distance.type === "miles") return `${distance.amount ?? 0} ${distance.type === "feet" ? "ft" : "mi"}`;
  return distance.type;
}

function evaluateCustomHpFormula(formula: string) {
  if (!formula.trim()) return 0;
  const safe = formula.replace(/(\d+)d(\d+)/gi, (_match, count: string, faces: string) => String(rollDice(Number(count), Number(faces))));
  if (!/^[\d+\-*/ ().]+$/.test(safe)) return 0;
  try {
    const value = Function(`"use strict"; return (${safe});`)();
    return Number.isFinite(value) ? Math.floor(Number(value)) : 0;
  } catch {
    return 0;
  }
}

function rollDice(count: number, faces: number) {
  return [...new Array(Math.max(count, 0))].reduce((total) => total + Math.floor(Math.random() * faces) + 1, 0);
}

function mapSkillNameToKey(value: string) {
  return SKILL_NAME_TO_KEY[value.toLowerCase()] ?? null;
}

function summarizeEquipmentChoice(selections: EquipmentSelections, blocks: StartingEquipmentBlock[], items: ReturnType<typeof useDataStore.getState>["items"]) {
  const summary: string[] = [];
  blocks.forEach((block) => {
    const optionKey = selections.optionKeys[block.id] ?? block.options[0]?.key;
    const option = block.options.find((entry) => entry.key === optionKey) ?? block.options[0];
    option?.entries.forEach((entry, index) => {
      const resolved = resolveEquipmentEntry(block, option.key, index, entry, selections, items);
      if (resolved) summary.push(`${entry.quantity > 1 ? `${entry.quantity}x ` : ""}${resolved.item.name}`);
      else summary.push(formatEntryLabel(entry));
    });
  });
  return summary;
}

function resolveEquipmentEntry(block: StartingEquipmentBlock, optionKey: string, index: number, entry: StartingEquipmentEntry, selections: EquipmentSelections, items: ReturnType<typeof useDataStore.getState>["items"]) {
  if (entry.kind === "item" && entry.itemRef) {
    const item = findItemByReference(items, entry.itemRef);
    return item ? { item } : null;
  }
  if (entry.kind !== "equipmentType") return null;
  const ref = selections.itemRefs[`${block.id}:${optionKey}:${index}`];
  if (!ref) return null;
  const item = findItemByReference(items, ref);
  return item ? { item } : null;
}

function WizardInfo({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2">
      <div className="text-[11px] uppercase tracking-[0.18em] text-stone-500">{label}</div>
      <div className="mt-1 text-sm text-stone-200">{value}</div>
    </div>
  );
}

function PanelTitle({ eyebrow, title }: { eyebrow: string; title: string }) {
  return (
    <div>
      <div className="text-[11px] uppercase tracking-[0.24em] text-amber-200/80">{eyebrow}</div>
      <h3 className="mt-2 text-xl font-semibold text-stone-100">{title}</h3>
    </div>
  );
}

function SummaryStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-black/20 px-3 py-3">
      <div className="text-[11px] uppercase tracking-[0.18em] text-stone-500">{label}</div>
      <div className="mt-1 text-base font-semibold text-stone-100">{value}</div>
    </div>
  );
}

function NumberInput({ label, max, min, onChange, value }: { label: string; max: number; min: number; onChange: (value: number) => void; value: number }) {
  return (
    <label className="block">
      <span className="field-label mb-2 block">{label}</span>
      <input className="field-input" max={max} min={min} onChange={(event) => onChange(Math.max(min, Math.min(max, Number(event.target.value) || min)))} type="number" value={value} />
    </label>
  );
}
