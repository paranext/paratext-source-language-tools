import type { LanguageStrings, LocalizeKey } from 'platform-bible-utils';
import { MORPHOLOGY_STRING_KEYS } from './morphology.utils';

/** Roles that Role colouring distinguishes, in the order the legend lists them */
export const ROLES = ['v', 's', 'o', 'o2', 'io', 'p', 'vc', 'pp', 'adv', 'aux'] as const;
export type Role = (typeof ROLES)[number];

export function isRole(role: string | undefined): role is Role {
  return ROLES.some((known) => known === role);
}

export const SLT_STRING_KEYS = [
  '%sourceLanguageTools_title%',
  '%sourceLanguageTools_view_label%',
  '%sourceLanguageTools_view_source%',
  '%sourceLanguageTools_view_both%',
  '%sourceLanguageTools_chooseTexts%',
  '%sourceLanguageTools_chooseTexts_alignedTranslation%',
  '%sourceLanguageTools_chooseTexts_moreResources%',
  '%sourceLanguageTools_viewOptions%',
  '%sourceLanguageTools_colouring_label%',
  '%sourceLanguageTools_colouring_plain%',
  '%sourceLanguageTools_colouring_roles%',
  '%sourceLanguageTools_viewOptions_showLegend%',
  '%sourceLanguageTools_viewOptions_copyright%',
  '%sourceLanguageTools_copyright_title%',
  '%sourceLanguageTools_copyright_sourceTexts%',
  '%sourceLanguageTools_copyright_licence%',
  '%sourceLanguageTools_loading%',
  '%sourceLanguageTools_noPackages%',
  '%sourceLanguageTools_bookNotInPackage%',
  '%sourceLanguageTools_error%',
  '%sourceLanguageTools_legend_title%',
  '%sourceLanguageTools_legend_hide%',
  '%sourceLanguageTools_role_v%',
  '%sourceLanguageTools_role_s%',
  '%sourceLanguageTools_role_o%',
  '%sourceLanguageTools_role_o2%',
  '%sourceLanguageTools_role_io%',
  '%sourceLanguageTools_role_p%',
  '%sourceLanguageTools_role_vc%',
  '%sourceLanguageTools_role_pp%',
  '%sourceLanguageTools_role_adv%',
  '%sourceLanguageTools_role_aux%',
  '%sourceLanguageTools_roleLine%',
  '%sourceLanguageTools_wordMenu_lookUp%',
  '%sourceLanguageTools_wordMenu_copy%',
  '%sourceLanguageTools_wordMenu_copyWithoutAccents%',
  '%sourceLanguageTools_wordMenu_copyWord%',
  '%sourceLanguageTools_wordMenu_copyPhrase%',
  '%sourceLanguageTools_wordMenu_copyClause%',
  '%sourceLanguageTools_wordMenu_copyVerse%',
  ...MORPHOLOGY_STRING_KEYS,
] satisfies LocalizeKey[];

export type SltLocalizedStrings = LanguageStrings;

export function roleKey(role: Role): LocalizeKey {
  return `%sourceLanguageTools_role_${role}%`;
}

/** The localized name of every role. Listing each role lets TypeScript check that none is missing. */
export function getRoleNames(localizedStrings: SltLocalizedStrings): Record<Role, string> {
  const name = (role: Role) => localizedStrings[roleKey(role)] ?? role;
  return {
    v: name('v'),
    s: name('s'),
    o: name('o'),
    o2: name('o2'),
    io: name('io'),
    p: name('p'),
    vc: name('vc'),
    pp: name('pp'),
    adv: name('adv'),
    aux: name('aux'),
  };
}
