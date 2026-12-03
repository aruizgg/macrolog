import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Eye, EyeOff, Loader2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  estimateTokens,
  fmtKcal,
  fmtNum,
  round1,
  serializeDailyCsv,
  serializeFoodsCsv,
  serializeGoalsCsv,
  serializeMealsCsv,
  serializeRecipesCsv,
} from '../lib/csv';
import { getMonthKey, getTodayISO } from '../lib/date';

interface SettingsViewProps {
  onToast: (msg: string) => void;
}

type CsvPreviewTab = 'daily' | 'month' | 'foods' | 'recipes' | 'goals';

export const SettingsView: React.FC<SettingsViewProps> = ({ onToast }) => {
  const {
    config,
    isConfigured,
    syncStatus,
    syncError,
    lastSyncedAt,
    daily,
    foods,
    recipes,
    goals,
    mealsByMonth,
    selectedDate,
    getGoalFor,
    updateConfig,
    saveGoal,
    syncNow,
    pullAllFromGitHub,
    initializeGitHubRepo,
  } = useApp();

  // Goals state
  const activeGoal = getGoalFor(getTodayISO());
  const [goalKcal, setGoalKcal] = useState(String(activeGoal.kcal));
  const [goalP, setGoalP] = useState(String(activeGoal.p));
  const [goalC, setGoalC] = useState(String(activeGoal.c));
  const [goalF, setGoalF] = useState(String(activeGoal.f));

  // GitHub state
  const [ghExpanded, setGhExpanded] = useState(!isConfigured);
  const [owner, setOwner] = useState(config.owner);
  const [repo, setRepo] = useState(config.repo);
  const [branch, setBranch] = useState(config.branch || 'main');
  const [basePath, setBasePath] = useState(config.basePath || 'data');
  const [token, setToken] = useState(config.token);
  const [showToken, setShowToken] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  // CSV inspector (collapsed by default to keep Settings clean)
  const [csvExpanded, setCsvExpanded] = useState(false);
  const [csvTab, setCsvTab] = useState<CsvPreviewTab>('daily');
  const currentMonthKey = getMonthKey(selectedDate);

  const csvPreviews = useMemo(() => {
    const dailyCsv = serializeDailyCsv(daily);
    const monthCsv = serializeMealsCsv(mealsByMonth[currentMonthKey] || []);
    const foodsCsv = serializeFoodsCsv(foods);
    const recipesCsv = serializeRecipesCsv(recipes);
    const goalsCsv = serializeGoalsCsv(goals);
    return {
      daily: { filename: 'daily.csv', content: dailyCsv, tokens: estimateTokens(dailyCsv) },
      month: {
        filename: `${currentMonthKey}.csv`,
        content: monthCsv,
        tokens: estimateTokens(monthCsv),
      },
      foods: { filename: 'foods.csv', content: foodsCsv, tokens: estimateTokens(foodsCsv) },
      recipes: {
        filename: 'recipes.csv',
        content: recipesCsv,
        tokens: estimateTokens(recipesCsv),
      },
      goals: { filename: 'goals.csv', content: goalsCsv, tokens: estimateTokens(goalsCsv) },
    };
  }, [daily, mealsByMonth, currentMonthKey, foods, recipes, goals]);

  const handleSaveGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const pVal = round1(Number(goalP) || 0);
    const cVal = round1(Number(goalC) || 0);
    const fVal = round1(Number(goalF) || 0);
    const kcalVal = Math.round(Number(goalKcal) || pVal * 4 + cVal * 4 + fVal * 9);
    saveGoal({
      from: getTodayISO(),
      kcal: kcalVal,
      p: pVal,
      c: cVal,
      f: fVal,
    });
    onToast('Objetivos guardados');
  };

  const handleConnectRepo = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextCfg = {
      owner: owner.trim(),
      repo: repo.trim(),
      branch: branch.trim() || 'main',
      basePath: basePath.trim() || 'data',
      token: token.trim(),
    };
    updateConfig(nextCfg);
    setTesting(true);
    setTestResult(null);
    const res = await initializeGitHubRepo(nextCfg);
    setTesting(false);
    setTestResult(res);
    if (res.ok) {
      setGhExpanded(false);
      onToast('Conectado con GitHub');
    }
  };

  const handleDownloadCsv = (filename: string, content: string) => {
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyAiPrompt = async () => {
    const prompt = `Analiza mis datos nutricionales adjuntos (formato CSV):
- daily.csv: totales diarios (date,kcal,p,c,f,n)
- ${currentMonthKey}.csv: detalle de comidas del mes (meal: B=Desayuno, L=Comida, D=Cena, S=Snack)
- recipes.csv: comidas compuestas y sus ingredientes
- goals.csv: objetivos diarios vigentes desde cada fecha

Dame:
1. Resumen de adherencia calórica y proteica.
2. Patrones detectados.
3. 3 ajustes concretos para la próxima semana.`;
    try {
      await navigator.clipboard.writeText(prompt);
      onToast('Prompt copiado');
    } catch {
      onToast('No se pudo copiar');
    }
  };

  const activePreview = csvPreviews[csvTab];

  return (
    <div className="divide-y divide-zinc-900">
      {/* 1. DAILY GOALS */}
      <section className="pb-6 space-y-3.5">
        <h2 className="text-sm font-semibold text-white">Objetivos diarios</h2>

        <form onSubmit={handleSaveGoal} className="space-y-3">
          <div className="grid grid-cols-4 gap-2">
            <div>
              <label className="mb-1 block text-[11px] text-zinc-400">Kcal</label>
              <input
                type="number"
                inputMode="numeric"
                value={goalKcal}
                onChange={(e) => setGoalKcal(e.target.value)}
                className="w-full rounded-xl bg-zinc-900 px-2.5 py-2 text-sm font-medium text-white focus:outline-none focus:ring-1 focus:ring-zinc-700"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-sky-400">Prot (g)</label>
              <input
                type="number"
                inputMode="decimal"
                value={goalP}
                onChange={(e) => setGoalP(e.target.value)}
                className="w-full rounded-xl bg-zinc-900 px-2.5 py-2 text-sm text-white focus:outline-none focus:ring-1 focus:ring-zinc-700"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-amber-400">Carb (g)</label>
              <input
                type="number"
                inputMode="decimal"
                value={goalC}
                onChange={(e) => setGoalC(e.target.value)}
                className="w-full rounded-xl bg-zinc-900 px-2.5 py-2 text-sm text-white focus:outline-none focus:ring-1 focus:ring-zinc-700"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-rose-400">Gras (g)</label>
              <input
                type="number"
                inputMode="decimal"
                value={goalF}
                onChange={(e) => setGoalF(e.target.value)}
                className="w-full rounded-xl bg-zinc-900 px-2.5 py-2 text-sm text-white focus:outline-none focus:ring-1 focus:ring-zinc-700"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full rounded-xl bg-zinc-900 py-2.5 text-xs font-medium text-white hover:bg-zinc-800 active:scale-[0.99] transition"
          >
            Actualizar objetivos ({fmtKcal(activeGoal.kcal)} · P {fmtNum(activeGoal.p)} · C{' '}
            {fmtNum(activeGoal.c)} · G {fmtNum(activeGoal.f)})
          </button>
        </form>
      </section>

      {/* 2. GITHUB SYNC */}
      <section className="py-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-white">Sincronización GitHub</h2>
            <p className="mt-0.5 text-xs text-zinc-500">
              {isConfigured
                ? `${config.owner}/${config.repo}${
                    lastSyncedAt
                      ? ` · ${new Date(lastSyncedAt).toLocaleTimeString('es-ES', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}`
                      : ''
                  }`
                : 'Sin conectar'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setGhExpanded((v) => !v)}
            className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-white"
          >
            <span>{ghExpanded ? 'Ocultar' : 'Configurar'}</span>
            {ghExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
        </div>

        {isConfigured && !ghExpanded && (
          <div className="flex gap-2">
            <button
              type="button"
              disabled={syncStatus === 'syncing'}
              onClick={async () => {
                const ok = await syncNow();
                onToast(ok ? 'Sincronizado' : 'Sin cambios pendientes');
              }}
              className="flex-1 rounded-xl bg-zinc-900 py-2.5 text-xs font-medium text-white hover:bg-zinc-800"
            >
              Subir cambios
            </button>
            <button
              type="button"
              disabled={syncStatus === 'syncing'}
              onClick={async () => {
                const ok = await pullAllFromGitHub();
                onToast(ok ? 'Actualizado desde GitHub' : 'Error al actualizar');
              }}
              className="flex-1 rounded-xl bg-zinc-900 py-2.5 text-xs font-medium text-zinc-300 hover:bg-zinc-800"
            >
              Descargar
            </button>
          </div>
        )}

        {syncError && !testResult && <p className="text-xs text-rose-400">{syncError}</p>}

        {ghExpanded && (
          <form onSubmit={handleConnectRepo} className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                required
                placeholder="Usuario (ej. aruizgg)"
                value={owner}
                onChange={(e) => setOwner(e.target.value)}
                className="rounded-xl bg-zinc-900 px-3 py-2.5 text-xs text-white placeholder-zinc-500"
              />
              <input
                type="text"
                required
                placeholder="Repo privado"
                value={repo}
                onChange={(e) => setRepo(e.target.value)}
                className="rounded-xl bg-zinc-900 px-3 py-2.5 text-xs text-white placeholder-zinc-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="Rama (main)"
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
                className="rounded-xl bg-zinc-900 px-3 py-2.5 text-xs text-white placeholder-zinc-500"
              />
              <input
                type="text"
                placeholder="Carpeta (data)"
                value={basePath}
                onChange={(e) => setBasePath(e.target.value)}
                className="rounded-xl bg-zinc-900 px-3 py-2.5 text-xs text-white placeholder-zinc-500"
              />
            </div>

            <div className="relative">
              <input
                type={showToken ? 'text' : 'password'}
                required
                placeholder="Fine-grained token (Contents: Read & write)"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                className="w-full rounded-xl bg-zinc-900 py-2.5 pl-3 pr-9 text-xs font-mono text-white placeholder-zinc-500"
              />
              <button
                type="button"
                onClick={() => setShowToken((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500"
                aria-label="Mostrar token"
              >
                {showToken ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
            </div>

            <button
              type="submit"
              disabled={testing}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-white py-2.5 text-xs font-semibold text-zinc-950 disabled:opacity-60"
            >
              {testing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {testing ? 'Conectando...' : 'Guardar y conectar'}
            </button>

            {testResult && (
              <p className={`text-xs ${testResult.ok ? 'text-emerald-400' : 'text-rose-400'}`}>
                {testResult.message}
              </p>
            )}
          </form>
        )}
      </section>

      {/* 3. CSV & AI EXPORT (COLLAPSED BY DEFAULT) */}
      <section className="py-6 space-y-3">
        <button
          type="button"
          onClick={() => setCsvExpanded((v) => !v)}
          className="flex w-full items-center justify-between text-left"
        >
          <div>
            <h2 className="text-sm font-semibold text-white">Datos CSV y análisis IA</h2>
            <p className="mt-0.5 text-xs text-zinc-500">Vista previa, descarga y prompt IA</p>
          </div>
          {csvExpanded ? (
            <ChevronUp className="h-4 w-4 text-zinc-500" />
          ) : (
            <ChevronDown className="h-4 w-4 text-zinc-500" />
          )}
        </button>

        {csvExpanded && (
          <div className="space-y-3 pt-1">
            <div className="flex gap-1 overflow-x-auto">
              {(
                [
                  { id: 'daily', label: 'daily' },
                  { id: 'month', label: currentMonthKey.slice(2) },
                  { id: 'foods', label: 'foods' },
                  { id: 'recipes', label: 'recipes' },
                  { id: 'goals', label: 'goals' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setCsvTab(t.id)}
                  className={`rounded-full px-3 py-1 text-[11px] font-medium ${
                    csvTab === t.id ? 'bg-white text-zinc-950' : 'bg-zinc-900 text-zinc-400'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="rounded-xl bg-zinc-900/80 p-3">
              <div className="mb-1.5 flex justify-between text-[11px] text-zinc-500">
                <span className="font-mono">{activePreview.filename}</span>
                <span>~{activePreview.tokens} tokens</span>
              </div>
              <pre className="max-h-40 overflow-auto text-[11px] font-mono text-zinc-300">
                {activePreview.content}
              </pre>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => handleDownloadCsv(activePreview.filename, activePreview.content)}
                className="flex-1 rounded-xl bg-zinc-900 py-2.5 text-xs font-medium text-white hover:bg-zinc-800"
              >
                Descargar CSV
              </button>
              <button
                type="button"
                onClick={() => void handleCopyAiPrompt()}
                className="flex-1 rounded-xl bg-zinc-900 py-2.5 text-xs font-medium text-emerald-400 hover:bg-zinc-800"
              >
                Copiar prompt IA
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
