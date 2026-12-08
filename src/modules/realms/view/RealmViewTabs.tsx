import React, { FC, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from 'react-oidc-context';
import { useNavigate } from 'react-router-dom';
import { Tabs, Tab, Box } from '@mui/material';
import { AddButton, canEditEntity, imageBaseUrl, Realm } from '@labcabrera-rmu/rmu-react-shared-lib';
import RealmViewEnumerations from './RealmViewEnumerations';
import RealmViewRaces from './RealmViewRaces';
import RealmViewWarbandCosts from './RealmViewWarbandCosts';
import RealmViewWarbandFlaws from './RealmViewWarbandFlaws';

type RealmViewTabsProps = {
  realm: Realm;
  onRealmChange: (realm: Realm) => void;
  initialTab?: number;
};

const RealmViewTabs: FC<RealmViewTabsProps> = ({ realm, onRealmChange, initialTab = 0 }) => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [value, setValue] = useState<number>(initialTab);
  // Spec 069: who writes the realm adds races to it.
  const writable = canEditEntity(realm, useAuth());

  const handleChange = (_: React.SyntheticEvent, newValue: number) => {
    setValue(newValue);
  };

  const onAddRace = () => {
    navigate(`/core/races/create?realmId=${realm!.id}`);
  };

  return (
    <Box sx={{ width: '100%' }}>
      <Box sx={{ borderBottom: 1, borderColor: 'divider', display: 'flex', alignItems: 'center' }}>
        <Tabs
          value={value}
          onChange={handleChange}
          aria-label={t('realm')}
          variant="scrollable"
          scrollButtons="auto"
          sx={{ flex: 1 }}
        >
          <Tab label={t('races')} />
          <Tab label={t('languages')} />
          <Tab label={t('regions')} />
          <Tab label={t('religions')} />
          <Tab label={t('historic')} />
          <Tab label={t('warband-costs')} />
          <Tab label={t('warband-flaws')} />
        </Tabs>

        <Box sx={{ ml: 2, display: value === 0 && writable ? 'block' : 'none' }}>
          <AddButton onClick={onAddRace} />
        </Box>
      </Box>

      <Box role="tabpanel" hidden={value !== 0} sx={{ p: 2 }}>
        {value === 0 && <RealmViewRaces realm={realm} />}
      </Box>

      <Box role="tabpanel" hidden={value !== 1} sx={{ p: 2 }}>
        {value === 1 && (
          <RealmViewEnumerations
            realm={realm}
            category="language"
            imageUrl={`${imageBaseUrl}images/generic/language.png`}
          />
        )}
      </Box>

      <Box role="tabpanel" hidden={value !== 2} sx={{ p: 2 }}>
        {value === 2 && (
          <RealmViewEnumerations realm={realm} category="region" imageUrl={`${imageBaseUrl}images/generic/realm.png`} />
        )}
      </Box>

      <Box role="tabpanel" hidden={value !== 3} sx={{ p: 2 }}>
        {value === 3 && (
          <RealmViewEnumerations
            realm={realm}
            category="religion"
            imageUrl={`${imageBaseUrl}images/generic/realm.png`}
          />
        )}
      </Box>

      <Box role="tabpanel" hidden={value !== 4} sx={{ p: 2 }}>
        {value === 4 && (
          <RealmViewEnumerations
            realm={realm}
            category="historic-lore"
            imageUrl={`${imageBaseUrl}images/generic/realm.png`}
          />
        )}
      </Box>

      <Box role="tabpanel" hidden={value !== 5} sx={{ p: 2 }}>
        {value === 5 && <RealmViewWarbandCosts realm={realm} />}
      </Box>

      <Box role="tabpanel" hidden={value !== 6} sx={{ p: 2 }}>
        {value === 6 && <RealmViewWarbandFlaws realm={realm} onRealmChange={onRealmChange} />}
      </Box>
    </Box>
  );
};

export default RealmViewTabs;
