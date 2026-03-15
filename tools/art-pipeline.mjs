import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const repoRoot = path.resolve(import.meta.dirname, "..");
const defaultClientRoot = path.join(repoRoot, "client");

export const clientRoot = path.resolve(
  process.env.ART_PIPELINE_CLIENT_ROOT ?? defaultClientRoot
);
export const artRoot = path.join(clientRoot, "art");
export const jobsRoot = path.join(artRoot, "jobs");
export const rendersRoot = path.join(artRoot, "renders");
export const manifestsRoot = path.join(artRoot, "manifests");
export const stylePresetPath = path.join(
  artRoot,
  "style-presets",
  "dark-cartoon-2d-v1.json"
);
export const workflowTemplatePath = path.join(
  artRoot,
  "workflows",
  "comfyui-dark-cartoon-2d-v1.json"
);
export const manifestPath = path.join(manifestsRoot, "generated-assets.json");
export const publishedSpritesRoot = path.join(
  clientRoot,
  "assets",
  "sprites",
  "generated"
);

const configRoot = path.join(clientRoot, "src", "config");
const entityConfigPaths = {
  characters: path.join(configRoot, "characters.json"),
  monsters: path.join(configRoot, "monsters.json")
};

const characterProfiles = {
  ranger: {
    subject: "grim ranger archer, hooded hunter, recurved bow, fitted leather armor",
    silhouette: "lean archer silhouette, bow in hand, alert stance",
    extraTags: ["character", "ranged", "hunter", "archer"]
  },
  runemage: {
    subject: "rune mage, occult scholar, layered robes, glowing runes, arcane focus",
    silhouette: "tall robe silhouette, floating runes around the hands",
    extraTags: ["character", "caster", "arcane", "piercing"]
  },
  demolitionist: {
    subject: "demolition expert, bomb satchel, reinforced gloves, patched coat, heavy boots",
    silhouette: "stocky bomber silhouette, oversized satchel and explosives",
    extraTags: ["character", "explosive", "bomber", "siege"]
  }
};

const monsterProfiles = {
  bone_grunt: {
    subject: "skeletal foot soldier, rusted sword, chipped armor, undead infantry",
    silhouette: "lean skeleton melee silhouette, jagged sword raised",
    extraTags: ["monster", "undead", "frontline", "melee"]
  },
  grave_bat: {
    subject: "undead grave bat, torn wings, eerie glow, feral flying creature",
    silhouette: "wide bat silhouette with sharp wing tips",
    extraTags: ["monster", "undead", "flying", "fast"]
  },
  shield_skeleton: {
    subject: "skeletal shield bearer, tower shield, battered armor, undead guardian",
    silhouette: "broad skeleton silhouette, large shield covering torso",
    extraTags: ["monster", "undead", "tank", "shield"]
  },
  bone_archer: {
    subject: "skeletal archer, brittle bones, longbow, tattered quiver",
    silhouette: "skeletal archer silhouette, bow extended forward",
    extraTags: ["monster", "undead", "ranged", "archer"]
  },
  crypt_priest: {
    subject: "crypt priest, ceremonial staff, decayed vestments, necromantic relics",
    silhouette: "robed priest silhouette, staff and floating relics",
    extraTags: ["monster", "undead", "elite", "support", "caster"]
  },
  stitched_butcher: {
    subject: "stitched butcher brute, cleaver hooks, bulky stitched flesh, prison apron",
    silhouette: "hulking brute silhouette, oversized cleaver arms",
    extraTags: ["monster", "undead", "elite", "brute"]
  },
  death_lord: {
    subject: "death lord necromancer, crown, bone staff, regal armor, boss monster",
    silhouette: "towering necromancer silhouette, crown and staff, commanding pose",
    extraTags: ["monster", "undead", "boss", "summoner", "necromancer"]
  }
};

export function ensureDir(targetPath) {
  fs.mkdirSync(targetPath, { recursive: true });
}

export function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

