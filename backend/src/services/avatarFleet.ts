/**
 * @file backend/src/services/avatarFleet.ts
 * Interviewer avatar fleet settings (stored in AppConfig "avatar_fleet").
 */
import { z } from "zod";
import { getConfig, setConfig } from "../models";

export const personaIds = ["male", "female", "panel"] as const;
export type PersonaId = (typeof personaIds)[number];

export const avatarFleetSchema = z.object({
  personas: z.object({
    male: z.object({ enabled: z.boolean() }),
    female: z.object({ enabled: z.boolean() }),
    panel: z.object({ enabled: z.boolean() }),
  }),
  defaultPersona: z.enum(personaIds),
  /** Voice speaking rate multiplier used by the clients (0.8 – 1.25). */
  speechRate: z.number().min(0.8).max(1.25),
});
export type AvatarFleet = z.infer<typeof avatarFleetSchema>;

const DEFAULT_FLEET: AvatarFleet = {
  personas: { male: { enabled: true }, female: { enabled: true }, panel: { enabled: true } },
  defaultPersona: "panel",
  speechRate: 1,
};

export async function getAvatarFleet(): Promise<AvatarFleet> {
  const stored = avatarFleetSchema.safeParse(await getConfig<unknown>("avatar_fleet"));
  return stored.success ? stored.data : DEFAULT_FLEET;
}

export async function saveAvatarFleet(fleet: AvatarFleet): Promise<AvatarFleet> {
  // Never allow a fleet where students cannot pick anyone.
  if (!personaIds.some((id) => fleet.personas[id].enabled)) throw new Error("Keep at least one interviewer enabled");
  if (!fleet.personas[fleet.defaultPersona].enabled) throw new Error("The default interviewer must be enabled");
  await setConfig("avatar_fleet", fleet);
  return fleet;
}
