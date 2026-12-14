import { defineConfig } from 'wxt';
import tailwindcss from '@tailwindcss/vite';

// MV3 for every browser (decision D1): one behaviour to maintain.
// Permissions are the approved M1/M2 set. Do not add to this list without
// an explicit decision (see docs/decisions.md).
export default defineConfig({
  manifestVersion: 3,
  modules: ['@wxt-dev/module-react'],
  vite: () => ({ plugins: [tailwindcss()] }),
  zip: {
    // Built spike output must never ship in the AMO sources zip (reviewers rebuild from source).
    excludeSources: ['spikes/out/**', 'spikes/out'],
  },
  hooks: {
    // The spike harness pages (spike, spike-popup) ship only in builds made with WXT_SPIKE=1.
    'entrypoints:resolved': (_wxt, entrypoints) => {
      if (process.env.WXT_SPIKE === '1') return;
      for (let i = entrypoints.length - 1; i >= 0; i--) {
        if (entrypoints[i]?.name?.startsWith('spike')) entrypoints.splice(i, 1);
      }
    },
  },
  manifest: ({ browser }) => ({
    name: 'WizShare',
    description: 'Your magic shortcut for sharing.',
    permissions: ['activeTab', 'contextMenus', 'storage', 'scripting'],
    action: { default_title: 'WizShare' },
    ...(browser === 'firefox'
      ? {
          browser_specific_settings: {
            gecko: {
              id: 'wizshare@lanja.dev',
              // See docs/decisions.md D-FF-MIN for the justification.
              strict_min_version: '128.0',
              // WizShare collects and transmits no data (M1/M2).
              data_collection_permissions: { required: ['none'] },
            },
          },
        }
      : {}),
  }),
});
