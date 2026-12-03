import React from 'react';
import { RefreshCw } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { hasDirtyChanges } from '../lib/storage';

interface SyncBadgeProps {
  onOpenSettings: () => void;
}

export const SyncBadge: React.FC<SyncBadgeProps> = ({ onOpenSettings }) => {
  const { isConfigured, syncStatus, dirty, syncNow, pullAllFromGitHub } = useApp();

  const handleClick = () => {
    if (!isConfigured) {
      onOpenSettings();
      return;
    }
    if (hasDirtyChanges(dirty) || syncStatus === 'error') {
      void syncNow();
    } else {
      void pullAllFromGitHub();
    }
  };

  if (syncStatus === 'syncing') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-zinc-400">
        <RefreshCw className="h-3 w-3 animate-spin" />
        <span>Sync</span>
      </span>
    );
  }

  const dotClass = !isConfigured
    ? 'bg-zinc-600'
    : syncStatus === 'error'
    ? 'bg-rose-400'
    : syncStatus === 'pending' || hasDirtyChanges(dirty)
    ? 'bg-amber-400'
    : 'bg-emerald-400';

  const label = !isConfigured
    ? 'Local'
    : syncStatus === 'error'
    ? 'Error sync'
    : syncStatus === 'pending' || hasDirtyChanges(dirty)
    ? 'Pendiente'
    : 'Sincronizado';

  return (
    <button
      type="button"
      onClick={handleClick}
      className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-xs text-zinc-400 hover:text-zinc-200 active:opacity-70 transition"
      title={isConfigured ? 'Toca para sincronizar' : 'Conectar GitHub en Ajustes'}
    >
      <span className={`h-2 w-2 rounded-full ${dotClass}`} />
      <span>{label}</span>
    </button>
  );
};
