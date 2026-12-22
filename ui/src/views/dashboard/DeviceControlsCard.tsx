import { useState } from 'react';
import { BellRing, MapPin, Minus, Plus, Volume2, VolumeX } from 'lucide-react';
import { api } from '../../lib/api';
import { useI18n } from '../../lib/i18n';

interface DeviceControlsCardProps {
  peerIp: string | null;
}

const XIAOMI_FIND_DEVICE_URL = 'https://i.mi.com/find';

export function DeviceControlsCard({ peerIp }: DeviceControlsCardProps) {
  const { t } = useI18n();
  const [muted, setMuted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const runControl = async (action: 'vol_up' | 'vol_down' | 'vol_mute' | 'ring') => {
    if (busy) return;
    setBusy(true);
    setFeedback(null);
    try {
      await api.adbDeviceControl(action, peerIp);
      if (action === 'vol_mute') setMuted((v) => !v);
      if (action === 'ring') {
        setFeedback({ kind: 'ok', text: t('controls.ringSent') });
      }
    } catch (err) {
      setFeedback({ kind: 'err', text: String(err) });
    } finally {
      setBusy(false);
    }
  };

  const handleFindGps = async () => {
    setFeedback(null);
    try {
      await api.openExternalUrl(XIAOMI_FIND_DEVICE_URL);
    } catch (err) {
      setFeedback({ kind: 'err', text: String(err) });
    }
  };

  return (
    <div className="ln-card px-4 py-3 space-y-2">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2 min-w-0">
          <Volume2 size={14} style={{ color: 'var(--hc-text-muted)' }} className="shrink-0" />
          <span className="text-xs font-medium">{t('controls.title')}</span>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            disabled={busy}
            onClick={() => void runControl('vol_down')}
            className="ln-btn-sec px-2.5 py-1 text-xs flex items-center gap-1"
            title={t('controls.volDown')}
          >
            <Minus size={12} />
            <span>{t('controls.volShort')}</span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void runControl('vol_mute')}
            className="ln-btn-sec px-2.5 py-1 text-xs flex items-center gap-1"
            title={muted ? t('controls.unmute') : t('controls.mute')}
          >
            {muted ? <Volume2 size={12} /> : <VolumeX size={12} />}
            <span>{muted ? t('controls.unmute') : t('controls.mute')}</span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void runControl('vol_up')}
            className="ln-btn-sec px-2.5 py-1 text-xs flex items-center gap-1"
            title={t('controls.volUp')}
          >
            <Plus size={12} />
            <span>{t('controls.volShort')}</span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void runControl('ring')}
            className="ln-btn-sec px-2.5 py-1 text-xs flex items-center gap-1"
            title={t('controls.ring')}
          >
            <BellRing size={12} />
            <span>{t('controls.ring')}</span>
          </button>
          <button
            type="button"
            onClick={() => void handleFindGps()}
            className="ln-btn-primary px-2.5 py-1 text-xs flex items-center gap-1"
            title={t('controls.findGpsHint')}
          >
            <MapPin size={12} />
            <span>{t('controls.findGps')}</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className="text-[11px]"
          style={{
            color: feedback.kind === 'err' ? 'var(--hc-danger)' : 'var(--hc-success)',
          }}
        >
          {feedback.text}
        </div>
      )}
    </div>
  );
}
