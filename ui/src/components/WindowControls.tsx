import { getCurrentWindow } from '@tauri-apps/api/window';
import { Minus, X } from 'lucide-react';
import { useI18n } from '../lib/i18n';

interface WindowControlsProps {
  onBeforeClose?: () => void | Promise<void>;
}

export function WindowControls({ onBeforeClose }: WindowControlsProps) {
  const { t } = useI18n();

  const handleMinimize = () => {
    void getCurrentWindow().minimize();
  };

  const handleClose = async () => {
    if (onBeforeClose) {
      await onBeforeClose();
    }
    await getCurrentWindow().close();
  };

  return (
    <div className="flex items-center gap-1.5 shrink-0 group/wc px-1">
      <button
        type="button"
        onClick={handleMinimize}
        className="w-3 h-3 rounded-full bg-[#febc2e] border border-[#d89e24]/50 flex items-center justify-center transition-transform active:scale-90"
        title={t('common.minimize')}
        aria-label={t('common.minimize')}
      >
        <Minus
          size={8}
          strokeWidth={2.8}
          className="text-[#7c4d00] opacity-0 group-hover/wc:opacity-100 transition-opacity"
        />
      </button>
      <button
        type="button"
        onClick={() => void handleClose()}
        className="w-3 h-3 rounded-full bg-[#ff5f57] border border-[#e0443e]/50 flex items-center justify-center transition-transform active:scale-90"
        title={t('common.closeWindow')}
        aria-label={t('common.closeWindow')}
      >
        <X
          size={8}
          strokeWidth={2.8}
          className="text-[#7d0f0a] opacity-0 group-hover/wc:opacity-100 transition-opacity"
        />
      </button>
    </div>
  );
}
