"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  changeAiVaultPassword,
  getAiProviders,
  loadAiProviderModels,
  removeAiProviderKey,
  saveAiProviderModels,
  resetAiVaultPassword,
  saveAiProvider,
  setAiPrimaryProvider,
  setupAiVault,
  testAiProvider,
  unlockAiVault,
  type AiProviderId,
  type AiProviderSettingsInput,
  type AiProviderStatus,
  type AiProviderTestResult,
  type AiProvidersOverview,
  type VaultSession,
} from "@/lib/api";

const providerIcons: Record<AiProviderId, string> = {
  gemini: "✦",
  nvidia: "▲",
  mistral: "Ⓜ",
  xai: "𝕏",
  groq: "⚡",
  openrouter: "⇄",
  cloudflare: "☁",
  cohere: "◎",
};

function passwordProblem(password: string, confirm?: string): string {
  if (password.length < 8) return "At least 8 characters";
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return "Use letters and numbers";
  if (confirm !== undefined && password !== confirm) return "Passwords do not match";
  return "";
}

function formatCountdown(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

function Badge({ tone, children }: { tone: "cyan" | "emerald" | "amber" | "slate" | "rose"; children: React.ReactNode }) {
  const tones = {
    cyan: "bg-cyan-400/10 text-cyan-200 border-cyan-400/30",
    emerald: "bg-emerald-400/10 text-emerald-300 border-emerald-400/30",
    amber: "bg-amber-400/10 text-amber-200 border-amber-400/30",
    slate: "bg-white/5 text-slate-400 border-white/10",
    rose: "bg-rose-500/10 text-rose-200 border-rose-400/30",
  };
  return <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${tones[tone]}`}>{children}</span>;
}

function PasswordInput({ label, value, onChange, autoComplete, placeholder }: { label: string; value: string; onChange: (value: string) => void; autoComplete: string; placeholder?: string }) {
  const [show, setShow] = useState(false);
  return (
    <label className="block text-sm text-slate-300">
      {label}
      <div className="relative mt-2">
        <input type={show ? "text" : "password"} value={value} onChange={(event) => onChange(event.target.value)} autoComplete={autoComplete} placeholder={placeholder} className="input-field w-full pr-16" />
        <button type="button" onClick={() => setShow((current) => !current)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg px-2 py-1 text-xs text-slate-400 hover:text-white">{show ? "Hide" : "Show"}</button>
      </div>
    </label>
  );
}

export function AiProviderPanel({ accessToken, onPrimaryChange }: { accessToken: string | null; onPrimaryChange?: (label: string) => void }) {
  const [overview, setOverview] = useState<AiProvidersOverview | null>(null);
  const [vault, setVault] = useState<VaultSession | null>(null);
  const [now, setNow] = useState(Date.now());
  const [selected, setSelected] = useState<AiProviderId | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState<string>("");

  // Vault forms
  const [vaultMode, setVaultMode] = useState<"unlock" | "reset" | "change">("unlock");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [pwCurrent, setPwCurrent] = useState("");

  // Provider editor
  const [form, setForm] = useState<AiProviderSettingsInput>({});
  const [models, setModels] = useState<string[]>([]);
  const [liveModels, setLiveModels] = useState<string[]>([]);
  const [testResult, setTestResult] = useState<AiProviderTestResult | null>(null);
  const [canForceSave, setCanForceSave] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [newModel, setNewModel] = useState("");

  const unlocked = Boolean(vault && new Date(vault.expiresAt).getTime() > now);
  const msLeft = vault ? new Date(vault.expiresAt).getTime() - now : 0;
  const provider = useMemo(() => overview?.providers.find((item) => item.id === selected) ?? null, [overview, selected]);
  const primaryLabel = overview?.providers.find((item) => item.id === overview.primary)?.label ?? "—";

  const load = useCallback(async () => {
    if (!accessToken) return;
    try {
      const data = await getAiProviders(accessToken);
      setOverview(data);
      onPrimaryChange?.(data.providers.find((item) => item.id === data.primary)?.label ?? data.primary);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load AI providers");
    }
  }, [accessToken, onPrimaryChange]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (vault && msLeft <= 0) {
      setVault(null);
      setMessage("Key settings locked automatically after 15 minutes.");
    }
  }, [vault, msLeft]);

  useEffect(() => {
    if (!provider) return;
    setForm({ model: provider.model, liveModel: provider.liveModel, accountId: provider.accountId, baseUrl: provider.baseUrl });
    setModels([]);
    setLiveModels([]);
    setTestResult(null);
    setCanForceSave(false);
    setShowAdvanced(false);
  }, [provider?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const resetForms = () => { setPw(""); setPw2(""); setPwCurrent(""); };

  async function run<T>(label: string, task: () => Promise<T>): Promise<T | undefined> {
    setBusy(label);
    setError("");
    setMessage("");
    try {
      return await task();
    } catch (taskError) {
      const text = taskError instanceof Error ? taskError.message : "Request failed";
      if (/unlock|locked again/i.test(text)) setVault(null);
      setError(text);
      return undefined;
    } finally {
      setBusy("");
    }
  }

  const vaultAction = async () => {
    if (!accessToken || !overview) return;
    if (!overview.vault.configured) {
      const problem = passwordProblem(pw, pw2);
      if (problem) { setError(problem); return; }
      const session = await run("vault", () => setupAiVault(accessToken, pw));
      if (session) { setVault(session); resetForms(); setMessage("Key password created. Settings are unlocked for 15 minutes."); void load(); }
      return;
    }
    if (vaultMode === "unlock") {
      const session = await run("vault", () => unlockAiVault(accessToken, pw));
      if (session) { setVault(session); resetForms(); setMessage("Unlocked for 15 minutes."); }
      void load();
      return;
    }
    const problem = passwordProblem(pw, pw2);
    if (problem) { setError(problem); return; }
    const session = vaultMode === "reset"
      ? await run("vault", () => resetAiVaultPassword(accessToken, pwCurrent, pw))
      : await run("vault", () => changeAiVaultPassword(accessToken, pwCurrent, pw));
    if (session) {
      setVault(session);
      resetForms();
      setVaultMode("unlock");
      setMessage(vaultMode === "reset" ? "Key password reset. Settings are unlocked." : "Key password changed.");
      void load();
    }
  };

  const payload = (): AiProviderSettingsInput => ({
    ...(form.apiKey?.trim() ? { apiKey: form.apiKey.trim() } : {}),
    ...(form.model?.trim() ? { model: form.model.trim() } : {}),
    ...(provider?.supportsLiveVoice && form.liveModel?.trim() ? { liveModel: form.liveModel.trim() } : {}),
    ...(provider?.needsAccountId ? { accountId: form.accountId?.trim() ?? "" } : {}),
    ...(showAdvanced && !provider?.needsAccountId && provider?.id !== "gemini" ? { baseUrl: form.baseUrl?.trim() ?? "" } : {}),
  });

  const testNow = async () => {
    if (!accessToken || !vault || !provider) return;
    const response = await run("test", () => testAiProvider(accessToken, vault.vaultToken, provider.id, payload()));
    if (response) setTestResult(response.result);
  };

  const loadModels = async () => {
    if (!accessToken || !vault || !provider) return;
    const response = await run("models", () => loadAiProviderModels(accessToken, vault.vaultToken, provider.id, payload()));
    if (response) {
      setModels(response.models);
      setLiveModels(response.liveModels ?? []);
      setMessage(`Loaded ${response.models.length} model${response.models.length === 1 ? "" : "s"} from ${provider.label}.`);
    }
  };

  const save = async (force = false) => {
    if (!accessToken || !vault || !provider) return;
    setCanForceSave(false);
    setBusy("save");
    setError("");
    setMessage("");
    try {
      const response = await saveAiProvider(accessToken, vault.vaultToken, provider.id, { ...payload(), force });
      setOverview((current) => current ? { ...current, providers: response.providers, primary: response.primary } : current);
      setForm((current) => ({ ...current, apiKey: "" }));
      setMessage(`${provider.label} saved${force ? " (not verified)" : " and verified"}.`);
      void load();
    } catch (saveError) {
      const text = saveError instanceof Error ? saveError.message : "Could not save";
      if (/unlock|locked again/i.test(text)) setVault(null);
      setError(text);
      if (/verification failed/i.test(text)) setCanForceSave(true);
    } finally {
      setBusy("");
    }
  };

  const updateSavedModels = async (next: string[], note: string) => {
    if (!accessToken || !vault || !provider) return;
    const response = await run("models-list", () => saveAiProviderModels(accessToken, vault.vaultToken, provider.id, next));
    if (response) {
      setOverview((current) => current ? { ...current, providers: response.providers, primary: response.primary } : current);
      setMessage(note);
    }
  };

  const addSavedModel = async (model: string) => {
    const clean = model.trim();
    if (!provider || !clean) return;
    if (provider.savedModels.includes(clean)) { setMessage(`${clean} is already in your list.`); return; }
    await updateSavedModels([...provider.savedModels, clean], `Added ${clean} to ${provider.label}.`);
    setNewModel("");
  };

  const removeKey = async () => {
    if (!accessToken || !vault || !provider) return;
    if (!window.confirm(`Remove the ${provider.label} API key? Sessions will stop using it.`)) return;
    const response = await run("remove", () => removeAiProviderKey(accessToken, vault.vaultToken, provider.id));
    if (response) { setMessage(`${provider.label} key removed.`); void load(); }
  };

  const makePrimary = async (id: AiProviderId) => {
    if (!accessToken || !vault) return;
    const response = await run(`primary-${id}`, () => setAiPrimaryProvider(accessToken, vault.vaultToken, id));
    if (response) { setMessage(`Active provider is now ${response.providers.find((item) => item.id === id)?.label}.`); void load(); }
  };

  if (!overview) {
    return (
      <section id="provider" className="glass-card mt-6 rounded-3xl border border-white/10 p-6">
        <p className="text-sm text-slate-400">{error || "Loading AI providers…"}</p>
      </section>
    );
  }

  const configuredCount = overview.providers.filter((item) => item.configured).length;
  const vaultLockedUntil = overview.vault.lockedUntil ? new Date(overview.vault.lockedUntil) : null;

  return (
    <section id="provider" className="glass-card mt-6 rounded-3xl border border-white/10 p-5 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-violet-300">Runtime settings</p>
          <h2 className="mt-1 text-xl font-semibold">AI providers</h2>
          <p className="mt-1 max-w-2xl text-sm text-slate-400">
            Add keys for any provider, pick models, and choose which one powers interviews. If the active provider fails,
            the next configured provider answers automatically. Keys are encrypted and never shown in full.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="cyan">Active: {primaryLabel}</Badge>
          <Badge tone={configuredCount ? "emerald" : "amber"}>{configuredCount} / {overview.providers.length} configured</Badge>
        </div>
      </div>

      {/* ── Key vault ── */}
      <div className={`mt-5 rounded-2xl border p-4 ${unlocked ? "border-emerald-400/25 bg-emerald-400/[0.04]" : "border-amber-400/25 bg-amber-400/[0.04]"}`}>
        {unlocked ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-semibold text-emerald-300">🔓 Key settings unlocked</p>
              <p className="text-xs text-slate-400">Locks automatically in {formatCountdown(msLeft)}. You can add keys, test, change models and switch providers.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button onClick={() => { setVaultMode(vaultMode === "change" ? "unlock" : "change"); resetForms(); }} className="btn-ghost rounded-xl px-3 py-2 text-xs">{vaultMode === "change" ? "Cancel" : "Change key password"}</button>
              <button onClick={() => { setVault(null); setSelected(null); setMessage("Key settings locked."); }} className="btn-ghost rounded-xl px-3 py-2 text-xs">Lock now</button>
            </div>
          </div>
        ) : (
          <div>
            <p className="font-semibold text-amber-200">🔒 {overview.vault.configured ? "Key settings are locked" : "Create an API key password"}</p>
            <p className="text-xs text-slate-400">
              {overview.vault.configured
                ? "Enter your key password to add or change API keys, models or the active provider. This is separate from your login password."
                : "Set a second password that protects API keys. You'll need it every time you add or change a key. Use 8+ characters with letters and numbers."}
            </p>
            {vaultLockedUntil && vaultLockedUntil.getTime() > now ? (
              <p className="mt-2 text-xs text-rose-300">Too many wrong attempts — try again in {formatCountdown(vaultLockedUntil.getTime() - now)}, or reset with your login password.</p>
            ) : null}
          </div>
        )}

        {(!unlocked || vaultMode === "change") ? (
          <form
            className="mt-4 grid gap-3 md:grid-cols-[repeat(3,minmax(0,1fr))_auto] md:items-end"
            onSubmit={(event) => { event.preventDefault(); void vaultAction(); }}
          >
            {!overview.vault.configured ? (
              <>
                <PasswordInput label="New key password" value={pw} onChange={setPw} autoComplete="new-password" />
                <PasswordInput label="Confirm key password" value={pw2} onChange={setPw2} autoComplete="new-password" />
                <p className="self-center text-xs text-slate-500">{pw ? passwordProblem(pw, pw2) || "✓ Looks good" : ""}</p>
              </>
            ) : vaultMode === "unlock" ? (
              <>
                <PasswordInput label="Key password" value={pw} onChange={setPw} autoComplete="current-password" />
                <div className="self-center md:col-span-2">
                  <button type="button" onClick={() => { setVaultMode("reset"); resetForms(); }} className="text-xs text-cyan-300 hover:underline">Forgot key password? Reset with your login password</button>
                </div>
              </>
            ) : (
              <>
                <PasswordInput label={vaultMode === "reset" ? "Your admin login password" : "Current key password"} value={pwCurrent} onChange={setPwCurrent} autoComplete="current-password" />
                <PasswordInput label="New key password" value={pw} onChange={setPw} autoComplete="new-password" />
                <PasswordInput label="Confirm new key password" value={pw2} onChange={setPw2} autoComplete="new-password" />
              </>
            )}
            <div className="flex gap-2">
              {vaultMode === "reset" && !unlocked ? <button type="button" onClick={() => { setVaultMode("unlock"); resetForms(); }} className="btn-ghost rounded-xl px-3 py-2.5 text-sm">Back</button> : null}
              <button type="submit" disabled={busy === "vault"} className="btn-primary whitespace-nowrap rounded-xl px-4 py-2.5 text-sm disabled:opacity-40">
                {busy === "vault" ? "Please wait…" : !overview.vault.configured ? "Create password" : vaultMode === "unlock" ? "Unlock" : vaultMode === "reset" ? "Reset password" : "Change password"}
              </button>
            </div>
          </form>
        ) : null}
      </div>

      {error ? <p className="mt-4 rounded-xl border border-rose-400/20 bg-rose-500/10 p-3 text-sm text-rose-200">{error}</p> : null}
      {message ? <p className="mt-4 rounded-xl border border-emerald-400/20 bg-emerald-500/10 p-3 text-sm text-emerald-200">{message}</p> : null}

      {/* ── Provider grid ── */}
      <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {overview.providers.map((item) => {
          const active = overview.primary === item.id;
          const open = selected === item.id;
          return (
            <div key={item.id} className={`flex flex-col gap-3 rounded-2xl border p-4 transition ${open ? "border-violet-400/60 bg-violet-400/[0.07]" : active ? "border-cyan-400/50 bg-cyan-400/[0.06]" : "border-white/10 bg-white/[0.02] hover:border-white/25"}`}>
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500/30 to-cyan-400/20 text-lg">{providerIcons[item.id]}</span>
                  <div>
                    <p className="font-semibold leading-tight">{item.label}</p>
                    <p className="text-[11px] text-slate-500">{item.company}</p>
                  </div>
                </div>
                {active ? <Badge tone="cyan">● Active</Badge> : item.configured ? <Badge tone="emerald">Ready</Badge> : <Badge tone="slate">Not set</Badge>}
              </div>
              <p className="text-xs leading-relaxed text-slate-400">{item.description}</p>
              <div className="space-y-1 text-xs text-slate-400">
                <p>Key: <span className="text-slate-200">{item.keyHint || "—"}</span>{item.keySource === "environment" ? <span className="text-slate-500"> (from server .env)</span> : null}</p>
                <p className="truncate">Model: <span className="text-slate-200">{item.model}</span></p>
                {item.supportsLiveVoice ? <p className="truncate">Live voice: <span className="text-slate-200">{item.liveModel}</span></p> : null}
              </div>
              <div className="mt-auto flex gap-2">
                <button
                  onClick={() => {
                    if (!unlocked) { setError("Unlock key settings with your key password first."); return; }
                    setSelected(open ? null : item.id);
                  }}
                  className="btn-ghost flex-1 rounded-xl px-3 py-2 text-xs"
                >
                  {open ? "Close" : item.configured ? "Configure" : "Add API key"}
                </button>
                {!active ? (
                  <button
                    disabled={!unlocked || !item.configured || busy === `primary-${item.id}`}
                    onClick={() => void makePrimary(item.id)}
                    title={!item.configured ? "Add a key first" : !unlocked ? "Unlock first" : "Use this provider for interviews"}
                    className="btn-primary flex-1 rounded-xl px-3 py-2 text-xs disabled:cursor-not-allowed disabled:opacity-35"
                  >
                    {busy === `primary-${item.id}` ? "Switching…" : "Make active"}
                  </button>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>

      {/* ── Editor ── */}
      {provider && unlocked ? (
        <div className="mt-5 rounded-2xl border border-violet-400/30 bg-black/20 p-4 md:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-lg font-semibold">{providerIcons[provider.id]} {provider.label} settings</h3>
            <a href={provider.keyHelpUrl} target="_blank" rel="noreferrer" className="text-xs text-cyan-300 hover:underline">Get an API key ↗</a>
          </div>
          {!provider.supportsLiveVoice ? (
            <p className="mt-1 text-xs text-slate-500">Runs interviews in chat mode — replies are read aloud by the student&apos;s device. Native live voice is available with Gemini only.</p>
          ) : null}

          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <PasswordInput
              label={`API key${provider.keyPrefix ? ` (starts with ${provider.keyPrefix})` : ""}`}
              value={form.apiKey ?? ""}
              onChange={(value) => setForm((current) => ({ ...current, apiKey: value }))}
              autoComplete="off"
              placeholder={provider.configured ? `Saved ${provider.keyHint} — leave blank to keep` : "Paste API key"}
            />
            {provider.needsAccountId ? (
              <label className="block text-sm text-slate-300">
                Cloudflare account ID
                <input value={form.accountId ?? ""} onChange={(event) => setForm((current) => ({ ...current, accountId: event.target.value }))} placeholder="32-character account ID" className="input-field mt-2 w-full" />
              </label>
            ) : <div />}

            <label className="block text-sm text-slate-300">
              Text model
              <div className="mt-2 flex gap-2">
                <input list={`models-${provider.id}`} value={form.model ?? ""} onChange={(event) => setForm((current) => ({ ...current, model: event.target.value }))} className="input-field w-full" />
                <button type="button" onClick={() => void loadModels()} disabled={busy === "models"} className="btn-ghost shrink-0 rounded-xl px-3 text-xs disabled:opacity-40">{busy === "models" ? "Loading…" : "Load models"}</button>
              </div>
              <datalist id={`models-${provider.id}`}>
                {[...new Set([...provider.suggestedModels, ...models])].map((model) => <option key={model} value={model} />)}
              </datalist>
              <span className="mt-1 block text-[11px] text-slate-500">Type or pick a model. &quot;Load models&quot; fetches the provider&apos;s current list{models.length ? ` (${models.length} loaded)` : ""}.</span>
            </label>

            {provider.supportsLiveVoice ? (
              <label className="block text-sm text-slate-300">
                Live voice model
                <input list={`live-${provider.id}`} value={form.liveModel ?? ""} onChange={(event) => setForm((current) => ({ ...current, liveModel: event.target.value }))} className="input-field mt-2 w-full" />
                <datalist id={`live-${provider.id}`}>
                  {[...new Set([...provider.suggestedLiveModels, ...liveModels])].map((model) => <option key={model} value={model} />)}
                </datalist>
                <span className="mt-1 block text-[11px] text-slate-500">Used for real-time voice interviews.</span>
              </label>
            ) : provider.id !== "cloudflare" ? (
              <div className="text-sm text-slate-300">
                <button type="button" onClick={() => setShowAdvanced((current) => !current)} className="text-xs text-cyan-300 hover:underline">{showAdvanced ? "Hide" : "Show"} advanced (custom base URL)</button>
                {showAdvanced ? (
                  <input value={form.baseUrl ?? ""} onChange={(event) => setForm((current) => ({ ...current, baseUrl: event.target.value }))} placeholder="https://…/v1" className="input-field mt-2 w-full" />
                ) : null}
              </div>
            ) : null}
          </div>

          <div className="mt-5 rounded-xl border border-white/10 bg-white/[0.02] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold text-slate-200">Your models</p>
              <p className="text-[11px] text-slate-500">Click a model to use it, then Verify &amp; save. Presets are tested picks.</p>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {[...new Set([...provider.suggestedModels, ...provider.savedModels])].map((model) => {
                const saved = provider.savedModels.includes(model);
                const selectedModel = (form.model ?? provider.model) === model;
                return (
                  <span key={model} className={`inline-flex items-center gap-1 rounded-full border text-xs ${selectedModel ? "border-cyan-400/60 bg-cyan-400/10 text-cyan-100" : "border-white/10 bg-white/[0.03] text-slate-300"}`}>
                    <button type="button" onClick={() => setForm((current) => ({ ...current, model }))} className="py-1.5 pl-3 pr-1">{selectedModel ? "● " : ""}{model}{saved ? "" : " · preset"}</button>
                    {saved ? <button type="button" title={`Remove ${model}`} onClick={() => void updateSavedModels(provider.savedModels.filter((item) => item !== model), `Removed ${model}.`)} className="px-2 py-1.5 text-slate-500 hover:text-rose-300">×</button> : <span className="pr-2" />}
                  </span>
                );
              })}
            </div>
            <form className="mt-3 flex gap-2" onSubmit={(event) => { event.preventDefault(); void addSavedModel(newModel); }}>
              <input list={`models-${provider.id}`} value={newModel} onChange={(event) => setNewModel(event.target.value)} placeholder="Add a model id, e.g. from Load models" className="input-field w-full" />
              <button type="submit" disabled={!newModel.trim() || busy === "models-list"} className="btn-ghost shrink-0 rounded-xl px-4 text-sm disabled:opacity-40">Add model</button>
            </form>
          </div>

          {testResult ? (
            <div className={`mt-4 rounded-xl border p-3 text-sm ${testResult.ok ? "border-emerald-400/30 bg-emerald-500/10 text-emerald-100" : "border-rose-400/30 bg-rose-500/10 text-rose-100"}`}>
              {testResult.ok
                ? <p>✓ Connected to <b>{testResult.model}</b> in {testResult.latencyMs} ms{testResult.sample ? ` — “${testResult.sample}”` : ""}</p>
                : <p>✗ {testResult.error}</p>}
              {testResult.warning ? <p className="mt-1 text-amber-200">⚠ {testResult.warning}</p> : null}
              {testResult.live ? (
                <p className="mt-1">{testResult.live.ok ? "✓" : "✗"} Live voice model <b>{testResult.live.model}</b> {testResult.live.ok ? "connected" : `failed: ${testResult.live.error}`}</p>
              ) : null}
            </div>
          ) : null}

          <div className="mt-4 flex flex-wrap gap-2">
            <button onClick={() => void testNow()} disabled={!!busy} className="btn-ghost rounded-xl px-4 py-2.5 text-sm disabled:opacity-40">{busy === "test" ? "Testing…" : "Test connection"}</button>
            <button onClick={() => void save(false)} disabled={!!busy} className="btn-primary rounded-xl px-4 py-2.5 text-sm disabled:opacity-40">{busy === "save" ? "Verifying & saving…" : "Verify & save"}</button>
            {canForceSave ? <button onClick={() => void save(true)} disabled={!!busy} className="rounded-xl border border-amber-400/40 px-4 py-2.5 text-sm text-amber-200 hover:bg-amber-400/10">Save anyway</button> : null}
            {provider.configured && provider.keySource === "dashboard" ? (
              <button onClick={() => void removeKey()} disabled={!!busy} className="ml-auto rounded-xl border border-rose-400/30 px-4 py-2.5 text-sm text-rose-200 hover:bg-rose-500/10 disabled:opacity-40">Remove key</button>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* ── Audit log ── */}
      {overview.audit.length ? (
        <details className="mt-5 rounded-2xl border border-white/10 bg-white/[0.02] p-4">
          <summary className="cursor-pointer text-sm font-semibold text-slate-300">Recent key activity ({overview.audit.length})</summary>
          <ul className="mt-3 space-y-1.5 text-xs text-slate-400">
            {overview.audit.map((entry, index) => (
              <li key={`${entry.at}-${index}`} className="flex flex-wrap gap-x-3"><span className="text-slate-500">{new Date(entry.at).toLocaleString()}</span><span className="text-slate-300">{entry.action}</span><span className="text-slate-500">· {entry.by}</span></li>
            ))}
          </ul>
        </details>
      ) : null}
    </section>
  );
}
