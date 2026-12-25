import type { Language } from '@geosim/engine';

export const CONTENT_URL: Record<Language, string> = { en: 'content/content.json', hr: 'content/content.hr.json' };
export const MAP_NOTICE_URL = 'map/NOTICE.md';
/** Where "Report an error" sends players: a new GitHub issue in the public repo. */
export const REPORT_ISSUE_URL = 'https://github.com/dmujkic/GeoSim/issues/new';
/** The issue form (in .github/ISSUE_TEMPLATE) that "Report an error" pre-fills. */
export const CONTENT_ERROR_TEMPLATE = 'content-error.yml';
