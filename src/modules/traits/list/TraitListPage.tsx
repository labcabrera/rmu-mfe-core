import { useTranslation } from 'react-i18next';
import { useAuth } from 'react-oidc-context';
import { useNavigate } from 'react-router-dom';
import {
  bindSingle,
  defaultImages,
  EntityCard,
  EntitySourceChip,
  EnumPicker,
  equalsFilter,
  fetchTraits,
  FilterSearchField,
  FilterSection,
  ListPage,
  Trait,
  traitCategories,
  useListFilters,
  useNotify,
  normalizeText,
  useCatalogByLabel,
  useTraitName,
} from '@labcabrera-rmu/rmu-react-shared-lib';
import { traitCategoryImage, traitImage } from '../../services/trait-image-service';
import { TRAIT_TYPES } from '../../shared/enums';

/** Traits catalog (spec 046): filters in the side panel, kept in the URL; searched and sorted by translated name. */
export default function TraitListPage() {
  const auth = useAuth();
  const { t } = useTranslation();
  const traitName = useTraitName();
  const navigate = useNavigate();
  const notify = useNotify();
  const filters = useListFilters<Trait>({
    q: {
      kind: 'text',
      label: t('name'),
      match: (trait, value) =>
        normalizeText(traitName(trait.id, trait.name)).includes(normalizeText(String(value).trim())),
    },
    category: equalsFilter(t('category'), 'category', { options: traitCategories, format: (value) => t(value) }),
    type: {
      kind: 'single',
      label: t('trait-type'),
      options: TRAIT_TYPES,
      format: (value) => t(value),
      toRsql: (value) => (value ? `isTalent==${value === 'talent'}` : undefined),
    },
  });
  const query = useCatalogByLabel<Trait>({
    fetcher: (q, page, size) => fetchTraits(q, page, size, auth),
    rsql: filters.rsql,
    resetKey: filters.key,
    labelOf: (trait) => traitName(trait.id, trait.name),
    labelVersion: traitName,
    match: filters.match,
    onError: notify.error,
  });
  const category = bindSingle(filters, 'category');
  const type = bindSingle(filters, 'type');

  return (
    <ListPage
      breadcrumbs={[{ name: t('home'), link: '/' }, { name: t('core'), link: '/core' }, { name: t('traits') }]}
      query={query}
      onAdd={() => navigate('/core/traits/create')}
      filtersLayout="side"
      filterState={filters}
      filtersStorageKey="core.traits"
      filters={
        <>
          <FilterSection title={t('search')} collapsible={false}>
            <FilterSearchField filters={filters} filter="q" label={t('name')} />
          </FilterSection>
          <FilterSection title={t('trait-type')}>
            <EnumPicker {...type} variant="tiles" label={t('trait-type')} values={TRAIT_TYPES} />
          </FilterSection>
          <FilterSection title={t('category')}>
            <EnumPicker
              {...category}
              variant="select"
              label={t('category')}
              values={traitCategories}
              images={traitCategoryImage}
              kind="trait"
            />
          </FilterSection>
        </>
      }
      collection={{ modes: ['cards'], storageKey: 'core.traits' }}
      renderItem={(trait) => (
        <EntityCard
          title={`${traitName(trait.id, trait.name)}${trait.isTierBased ? ' *' : ''}`}
          subtitle={`${t(trait.isTalent ? 'trait' : 'flaw')} • ${t(trait.category)}`}
          image={traitImage(trait)}
          fallbackImages={[defaultImages.trait]}
          chips={<EntitySourceChip entity={trait} />}
          metrics={[{ label: t('adquisition-cost'), value: trait.adquisitionCost }]}
          onClick={() => navigate(`/core/traits/view/${trait.id}`, { state: { trait } })}
        />
      )}
    />
  );
}
