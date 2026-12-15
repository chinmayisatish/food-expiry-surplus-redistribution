import { useState } from 'react';
import {
  Database,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  XCircle,
} from 'lucide-react';
import { DatabaseHealth } from '../types';

interface DatabaseStatusBannerProps {
  health: DatabaseHealth | null;
  checking: boolean;
  lastTestedAt: string | null;
  onRefresh: () => void;
}

export function DatabaseStatusBanner({
  health,
  checking,
  lastTestedAt,
  onRefresh,
}: DatabaseStatusBannerProps) {
  const [expanded, setExpanded] = useState(false);

  // The user requested that the global connection-failure banner be removed.
  // Other health states retain their existing setup guidance.
  if (!health || health.status === 'connection_error') {
    return null;
  }

  // When verified connected & schema ready, show a subtle dismissible/compact verified bar only if user just tested,
  // or keep the workspace clean when already healthy.
  if (health.connected && health.schemaReady) {
    if (!lastTestedAt) return null;
    return (
      <div className="bg-[#DDF3E5] border-b border-[#168653]/25 text-[#123D2B]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#168653] shrink-0" />
            <span className="font-semibold">MySQL 8.0 Connected</span>
            <span>·</span>
            <span>{health.message}</span>
            <span className="font-mono text-[#123D2B]/70">(Verified {lastTestedAt})</span>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            disabled={checking}
            className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-[#168653]/30 rounded text-[11px] font-medium hover:bg-white/80"
          >
            <RefreshCw className={`w-3 h-3 ${checking ? 'animate-spin' : ''}`} />
            <span>Re-Test</span>
          </button>
        </div>
      </div>
    );
  }

  const isConnectionFailure = health.status === 'connection_error';
  const isSchemaIncomplete = health.status === 'schema_incomplete';

  const bannerClasses = isConnectionFailure
    ? 'bg-red-50 border-b border-red-200 text-red-950'
    : 'bg-amber-50 border-b border-amber-200 text-[#25352D]';

  const statusHeadline = isConnectionFailure
    ? 'MySQL Connection Failed'
    : isSchemaIncomplete
    ? 'MySQL Connected — Schema Setup Incomplete'
    : 'MySQL 8.0 Connection Pending Configuration';

  return (
    <div className={bannerClasses}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          {isConnectionFailure ? (
            <XCircle className="w-5 h-5 text-red-700 shrink-0 mt-0.5 sm:mt-0" />
          ) : (
            <AlertCircle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5 sm:mt-0" />
          )}
          <div className="text-sm">
            <span className={`font-semibold ${isConnectionFailure ? 'text-red-950' : 'text-amber-950'}`}>
              {statusHeadline}
            </span>
            <span className="mx-2 opacity-60">·</span>
            <span>{health.message}</span>
            {lastTestedAt && (
              <span className="ml-2 font-mono text-xs opacity-75">
                (Tested {lastTestedAt})
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-neutral-300 rounded-md text-[#123D2B] hover:bg-neutral-50 transition-colors whitespace-nowrap"
          >
            <Database className="w-3.5 h-3.5" />
            <span>Database Setup Guide</span>
            {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={onRefresh}
            disabled={checking}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#123D2B] text-white rounded-md hover:bg-[#168653] disabled:opacity-60 transition-colors whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
            <span>{checking ? 'Testing MySQL...' : 'Test MySQL Connection'}</span>
          </button>
        </div>
      </div>

      {expanded && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pb-4 pt-2 border-t border-black/10 text-xs text-[#25352D] grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white p-4 rounded-lg border border-neutral-200 space-y-2">
            <p className="font-semibold text-[#123D2B]">1. Configure Server Environment Variables</p>
            <p className="text-[#25352D]/80">
              Set these variables in your backend environment / Secrets panel (never expose <code className="font-mono">DB_PASSWORD</code> to frontend code):
            </p>
            <pre className="font-mono bg-[#F7F8F3] p-2.5 rounded border border-neutral-200 overflow-x-auto text-[11px]">
{`DB_HOST=your-cloud-mysql-host   # Note: 127.0.0.1 only works when running locally on your PC
DB_PORT=3306
DB_NAME=replate
DB_USER=your_mysql_user
DB_PASSWORD=your_mysql_password
DB_CONNECTION_LIMIT=10
DB_SSL=true
FRONTEND_URL=https://your-replate-frontend.vercel.app`}
            </pre>
            {(health.host === '127.0.0.1' || health.host === 'localhost') && health.status === 'connection_error' && (
              <p className="text-red-800 font-medium">
                Cloud Preview Note: AI Studio Preview runs on Google Cloud Run, so <code>127.0.0.1</code> cannot reach MySQL on your personal computer. Enter a public cloud MySQL hostname in <code>DB_HOST</code> (and set <code>DB_CONNECTION_LIMIT=10</code>), or export and run this project locally on your PC.
              </p>
            )}
            {health.missingEnv.length > 0 && (
              <p className="text-amber-800 font-medium">
                Missing server env vars: {health.missingEnv.join(', ')}
              </p>
            )}
          </div>

          <div className="bg-white p-4 rounded-lg border border-neutral-200 space-y-2">
            <p className="font-semibold text-[#123D2B]">2. Execute MySQL 8.0 SQL Scripts</p>
            <p className="text-[#25352D]/80">
              Run the scripts in <code className="font-mono">/database</code> against your MySQL 8.0 database in exact order:
            </p>
            <ol className="list-decimal list-inside space-y-1 font-mono text-[11px] text-[#25352D]">
              <li>database/01_create_database.sql</li>
              <li>database/schema.sql (12 normalized 3NF tables)</li>
              <li>database/views_procedures_triggers.sql (views, triggers, SPs)</li>
              <li>database/seed_demo.sql (optional clearly-labelled demo data)</li>
            </ol>
            {health.missingTables.length > 0 && (
              <p className="text-amber-800">
                Missing tables ({health.missingTables.length}/12): {health.missingTables.join(', ')}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
