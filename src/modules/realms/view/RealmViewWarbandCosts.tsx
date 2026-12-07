import { FC, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from 'react-oidc-context';
import { Button, Stack, Typography } from '@mui/material';
import {
  canEditEntity,
  DataTable,
  DataTableColumn,
  EmptyState,
  EntityAvatar,
  fetchFullPage,
  fetchRaces,
  NumericInput,
  Race,
  Realm,
  updateRaceWarbandCosts,
  useApiNotify,
  WARBAND_LEVELS,
} from '@labcabrera-rmu/rmu-react-shared-lib';
import { raceName } from '../../races/race-format';

type Draft = (number | null)[];

const emptyDraft = (): Draft => WARBAND_LEVELS.map(() => null);
const draftOf = (race: Race): Draft => (race.warbandCosts ? [...race.warbandCosts] : emptyDraft());
const sameCosts = (draft: Draft, race: Race) => draft.every((cost, index) => cost === draftOf(race)[index]);
const isEmpty = (draft: Draft) => draft.every((cost) => cost === null);
const isComplete = (draft: Draft): draft is number[] => draft.every((cost) => cost !== null);

/**
 * Gold a warband pays for a character of each race of the realm, by level. One row per race, saved on its own: all
 * five levels, or none to leave the race out of the warbands.
 */
const RealmViewWarbandCosts: FC<{ realm: Realm }> = ({ realm }) => {
  const { t } = useTranslation();
  const auth = useAuth();
  const notify = useApiNotify();
  const writable = canEditEntity(realm, auth);
  const [races, setRaces] = useState<Race[]>([]);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [saving, setSaving] = useState<string>();

  useEffect(() => {
    fetchFullPage((rsql, page, size) => fetchRaces(rsql, page, size, auth), `realmId==${realm.id}`)
      .then((response) => setRaces([...response.content].sort((a, b) => raceName(a, t).localeCompare(raceName(b, t)))))
      .catch(notify.error);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [realm.id]);

  const draft = (race: Race): Draft => drafts[race.id] ?? draftOf(race);

  const setCost = (race: Race, index: number, value: number | null) =>
    setDrafts((prev) => ({ ...prev, [race.id]: draft(race).map((cost, i) => (i === index ? value : cost)) }));

  const save = (race: Race, costs: number[] | null) => {
    setSaving(race.id);
    updateRaceWarbandCosts(race, costs, auth)
      .then((updated) => {
        setRaces((prev) => prev.map((each) => (each.id === updated.id ? updated : each)));
        setDrafts((prev) => Object.fromEntries(Object.entries(prev).filter(([id]) => id !== race.id)));
        notify.success(t('warband-costs-saved'));
      })
      .catch(notify.error)
      .finally(() => setSaving(undefined));
  };

  if (races.length === 0) return <EmptyState dense title={t('no-results')} />;

  const columns: DataTableColumn<Race>[] = [
    {
      key: 'race',
      header: t('race'),
      render: (race) => (
        <Stack direction="row" sx={{ alignItems: 'center', gap: 1.5, minWidth: 0 }}>
          <EntityAvatar name={raceName(race, t)} imageUrl={race.imageUrl} kind="race" size={36} />
          <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>
            {raceName(race, t)}
          </Typography>
        </Stack>
      ),
    },
    ...WARBAND_LEVELS.map((level, index): DataTableColumn<Race> => ({
      key: `level-${level}`,
      header: `${t('level')} ${level}`,
      width: 120,
      render: (race) =>
        writable ? (
          <NumericInput
            value={draft(race)[index]}
            onChange={(value) => setCost(race, index, value)}
            min={0}
            maxFractionDigits={2}
            disabled={saving === race.id}
          />
        ) : (
          (race.warbandCosts?.[index] ?? '-')
        ),
    })),
    ...(writable
      ? [
          {
            key: 'actions',
            header: '',
            width: 240,
            render: (race: Race) => {
              const current = draft(race);
              const changed = !sameCosts(current, race);
              const valid = isEmpty(current) || isComplete(current);
              return (
                <Stack direction="row" sx={{ gap: 1, justifyContent: 'flex-end', alignItems: 'center' }}>
                  {changed && !valid && (
                    <Typography variant="caption" color="warning.main">
                      {t('warband-costs-incomplete')}
                    </Typography>
                  )}
                  {race.warbandCosts && !changed && (
                    <Button size="small" color="inherit" disabled={saving === race.id} onClick={() => save(race, null)}>
                      {t('warband-costs-clear')}
                    </Button>
                  )}
                  {changed && valid && (
                    <Button
                      size="small"
                      variant="contained"
                      disabled={saving === race.id}
                      onClick={() => save(race, isComplete(current) ? current : null)}
                    >
                      {t('save')}
                    </Button>
                  )}
                </Stack>
              );
            },
          } satisfies DataTableColumn<Race>,
        ]
      : []),
  ];

  return (
    <Stack spacing={2}>
      <Typography variant="body2" color="text.secondary">
        {t('warband-costs-help')}
      </Typography>
      <DataTable columns={columns} rows={races} getKey={(race) => race.id} />
    </Stack>
  );
};

export default RealmViewWarbandCosts;
