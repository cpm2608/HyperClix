import { useCallback, useEffect, useState } from 'react';
import { ChevronDown, ChevronRight, Cpu, RefreshCw, Smartphone } from 'lucide-react';
import { api, type AdbDeviceSpecsDto, type SessionSummary } from '../../lib/api';
import { useI18n } from '../../lib/i18n';

interface DeviceSpecsCardProps {
  session: SessionSummary;
  onOpenAdb: () => void;
}

function inferBrand(name: string): string {
  const upper = name.toUpperCase();
  if (upper.includes('POCO')) return 'POCO';
  if (upper.includes('REDMI')) return 'Redmi';
  return 'Xiaomi';
}

export function DeviceSpecsCard({ session, onOpenAdb }: DeviceSpecsCardProps) {
  const { t } = useI18n();
  const [expanded, setExpanded] = useState(true);
  const [loading, setLoading] = useState(false);
  const [specs, setSpecs] = useState<AdbDeviceSpecsDto | null>(null);

  const loadSpecs = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.adbDeviceSpecs(session.peer_ip);
      setSpecs(data);
    } catch {
      setSpecs(null);
    } finally {
      setLoading(false);
    }
  }, [session.peer_ip]);

  useEffect(() => {
    void loadSpecs();
  }, [loadSpecs]);

  const fallbackBrand = inferBrand(session.display_name || '');
  const brand = specs?.brand || fallbackBrand;
  const modelText = specs?.model ? `${brand} · ${specs.model}` : `${brand} · ${session.display_name}`;

  const rows: Array<{ label: string; value: string; accent?: 'ok' | 'warn' }> = [
    { label: t('specs.model'), value: modelText },
    { label: t('specs.processor'), value: specs?.processor || '—' },
    { label: t('specs.ram'), value: specs?.ram || '—' },
    { label: t('specs.storage'), value: specs?.storage || '—' },
    { label: t('specs.android'), value: specs?.android_version || '—' },
    { label: t('specs.hyperos'), value: specs?.hyperos_version || '—' },
    { label: t('specs.region'), value: specs?.rom_region || '—' },
    { label: t('specs.xiaomiAccount'), value: specs?.xiaomi_account || '—' },
    { label: t('specs.googleAccount'), value: specs?.google_account || '—' },
    {
      label: t('specs.devMode'),
      value:
        specs?.developer_mode === true
          ? t('specs.devModeOn')
          : specs?.developer_mode === false
            ? t('specs.devModeOff')
            : '—',
      accent:
        specs?.developer_mode === true
          ? 'warn'
          : specs?.developer_mode === false
            ? 'ok'
            : undefined,
    },
  ];

  return (
    <div className="ln-card px-4 py-3 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="flex items-center gap-2 text-xs font-medium min-w-0"
        >
          {expanded ? (
            <ChevronDown size={13.5} style={{ color: 'var(--hc-text-muted)' }} />
          ) : (
            <ChevronRight size={13.5} style={{ color: 'var(--hc-text-muted)' }} />
          )}
          <Cpu size={14} style={{ color: 'var(--hc-text-muted)' }} className="shrink-0" />
          <span className="truncate">{t('specs.title')}</span>
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          {!specs?.adb_connected && (
            <button
              type="button"
              onClick={onOpenAdb}
              className="ln-btn-sec px-2.5 py-1 text-[11px] flex items-center gap-1"
            >
              <Smartphone size={11} />
              <span>{t('specs.connectAdbBtn')}</span>
            </button>
          )}
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadSpecs()}
            className="ln-icon-btn"
            title={t('common.refresh')}
          >
            <RefreshCw size={12} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {expanded && (
        <>
          <div className="grid grid-cols-2 gap-2">
            {rows.map((row) => (
              <div key={row.label} className="ln-sub px-3 py-2 min-w-0">
                <div
                  className="text-[10.5px] font-medium truncate"
                  style={{ color: 'var(--hc-text-subtle)' }}
                >
                  {row.label}
                </div>
                <div
                  className="text-[11.5px] font-medium truncate mt-0.5 selectable"
                  style={{
                    color:
                      row.accent === 'ok'
                        ? 'var(--hc-success)'
                        : row.accent === 'warn'
                          ? 'var(--hc-warning)'
                          : 'var(--hc-text)',
                  }}
                  title={row.value}
                >
                  {row.value}
                </div>
              </div>
            ))}
          </div>

          {!specs?.adb_connected && (
            <div className="text-[10.5px]" style={{ color: 'var(--hc-text-subtle)' }}>
              {t('specs.adbHint')}
            </div>
          )}
        </>
      )}
    </div>
  );
}
