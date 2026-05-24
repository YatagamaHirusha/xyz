import type {
  Gender,
  GenderPreference,
  Language,
  RelationshipGoal,
} from '../api/types';

// Common Sri Lankan cities. Not exhaustive — kept short for a clean dropdown.
// Add more as we learn where users actually live.
export const SRI_LANKAN_CITIES: readonly string[] = [
  'Colombo',
  'Dehiwala–Mount Lavinia',
  'Moratuwa',
  'Sri Jayawardenepura Kotte',
  'Negombo',
  'Gampaha',
  'Kalutara',
  'Kandy',
  'Matale',
  'Nuwara Eliya',
  'Galle',
  'Matara',
  'Hambantota',
  'Jaffna',
  'Batticaloa',
  'Trincomalee',
  'Kurunegala',
  'Puttalam',
  'Anuradhapura',
  'Polonnaruwa',
  'Badulla',
  'Ratnapura',
];

export const LANGUAGE_OPTIONS: { value: Language; label: string }[] = [
  { value: 'SI', label: 'Sinhala' },
  { value: 'TA', label: 'Tamil' },
  { value: 'EN', label: 'English' },
];

export const GENDER_OPTIONS: { value: Gender; label: string }[] = [
  { value: 'FEMALE', label: 'Woman' },
  { value: 'MALE', label: 'Man' },
  { value: 'NONBINARY', label: 'Non-binary' },
  { value: 'OTHER', label: 'Prefer to self-describe' },
];

export const GENDER_PREFERENCE_OPTIONS: { value: GenderPreference; label: string }[] = [
  { value: 'WOMEN', label: 'Women' },
  { value: 'MEN', label: 'Men' },
  { value: 'EVERYONE', label: 'Everyone' },
];

export const RELATIONSHIP_GOAL_OPTIONS: {
  value: RelationshipGoal;
  label: string;
  hint: string;
}[] = [
  {
    value: 'SERIOUS',
    label: 'A serious relationship',
    hint: 'Long-term, committed — but not necessarily marriage right away.',
  },
  {
    value: 'MARRIAGE',
    label: 'Looking toward marriage',
    hint: 'Open about wanting marriage in a reasonable timeframe.',
  },
  {
    value: 'EXPLORING',
    label: 'Still figuring it out',
    hint: 'Open to something serious; not in a rush to label it.',
  },
];
