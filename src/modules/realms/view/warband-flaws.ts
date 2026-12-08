import { ELEMENTS, REALM_TYPES, STATS, Trait, WarbandFlawRow } from '@labcabrera-rmu/rmu-react-shared-lib';

/** Weights of the table of random flaws (workspace spec 117): i18n `flaw-frequency-<key>`. */
export const FLAW_FREQUENCIES = { common: 6, uncommon: 3, rare: 1 } as const;
export const MAX_FLAW_WEIGHT = 100;

/** A recruit gets mild flaws: the generated table stops at this tier, and the rows can raise it. */
const GENERATED_MAX_TIER = 2;

/**
 * They only hinder some characters: a spellcaster or ranks in a skill, and a recruit has no profession yet; or who has
 * the talent they limit (Prodigy, Revenant).
 */
const CONDITIONAL_FLAWS = [
  'mumbler',
  'inglorious-failure',
  'lack-of-scope',
  'lack-of-time',
  'inept',
  'equipment-dependent',
  'abomination',
];

const TEXT_SPECIALIZATION = 'text';

export const needsSpecialization = (flaw: Trait): boolean => !!flaw.specialization && flaw.specialization !== 'none';

/** The values a row can fix, or undefined for a free text. */
export const specializationValues = (flaw: Trait): readonly string[] | undefined => {
  if (flaw.specialization === 'stat') return STATS;
  if (flaw.specialization === 'realm') return REALM_TYPES;
  if (flaw.specialization === 'elemental-type') return ELEMENTS;
  return undefined;
};

/** Flaws a row can have: the ones specialized in a skill or a race are left out, they depend on the character. */
export const isTableFlaw = (flaw: Trait): boolean =>
  !flaw.isTalent &&
  (!needsSpecialization(flaw) || flaw.specialization === TEXT_SPECIALIZATION || !!specializationValues(flaw));

/** The milder, the more frequent: by the development points of its first tier. */
const weightOf = (flaw: Trait): number => {
  const points = Math.abs(flaw.adquisitionCost || 0);
  if (points <= 5) return FLAW_FREQUENCIES.common;
  return points <= 10 ? FLAW_FREQUENCIES.uncommon : FLAW_FREQUENCIES.rare;
};

/** A new row of the flaw, with the specialization still to choose. */
export const newFlawRow = (flaw: Trait): WarbandFlawRow => ({
  traitId: flaw.id,
  weight: weightOf(flaw),
  ...(flaw.isTierBased ? { maxTier: Math.min(flaw.maxTier ?? 1, GENERATED_MAX_TIER) } : {}),
});

/** The initial table: every flaw without a specialization that hinders any character. */
export const generateFlawTable = (flaws: Trait[]): WarbandFlawRow[] =>
  flaws
    .filter((flaw) => !flaw.isTalent && !needsSpecialization(flaw) && !CONDITIONAL_FLAWS.includes(flaw.id))
    .map(newFlawRow);

const rowKey = (row: WarbandFlawRow) => `${row.traitId}@${row.specialization?.trim() ?? ''}`;

/** Whether the API accepts the row: its specialization chosen, and not repeated in the table. */
export const isRowValid = (row: WarbandFlawRow, flaw: Trait | undefined, table: WarbandFlawRow[]): boolean =>
  !!flaw &&
  (!needsSpecialization(flaw) || !!row.specialization?.trim()) &&
  table.filter((each) => rowKey(each) === rowKey(row)).length === 1;