export function writeJson(filePath, value) {
  ensureDir(path.dirname(filePath));
  fs.writeFileSync(filePath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

export function writeText(filePath, value) {
  ensureDir(path.dirname(filePath));
  fs.writeFileSync(filePath, value, "utf8");
}

export function parseArgs(argv) {
  const parsed = { _: [] };

  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];

    if (!token.startsWith("--")) {
      parsed._.push(token);
      continue;
    }

    const key = token.slice(2);
    const next = argv[index + 1];

    if (!next || next.startsWith("--")) {
      parsed[key] = true;
      continue;
    }

    parsed[key] = next;
    index += 1;
  }

  return parsed;
}

export function loadStylePreset() {
  const stylePreset = readJson(stylePresetPath);
  const workflowTemplate = readJson(workflowTemplatePath);

  if (stylePreset.workflowVersion !== workflowTemplate._meta.workflowVersion) {
    throw new Error(
      `Workflow version mismatch: style preset expects ${stylePreset.workflowVersion}, template exposes ${workflowTemplate._meta.workflowVersion}.`
    );
  }

  return stylePreset;
}

export function loadWorkflowTemplate() {
  return readJson(workflowTemplatePath);
}

export function resolveScope(scopeValue) {
  const normalized = String(scopeValue ?? "all").trim().toLowerCase();

  switch (normalized) {
    case "all":
      return ["characters", "monsters"];
    case "character":
    case "characters":
      return ["characters"];
    case "monster":
    case "monsters":
      return ["monsters"];
    default:
      throw new Error(
        `Unsupported scope "${scopeValue}". Expected characters, monsters, or all.`
      );
  }
}

export function loadEntities(scopeValue = "all") {
  const scopes = resolveScope(scopeValue);
  const entities = [];

  for (const entityType of scopes) {
    const source = readJson(entityConfigPaths[entityType]);
    for (const entry of source) {
      entities.push({
        entityType,
        entityId: entry.id,
        displayName: entry.name,
        source: entry
      });
    }
  }

  return entities;
}

export function buildArtJobs(scopeValue = "all", candidateCount) {
  const stylePreset = loadStylePreset();
  const entities = loadEntities(scopeValue);
  const resolvedCandidateCount = candidateCount ?? stylePreset.candidateCount;
  const jobs = [];

  for (const entity of entities) {
    for (
      let candidateIndex = 1;
      candidateIndex <= resolvedCandidateCount;
      candidateIndex += 1
    ) {
      jobs.push(buildArtJob(entity, stylePreset, candidateIndex));
    }
  }

  return jobs;
}

export function buildArtJob(entity, stylePreset, candidateIndex) {
  const profile =
    entity.entityType === "characters"
      ? describeCharacter(entity)
      : describeMonster(entity);
  const seed = deterministicSeed(
    stylePreset.workflowVersion,
    entity.entityType,
    entity.entityId,
    candidateIndex
  );

  return {
    entityId: entity.entityId,
    entityType: entity.entityType,
    displayName: entity.displayName,
    themeTags: profile.themeTags,
    silhouette: profile.silhouette,
    promptPositive: buildPositivePrompt(stylePreset, profile),
    promptNegative: buildNegativePrompt(stylePreset, entity.entityType),
    seed,
    workflowVersion: stylePreset.workflowVersion,
    candidateIndex,
    status: "prepared"
  };
}

function describeCharacter(entity) {
  const profile =
    characterProfiles[entity.entityId] ?? {
      subject: `${humanizeId(entity.entityId)} fantasy hero`,
      silhouette: "clear heroic full-body silhouette",
      extraTags: ["character", "hero"]
    };
  const source = entity.source;
  const attackTags = [source.attackType, `range_${Math.round(source.attackRange)}`];

  return {
    subject: profile.subject,
    silhouette: profile.silhouette,
    themeTags: uniqueTags([
      "dark_fantasy",
      "cartoon_2d",
      ...profile.extraTags,
      ...attackTags
    ])
  };
}

