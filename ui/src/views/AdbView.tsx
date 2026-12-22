import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Eye,
  EyeOff,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  Usb,
  Wifi,
} from 'lucide-react';
import {
  api,
  type AdbDeviceDto,
  type AdbPackageDto,
  type SessionSummary,
} from '../lib/api';
import { WindowControls } from '../components/WindowControls';
import { useI18n } from '../lib/i18n';

interface AdbViewProps {
  selectedSession: SessionSummary | null;
}

type ConnectionMode = 'wifi' | 'usb';
type PackageFilter = 'enabled' | 'disabled' | 'uninstalled';

export function AdbView({ selectedSession }: AdbViewProps) {
  const { t } = useI18n();
  const [available, setAvailable] = useState<boolean | null>(null);
  const [devices, setDevices] = useState<AdbDeviceDto[]>([]);
  const [selectedSerial, setSelectedSerial] = useState<string>('');
  const [mode, setMode] = useState<ConnectionMode>('wifi');
  const [wifiAddr, setWifiAddr] = useState(
    selectedSession?.peer_ip ? `${selectedSession.peer_ip}:5555` : '',
  );
  const [pairOpen, setPairOpen] = useState(false);
  const [pairAddr, setPairAddr] = useState(
    selectedSession?.peer_ip ? `${selectedSession.peer_ip}:` : '',
  );
  const [pairCode, setPairCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [packages, setPackages] = useState<AdbPackageDto[]>([]);
  const [pkgLoading, setPkgLoading] = useState(false);
  const [pkgFilter, setPkgFilter] = useState<PackageFilter>('enabled');
  const [query, setQuery] = useState('');
  const [statusMsg, setStatusMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (selectedSession?.peer_ip && !wifiAddr) {
      setWifiAddr(`${selectedSession.peer_ip}:5555`);
    }
    if (selectedSession?.peer_ip && !pairAddr) {
      setPairAddr(`${selectedSession.peer_ip}:`);
    }
  }, [selectedSession?.peer_ip, wifiAddr, pairAddr]);

  const refreshDevices = useCallback(async () => {
    setBusy(true);
    try {
      const res = await api.adbStatus();
      setAvailable(res.available);
      setDevices(res.devices);
      const ready = res.devices.find((d) => d.state === 'device');
      setSelectedSerial((prev) => {
        if (prev && res.devices.some((d) => d.serial === prev && d.state === 'device')) {
          return prev;
        }
        return ready?.serial ?? '';
      });
    } catch (err) {
      setStatusMsg({ kind: 'err', text: String(err) });
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    void refreshDevices();
  }, [refreshDevices]);

  const loadPackages = useCallback(async (serial: string) => {
    if (!serial) {
      setPackages([]);
      return;
    }
    setPkgLoading(true);
    try {
      const list = await api.adbListPackages(serial);
      setPackages(list);
    } catch (err) {
      setStatusMsg({ kind: 'err', text: String(err) });
    } finally {
      setPkgLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPackages(selectedSerial);
  }, [selectedSerial, loadPackages]);

  const handlePair = async () => {
    setBusy(true);
    setStatusMsg(null);
    try {
      const msg = await api.adbPairWifi(pairAddr, pairCode);
      setStatusMsg({ kind: 'ok', text: msg });
      setPairCode('');
      setPairOpen(false);
    } catch (err) {
      setStatusMsg({ kind: 'err', text: String(err) });
    } finally {
      setBusy(false);
    }
  };

  const handleConnectWifi = async () => {
    setBusy(true);
    setStatusMsg(null);
    try {
      const msg = await api.adbConnectWifi(wifiAddr);
      setStatusMsg({ kind: 'ok', text: msg });
      await refreshDevices();
    } catch (err) {
      setStatusMsg({ kind: 'err', text: String(err) });
    } finally {
      setBusy(false);
    }
  };

  const handleDisconnect = async () => {
    setBusy(true);
    setStatusMsg(null);
    try {
      const msg = await api.adbDisconnectWifi(selectedSerial.includes(':') ? selectedSerial : '');
      setStatusMsg({ kind: 'ok', text: msg });
      await refreshDevices();
    } catch (err) {
      setStatusMsg({ kind: 'err', text: String(err) });
    } finally {
      setBusy(false);
    }
  };

  const handlePackageAction = async (
    pkg: string,
    action: 'uninstall' | 'disable' | 'enable' | 'restore',
  ) => {
    if (!selectedSerial) return;
    setStatusMsg(null);
    try {
      const msg = await api.adbPackageAction(selectedSerial, pkg, action);
      setStatusMsg({ kind: 'ok', text: `${pkg}: ${msg || 'OK'}` });
      await loadPackages(selectedSerial);
    } catch (err) {
      setStatusMsg({ kind: 'err', text: `${pkg}: ${String(err)}` });
    }
  };

  const counts = useMemo(() => {
    const c = { enabled: 0, disabled: 0, uninstalled: 0 };
    for (const p of packages) {
      c[p.state] += 1;
    }
    return c;
  }, [packages]);

  const filteredPackages = useMemo(() => {
    const q = query.trim().toLowerCase();
    return packages.filter((p) => {
      if (p.state !== pkgFilter) return false;
      return !q || p.package.toLowerCase().includes(q);
    });
  }, [packages, pkgFilter, query]);

  return (
    <section className="ln-inset flex-1 flex flex-col min-w-0">
      <div
        data-tauri-drag-region
        className="h-[42px] px-5 flex items-center justify-between gap-3 shrink-0"
        style={{ borderBottom: '1px solid var(--hc-border)' }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[13px] font-medium tracking-[-0.015em] shrink-0">
            {t('nav.adb')}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={busy || pkgLoading}
            onClick={() => {
              void refreshDevices();
              if (selectedSerial) void loadPackages(selectedSerial);
            }}
            className="ln-btn-sec px-2.5 py-1 text-xs flex items-center gap-1.5"
          >
            <RefreshCw size={11.5} className={busy || pkgLoading ? 'animate-spin' : ''} />
            <span>{t('common.refresh')}</span>
          </button>
          <WindowControls />
        </div>
      </div>

      <div className="p-5 flex-1 overflow-y-auto space-y-4">
        {/* Developer Mode Notice */}
        <div
          className="ln-card p-3.5 flex items-start gap-3"
          style={{ borderColor: 'rgba(255, 159, 10, 0.35)', background: 'var(--hc-warning-bg)' }}
        >
          <AlertTriangle
            size={16}
            className="shrink-0 mt-0.5"
            style={{ color: 'var(--hc-warning)' }}
          />
          <div className="text-xs space-y-1">
            <div className="font-semibold" style={{ color: 'var(--hc-text)' }}>
              {t('adb.devModeTitle')}
            </div>
            <div style={{ color: 'var(--hc-text-muted)' }}>{t('adb.devModeBody')}</div>
          </div>
        </div>

        {available === false && (
          <div
            className="ln-card p-3.5 text-xs space-y-1"
            style={{ borderColor: 'var(--hc-danger)', background: 'var(--hc-danger-bg)' }}
          >
            <div className="font-semibold">{t('adb.notInstalledTitle')}</div>
            <div className="font-mono text-[11px]" style={{ color: 'var(--hc-text-muted)' }}>
              {t('adb.notInstalledHint')}
            </div>
          </div>
        )}

        {/* Connection mode picker: Wi-Fi vs USB */}
        <div className="ln-card p-4 space-y-3">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="text-xs font-medium">{t('adb.connectionMethod')}</div>
            <div
              className="inline-flex items-center gap-1 p-0.5 rounded-[8px]"
              style={{ background: 'var(--hc-sub)', border: '1px solid var(--hc-border)' }}
            >
              <button
                type="button"
                onClick={() => setMode('wifi')}
                className="px-3 py-1 rounded-[6px] text-xs font-medium flex items-center gap-1.5 transition"
                style={{
                  background: mode === 'wifi' ? 'var(--hc-primary)' : 'transparent',
                  color: mode === 'wifi' ? '#fff' : 'var(--hc-text-muted)',
                }}
              >
                <Wifi size={12.5} />
                <span>{t('adb.modeWifi')}</span>
              </button>
              <button
                type="button"
                onClick={() => setMode('usb')}
                className="px-3 py-1 rounded-[6px] text-xs font-medium flex items-center gap-1.5 transition"
                style={{
                  background: mode === 'usb' ? 'var(--hc-primary)' : 'transparent',
                  color: mode === 'usb' ? '#fff' : 'var(--hc-text-muted)',
                }}
              >
                <Usb size={12.5} />
                <span>{t('adb.modeUsb')}</span>
              </button>
            </div>
          </div>

          {mode === 'wifi' ? (
            <div className="space-y-2.5">
              <div className="flex items-center gap-2">
                <input
                  value={wifiAddr}
                  onChange={(e) => setWifiAddr(e.target.value)}
                  placeholder="192.168.1.147:5555"
                  className="ln-sub px-3 py-1.5 text-xs flex-1 outline-none font-mono"
                  style={{ color: 'var(--hc-text)' }}
                />
                <button
                  type="button"
                  disabled={busy || !available || !wifiAddr.trim()}
                  onClick={() => void handleConnectWifi()}
                  className="ln-btn-primary px-3 py-1.5 text-xs shrink-0"
                >
                  {t('common.connect')}
                </button>
                <button
                  type="button"
                  disabled={busy || !available}
                  onClick={() => setPairOpen((v) => !v)}
                  className="ln-btn-sec px-2.5 py-1.5 text-xs shrink-0"
                >
                  {t('adb.pairToggle')}
                </button>
              </div>
              {pairOpen && (
                <div className="flex items-center gap-2 pt-1">
                  <input
                    value={pairAddr}
                    onChange={(e) => setPairAddr(e.target.value)}
                    placeholder={t('adb.pairAddrPlaceholder')}
                    className="ln-sub px-3 py-1.5 text-xs flex-1 outline-none font-mono"
                    style={{ color: 'var(--hc-text)' }}
                  />
                  <input
                    value={pairCode}
                    onChange={(e) => setPairCode(e.target.value)}
                    placeholder={t('adb.pairCodePlaceholder')}
                    className="ln-sub px-3 py-1.5 text-xs w-36 outline-none font-mono"
                    style={{ color: 'var(--hc-text)' }}
                  />
                  <button
                    type="button"
                    disabled={busy || !pairAddr.trim() || !pairCode.trim()}
                    onClick={() => void handlePair()}
                    className="ln-btn-primary px-3 py-1.5 text-xs shrink-0"
                  >
                    {t('adb.pairAction')}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="text-xs" style={{ color: 'var(--hc-text-muted)' }}>
              {t('adb.usbInstructions')}
            </div>
          )}

          {/* Detected ADB devices */}
          <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px]" style={{ color: 'var(--hc-text-subtle)' }}>
                {t('adb.devicesLabel', { count: devices.length })}
              </span>
              {devices.map((d) => (
                <button
                  key={d.serial}
                  type="button"
                  onClick={() => d.state === 'device' && setSelectedSerial(d.serial)}
                  className="px-2 py-0.5 rounded-[6px] text-[11px] font-mono border"
                  style={{
                    background:
                      d.serial === selectedSerial ? 'var(--hc-nav-active)' : 'var(--hc-sub)',
                    borderColor:
                      d.serial === selectedSerial ? 'var(--hc-primary)' : 'var(--hc-border)',
                    color: d.state === 'device' ? 'var(--hc-text)' : 'var(--hc-warning)',
                  }}
                >
                  {d.serial} ({d.state})
                </button>
              ))}
            </div>
            {selectedSerial && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleDisconnect()}
                className="ln-btn-sec px-2.5 py-1 text-[11px]"
              >
                {t('common.disconnect')}
              </button>
            )}
          </div>
        </div>

        {statusMsg && (
          <div
            className="ln-sub px-3 py-2 text-[11px] font-mono break-all"
            style={{
              color: statusMsg.kind === 'err' ? 'var(--hc-danger)' : 'var(--hc-success)',
              borderColor:
                statusMsg.kind === 'err' ? 'var(--hc-danger)' : 'var(--hc-success-border)',
            }}
          >
            {statusMsg.text}
          </div>
        )}

        {/* Package Manager */}
        {selectedSerial && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="inline-flex items-center gap-1 p-0.5 rounded-[8px] ln-sub">
                {(['enabled', 'disabled', 'uninstalled'] as PackageFilter[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setPkgFilter(key)}
                    className="px-2.5 py-1 rounded-[6px] text-xs font-medium transition"
                    style={{
                      background: pkgFilter === key ? 'var(--hc-nav-active)' : 'transparent',
                      color: pkgFilter === key ? 'var(--hc-text)' : 'var(--hc-text-muted)',
                    }}
                  >
                    {t(`adb.filter.${key}`, { count: counts[key] })}
                  </button>
                ))}
              </div>
              <div className="ln-sub px-3 py-1.5 flex items-center gap-2 flex-1 min-w-[200px] max-w-[340px]">
                <Search size={13} style={{ color: 'var(--hc-text-subtle)' }} />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t('adb.searchPlaceholder')}
                  className="bg-transparent outline-none w-full text-xs"
                  style={{ color: 'var(--hc-text)' }}
                />
              </div>
            </div>

            <div className="ln-card divide-y divide-[var(--hc-border)]">
              {filteredPackages.length === 0 ? (
                <div
                  className="p-6 text-center text-xs"
                  style={{ color: 'var(--hc-text-muted)' }}
                >
                  {pkgLoading ? t('adb.loadingPackages') : t('adb.emptyPackages')}
                </div>
              ) : (
                filteredPackages.slice(0, 200).map((item) => (
                  <div
                    key={item.package}
                    className="px-3.5 py-2 flex items-center justify-between gap-3 hover:bg-[var(--hc-card-hover)]"
                  >
                    <span className="text-xs font-mono truncate">{item.package}</span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {item.state === 'enabled' && (
                        <>
                          <button
                            type="button"
                            onClick={() => void handlePackageAction(item.package, 'disable')}
                            className="ln-btn-sec px-2 py-1 text-[11px] flex items-center gap-1"
                          >
                            <EyeOff size={11.5} />
                            <span>{t('adb.action.hide')}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handlePackageAction(item.package, 'uninstall')}
                            className="ln-btn-sec px-2 py-1 text-[11px] flex items-center gap-1"
                            style={{ color: 'var(--hc-danger)' }}
                          >
                            <Trash2 size={11.5} />
                            <span>{t('adb.action.uninstall')}</span>
                          </button>
                        </>
                      )}
                      {item.state === 'disabled' && (
                        <>
                          <button
                            type="button"
                            onClick={() => void handlePackageAction(item.package, 'enable')}
                            className="ln-btn-sec px-2 py-1 text-[11px] flex items-center gap-1"
                          >
                            <Eye size={11.5} />
                            <span>{t('adb.action.show')}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handlePackageAction(item.package, 'uninstall')}
                            className="ln-btn-sec px-2 py-1 text-[11px] flex items-center gap-1"
                            style={{ color: 'var(--hc-danger)' }}
                          >
                            <Trash2 size={11.5} />
                            <span>{t('adb.action.uninstall')}</span>
                          </button>
                        </>
                      )}
                      {item.state === 'uninstalled' && (
                        <button
                          type="button"
                          onClick={() => void handlePackageAction(item.package, 'restore')}
                          className="ln-btn-primary px-2.5 py-1 text-[11px] flex items-center gap-1"
                        >
                          <RotateCcw size={11.5} />
                          <span>{t('adb.action.restore')}</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
