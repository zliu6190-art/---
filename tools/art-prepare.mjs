import path from "node:path";
import { fileURLToPath } from "node:url";
import fs from "node:fs";

import {
  buildArtJobs,
  jobFilePath,
  loadStylePreset,
  parseArgs,
  readJson,
  saveJob
} from "./art-pipeline.mjs";

export async function main(argv = process.argv.slice(2)) {
  const args = parseArgs(argv);
  const scope = args.scope ?? "all";
  const force = Boolean(args.force);
  const stylePreset = loadStylePreset();
  const jobs = buildArtJobs(scope);

  let writtenCount = 0;
  let refreshedCount = 0;
  let skippedCount = 0;

  for (const nextJob of jobs) {
    const filePath = jobFilePath(nextJob);
    const existingJob = fs.existsSync(filePath) ? readJson(filePath) : null;

    if (!existingJob || force) {
      saveJob(nextJob);
      writtenCount += 1;
      continue;
    }

    if (["rendered", "published"].includes(existingJob.status)) {
      skippedCount += 1;
      continue;
    }

    saveJob({
      ...nextJob,
      status: existingJob.status ?? "prepared"
    });
    refreshedCount += 1;
  }

  console.log(
    [
      `Prepared art jobs for scope "${scope}" using ${stylePreset.version}.`,
      `written=${writtenCount}`,
      `refreshed=${refreshedCount}`,
      `skipped=${skippedCount}`
    ].join(" ")
  );
}

const isEntrypoint =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isEntrypoint) {
  await main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
