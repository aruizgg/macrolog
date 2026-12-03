import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Github,
  HelpCircle,
  Loader2,
  RefreshCw,
  Sparkles,
  Target,
  Trash2,
  UploadCloud,
} from 'lucide-react';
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
import { hasDirtyChanges } from '../lib/storage';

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
    dirty,
    daily,
    foods,
    recipes,
    goals,
    mealsByMonth,
    selectedDate,
    getGoalFor,
    updateConfig,
    saveGoal,
    deleteGoal,
    syncNow,
    pullAllFromGitHub,
    initializeGitHubRepo,
  } = useApp();

  // GitHub form state
  const [owner, setOwner] = useState(config.owner);
  const [repo, setRepo] = useState(config.repo);
  const [branch, setBranch] = useState(config.branch || 'main');
  const [basePath, setBasePath] = useState(config.basePath || 'data');
  const [token, setToken] = useState(config.token);
  const [showToken, setShowToken] = useState(false);
  const [showHelp, setShowHelp] = useState(!isConfigured);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  // Goals form state
  const activeGoal = getGoalFor(getTodayISO());
  const [goalFrom, setGoalFrom] = useState(getTodayISO());
  const [goalKcal, setGoalKcal] = useState(String(activeGoal.kcal));
  const [goalP, setGoalP] = useState(String(activeGoal.p));
  const [goalC, setGoalC] = useState(String(activeGoal.c));
  const [goalF, setGoalF] = useState(String(activeGoal.f));

  // CSV preview tab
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
    onToast(res.ok ? 'Repo conectado y sincronizado' : 'Error conectando con GitHub');
  };

  const handleSaveGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const pVal = round1(Number(goalP) || 0);
    const cVal = round1(Number(goalC) || 0);
    const fVal = round1(Number(goalF) || 0);
    const kcalVal = Math.round(Number(goalKcal) || pVal * 4 + cVal * 4 + fVal * 9);
    saveGoal({
      from: goalFrom || getTodayISO(),
      kcal: kcalVal,
      p: pVal,
      c: cVal,
      f: fVal,
    });
    onToast('Objetivos guardados en goals.csv');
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
    const prompt = `Analiza mis datos nutricionales adjuntos (formato CSV optimizado):
- daily.csv: totales diarios (date,kcal,p,c,f,n)
- ${currentMonthKey}.csv: detalle de comidas del mes (meal: B=Desayuno, L=Comida, D=Cena, S=Snack)
- goals.csv: mis objetivos diarios vigentes desde cada fecha (from,kcal,p,c,f)

Dame:
1. Resumen de adherencia calórica y proteica.
2. Patrones detectados (días/tomas con exceso o déficit).
3. 3 ajustes prácticos y concretos para la próxima semana.`;
    try {
      await navigator.clipboard.writeText(prompt);
      onToast('Prompt para IA copiado al portapapeles');
    } catch {
      onToast('No se pudo copiar automáticamente');
    }
  };

  const activePreview = csvPreviews[csvTab];

  return (
    <div className="space-y-5">
      {/* ---------- 1. GITHUB SYNC ---------- */}
      <section className="rounded-3xl bg-slate-900/90 p-4 ring-1 ring-slate-800 space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-slate-800 text-white">
              <Github className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">Repo privado de datos (GitHub)</h2>
              <p className="text-xs text-slate-400">
                Guarda tus CSV directamente vía API de GitHub
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowHelp((v) => !v)}
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-800 hover:text-emerald-400"
            title="Cómo configurar el token"
          >
            <HelpCircle className="h-5 w-5" />
          </button>
        </div>

        {showHelp && (
          <div className="rounded-2xl bg-slate-950/90 p-3.5 text-xs text-slate-300 ring-1 ring-slate-800 space-y-2">
            <p className="font-semibold text-emerald-400">Guía rápida (1 minuto):</p>
            <ol className="list-decimal space-y-1 pl-4 text-slate-400">
              <li>
                Crea un repositorio <strong className="text-slate-200">privado</strong> en GitHub
                (ej. <code className="text-slate-200">macrolog-data</code>) con README inicial.
              </li>
              <li>
                Ve a <strong className="text-slate-200">GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens</strong>.
              </li>
              <li>
                En <em>Repository access</em> elige <strong className="text-slate-200">Only select repositories</strong> y selecciona solo ese repo privado.
              </li>
              <li>
                En <em>Repository permissions</em> activa <strong className="text-slate-200">Contents: Read and write</strong>.
              </li>
              <li>Pega el token aquí abajo. Se guarda únicamente en tu móvil (localStorage).</li>
            </ol>
          </div>
        )}

        <form onSubmit={handleConnectRepo} className="space-y-3">
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-400">Usuario GitHub</label>
              <input
                type="text"
                required
                placeholder="tu-usuario"
                value={owner}
                onChange={(e) => setOwner(e.target.value)}
                className="w-full rounded-xl bg-slate-950 px-3 py-2 text-sm text-white ring-1 ring-slate-800 focus:outline-none focus:ring-emerald-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-400">Repo privado</label>
              <input
                type="text"
                required
                placeholder="macrolog-data"
                value={repo}
                onChange={(e) => setRepo(e.target.value)}
                className="w-full rounded-xl bg-slate-950 px-3 py-2 text-sm text-white ring-1 ring-slate-800 focus:outline-none focus:ring-emerald-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-400">Rama</label>
              <input
                type="text"
                placeholder="main"
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
                className="w-full rounded-xl bg-slate-950 px-3 py-2 text-sm text-white ring-1 ring-slate-800 focus:outline-none focus:ring-emerald-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-400">Carpeta CSV</label>
              <input
                type="text"
                placeholder="data"
                value={basePath}
                onChange={(e) => setBasePath(e.target.value)}
                className="w-full rounded-xl bg-slate-950 px-3 py-2 text-sm text-white ring-1 ring-slate-800 focus:outline-none focus:ring-emerald-500"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-400">
              Fine-grained Personal Access Token (PAT)
            </label>
            <div className="relative">
              <input
                type={showToken ? 'text' : 'password'}
                required
                placeholder="github_pat_..."
                value={token}
                onChange={(e) => setToken(e.target.value)}
                className="w-full rounded-xl bg-slate-950 py-2 pl-3 pr-10 text-sm font-mono text-white ring-1 ring-slate-800 focus:outline-none focus:ring-emerald-500"
              />
              <button
                type="button"
                onClick={() => setShowToken((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                aria-label="Mostrar u ocultar token"
              >
                {showToken ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={testing}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-500 py-3 text-sm font-bold text-slate-950 active:scale-[0.98] transition disabled:opacity-60"
          >
            {testing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <CheckCircle2 className="h-4 w-4" />
            )}
            {testing ? 'Conectando...' : 'Guardar, probar e inicializar repo'}
          </button>
        </form>

        {testResult && (
          <p
            className={`rounded-xl px-3 py-2 text-xs ring-1 ${
              testResult.ok
                ? 'bg-emerald-500/10 text-emerald-300 ring-emerald-500/25'
                : 'bg-rose-500/10 text-rose-300 ring-rose-500/25'
            }`}
          >
            {testResult.message}
          </p>
        )}

        {syncError && !testResult && (
          <p className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs text-rose-300 ring-1 ring-rose-500/25">
            {syncError}
          </p>
        )}

        {isConfigured && (
          <div className="space-y-2 border-t border-slate-800 pt-3">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>
                Última sincronización:{' '}
                <strong className="text-slate-200">
                  {lastSyncedAt
                    ? new Date(lastSyncedAt).toLocaleTimeString('es-ES', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : '—'}
                </strong>
              </span>
              <span>
                {hasDirtyChanges(dirty) ? 'Cambios sin subir' : 'Todo al día'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={syncStatus === 'syncing'}
                onClick={async () => {
                  const ok = await syncNow();
                  onToast(ok ? 'Cambios subidos a GitHub' : 'Sin cambios pendientes o error');
                }}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-slate-800 py-2.5 text-xs font-semibold text-white ring-1 ring-slate-700 active:scale-95"
              >
                <UploadCloud className="h-3.5 w-3.5 text-emerald-400" />
                Subir (Push)
              </button>
              <button
                type="button"
                disabled={syncStatus === 'syncing'}
                onClick={async () => {
                  const ok = await pullAllFromGitHub();
                  onToast(ok ? 'Datos actualizados desde GitHub' : 'Error al descargar');
                }}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-slate-800 py-2.5 text-xs font-semibold text-white ring-1 ring-slate-700 active:scale-95"
              >
                <RefreshCw className="h-3.5 w-3.5 text-sky-400" />
                Descargar (Pull)
              </button>
            </div>
          </div>
        )}
      </section>

      {/* ---------- 2. DAILY GOALS (goals.csv) ---------- */}
      <section className="rounded-3xl bg-slate-900/90 p-4 ring-1 ring-slate-800 space-y-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-400">
            <Target className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-white">Objetivos diarios</h2>
            <p className="text-xs text-slate-400">
              Histórico en <code className="text-emerald-400">goals.csv</code> sin repetir en cada comida
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveGoal} className="space-y-3">
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-400">Vigente desde</label>
              <input
                type="date"
                value={goalFrom}
                onChange={(e) => setGoalFrom(e.target.value)}
                className="w-full rounded-xl bg-slate-950 px-3 py-2 text-sm text-white ring-1 ring-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-emerald-300">Calorías (kcal)</label>
              <input
                type="number"
                inputMode="numeric"
                value={goalKcal}
                onChange={(e) => setGoalKcal(e.target.value)}
                className="w-full rounded-xl bg-slate-950 px-3 py-2 text-sm font-bold text-white ring-1 ring-slate-800"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-sky-300">Prot (g)</label>
              <input
                type="number"
                inputMode="decimal"
                value={goalP}
                onChange={(e) => setGoalP(e.target.value)}
                className="w-full rounded-xl bg-slate-950 px-3 py-2 text-sm text-white ring-1 ring-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-amber-300">Carbos (g)</label>
              <input
                type="number"
                inputMode="decimal"
                value={goalC}
                onChange={(e) => setGoalC(e.target.value)}
                className="w-full rounded-xl bg-slate-950 px-3 py-2 text-sm text-white ring-1 ring-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-rose-300">Grasas (g)</label>
              <input
                type="number"
                inputMode="decimal"
                value={goalF}
                onChange={(e) => setGoalF(e.target.value)}
                className="w-full rounded-xl bg-slate-950 px-3 py-2 text-sm text-white ring-1 ring-slate-800"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full rounded-2xl bg-slate-800 py-2.5 text-xs font-bold text-emerald-400 ring-1 ring-emerald-500/30 active:scale-[0.98]"
          >
            Guardar objetivo
          </button>
        </form>

        {goals.length > 0 && (
          <div className="space-y-1.5 border-t border-slate-800 pt-3">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Historial de objetivos
            </p>
            {[...goals]
              .sort((a, b) => b.from.localeCompare(a.from))
              .map((g) => (
                <div
                  key={g.from}
                  className="flex items-center justify-between rounded-xl bg-slate-950/70 px-3 py-2 text-xs"
                >
                  <span className="font-mono text-slate-400">{g.from}</span>
                  <span className="tabular-nums text-slate-200">
                    <strong className="text-emerald-400">{fmtKcal(g.kcal)}</strong> · P{' '}
                    {fmtNum(g.p)} · C {fmtNum(g.c)} · G {fmtNum(g.f)}
                  </span>
                  {goals.length > 1 && (
                    <button
                      type="button"
                      onClick={() => deleteGoal(g.from)}
                      className="text-slate-500 hover:text-rose-400"
                      aria-label="Eliminar objetivo"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
          </div>
        )}
      </section>

      {/* ---------- 3. AI-OPTIMIZED CSV INSPECTOR ---------- */}
      <section className="rounded-3xl bg-slate-900/90 p-4 ring-1 ring-slate-800 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-emerald-400" />
            <div>
              <h2 className="text-sm font-bold text-white">Arquitectura CSV para IA</h2>
              <p className="text-[11px] text-slate-400">
                Particionado mensual + resumen diario (mínimo consumo de tokens)
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-5 gap-1 rounded-xl bg-slate-950 p-1">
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
              className={`truncate rounded-lg py-1.5 text-[11px] font-semibold ${
                csvTab === t.id ? 'bg-emerald-500 text-slate-950' : 'text-slate-400'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="rounded-2xl bg-slate-950 p-3 ring-1 ring-slate-800">
          <div className="mb-2 flex items-center justify-between text-[11px] text-slate-400">
            <span className="font-mono text-emerald-400">
              {basePath || 'data'}/{activePreview.filename}
            </span>
            <span className="tabular-nums">
              ~{activePreview.tokens} tokens · {activePreview.content.length} B
            </span>
          </div>
          <pre className="max-h-44 overflow-auto text-[11px] leading-relaxed font-mono text-slate-300">
            {activePreview.content}
          </pre>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => handleDownloadCsv(activePreview.filename, activePreview.content)}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-slate-800 py-2.5 text-xs font-semibold text-white ring-1 ring-slate-700 active:scale-95"
          >
            <Download className="h-3.5 w-3.5 text-emerald-400" />
            Descargar CSV
          </button>
          <button
            type="button"
            onClick={() => void handleCopyAiPrompt()}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500/15 py-2.5 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-500/30 active:scale-95"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <Copy className="h-3 w-3 -ml-0.5" />
            Prompt IA
          </button>
        </div>
      </section>
    </div>
  );
};