function describeMonster(entity) {
  const profile =
    monsterProfiles[entity.entityId] ?? {
      subject: `${humanizeId(entity.entityId)} undead creature`,
      silhouette: "clear enemy silhouette for a 2d tower defense game",
      extraTags: ["monster", "undead"]
    };
  const source = entity.source;
  const sourceTags = Array.isArray(source.tags) ? source.tags : [];

  return {
    subject: profile.subject,
    silhouette: profile.silhouette,
    themeTags: uniqueTags([
      "dark_fantasy",
      "cartoon_2d",
      ...profile.extraTags,
      ...sourceTags
    ])
  };
}

function uniqueTags(values) {
  return [...new Set(values.filter(Boolean).map((value) => slugifyTag(value)))];
}

function buildPositivePrompt(stylePreset, profile) {
  const loraTrigger = stylePreset.lora?.instancePrompt
    ? `${stylePreset.lora.instancePrompt}, `
    : "";

  return [
    `${loraTrigger}${stylePreset.positiveBase}`,
    `subject ${profile.subject}`,
    `silhouette ${profile.silhouette}`,
    `theme tags ${profile.themeTags.join(", ")}`,
    stylePreset.backgroundInstruction
  ].join(", ");
}

function buildNegativePrompt(stylePreset, entityType) {
  const roleSpecificNegative =
    entityType === "characters"
      ? "multiple party members, pet companion, user interface, dialogue bubble"
      : "swarm of enemies, battlefield scenery, crowd shot, environment props";

  return [stylePreset.negativeBase, roleSpecificNegative].join(", ");
}

function slugifyTag(value) {
  return String(value)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function humanizeId(value) {
  return String(value)
    .split("_")
    .map((part) => part[0]?.toUpperCase() + part.slice(1))
    .join(" ");
}

export function deterministicSeed(...parts) {
  const hash = crypto.createHash("sha256").update(parts.join("|")).digest("hex");
  return (Number.parseInt(hash.slice(0, 8), 16) % 2147483646) + 1;
}

export function jobDirectory(jobOrType, entityId) {
  if (typeof jobOrType === "string") {
    return path.join(jobsRoot, jobOrType, entityId);
  }

  return path.join(jobsRoot, jobOrType.entityType, jobOrType.entityId);
}

export function jobFilePath(jobOrType, entityId, candidateIndex) {
  if (typeof jobOrType === "string") {
    return path.join(
      jobDirectory(jobOrType, entityId),
      `candidate-${padCandidate(candidateIndex)}.json`
    );
  }

  return path.join(
    jobDirectory(jobOrType),
    `candidate-${padCandidate(jobOrType.candidateIndex)}.json`
  );
}

export function renderDirectory(job) {
  return path.join(
    rendersRoot,
    job.entityType,
    job.entityId,
    `candidate-${padCandidate(job.candidateIndex)}`
  );
}

export function renderMetadataPath(job) {
  return path.join(renderDirectory(job), "render.json");
}

export function renderedWorkflowPath(job) {
  return path.join(renderDirectory(job), "workflow.request.json");
}

export function renderHistoryPath(job) {
  return path.join(renderDirectory(job), "history.json");
}

export function rawRenderPath(job) {
  return path.join(renderDirectory(job), "raw.png");
}

export function processedRenderPath(job) {
  return path.join(renderDirectory(job), "processed.png");
}

export function publishedFilePath(job) {
  return path.join(publishedSpritesRoot, job.entityType, `${job.entityId}.png`);
}

export function publishedRelativePath(job) {
  return normalizePath(
    path.relative(clientRoot, publishedFilePath(job))
  );
}

export function normalizePath(value) {
  return value.replace(/\\/g, "/");
}

export function jobId(job) {
  return `${job.entityType}:${job.entityId}:candidate-${padCandidate(job.candidateIndex)}`;
}

export function padCandidate(candidateIndex) {
  return String(candidateIndex).padStart(2, "0");
}

export function saveJob(job) {
  writeJson(jobFilePath(job), job);
}

export function loadJobByPath(filePath) {
  return readJson(filePath);
}

export function loadAllJobs() {
  if (!fs.existsSync(jobsRoot)) {
    return [];
  }

  const jobs = [];

  for (const entityType of fs.readdirSync(jobsRoot, { withFileTypes: true })) {
    if (!entityType.isDirectory()) {
      continue;
    }

    const entityTypePath = path.join(jobsRoot, entityType.name);
    for (const entityId of fs.readdirSync(entityTypePath, { withFileTypes: true })) {
      if (!entityId.isDirectory()) {
        continue;
      }

      const entityDir = path.join(entityTypePath, entityId.name);
      for (const entry of fs.readdirSync(entityDir, { withFileTypes: true })) {
        if (!entry.isFile() || !entry.name.endsWith(".json")) {
          continue;
        }

        jobs.push(loadJobByPath(path.join(entityDir, entry.name)));
      }
    }
  }

  return jobs.sort(compareJobs);
}

export function selectJobs(filters = {}) {
  const jobs = loadAllJobs();

  return jobs.filter((job) => {
    if (filters.entityId && job.entityId !== filters.entityId) {
      return false;
    }

    if (
      filters.statuses &&
      Array.isArray(filters.statuses) &&
      filters.statuses.length > 0 &&
      !filters.statuses.includes(job.status)
    ) {
      return false;
    }

    return true;
  });
}

function compareJobs(left, right) {
  return (
    left.entityType.localeCompare(right.entityType) ||
    left.entityId.localeCompare(right.entityId) ||
    left.candidateIndex - right.candidateIndex
  );
}

export function applyWorkflowTemplate(template, variables) {
  return materializeValue(template.prompt, variables);
}

function materializeValue(value, variables) {
  if (Array.isArray(value)) {
    return value.map((entry) => materializeValue(entry, variables));
  }

  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, entry]) => [key, materializeValue(entry, variables)])
    );
  }

  if (typeof value !== "string") {
    return value;
  }

  const exactMatch = value.match(/^\{\{([a-z0-9_]+)\}\}$/i);
  if (exactMatch) {
    return variables[exactMatch[1]];
  }

  return value.replace(/\{\{([a-z0-9_]+)\}\}/gi, (_, key) =>
    String(variables[key] ?? "")
  );
}

