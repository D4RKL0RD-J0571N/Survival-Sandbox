import { Download, WifiOff } from 'lucide-react';
import { useState } from 'react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import { ActionButton, Panel, PanelHeader } from './ui/GamePrimitives';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <ActionButton
        variant="secondary"
        size="sm"
        onClick={() => void install()}
        aria-label="Install Stratawild App"
        className="px-3 py-1.5 text-xs"
      >
        <Download className="w-3.5 h-3.5 text-[#e0a84c]" />
        <span>Install App</span>
      </ActionButton>
    );
  }

  if (isIOS) {
    return (
      <>
        <ActionButton
          variant="secondary"
          size="sm"
          onClick={() => setShowIOSGuide(true)}
          aria-label="Install Stratawild on iOS"
          className="px-3 py-1.5 text-xs"
        >
          <Download className="w-3.5 h-3.5 text-[#e0a84c]" />
          <span>Install on iOS</span>
        </ActionButton>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#090d0b]/80 backdrop-blur-[2px] p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Install Stratawild on iOS"
          >
            <Panel variant="modal" className="w-full max-w-sm overflow-hidden">
              <PanelHeader
                title="Install Stratawild"
                subtitle="Full-screen offline play on iPhone & iPad"
                displayTitle
                onClose={() => setShowIOSGuide(false)}
              />
              <div className="p-5 text-sm text-[#d9d3c3] space-y-2.5 leading-relaxed">
                <p>
                  1. Tap the <strong className="text-[#f5eedc]">Share</strong> button in Safari&apos;s toolbar.
                </p>
                <p>
                  2. Scroll down and tap <strong className="text-[#f5eedc]">Add to Home Screen</strong>.
                </p>
                <p className="text-xs text-[#9c998f] pt-1">
                  Saved worlds remain stored locally in IndexedDB and work offline.
                </p>
              </div>
              <div className="px-5 py-3.5 border-t border-[#4b473a]/40 flex justify-end">
                <ActionButton
                  variant="primary"
                  size="sm"
                  onClick={() => setShowIOSGuide(false)}
                  className="px-5"
                >
                  Got It
                </ActionButton>
              </div>
            </Panel>
          </div>
        )}
      </>
    );
  }

  return null;
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-50 pointer-events-none" role="status" aria-live="polite">
      <Panel variant="tooltip" className="flex items-center gap-2 px-3 py-1.5 text-xs text-[#f0d8a3]">
        <WifiOff className="w-3.5 h-3.5 text-[#e0a84c] shrink-0" />
        <span>Offline Mode — Worlds save locally</span>
      </Panel>
    </div>
  );
}
