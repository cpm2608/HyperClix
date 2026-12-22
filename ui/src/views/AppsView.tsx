import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Camera,
  Globe,
  Mail,
  MessageCircle,
  Music,
  Play,
  Plus,
  RefreshCw,
  Search,
  Send,
  Settings,
  Smartphone,
  X,
} from 'lucide-react';
import { formatRelayTarget, type PhoneAppUiDto, type RelayStateDto, type SessionSummary } from '../lib/api';
import { WindowControls } from '../components/WindowControls';
import { DevicePicker } from '../components/DevicePicker';
import { useI18n } from '../lib/i18n';

interface ShortcutApp {
  package: string;
  name: string;
}

const PINNED_APPS_STORAGE_KEY = 'hyperclix:pinnedApps:v1';

const DEFAULT_SHORTCUTS: ShortcutApp[] = [
  { package: 'com.whatsapp', name: 'WhatsApp' },
  { package: 'org.telegram.messenger', name: 'Telegram' },
  { package: 'com.android.chrome', name: 'Chrome' },
  { package: 'com.google.android.youtube', name: 'YouTube' },
  { package: 'com.google.android.gm', name: 'Gmail' },
  { package: 'com.android.settings', name: 'Settings' },
  { package: 'com.android.camera', name: 'Camera' },
  { package: 'com.spotify.music', name: 'Spotify' },
  { package: 'org.jw.jwlibrary.mobile', name: 'JW Library' },
];

const SHORTCUT_VISUALS: Record<string, { bg: string; icon: typeof Globe }> = {
  'com.whatsapp': { bg: '#25D366', icon: MessageCircle },
  'org.telegram.messenger': { bg: '#26A5E4', icon: Send },
  'com.android.chrome': { bg: '#4285F4', icon: Globe },
  'com.google.android.youtube': { bg: '#FF0000', icon: Play },
  'com.google.android.gm': { bg: '#EA4335', icon: Mail },
  'com.android.settings': { bg: '#6B7280', icon: Settings },
  'com.android.camera': { bg: '#334155', icon: Camera },
  'com.spotify.music': { bg: '#1DB954', icon: Music },
  'org.jw.jwlibrary.mobile': { bg: '#4A6DA7', icon: BookOpen },
};

function ShortcutIcon({ pkg, name }: { pkg: string; name: string }) {
  const visual = SHORTCUT_VISUALS[pkg.toLowerCase()];
  if (visual) {
    const Icon = visual.icon;
    return (
      <div
        className="w-10 h-10 rounded-[10px] flex items-center justify-center text-white shadow-sm"
        style={{ background: visual.bg }}
      >
        <Icon size={20} strokeWidth={2} />
      </div>
    );
  }
  return (
    <div
      className="w-10 h-10 rounded-[10px] flex items-center justify-center text-sm font-semibold text-white"
      style={{ background: colorForPackage(pkg) }}
    >
      {name.slice(0, 1).toUpperCase()}
    </div>
  );
}

function loadShortcuts(): ShortcutApp[] {
  try {
    const raw = window.localStorage.getItem(PINNED_APPS_STORAGE_KEY);
    if (!raw) return DEFAULT_SHORTCUTS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      const saved = parsed.filter(
        (item): item is ShortcutApp =>
          typeof item?.package === 'string' && typeof item?.name === 'string',
      );
      const jwPkg = 'org.jw.jwlibrary.mobile';
      if (!saved.some((item) => item.package.toLowerCase() === jwPkg)) {
        return [...saved, { package: jwPkg, name: 'JW Library' }];
      }
      return saved;
    }
  } catch {
    // Ignore storage read errors
  }
  return DEFAULT_SHORTCUTS;
}

function saveShortcuts(shortcuts: ShortcutApp[]) {
  try {
    window.localStorage.setItem(PINNED_APPS_STORAGE_KEY, JSON.stringify(shortcuts));
  } catch {
    // Ignore storage write errors
  }
}

function labelFromPackage(pkg: string): string {
  const last = pkg.split('.').filter(Boolean).pop() ?? pkg;
  return last.charAt(0).toUpperCase() + last.slice(1);
}

interface AppsViewProps {
  sessions: SessionSummary[];
  selectedSession: SessionSummary | null;
  onSelectDevice: (deviceId: string) => void;
  apps: PhoneAppUiDto[];
  loading: boolean;
  relayState: RelayStateDto;
  onRefreshApps: () => void;
  onOpenDesktop: () => void;
  onOpenApp: (pkg: string) => void | Promise<void>;
  onOpenRelay: () => void;
}

const AVATAR_PALETTE = [
  '#3e5c9a',
  '#2f6e59',
  '#8c4a62',
  '#7a5c2e',
  '#4e548a',
  '#2d6d74',
  '#6c4f82',
  '#565c66',
];