export function loadManifest() {
  if (!fs.existsSync(manifestPath)) {
    return { version: 1, entries: [] };
  }

  return readJson(manifestPath);
}

export function saveManifest(manifest) {
  const sorted = {
    version: manifest.version ?? 1,
    entries: [...(manifest.entries ?? [])].sort((left, right) =>
      left.entityId.localeCompare(right.entityId)
    )
  };
  writeJson(manifestPath, sorted);
}

export function upsertManifestEntry(entry) {
  const manifest = loadManifest();
  const nextEntries = (manifest.entries ?? []).filter(
    (existing) => existing.entityId !== entry.entityId
  );
  nextEntries.push(entry);
  saveManifest({ ...manifest, entries: nextEntries });
}

export function loadRenderMetadata(job) {
  const filePath = renderMetadataPath(job);
  if (!fs.existsSync(filePath)) {
    return null;
  }

  return readJson(filePath);
}

export function saveRenderMetadata(job, metadata) {
  writeJson(renderMetadataPath(job), metadata);
}

export function buildWorkflowVariables(job, stylePreset, overrides = {}) {
  return {
    checkpoint:
      overrides.checkpoint ??
      process.env.COMFYUI_CHECKPOINT ??
      stylePreset.defaultCheckpoint,
    seed: job.seed,
    steps: stylePreset.sampler.steps,
    cfg: stylePreset.sampler.cfg,
    sampler_name: stylePreset.sampler.samplerName,
    scheduler: stylePreset.sampler.scheduler,
    denoise: stylePreset.sampler.denoise,
    width: stylePreset.output.width,
    height: stylePreset.output.height,
    lora_name: stylePreset.lora?.filename ?? "",
    lora_strength_model: stylePreset.lora?.strengthModel ?? 1,
    lora_strength_clip: stylePreset.lora?.strengthClip ?? 1,
    prompt_positive: job.promptPositive,
    prompt_negative: job.promptNegative,
    filename_prefix: `art/${job.entityType}/${job.entityId}/candidate-${padCandidate(job.candidateIndex)}`
  };
}
