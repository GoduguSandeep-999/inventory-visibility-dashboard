/**
 * hooks/usePageTitle.ts
 * Sets the browser tab title, e.g. "Alerts · Inventory Visibility". Screen readers announce
 * the title when the page changes, and it makes several open tabs easy to tell apart.
 */
import { useEffect } from 'react';

const APP_NAME = 'Inventory Visibility';

export function usePageTitle(title: string | undefined): void {
  useEffect(() => {
    document.title = title ? `${title} · ${APP_NAME}` : `${APP_NAME} Dashboard`;
  }, [title]);
}
