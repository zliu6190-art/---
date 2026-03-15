import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  ensureDir,
  jobId,
  loadManifest,
  loadRenderMetadata,
  parseArgs,
  processedRenderPath,
  publishedFilePath,
  publishedRelativePath,
  saveJob,
  saveRenderMetadata,
  selectJobs,
  upsertManifestEntry
} from "./art-pipeline.mjs";

export async function main(argv = process.argv.slice(2)) {
  const args = parseArgs(argv);
  const force = Boolean(args.force);

  if (!args.approve) {
    throw new Error('art:publish requires "--approve <entityId>:<candidate>".');
  }

  const [entityId, candidateToken] = String(args.approve).split(":");
  const candidateIndex = Number.parseInt(candidateToken, 10);

  if (!entityId || Number.isNaN(candidateIndex) || candidateIndex < 1) {
    throw new Error(
      `Invalid approve token "${args.approve}". Expected "<entityId>:<candidateIndex>".`
    );
  }

  const job = selectJobs({ entityId }).find(
    (entry) => entry.candidateIndex === candidateIndex
  );

  if (!job) {
    throw new Error(`No art job found for ${entityId} candidate ${candidateIndex}.`);
  }

  const renderMetadata = loadRenderMetadata(job);
  const sourceFile = processedRenderPath(job);

  if (!renderMetadata || !fs.existsSync(sourceFile)) {
    throw new Error(
      `Candidate ${jobId(job)} has not been rendered yet. Run art:render first.`
    );
  }

  const targetFile = publishedFilePath(job);
  const manifest = loadManifest();
  const existingEntry = (manifest.entries ?? []).find(
    (entry) => entry.entityId === job.entityId
  );

  if (fs.existsSync(targetFile) && !force) {
    if (existingEntry?.sourceJobId === jobId(job)) {
      console.log(
        `PUBLISH SKIPPED ${jobId(job)} already owns ${path.basename(targetFile)}.`
      );
      return;
    }

    throw new Error(
      `Published sprite already exists for ${job.entityId}. Re-run with --force to replace it.`
    );
  }

  ensureDir(path.dirname(targetFile));
  fs.copyFileSync(sourceFile, targetFile);

  const publishedAt = new Date().toISOString();
  upsertManifestEntry({
    entityId: job.entityId,
    approvedFile: publishedRelativePath(job),
    seed: job.seed,
    workflowVersion: job.workflowVersion,
    sourceJobId: jobId(job),
    publishedAt,
    engineTargets: ["cocos"]
  });

  saveJob({
    ...job,
    status: "published"
  });
  saveRenderMetadata(job, {
    ...renderMetadata,
    status: "published",
    approvedFile: publishedRelativePath(job),
    approvedAt: publishedAt
  });

  console.log(`PUBLISHED ${jobId(job)} -> ${publishedRelativePath(job)}`);
}

const isEntrypoint =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isEntrypoint) {
  await main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
