"use client";

import Link from "next/link";
import { ChangeEvent, useEffect, useState } from "react";
import { RouteGuard } from "@/components/auth/RouteGuard";
import { useAuth } from "@/contexts/AuthContext";
import { addCustomTechnology, getTechnologyCatalogue, type TechnologyOption, type UserTechnology, updateProfileTechnologies, uploadProfilePhoto } from "@/lib/api";

export default function ProfilePage() {
  return <RouteGuard><ProfileContent /></RouteGuard>;
}

function ProfileContent() {
  const { user, accessToken, updateUser } = useAuth();
  const [catalogue, setCatalogue] = useState<TechnologyOption[]>([]);
  const [technologyId, setTechnologyId] = useState("");
  const [selfLevel, setSelfLevel] = useState<UserTechnology["selfLevel"]>("beginner");
  const [goal, setGoal] = useState("");
  const [customName, setCustomName] = useState("");
  const [customCategory, setCustomCategory] = useState<TechnologyOption["category"]>("other");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (!accessToken) return;
    getTechnologyCatalogue(accessToken).then((result) => setCatalogue(result.technologies)).catch(() => setError("Could not load technologies."));
  }, [accessToken]);

  async function saveTechnologies(technologies: UserTechnology[]) {
    if (!accessToken) return;
    setBusy(true); setMessage(null); setError(null);
    try {
      const result = await updateProfileTechnologies(accessToken, technologies);
      updateUser({ technologies: result.user.technologies });
      setMessage("Technology preferences saved. They will be used in your next interview.");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save technology preferences.");
    } finally { setBusy(false); }
  }

  async function addTechnology() {
    const option = catalogue.find((item) => item._id === technologyId);
    if (!option || !user) return;
    if (user.technologies?.some((item) => item.techId === option._id)) { setError("That technology is already in your profile."); return; }
    await saveTechnologies([...(user.technologies ?? []), { techId: option._id, name: option.name, selfLevel, goal: goal.trim() || undefined, addedAt: new Date().toISOString() }]);
    setTechnologyId(""); setGoal("");
  }

  async function removeTechnology(techId: string) {
    if (!user) return;
    await saveTechnologies((user.technologies ?? []).filter((item) => item.techId !== techId));
  }

  async function addCustom() {
    if (!accessToken || !customName.trim()) return;
    setBusy(true); setMessage(null); setError(null);
    try {
      const result = await addCustomTechnology(accessToken, { name: customName.trim(), category: customCategory, selfLevel, goal: goal.trim() || undefined });
      updateUser({ technologies: result.technologies });
      setCustomName(""); setGoal("");
      setMessage("Custom technology added to your profile and ready for interviews.");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not add custom technology.");
    } finally { setBusy(false); }
  }

  async function handlePhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file || !accessToken) return;
    setMessage(null); setError(null); setUploading(true);
    try {
      const result = await uploadProfilePhoto(accessToken, file);
      updateUser({ avatarUrl: result.asset.url });
      setMessage("Profile photo updated.");
    }
    catch (uploadError) { setError(uploadError instanceof Error ? uploadError.message : "Upload failed"); }
    finally { setUploading(false); event.target.value = ""; }
  }

  const technologies = user?.technologies ?? [];

  return (
    <main className="min-h-screen p-6 sm:p-8"><div className="mx-auto max-w-3xl"><Link href="/dashboard" className="text-sm text-violet-300">← Dashboard</Link><div className="glass-card mt-6 p-8">
      <p className="text-sm text-violet-300">AI-powered mentor</p><h1 className="mt-2 text-2xl font-bold">Your profile</h1>
      <div className="mt-8 flex items-center gap-5"><div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-full bg-violet-600 text-2xl font-bold">{user?.avatarUrl ? <img src={user.avatarUrl} alt="Profile" className="h-full w-full object-cover" /> : user?.name?.slice(0, 1).toUpperCase()}</div><div><p className="font-medium">{user?.name}</p><p className="text-sm text-slate-400">{user?.email}</p><label className="mt-3 inline-block cursor-pointer rounded-lg border border-slate-600 px-3 py-2 text-sm hover:border-violet-400">{uploading ? "Uploading…" : "Change photo"}<input className="hidden" type="file" accept="image/jpeg,image/png,image/webp" onChange={handlePhoto} disabled={uploading} /></label></div></div>

      <section className="mt-10 border-t border-slate-800 pt-8"><h2 className="text-xl font-semibold">Interview technologies</h2><p className="mt-2 text-sm text-slate-400">Add the technologies you want Bharath to interview you on. Your level and goal guide the questions and final scoring.</p>
        <div className="mt-5 space-y-3">{technologies.length === 0 ? <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-200">Add at least one technology before starting an interview.</p> : technologies.map((technology) => <div key={technology.techId} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-700 p-3"><div><p className="font-medium">{technology.name}</p><p className="text-xs capitalize text-slate-400">{technology.selfLevel}{technology.goal ? ` · Goal: ${technology.goal}` : ""}</p></div><button className="btn-ghost px-3 py-1.5 text-xs" onClick={() => void removeTechnology(technology.techId)} disabled={busy}>Remove</button></div>)}</div>
        <div className="mt-6 grid gap-3 sm:grid-cols-[1.4fr_1fr]"><select className="input-field" value={technologyId} onChange={(event) => setTechnologyId(event.target.value)}><option value="">Choose a technology</option>{catalogue.filter((option) => !technologies.some((item) => item.techId === option._id)).map((option) => <option key={option._id} value={option._id}>{option.name} · {option.category}</option>)}</select><select className="input-field" value={selfLevel} onChange={(event) => setSelfLevel(event.target.value as UserTechnology["selfLevel"])}><option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option></select></div><input className="input-field mt-3 w-full" value={goal} onChange={(event) => setGoal(event.target.value)} placeholder="Optional goal, e.g. prepare for React frontend interviews" /><button className="btn-primary mt-3" onClick={() => void addTechnology()} disabled={busy || !technologyId}>Add technology</button>
        <div className="mt-8 rounded-lg border border-dashed border-slate-700 p-4"><h3 className="font-medium">Need another technology?</h3><p className="mt-1 text-xs text-slate-400">Add a custom technology and it will be attached to your profile immediately.</p><div className="mt-3 grid gap-3 sm:grid-cols-2"><input className="input-field" value={customName} onChange={(event) => setCustomName(event.target.value)} placeholder="e.g. Spring Boot" /><select className="input-field" value={customCategory} onChange={(event) => setCustomCategory(event.target.value as TechnologyOption["category"])}><option value="other">Other</option><option value="programming">Programming</option><option value="database">Database</option><option value="soft-skill">Soft skill</option><option value="aptitude">Aptitude</option></select></div><button className="btn-ghost mt-3" onClick={() => void addCustom()} disabled={busy || !customName.trim()}>Add custom technology</button></div>
      </section>
      {message && <p className="mt-6 text-sm text-emerald-300">{message}</p>}{error && <p className="mt-6 text-sm text-red-300">{error}</p>}<p className="mt-8 text-xs text-slate-500">Your selected technologies guide the interview plan, Bharath&apos;s questions, transcript evaluation, and topic scores.</p>
    </div></div></main>
  );
}
