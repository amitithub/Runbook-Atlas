import React, { useState } from 'react';
import { Check, Copy, Download, Globe } from 'lucide-react';

const BROWSER_MATRIX = [
  {
    browser: 'Google Chrome & Microsoft Edge',
    support: 'Supported',
    standard: 'WebExtensions Manifest V3',
    notes: 'Load the unpacked Manifest V3 starter bundle below via chrome://extensions or edge://extensions (Developer Mode).',
  },
  {
    browser: 'Mozilla Firefox',
    support: 'Supported',
    standard: 'WebExtensions Manifest V3 (Gecko)',
    notes: 'Manifest includes browser_specific_settings.gecko for Firefox temporary loading via about:debugging or AMO signing.',
  },
  {
    browser: 'Apple Safari (macOS & iOS)',
    support: 'Supported (via Xcode Converter)',
    standard: 'Safari Web Extension',
    notes: 'Convert the exact same Manifest V3 folder using Apple’s xcrun safari-web-extension-converter tool in Xcode.',
  },
  {
    browser: 'Internet Explorer (IE 11)',
    support: 'Not Possible (End-of-Life)',
    standard: 'Retired June 2022',
    notes: 'IE 11 never supported WebExtensions (only legacy ActiveX/COM BHOs). Use Microsoft Edge instead.',
  },
];

export const ExtensionsHub: React.FC = () => {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const appUrl = typeof window !== 'undefined' ? window.location.origin + window.location.pathname : 'https://example.github.io/runbook-atlas/';

  const manifestJson = JSON.stringify(
    {
      manifest_version: 3,
      name: 'Runbook Atlas Companion',
      version: '1.0.0',
      description: 'Quick-launch enterprise technical runbooks, commands, and customer response templates.',
      action: {
        default_title: 'Open Runbook Atlas',
        default_popup: 'popup.html',
      },
      permissions: ['activeTab'],
      browser_specific_settings: {
        gecko: {
          id: 'runbook-atlas@enterprise.local',
          strict_min_version: '109.0',
        },
      },
    },
    null,
    2
  );

  const popupHtml = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Runbook Atlas</title>
  <style>
    body { font-family: system-ui, sans-serif; width: 320px; padding: 14px; margin: 0; background: #0f172a; color: #f8fafc; }
    h1 { font-size: 15px; margin: 0 0 8px; }
    p { font-size: 12px; color: #94a3b8; margin: 0 0 12px; }
    input { width: 100%; box-sizing: border-box; padding: 8px; border-radius: 6px; border: 1px solid #334155; background: #020617; color: #f8fafc; margin-bottom: 8px; }
    button { width: 100%; padding: 8px 12px; border: 0; border-radius: 6px; background: #1d4ed8; color: #fff; font-weight: 600; cursor: pointer; }
  </style>
</head>
<body>
  <h1>Runbook Atlas Quick Lookup</h1>
  <p>Open any product or troubleshooting topic directly in Runbook Atlas.</p>
  <input id="q" type="text" placeholder="e.g., Tableau Next, Data 360, systemd..." />
  <button id="go">Open Dashboard</button>
  <script>
    document.getElementById('go').addEventListener('click', () => {
      const q = encodeURIComponent(document.getElementById('q').value || '');
      const target = '${appUrl}' + (q ? '?q=' + q : '');
      chrome.tabs.create({ url: target });
    });
  </script>
</body>
</html>`;

  const bookmarklet = `javascript:(function(){var s=window.getSelection?window.getSelection().toString():'';window.open('${appUrl}'+(s?'?q='+encodeURIComponent(s):''),'_blank','noopener');})();`;

  const downloadFile = (filename: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      // Clipboard blocked
    }
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-slate-200 dark:border-slate-800 pb-5">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Browser Extensions &amp; GitHub Pages Deployment
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Compatibility breakdown across Chrome, Edge, Firefox, Safari, and Internet Explorer, plus downloadable Manifest V3 companion files.
        </p>
      </div>

      {/* Compatibility Table */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
          Browser Extension Feasibility Matrix
        </h2>
        <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4">Browser</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Standard</th>
                <th className="py-3 px-4">Deployment Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
              {BROWSER_MATRIX.map((row) => (
                <tr key={row.browser} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                  <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                    {row.browser}
                  </td>
                  <td
                    className={`py-3 px-4 text-xs font-semibold whitespace-nowrap ${
                      row.support.startsWith('Not Possible')
                        ? 'text-red-700 dark:text-red-400'
                        : 'text-emerald-700 dark:text-emerald-400'
                    }`}
                  >
                    {row.support}
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                    {row.standard}
                  </td>
                  <td className="py-3 px-4 text-slate-700 dark:text-slate-300">{row.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Starter Kit Downloads & Bookmarklet */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="border border-slate-200 dark:border-slate-800 rounded-lg p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Manifest V3 Extension Starter Kit
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Download both open-source files into a single folder, then load unpacked in Chrome, Edge, Firefox, or convert for Safari.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => downloadFile('manifest.json', manifestJson, 'application/json')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md bg-blue-700 hover:bg-blue-800 text-white whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Download manifest.json
            </button>
            <button
              type="button"
              onClick={() => downloadFile('popup.html', popupHtml, 'text/html')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Download popup.html
            </button>
          </div>
        </div>

        <div className="border border-slate-200 dark:border-slate-800 rounded-lg p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Zero-Install Universal Bookmarklet
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Highlight any error message or Salesforce/Tableau term on any tab, then click your bookmark to launch Runbook Atlas directly.
            </p>
          </div>
          <div className="p-3 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 font-mono text-xs text-slate-700 dark:text-slate-300 break-all">
            {bookmarklet}
          </div>
          <button
            type="button"
            onClick={() => copyText('bm', bookmarklet)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            {copiedKey === 'bm' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedKey === 'bm' ? 'Copied Bookmarklet' : 'Copy Bookmarklet URL'}
          </button>
        </div>
      </section>

      {/* GitHub Pages Automation Summary */}
      <section className="border border-slate-200 dark:border-slate-800 rounded-lg p-6 space-y-3">
        <div className="flex items-center gap-2">
          <Globe className="w-4 h-4 text-blue-700 dark:text-blue-400" />
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            GitHub Pages CI/CD Automation (F-15)
          </h2>
        </div>
        <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
          This repository includes an automated GitHub Actions pipeline (<code className="text-xs">.github/workflows/deploy-pages.yml</code>) that runs TypeScript lint checks, executes the full Vitest unit &amp; Express integration test suite, builds the static Vite bundle with repository base path, and deploys directly to GitHub Pages.
        </p>
        <ul className="list-disc pl-5 text-sm text-slate-700 dark:text-slate-300 space-y-1">
          <li>Firebase Authentication and Firestore cross-device sync operate natively from GitHub Pages.</li>
          <li>
            Set repository variable <code className="text-xs">VITE_API_BASE_URL</code> to point your static GitHub Pages frontend to your hosted Express AI proxy (keeping all provider keys safely on the server).
          </li>
        </ul>
      </section>
    </div>
  );
};
