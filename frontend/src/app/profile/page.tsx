"use client";

/**
 * @file frontend/src/app/profile/page.tsx
 * Profile — identity card on the left, interview technologies manager on the right.
 */

import { ChangeEvent, useEffect, useState } from "react";
import { RouteGuard } from "@/components/auth/RouteGuard";
import { StudentShell } from "@/components/atelier/Shells";
import { Tile3D } from "@/components/atelier/Tile3D";
import { Alert, Button, ButtonLink, Card, CardHeader, Chip, EmptyState, Eyebrow, SelectField, cx } from "@/components/atelier/ui";
import { useAuth } from "@/contexts/AuthContext";
import { addCustomTechnology, getTechnologyCatalogue, type TechnologyOption, type UserTechnology, updateProfileTechnologies, uploadProfilePhoto } from "@/lib/api";

const inputClass = "h-11 w-full rounded-xl border border-line bg-white px-3.5 text-[15px] text-ink placeholder:text-taupe/60 transition-colors hover:border-ink/25 focus:border-ink focus:outline-none focus:ring-2 focus:ring-ink/10";

export default function ProfilePage() {
  return <RouteGuard nav={false}><ProfileContent /></RouteGuard>;
}

function ProfileContent() {
  const { user, accessToken, updateUser, logout } = useAuth();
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
  const signOut = async () => { await logout(); window.location.assign("/auth/login"); };
  const initials = (user?.name ?? "?").split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("");
  const levelTone = (level: string) => (level === "advanced" ? "moss" : level === "intermediate" ? "clay" : "neutral") as "moss" | "clay" | "neutral";

  return (
    <StudentShell active="/profile" userName={user?.name || "Student"} onSignOut={() => void signOut()}>
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        <Eyebrow tone="clay">Account</Eyebrow>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Profile &amp; topics</h1>

        <div className="mt-8 grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
          {/* Identity */}
          <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
            <Card className="overflow-hidden">
              <div className="relative h-24 bg-stage">
                <div aria-hidden className="absolute inset-0 opacity-40" style={{ backgroundImage: "radial-gradient(circle at 1px 1px, rgba(50,50,50,0.12) 1px, transparent 0)", backgroundSize: "18px 18px" }} />
              </div>
              <div className="-mt-12 px-5 pb-5">
                <div className="grid h-24 w-24 place-items-center overflow-hidden rounded-full border-4 border-white bg-stage font-jakarta text-2xl font-semibold text-ink">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {user?.avatarUrl ? <img src={user.avatarUrl} alt="Profile" className="h-full w-full object-cover" /> : initials}
                </div>
                <h2 className="mt-3 text-xl font-bold">{user?.name}</h2>
                <p className="text-sm text-taupe">{user?.email}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Chip tone="clay"><span className="capitalize">{user?.role ?? "student"}</span></Chip>
                  {user?.preferredInterviewer ? <Chip>Prefers {user.preferredInterviewer === "panel" ? "Panel" : user.preferredInterviewer === "male" ? "Avik" : "Arvi"}</Chip> : null}
                </div>
                <label className={cx("mt-5 flex h-10 w-full cursor-pointer items-center justify-center rounded-xl border border-line bg-white text-sm font-medium text-ink transition-colors hover:bg-[#FAF8F5]", uploading && "opacity-60")}>
                  {uploading ? "Uploading…" : "Change photo"}
                  <input className="hidden" type="file" accept="image/jpeg,image/png,image/webp" onChange={handlePhoto} disabled={uploading} />
                </label>
              </div>
            </Card>
            <Card className="flex items-center gap-4 p-5">
              <Tile3D icon="tag" tone="ink" size={40} />
              <div>
                <p className="font-mono text-2xl leading-none">{technologies.length}</p>
                <p className="mt-1 text-xs text-taupe">technologies in your plan</p>
              </div>
            </Card>
          </aside>

          {/* Technologies */}
          <div className="space-y-6">
            {message ? <Alert tone="success" onClose={() => setMessage(null)}>{message}</Alert> : null}
            {error ? <Alert onClose={() => setError(null)}>{error}</Alert> : null}

            <Card className="p-5 sm:p-6">
              <CardHeader title="Interview technologies" description="What Avik and Arvi interview you on. Your level and goal guide the questions and the final scoring."
                action={technologies.length ? <ButtonLink href="/interview/setup" size="sm">Start session</ButtonLink> : null} />
              <div className="mt-5">
                {technologies.length === 0 ? (
                  <EmptyState title="No technologies yet">Add at least one technology below before starting an interview.</EmptyState>
                ) : (
                  <ul className="divide-y divide-line rounded-xl border border-line">
                    {technologies.map((technology) => (
                      <li key={technology.techId} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                        <div className="min-w-0">
                          <p className="flex items-center gap-2 font-medium">{technology.name}<Chip tone={levelTone(technology.selfLevel)}><span className="capitalize">{technology.selfLevel}</span></Chip></p>
                          {technology.goal ? <p className="mt-0.5 truncate text-xs text-taupe">Goal: {technology.goal}</p> : null}
                        </div>
                        <Button variant="ghost" size="sm" onClick={() => void removeTechnology(technology.techId)} disabled={busy}>Remove</Button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </Card>

            <Card className="p-5 sm:p-6">
              <CardHeader title="Add a technology" description="Pick from the catalogue and tell us your current level." />
              <div className="mt-5 grid gap-3 sm:grid-cols-[1.4fr_1fr]">
                <SelectField label="Technology" value={technologyId} onChange={(event) => setTechnologyId(event.target.value)}>
                  <option value="">Choose a technology</option>
                  {catalogue.filter((option) => !technologies.some((item) => item.techId === option._id)).map((option) => <option key={option._id} value={option._id}>{option.name} · {option.category}</option>)}
                </SelectField>
                <SelectField label="Your level" value={selfLevel} onChange={(event) => setSelfLevel(event.target.value as UserTechnology["selfLevel"])}>
                  <option value="beginner">Beginner</option>
                  <option value="intermediate">Intermediate</option>
                  <option value="advanced">Advanced</option>
                </SelectField>
              </div>
              <label className="mt-3 block">
                <span className="mb-1.5 block text-sm font-medium text-ink">Goal <span className="font-normal text-taupe">(optional)</span></span>
                <input className={inputClass} value={goal} onChange={(event) => setGoal(event.target.value)} placeholder="e.g. prepare for React frontend interviews" />
              </label>
              <Button className="mt-4" onClick={() => void addTechnology()} disabled={busy || !technologyId} loading={busy && Boolean(technologyId)}>Add technology</Button>
            </Card>

            <Card className="border-dashed p-5 sm:p-6">
              <CardHeader title="Need another technology?" description="Add a custom one. It is attached to your profile immediately, using the level and goal above." />
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1.5 block text-sm font-medium text-ink">Name</span>
                  <input className={inputClass} value={customName} onChange={(event) => setCustomName(event.target.value)} placeholder="e.g. Spring Boot" />
                </label>
                <SelectField label="Category" value={customCategory} onChange={(event) => setCustomCategory(event.target.value as TechnologyOption["category"])}>
                  <option value="other">Other</option>
                  <option value="programming">Programming</option>
                  <option value="database">Database</option>
                  <option value="soft-skill">Soft skill</option>
                  <option value="aptitude">Aptitude</option>
                </SelectField>
              </div>
              <Button variant="secondary" className="mt-4" onClick={() => void addCustom()} disabled={busy || !customName.trim()}>Add custom technology</Button>
            </Card>
          </div>
        </div>
      </main>
    </StudentShell>
  );
}
