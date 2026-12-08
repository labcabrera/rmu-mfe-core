import { FC, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from 'react-oidc-context';
import DeleteIcon from '@mui/icons-material/Delete';
import { Box, Button, Chip, IconButton, Stack, TextField, Typography } from '@mui/material';
import {
  canEditEntity,
  ConfirmDialog,
  DataTable,
  DataTableColumn,
  EmptyState,
  EntityPicker,
  EnumPicker,
  fetchFullPage,
  fetchTraits,
  LoadingState,
  NumericInput,
  Realm,
  Trait,
  updateRealm,
  useApiNotify,
  WarbandFlawRow,
  useTraitName,
} from '@labcabrera-rmu/rmu-react-shared-lib';
import {
  FLAW_FREQUENCIES,
  generateFlawTable,
  isRowValid,
  isTableFlaw,
  MAX_FLAW_WEIGHT,
  needsSpecialization,
  newFlawRow,
  specializationValues,
} from './warband-flaws';

/** A row being edited, with a key that does not change with its specialization. */
type Draft = WarbandFlawRow & { key: number };

let nextKey = 0;
const toDrafts = (rows: WarbandFlawRow[] | undefined): Draft[] =>
  (rows ?? []).map((row) => ({ ...row, key: nextKey++ }));
const toRow = ({ traitId, weight, maxTier, specialization }: Draft): WarbandFlawRow => ({
  traitId,
  weight,
  ...(maxTier ? { maxTier } : {}),
  ...(specialization ? { specialization } : {}),
});

/**
 * The table the warbands of the realm roll their random flaws on (workspace spec 117): the weight of each flaw, the
 * chance it gives and the highest tier. Saved as a whole. An empty table can be filled from the catalog.
 */
const RealmViewWarbandFlaws: FC<{ realm: Realm; onRealmChange: (realm: Realm) => void }> = ({
  realm,
  onRealmChange,
}) => {
  const { t } = useTranslation();
  const traitName = useTraitName();
  const auth = useAuth();
  const notify = useApiNotify();
  const writable = canEditEntity(realm, auth);
  const [flaws, setFlaws] = useState<Trait[]>();
  const [rows, setRows] = useState<Draft[]>(() => toDrafts(realm.warbandFlawTable));
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [clearing, setClearing] = useState(false);

  useEffect(() => {
    fetchFullPage((rsql, page, size) => fetchTraits(rsql, page, size, auth), 'isTalent==false')
      .then((response) => setFlaws(response.content))
      .catch((error) => {
        setFlaws([]);
        notify.error(error);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const catalog = useMemo(() => new Map((flaws ?? []).map((flaw) => [flaw.id, flaw])), [flaws]);
  const flawName = (id: string) => traitName(id, catalog.get(id)?.name);

  if (!flaws) return <LoadingState />;

  const change = (next: Draft[]) => {
    setRows(next);
    setDirty(true);
  };
  const byName = (next: Draft[]) => [...next].sort((a, b) => flawName(a.traitId).localeCompare(flawName(b.traitId)));
  const patch = (row: Draft, changes: Partial<WarbandFlawRow>) =>
    change(rows.map((each) => (each.key === row.key ? { ...each, ...changes } : each)));

  const total = rows.reduce((sum, row) => sum + row.weight, 0);
  const valid = rows.every((row) => isRowValid(row, catalog.get(row.traitId), rows));

  const save = () => {
    setSaving(true);
    updateRealm(realm.id, { warbandFlawTable: rows.map(toRow), version: realm.version }, auth)
      .then((updated) => {
        onRealmChange(updated);
        setRows(toDrafts(updated.warbandFlawTable));
        setDirty(false);
        notify.success(t('warband-flaws-saved'));
      })
      .catch(notify.error)
      .finally(() => setSaving(false));
  };

  const reset = () => {
    setRows(toDrafts(realm.warbandFlawTable));
    setDirty(false);
  };

  const specializationCell = (row: Draft) => {
    const flaw = catalog.get(row.traitId);
    if (!flaw) return t('warband-flaw-missing');
    if (!needsSpecialization(flaw)) return '-';
    const values = specializationValues(flaw);
    const prefix = flaw.specialization === 'elemental-type' ? 'element-' : undefined;
    if (!writable) return values ? t(`${prefix ?? ''}${row.specialization}`) : row.specialization;
    const error = !isRowValid(row, flaw, rows);
    return values ? (
      <EnumPicker
        variant="select"
        label={t('specialization')}
        values={[...values]}
        labelPrefix={prefix}
        value={row.specialization ?? null}
        error={error}
        onChange={(specialization) => patch(row, { specialization: specialization ?? undefined })}
      />
    ) : (
      <TextField
        size="small"
        fullWidth
        label={t('specialization')}
        value={row.specialization ?? ''}
        error={error}
        slotProps={{ htmlInput: { maxLength: 100 } }}
        onChange={(e) => patch(row, { specialization: e.target.value })}
      />
    );
  };

  const columns: DataTableColumn<Draft>[] = [
    {
      key: 'flaw',
      header: t('flaw'),
      render: (row) => (
        <Typography variant="body2" sx={{ fontWeight: 600 }}>
          {flawName(row.traitId)}
        </Typography>
      ),
    },
    { key: 'specialization', header: t('specialization'), width: 240, render: specializationCell },
    {
      key: 'frequency',
      header: t('warband-flaw-frequency'),
      width: 280,
      render: (row) => (
        <Stack direction="row" sx={{ gap: 0.5 }}>
          {Object.entries(FLAW_FREQUENCIES).map(([key, weight]) => (
            <Chip
              key={key}
              size="small"
              label={t(`flaw-frequency-${key}`)}
              color={row.weight === weight ? 'primary' : 'default'}
              variant={row.weight === weight ? 'filled' : 'outlined'}
              onClick={writable ? () => patch(row, { weight }) : undefined}
            />
          ))}
        </Stack>
      ),
    },
    {
      key: 'weight',
      header: t('warband-flaw-weight'),
      width: 100,
      render: (row) =>
        writable ? (
          <NumericInput
            value={row.weight}
            onChange={(value) => patch(row, { weight: Math.min(Math.max(value ?? 1, 1), MAX_FLAW_WEIGHT) })}
            min={1}
            max={MAX_FLAW_WEIGHT}
            integer
          />
        ) : (
          row.weight
        ),
    },
    {
      key: 'chance',
      header: t('warband-flaw-share'),
      width: 100,
      align: 'right',
      render: (row) => `${((row.weight * 100) / total).toFixed(1)} %`,
    },
    {
      key: 'max-tier',
      header: t('max-tier'),
      width: 110,
      render: (row) => {
        const highest = catalog.get(row.traitId)?.maxTier ?? 1;
        if (!row.maxTier) return '-';
        return writable ? (
          <NumericInput
            value={row.maxTier}
            onChange={(value) => patch(row, { maxTier: Math.min(Math.max(value ?? 1, 1), highest) })}
            min={1}
            max={highest}
            integer
          />
        ) : (
          row.maxTier
        );
      },
    },
    ...(writable
      ? [
          {
            key: 'actions',
            header: '',
            width: 56,
            render: (row: Draft) => (
              <IconButton
                size="small"
                aria-label={t('delete')}
                onClick={() => change(rows.filter((each) => each.key !== row.key))}
              >
                <DeleteIcon fontSize="small" />
              </IconButton>
            ),
          } satisfies DataTableColumn<Draft>,
        ]
      : []),
  ];

  // A flaw with a specialization can be added again with another one
  const addable = flaws
    .filter((flaw) => isTableFlaw(flaw) && (needsSpecialization(flaw) || !rows.some((row) => row.traitId === flaw.id)))
    .map((flaw) => ({ id: flaw.id, label: flawName(flaw.id), entity: flaw }))
    .sort((a, b) => a.label.localeCompare(b.label));

  return (
    <Stack spacing={2}>
      <Typography variant="body2" color="text.secondary">
        {t('warband-flaws-help')}
      </Typography>
      {writable && (
        <Stack direction="row" sx={{ gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
          <Box sx={{ width: 320 }}>
            <EntityPicker<Trait>
              // Empty again after each flaw added
              key={rows[0]?.key ?? 'empty'}
              variant="select"
              hideImages
              label={t('warband-flaw-add')}
              options={addable}
              value={null}
              onChange={(_, flaw) => flaw && change([...toDrafts([newFlawRow(flaw)]), ...rows])}
            />
          </Box>
          {rows.length === 0 ? (
            <Button onClick={() => change(byName(toDrafts(generateFlawTable(flaws))))}>
              {t('warband-flaws-generate')}
            </Button>
          ) : (
            <Button color="inherit" onClick={() => setClearing(true)}>
              {t('warband-flaws-clear')}
            </Button>
          )}
          <Box sx={{ flex: 1 }} />
          {dirty && !valid && (
            <Typography variant="caption" color="warning.main">
              {t('warband-flaws-invalid')}
            </Typography>
          )}
          {dirty && (
            <>
              <Button color="inherit" disabled={saving} onClick={reset}>
                {t('cancel')}
              </Button>
              <Button variant="contained" disabled={saving || !valid} onClick={save}>
                {t('save')}
              </Button>
            </>
          )}
        </Stack>
      )}
      {rows.length === 0 ? (
        <EmptyState dense title={t('warband-flaws-empty')} />
      ) : (
        <DataTable columns={columns} rows={rows} getKey={(row) => String(row.key)} />
      )}
      <ConfirmDialog
        open={clearing}
        destructive
        message={t('warband-flaws-clear-confirm')}
        confirmLabel={t('warband-flaws-clear')}
        onConfirm={() => {
          change([]);
          setClearing(false);
        }}
        onClose={() => setClearing(false)}
      />
    </Stack>
  );
};

export default RealmViewWarbandFlaws;