function colorForPackage(pkg: string): string {
  let h = 0;
  for (let i = 0; i < pkg.length; i += 1) {
    h = (h * 31 + pkg.charCodeAt(i)) | 0;
  }
  return AVATAR_PALETTE[Math.abs(h) % AVATAR_PALETTE.length];
}

export function AppsView({
  sessions,
  selectedSession,
  onSelectDevice,
  apps,
  loading,
  relayState,
  onRefreshApps,
  onOpenDesktop,
  onOpenApp,
  onOpenRelay,
}: AppsViewProps) {
  const { t } = useI18n();
  const [query, setQuery] = useState('');
  const [openingPkg, setOpeningPkg] = useState<string | null>(null);
  const [shortcuts, setShortcuts] = useState<ShortcutApp[]>(loadShortcuts);

  const launchApp = async (pkg: string) => {
    if (openingPkg) return;
    setOpeningPkg(pkg);
    try {
      await onOpenApp(pkg);
    } finally {
      setOpeningPkg(null);
    }
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return apps;
    return apps.filter(
      (a) =>
        a.name.toLowerCase().includes(q) || a.package.toLowerCase().includes(q),
    );
  }, [apps, query]);

  const recentPackages = useMemo(
    () => new Set(apps.map((a) => a.package.toLowerCase())),
    [apps],
  );

  const filteredShortcuts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return shortcuts.filter((s) => {
      if (recentPackages.has(s.package.toLowerCase())) return false;
      if (!q) return true;
      return s.name.toLowerCase().includes(q) || s.package.toLowerCase().includes(q);
    });
  }, [shortcuts, recentPackages, query]);

  const trimmedQuery = query.trim();
  const looksLikePackage = trimmedQuery.includes('.') && !trimmedQuery.includes(' ');
  const alreadyPinned = shortcuts.some(
    (s) => s.package.toLowerCase() === trimmedQuery.toLowerCase(),
  );
  const connected = selectedSession !== null;

  const pinPackage = (pkg: string) => {
    const clean = pkg.trim();
    if (!clean || shortcuts.some((s) => s.package.toLowerCase() === clean.toLowerCase())) {
      return;
    }
    const next = [{ package: clean, name: labelFromPackage(clean) }, ...shortcuts];
    setShortcuts(next);
    saveShortcuts(next);
  };

  const removeShortcut = (pkg: string) => {
    const next = shortcuts.filter((s) => s.package !== pkg);
    setShortcuts(next);
    saveShortcuts(next);
  };

  const relayLabel = formatRelayTarget(relayState);

  return (
    <section className="ln-inset flex-1 flex flex-col min-w-0">
      <div
        data-tauri-drag-region
        className="h-[42px] px-5 flex items-center justify-between gap-3 shrink-0"
        style={{ borderBottom: '1px solid var(--hc-border)' }}
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="text-[13px] font-medium tracking-[-0.015em] shrink-0">
            {t('nav.apps')}
          </span>
          <DevicePicker
            sessions={sessions}
            selectedDeviceId={selectedSession?.device_id ?? null}
            onSelect={onSelectDevice}
          />
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={!connected || loading}
            onClick={onRefreshApps}
            className="ln-btn-sec px-2.5 py-1 text-xs flex items-center gap-1.5"
          >
            <RefreshCw size={11.5} className={loading ? 'animate-spin' : ''} />
            <span>{t('common.refresh')}</span>
          </button>
          <button
            type="button"
            disabled={!connected}
            onClick={onOpenDesktop}
            className="ln-btn-primary px-3 py-1 text-xs flex items-center gap-1.5"
          >
            <Smartphone size={12.5} />
            <span>{t('apps.openDesktop')}</span>
          </button>
          <WindowControls />
        </div>
      </div>

      <div className="p-5 flex-1 overflow-y-auto space-y-4">
        {!connected ? (
          <div
            className="ln-card p-8 text-center text-xs"
            style={{ color: 'var(--hc-text-muted)' }}
          >
            {t('common.connectPhoneFirst')}
          </div>
        ) : (
          <>
            {relayLabel && (
              <div className="ln-card px-4 py-2.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Globe
                    size={13.5}
                    style={{ color: 'var(--hc-text-muted)' }}
                    className="shrink-0"
                  />
                  <span className="text-xs font-medium truncate">{relayLabel}</span>
                </div>
                <button
                  type="button"
                  onClick={onOpenRelay}
                  className="ln-btn-sec px-2.5 py-1 text-xs shrink-0 flex items-center gap-1"
                >
                  <span>{t('common.open')}</span>
                  <ArrowRight size={11} />
                </button>
              </div>
            )}

            {/* Clean search / direct package launch */}
            <div className="ln-sub px-3 py-1.5 flex items-center gap-2">
              <Search
                size={13.5}
                style={{ color: 'var(--hc-text-subtle)' }}
                className="shrink-0"
              />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && looksLikePackage) {
                    void launchApp(trimmedQuery);
                  }
                }}
                placeholder={t('apps.searchPlaceholder')}
                className="bg-transparent outline-none w-full text-xs"
                style={{ color: 'var(--hc-text)' }}
              />
              {looksLikePackage && (
                <div className="flex items-center gap-1 shrink-0">
                  {!alreadyPinned && (
                    <button
                      type="button"
                      onClick={() => pinPackage(trimmedQuery)}
                      className="ln-btn-sec px-2 py-0.5 text-[11px] flex items-center gap-1"
                      title={t('apps.pinApp')}
                    >
                      <Plus size={11} />
                      <span>{t('apps.pinApp')}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={openingPkg !== null}
                    onClick={() => void launchApp(trimmedQuery)}
                    className="ln-btn-primary px-2.5 py-0.5 text-[11px]"
                  >
                    {t('common.open')}
                  </button>
                </div>
              )}
            </div>

            {filtered.length === 0 && filteredShortcuts.length === 0 ? (
              <div
                className="ln-card p-8 text-center text-xs"
                style={{ color: 'var(--hc-text-muted)' }}
              >
                {loading ? t('apps.loading') : t('apps.empty')}
              </div>
            ) : (
              <div className="space-y-4">
                {filtered.length > 0 && (
                  <div className="space-y-2">
                    <div
                      className="text-[11px] font-medium px-0.5"
                      style={{ color: 'var(--hc-text-subtle)' }}
                    >
                      {t('apps.recentTitle')}
                    </div>
                    <div className="grid grid-cols-4 gap-2.5">
                      {filtered.map((app) => {
                        const isOpening = openingPkg === app.package;
                        return (
                        <button
                          key={app.package}
                          type="button"
                          disabled={openingPkg !== null}
                          onClick={() => void launchApp(app.package)}
                          title={app.package}
                          className="ln-card ln-card-interactive p-3.5 flex flex-col items-center gap-2 text-center cursor-pointer disabled:opacity-60"
                        >
                          {isOpening ? (
                            <div
                              className="w-10 h-10 rounded-[10px] flex items-center justify-center"
                              style={{ background: 'var(--hc-sub)' }}
                            >
                              <RefreshCw size={18} className="animate-spin" style={{ color: 'var(--hc-primary)' }} />
                            </div>
                          ) : app.icon_data_url ? (
                            <img
                              src={app.icon_data_url}
                              alt={app.name}
                              className="w-10 h-10 rounded-[10px] object-cover"
                            />
                          ) : (
                            <div
                              className="w-10 h-10 rounded-[10px] flex items-center justify-center text-sm font-semibold text-white"
                              style={{ background: colorForPackage(app.package) }}
                            >
                              {(app.name || app.package).slice(0, 1).toUpperCase()}
                            </div>
                          )}
                          <div className="text-xs font-medium truncate w-full">
                            {isOpening ? '…' : app.name || app.package}
                          </div>
                        </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {filteredShortcuts.length > 0 && (
                  <div className="space-y-2">
                    <div
                      className="text-[11px] font-medium px-0.5"
                      style={{ color: 'var(--hc-text-subtle)' }}
                    >
                      {t('apps.shortcutsTitle')}
                    </div>
                    <div className="grid grid-cols-4 gap-2.5">
                      {filteredShortcuts.map((app) => {
                        const isOpening = openingPkg === app.package;
                        return (
                        <div key={app.package} className="relative group">
                          <button
                            type="button"
                            disabled={openingPkg !== null}
                            onClick={() => void launchApp(app.package)}
                            title={app.package}
                            className="ln-card ln-card-interactive w-full p-3.5 flex flex-col items-center gap-2 text-center cursor-pointer disabled:opacity-60"
                          >
                            {isOpening ? (
                              <div
                                className="w-10 h-10 rounded-[10px] flex items-center justify-center"
                                style={{ background: 'var(--hc-sub)' }}
                              >
                                <RefreshCw size={18} className="animate-spin" style={{ color: 'var(--hc-primary)' }} />
                              </div>
                            ) : (
                              <ShortcutIcon pkg={app.package} name={app.name} />
                            )}
                            <div className="text-xs font-medium truncate w-full">
                              {isOpening ? '…' : app.name}
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              removeShortcut(app.package);
                            }}
                            title={t('apps.removeShortcut')}
                            aria-label={t('apps.removeShortcut')}
                            className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition hover:bg-black/20"
                            style={{ color: 'var(--hc-text-muted)' }}
                          >
                            <X size={11} />
                          </button>
                        </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
