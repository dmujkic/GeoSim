import { CONTENT_ERROR_TEMPLATE, REPORT_ISSUE_URL } from '../config';

/** A link to the pre-filled "Content error" issue form. Field names match .github/ISSUE_TEMPLATE/content-error.yml. */
export function reportErrorUrl(contentVersion: string, event?: { id: string; title: string }): string {
  const params: [string, string][] = [
    ['template', CONTENT_ERROR_TEMPLATE],
    ['title', event ? `Content error: ${event.title}` : 'Content error'],
    ['content-version', contentVersion],
  ];
  if (event) params.push(['event', event.id]);
  return `${REPORT_ISSUE_URL}?${params.map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&')}`;
}
