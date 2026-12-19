import { useEffect } from 'react';

const BASE_TITLE = 'شفاء | إدارة مواعيد المستشفى';

/**
 * Sets a per-page document title (for browser tabs, history and SEO).
 * @param {string} [title] page title; falls back to the base app title when omitted.
 */
export function useDocumentTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} | شفاء` : BASE_TITLE;
  }, [title]);
}
