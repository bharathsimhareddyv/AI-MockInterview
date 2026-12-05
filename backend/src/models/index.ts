/**
 * @file backend/src/models/index.ts
 * Barrel re-export for all Mongoose models.
 * Import from here: import { User, Interview, ... } from '../models';
 */

export { User } from "./User";
export type { IUser, ITechnology, SelfLevel, UserRole } from "./User";

export { Technology } from "./Technology";
export type { ITechnology as IGlobalTechnology, TechCategory, TechStatus } from "./Technology";

export { Interview } from "./Interview";
export type { IInterview, ITimeSplit, InterviewMode, InterviewDifficulty, InterviewStatus } from "./Interview";

export { Transcript } from "./Transcript";
export type { ITranscript, TranscriptSpeaker } from "./Transcript";

export { Report } from "./Report";
export type { IReport } from "./Report";

export { TechProgress } from "./TechProgress";
export type { ITechProgress, IHistoryEntry } from "./TechProgress";

export { Asset } from "./Asset";
export type { IAsset, AssetKind, AssetResourceType } from "./Asset";

export { RefreshToken } from "./RefreshToken";
export type { IRefreshToken } from "./RefreshToken";

export { AppConfig, getConfig, setConfig } from "./AppConfig";
export type { IAppConfig } from "./AppConfig";

export { UserActivity } from "./UserActivity";
export type { IUserActivity } from "./UserActivity";
export { MaterialChunk } from "./MaterialChunk";
export type { IMaterialChunk } from "./MaterialChunk";
