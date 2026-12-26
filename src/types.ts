export type Stage = 'init' | 'plan' | 'build' | 'review' | 'deploy' | 'close';
export type Runtime = 'node-ts' | 'python' | 'go' | 'rust';
export type Impact = 'zero' | 'capture' | 'medium' | 'high';

export interface KbuildManifest {
  schema_version: number;
  project: { name: string; slug: string; domain: string; archetype: string; public_facing: boolean };
  brain: { id: string; project?: string; session_policy?: string; path?: string };
  artifacts: { soul: string; design: string | null; ui_catalog_route: string | null; creative_sketch: string | null };
  stack: {
    runtime: Runtime; framework: string; ui_libs: string[]; visual_craft: string[];
    infra: { hosting: string; database: string; analytics: string };
  };
  agents: { targets: string[] };
  skills: { core: string[]; domain: string[]; ui_detected: string[]; custom?: Array<{ id: string; stages: Stage[]; source?: string; how_to_use?: string }> };
}

export interface ArchetypeConfig {
  label: string; description: string; default_public_facing: boolean; has_ui: boolean;
  requires_creative_sketch: boolean; default_runtime: Runtime; runtime_options?: Runtime[];
  frameworks?: { default: string; options: string[] }; frameworks_by_runtime?: Record<string, string[]>;
  default_ui_libs: string[]; visual_craft_options: string[];
  default_infra: { hosting: string; database: string; analytics: string };
  required_artifacts: string[]; default_skills: string[];
}

export interface SkillSpec {
  source: 'bundled' | 'external'; path?: string; ref?: string; repo?: string; rev?: string; category: string;
  stages: Stage[]; description: string; match_archetypes?: string[]; match_runtimes?: Runtime[];
  match_infra?: Record<string, string>; detect_packages?: string[]; detect_files?: string[];
}
export interface SkillsLock { schema_version: number; skills: Record<string, SkillSpec> }
export interface BrainEntry { id: string; path: string; layout?: 'single' | 'projects' | string }
export interface BrainRegistry { brains: BrainEntry[] }
export interface Detection {
  runtime: Runtime | null; framework: string | null; uiLibs: string[]; visualCraft: string[];
  infra: { hosting?: string; database?: string; analytics?: string }; detectedSkills: string[];
}
export interface GateResult { stage: Stage; ok: boolean; blocking: string[]; warnings: string[]; skills: string[]; subagents: string[]; perfBudget?: Record<string, unknown>; nextAction: string }
