import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { R4Bundle, R4_Bundle } from './types/types';

// @ts-ignore
async function loadBundles(syntheaDir: string): Promise<R4Bundle[]> {
  const fhirDir = join(syntheaDir, 'output', 'fhir');
  const files = await readdir(fhirDir);
  const jsonFiles = files.filter((f) => f.endsWith('.json'));

  return await Promise.all(
    jsonFiles.map(async (file) => {
      const content = await readFile(join(fhirDir, file), 'utf-8');
      return R4_Bundle.parse(JSON.parse(content));
    })
  );
}

// Extract specific resource types
function extractType(bundle: R4Bundle, resourceType: string) {
  return bundle.entry
    .map((e) => e.resource)
    .filter((r) => r.resourceType === resourceType);
}

// @ts-ignore
async function getConditions(bundles: R4Bundle[]) {
  return bundles.flatMap((bundle) => extractType(bundle, 'Condition'));
}
