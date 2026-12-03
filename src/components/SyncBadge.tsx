import React from 'react';
import { Cloud, CloudOff, Check, RefreshCw, AlertCircle, Clock } from 'lucide-react';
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

  if (!isConfigured) {
    return (
      <button
        type="button"
        onClick={handleClick}
        className="flex items-center gap-1.5 rounded-full bg-slate-800/90 px-2.5 py-1 text-xs font-medium text-slate-300 ring-1 ring-slate-700 active:scale-95 transition"
        title="Modo local — toca para conectar GitHub"
      >
        <CloudOff className="h-3.5 w-3.5 text-slate-400" />
        <span>Local</span>
      </button>
    );
  }

  if (syncStatus === 'syncing') {
    return (
      <span className="flex items-center gap-1.5 rounded-full bg-sky-500/15 px-2.5 py-1 text-xs font-medium text-sky-300 ring-1 ring-sky-500/30">
        <RefreshCw className="h-3.5 w-3.5 animate-spin" />
        <span>Sync...</span>
      </span>
    );
  }

  if (syncStatus === 'error') {
    return (
      <button
        type="button"
        onClick={handleClick}
        className="flex items-center gap-1.5 rounded-full bg-rose-500/15 px-2.5 py-1 text-xs font-medium text-rose-300 ring-1 ring-rose-500/30 active:scale-95 transition"
        title="Error al sincronizar — toca para reintentar"
      >
        <AlertCircle className="h-3.5 w-3.5" />
        <span>Reintentar</span>
      </button>
    );
  }

  if (syncStatus === 'pending' || hasDirtyChanges(dirty)) {
    return (
      <button
        type="button"
        onClick={handleClick}
        className="flex items-center gap-1.5 rounded-full bg-amber-500/15 px-2.5 py-1 text-xs font-medium text-amber-300 ring-1 ring-amber-500/30 active:scale-95 transition"
        title="Cambios pendientes — toca para subir ahora"
      >
        <Clock className="h-3.5 w-3.5" />
        <span>Pendiente</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      className="flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-medium text-emerald-300 ring-1 ring-emerald-500/30 active:scale-95 transition"
      title="Sincronizado con GitHub — toca para actualizar"
    >
      <Cloud className="h-3.5 w-3.5" />
      <Check className="h-3 w-3 -ml-1" />
      <span>GitHub</span>
    </button>
  );
};
