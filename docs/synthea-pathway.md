# Embedding Generation Pipeline - 1 Week Discovery Path (JavaScript/TypeScript)
## Using Synthea FHIR Data

## Overview
A practical 1-week discovery path to build real embedding generation experience using JavaScript/TypeScript with **Synthea-generated FHIR data** as your content source. This gives you realistic healthcare data structures to work with while learning embedding pipelines.

---

## Synthea Data Setup (Do First)

### Generate Your Dataset
```bash
# Clone Synthea
git clone https://github.com/synthetichealth/synthea.git
cd synthea

# Generate 100 patients with FHIR R4 output
./run_synthea -p 100

# Output will be in output/fhir/
# Each patient gets a Bundle JSON file with all their resources
```

### Understanding Synthea FHIR Structure

Each patient bundle contains:
- Patient demographics
- Conditions (diagnoses)
- Observations (vitals, lab results)
- Medications
- Procedures
- Encounters
- CarePlans
- DiagnosticReports
- Immunizations

**Key consideration for embeddings:** You'll want to decide what granularity to embed at:
- Entire patient bundles (comprehensive but large)
- Individual resources (Condition, Observation, etc.)
- Clinical narratives/summaries you construct from resources
- Specific resource types (e.g., all Conditions across all patients)

---

## Day 1-2: Foundations & FHIR Data Processing

**Goal: Get embeddings working with Synthea FHIR data**

### Morning - Setup & FHIR Parsing
```typescript
import { readFile, readdir } from 'fs/promises';
import { join } from 'path';
import { z } from 'zod';

// Basic FHIR Bundle schema
const FHIRBundleSchema = z.object({
  resourceType: z.literal('Bundle'),
  type: z.string(),
  entry: z.array(z.object({
    resource: z.object({
      resourceType: z.string(),
      id: z.string().optional()
    }).passthrough()
  }))
});

type FHIRBundle = z.infer<typeof FHIRBundleSchema>;

// Load all Synthea bundles
async function loadSyntheaBundles(syntheaDir: string): Promise<FHIRBundle[]> {
  const fhirDir = join(syntheaDir, 'output', 'fhir');
  const files = await readdir(fhirDir);
  const jsonFiles = files.filter(f => f.endsWith('.json'));
  
  const bundles = await Promise.all(
    jsonFiles.map(async file => {
      const content = await readFile(join(fhirDir, file), 'utf-8');
      return FHIRBundleSchema.parse(JSON.parse(content));
    })
  );
  
  return bundles;
}

// Extract specific resource types
function extractResourcesByType(bundle: FHIRBundle, resourceType: string) {
  return bundle.entry
    .map(e => e.resource)
    .filter(r => r.resourceType === resourceType);
}

// Example: Get all Conditions from all patients
async function getAllConditions(bundles: FHIRBundle[]) {
  const allConditions = bundles.flatMap(bundle => 
    extractResourcesByType(bundle, 'Condition')
  );
  return allConditions;
}
```

### Afternoon - Convert FHIR to Embeddable Text

The key challenge: FHIR resources are structured JSON, but embeddings work best with natural language text.
```typescript
interface Condition {
  resourceType: 'Condition';
  id?: string;
  code: {
    coding: Array<{
      system: string;
      code: string;
      display: string;
    }>;
    text?: string;
  };
  subject: { reference: string };
  onsetDateTime?: string;
  recordedDate?: string;
  clinicalStatus?: {
    coding: Array<{ code: string }>;
  };
}

// Convert Condition to natural language
function conditionToText(condition: Condition): string {
  const display = condition.code.coding[0]?.display || condition.code.text || 'Unknown condition';
  const onset = condition.onsetDateTime 
    ? new Date(condition.onsetDateTime).toLocaleDateString() 
    : 'unknown date';
  const status = condition.clinicalStatus?.coding[0]?.code || 'unknown';
  
  return `Patient has ${display}, onset ${onset}, status: ${status}`;
}

// Create clinical summary from patient bundle
function createPatientSummary(bundle: FHIRBundle): string {
  const patient = bundle.entry.find(e => e.resource.resourceType === 'Patient')?.resource;
  const conditions = extractResourcesByType(bundle, 'Condition');
  const medications = extractResourcesByType(bundle, 'MedicationRequest');
  const observations = extractResourcesByType(bundle, 'Observation');
  
  const patientInfo = patient as any;
  const summary = [
    `Patient: ${patientInfo.name?.[0]?.given?.join(' ')} ${patientInfo.name?.[0]?.family}`,
    `Gender: ${patientInfo.gender}, Born: ${patientInfo.birthDate}`,
    '',
    'Conditions:',
    ...conditions.map((c: any) => `- ${conditionToText(c)}`),
    '',
    'Medications:',
    ...medications.slice(0, 5).map((m: any) => 
      `- ${m.medicationCodeableConcept?.coding?.[0]?.display || 'Unknown medication'}`
    ),
    '',
    `Total observations: ${observations.length}`
  ];
  
  return summary.join('\n');
}
```

### Your First Embeddings with FHIR Data
```typescript
import { pipeline } from '@xenova/transformers';

async function embedSyntheaData() {
  // Load model
  const embedder = await pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2');
  
  // Load Synthea data
  const bundles = await loadSyntheaBundles('./synthea');
  console.log(`Loaded ${bundles.length} patient bundles`);
  
  // Strategy 1: Embed patient summaries
  const summaries = bundles.map(createPatientSummary);
  const summaryEmbeddings = await embedder(summaries, { 
    pooling: 'mean', 
    normalize: true 
  });
  
  // Strategy 2: Embed individual conditions
  const allConditions = bundles.flatMap(b => 
    extractResourcesByType(b, 'Condition')
  );
  const conditionTexts = allConditions.map((c: any) => conditionToText(c));
  const conditionEmbeddings = await embedder(conditionTexts, {
    pooling: 'mean',
    normalize: true
  });
  
  console.log(`Generated ${summaryEmbeddings.length} patient embeddings`);
  console.log(`Generated ${conditionEmbeddings.length} condition embeddings`);
  
  return { summaryEmbeddings, conditionEmbeddings };
}
```

---

## Day 3: Scaling with FHIR Data

**Goal: Process larger Synthea datasets efficiently**

### Generate More Data
```bash
# Generate 1000 patients (will take ~10-15 minutes)
cd synthea
./run_synthea -p 1000

# This creates ~4000-5000 FHIR resources per patient
# Total: ~4-5 million resources to potentially embed
```

### Efficient FHIR Processing
```typescript
import { createReadStream } from 'fs';
import { createInterface } from 'readline';
import pLimit from 'p-limit';

// Stream-based processing for large datasets
async function* streamSyntheaBundles(syntheaDir: string) {
  const fhirDir = join(syntheaDir, 'output', 'fhir');
  const files = await readdir(fhirDir);
  
  for (const file of files) {
    if (!file.endsWith('.json')) continue;
    
    const content = await readFile(join(fhirDir, file), 'utf-8');
    yield JSON.parse(content) as FHIRBundle;
  }
}

// Batch embedding with progress tracking
async function embedAllPatients(syntheaDir: string) {
  const embedder = await pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2');
  const limit = pLimit(5); // Process 5 batches concurrently
  
  const results: Array<{
    patientId: string;
    summary: string;
    embedding: number[];
    resourceCounts: Record<string, number>;
  }> = [];
  
  let processed = 0;
  
  for await (const bundle of streamSyntheaBundles(syntheaDir)) {
    await limit(async () => {
      const patient = bundle.entry.find(e => e.resource.resourceType === 'Patient')?.resource as any;
      const patientId = patient?.id || `unknown-${processed}`;
      
      // Create summary
      const summary = createPatientSummary(bundle);
      
      // Generate embedding
      const embedding = await embedder(summary, {
        pooling: 'mean',
        normalize: true
      });
      
      // Count resources by type
      const resourceCounts = bundle.entry.reduce((acc, entry) => {
        const type = entry.resource.resourceType;
        acc[type] = (acc[type] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);
      
      results.push({
        patientId,
        summary,
        embedding: embedding.tolist()[0],
        resourceCounts
      });
      
      processed++;
      if (processed % 100 === 0) {
        console.log(`Processed ${processed} patients...`);
      }
    });
  }
  
  return results;
}
```

### FHIR-Specific Chunking Strategies
```typescript
// Strategy: Chunk by clinical domain
interface ClinicalChunk {
  type: 'demographics' | 'conditions' | 'medications' | 'vitals' | 'procedures';
  text: string;
  patientId: string;
  metadata: Record<string, any>;
}

function chunkPatientByDomain(bundle: FHIRBundle): ClinicalChunk[] {
  const patient = bundle.entry.find(e => e.resource.resourceType === 'Patient')?.resource as any;
  const patientId = patient?.id || 'unknown';
  
  const chunks: ClinicalChunk[] = [];
  
  // Demographics chunk
  chunks.push({
    type: 'demographics',
    text: `Patient ${patient?.name?.[0]?.text || 'Unknown'}, ${patient?.gender}, born ${patient?.birthDate}`,
    patientId,
    metadata: { resourceType: 'Patient' }
  });
  
  // Conditions chunk
  const conditions = extractResourcesByType(bundle, 'Condition');
  if (conditions.length > 0) {
    chunks.push({
      type: 'conditions',
      text: `Medical conditions: ${conditions.map((c: any) => 
        c.code.coding[0]?.display
      ).join(', ')}`,
      patientId,
      metadata: { count: conditions.length }
    });
  }
  
  // Medications chunk
  const medications = extractResourcesByType(bundle, 'MedicationRequest');
  if (medications.length > 0) {
    chunks.push({
      type: 'medications',
      text: `Medications: ${medications.map((m: any) => 
        m.medicationCodeableConcept?.coding?.[0]?.display
      ).join(', ')}`,
      patientId,
      metadata: { count: medications.length }
    });
  }
  
  // Vitals/Observations chunk (aggregate recent vitals)
  const observations = extractResourcesByType(bundle, 'Observation');
  const vitals = observations.filter((o: any) => 
    o.category?.[0]?.coding?.[0]?.code === 'vital-signs'
  );
  if (vitals.length > 0) {
    chunks.push({
      type: 'vitals',
      text: `Recent vitals: ${vitals.slice(-5).map((v: any) => 
        `${v.code.coding[0]?.display}: ${v.valueQuantity?.value} ${v.valueQuantity?.unit}`
      ).join(', ')}`,
      patientId,
      metadata: { count: vitals.length }
    });
  }
  
  return chunks;
}
```

---

## Day 4: Vector Storage with FHIR Metadata

**Goal: Make FHIR data searchable with rich metadata**

### Qdrant with FHIR-Specific Schema
```typescript
import { QdrantClient } from '@qdrant/js-client-rest';
import { v4 as uuidv4 } from 'uuid';

const client = new QdrantClient({ url: 'http://localhost:6333' });

// Create collection with FHIR-aware structure
async function setupFHIRCollection() {
  await client.createCollection('fhir_patients', {
    vectors: {
      size: 384, // all-MiniLM-L6-v2 dimension
      distance: 'Cosine'
    }
  });
  
  // Create payload index for filtering
  await client.createPayloadIndex('fhir_patients', {
    field_name: 'resourceType',
    field_schema: 'keyword'
  });
  
  await client.createPayloadIndex('fhir_patients', {
    field_name: 'gender',
    field_schema: 'keyword'
  });
  
  await client.createPayloadIndex('fhir_patients', {
    field_name: 'age',
    field_schema: 'integer'
  });
}

// Insert patient embeddings with FHIR metadata
async function insertPatientEmbeddings(
  results: Array<{
    patientId: string;
    summary: string;
    embedding: number[];
    resourceCounts: Record<string, number>;
  }>
) {
  const points = results.map(result => {
    // Extract patient info for metadata
    const summaryLines = result.summary.split('\n');
    const patientLine = summaryLines.find(l => l.startsWith('Patient:')) || '';
    const genderLine = summaryLines.find(l => l.startsWith('Gender:')) || '';
    
    const gender = genderLine.match(/Gender: (\w+)/)?.[1];
    const birthDate = genderLine.match(/Born: ([\d-]+)/)?.[1];
    const age = birthDate 
      ? new Date().getFullYear() - new Date(birthDate).getFullYear()
      : null;
    
    return {
      id: uuidv4(),
      vector: result.embedding,
      payload: {
        patientId: result.patientId,
        summary: result.summary,
        resourceType: 'Patient',
        gender,
        age,
        birthDate,
        conditionCount: result.resourceCounts['Condition'] || 0,
        medicationCount: result.resourceCounts['MedicationRequest'] || 0,
        observationCount: result.resourceCounts['Observation'] || 0,
        encounterCount: result.resourceCounts['Encounter'] || 0
      }
    };
  });
  
  // Batch insert
  await client.upsert('fhir_patients', {
    wait: true,
    points
  });
  
  console.log(`Inserted ${points.length} patient embeddings`);
}

// Search with FHIR-specific filters
async function searchPatients(query: string, filters?: {
  gender?: string;
  minAge?: number;
  maxAge?: number;
  hasConditions?: boolean;
}) {
  const embedder = await pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2');
  const queryEmbedding = await embedder(query, {
    pooling: 'mean',
    normalize: true
  });
  
  const filterConditions: any[] = [];
  
  if (filters?.gender) {
    filterConditions.push({
      key: 'gender',
      match: { value: filters.gender }
    });
  }
  
  if (filters?.minAge) {
    filterConditions.push({
      key: 'age',
      range: { gte: filters.minAge }
    });
  }
  
  if (filters?.maxAge) {
    filterConditions.push({
      key: 'age',
      range: { lte: filters.maxAge }
    });
  }
  
  if (filters?.hasConditions) {
    filterConditions.push({
      key: 'conditionCount',
      range: { gt: 0 }
    });
  }
  
  const results = await client.search('fhir_patients', {
    vector: queryEmbedding.tolist()[0],
    limit: 10,
    filter: filterConditions.length > 0 ? {
      must: filterConditions
    } : undefined
  });
  
  return results;
}

// Example queries
// Find patients with diabetes
const diabetesPatients = await searchPatients(
  'patient with diabetes type 2',
  { minAge: 40 }
);

// Find female patients with cardiovascular conditions
const cardioPatients = await searchPatients(
  'patient with heart disease hypertension',
  { gender: 'female', hasConditions: true }
);
```

---

## Day 5: FHIR-Specific RAG System

**Goal: Build a clinical question-answering system**

### Clinical Query API
```typescript
import Fastify from 'fastify';
import { z } from 'zod';

const app = Fastify({ logger: true });

const ClinicalQuerySchema = z.object({
  query: z.string().min(1),
  filters: z.object({
    gender: z.enum(['male', 'female']).optional(),
    minAge: z.number().min(0).max(120).optional(),
    maxAge: z.number().min(0).max(120).optional(),
    conditionKeywords: z.array(z.string()).optional()
  }).optional(),
  limit: z.number().min(1).max(50).default(5)
});

type ClinicalQuery = z.infer<typeof ClinicalQuerySchema>;

// Clinical question answering endpoint
app.post('/clinical/search', async (request, reply) => {
  const { query, filters, limit } = ClinicalQuerySchema.parse(request.body);
  
  // Search for relevant patients
  const results = await searchPatients(query, filters);
  
  // Format results with clinical context
  const formattedResults = results.map(result => ({
    patientId: result.payload.patientId,
    relevanceScore: result.score,
    summary: result.payload.summary,
    demographics: {
      gender: result.payload.gender,
      age: result.payload.age
    },
    clinicalProfile: {
      conditions: result.payload.conditionCount,
      medications: result.payload.medicationCount,
      observations: result.payload.observationCount
    }
  }));
  
  return {
    query,
    resultsCount: formattedResults.length,
    results: formattedResults.slice(0, limit)
  };
});

// Condition-specific search
app.post('/clinical/condition/:conditionCode', async (request, reply) => {
  const { conditionCode } = request.params as { conditionCode: string };
  
  // Search for patients with specific condition
  const results = await searchPatients(
    `patient with condition code ${conditionCode}`,
    { hasConditions: true }
  );
  
  return {
    condition: conditionCode,
    patientCount: results.length,
    patients: results.map(r => ({
      patientId: r.payload.patientId,
      summary: r.payload.summary
    }))
  };
});

// Cohort discovery
app.post('/clinical/cohort', async (request, reply) => {
  const CohortSchema = z.object({
    description: z.string(),
    criteria: z.object({
      gender: z.string().optional(),
      ageRange: z.tuple([z.number(), z.number()]).optional(),
      mustHaveConditions: z.array(z.string()).optional()
    })
  });
  
  const { description, criteria } = CohortSchema.parse(request.body);
  
  // Find matching patients
  const results = await searchPatients(description, {
    gender: criteria.gender as any,
    minAge: criteria.ageRange?.[0],
    maxAge: criteria.ageRange?.[1],
    hasConditions: (criteria.mustHaveConditions?.length || 0) > 0
  });
  
  return {
    cohortDescription: description,
    eligiblePatients: results.length,
    patients: results.map(r => r.payload.patientId)
  };
});

app.listen({ port: 3000 });
```

### Example Clinical Queries
```typescript
// Query 1: Find patients with diabetes
const diabetesQuery = {
  query: "patients with type 2 diabetes mellitus",
  filters: {
    minAge: 40
  },
  limit: 10
};

// Query 2: Find female patients with hypertension
const hypertensionQuery = {
  query: "female patients with high blood pressure hypertension",
  filters: {
    gender: "female",
    minAge: 50,
    maxAge: 70
  }
};

// Query 3: Cohort for clinical trial
const cohortQuery = {
  description: "patients with chronic kidney disease stage 3 or higher",
  criteria: {
    ageRange: [45, 75],
    mustHaveConditions: ["chronic kidney disease"]
  }
};
```

---

## Day 6: Advanced FHIR Processing

**Goal: Handle complex FHIR scenarios**

### Temporal Embeddings (Patient Timeline)
```typescript
interface TimelinedEmbedding {
  timestamp: Date;
  resourceType: string;
  text: string;
  embedding: number[];
  patientId: string;
}

// Create temporal embeddings for patient history
async function createPatientTimeline(bundle: FHIRBundle): Promise<TimelinedEmbedding[]> {
  const embedder = await pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2');
  const patient = bundle.entry.find(e => e.resource.resourceType === 'Patient')?.resource as any;
  const patientId = patient?.id;
  
  // Extract all resources with dates
  const timedResources = bundle.entry
    .map(e => e.resource)
    .filter((r: any) => 
      r.onsetDateTime || r.effectiveDateTime || r.authoredOn || r.recordedDate
    )
    .map((r: any) => ({
      resource: r,
      timestamp: new Date(
        r.onsetDateTime || r.effectiveDateTime || r.authoredOn || r.recordedDate
      )
    }))
    .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
  
  // Generate embeddings for each timestamped event
  const timeline: TimelinedEmbedding[] = [];
  
  for (const { resource, timestamp } of timedResources) {
    let text = '';
    
    if (resource.resourceType === 'Condition') {
      text = `Diagnosed with ${resource.code.coding[0]?.display}`;
    } else if (resource.resourceType === 'MedicationRequest') {
      text = `Prescribed ${resource.medicationCodeableConcept?.coding[0]?.display}`;
    } else if (resource.resourceType === 'Observation') {
      text = `${resource.code.coding[0]?.display}: ${resource.valueQuantity?.value} ${resource.valueQuantity?.unit}`;
    } else if (resource.resourceType === 'Procedure') {
      text = `Underwent ${resource.code.coding[0]?.display}`;
    }
    
    if (text) {
      const embedding = await embedder(text, {
        pooling: 'mean',
        normalize: true
      });
      
      timeline.push({
        timestamp,
        resourceType: resource.resourceType,
        text,
        embedding: embedding.tolist()[0],
        patientId
      });
    }
  }
  
  return timeline;
}

// Query: "What happened to this patient in the last 6 months?"
async function queryRecentHistory(patientId: string, monthsBack: number) {
  const cutoffDate = new Date();
  cutoffDate.setMonth(cutoffDate.getMonth() - monthsBack);
  
  const results = await client.search('fhir_timeline', {
    filter: {
      must: [
        { key: 'patientId', match: { value: patientId } },
        { key: 'timestamp', range: { gte: cutoffDate.toISOString() } }
      ]
    },
    limit: 100
  });
  
  return results.map(r => ({
    date: r.payload.timestamp,
    event: r.payload.text,
    type: r.payload.resourceType
  })).sort((a, b) => 
    new Date(b.date as string).getTime() - new Date(a.date as string).getTime()
  );
}
```

### FHIR CodeableConcept Embedding
```typescript
// Handle standardized medical codes (SNOMED, LOINC, RxNorm)
interface CodeableConceptEmbedding {
  system: string;  // 'http://snomed.info/sct', 'http://loinc.org', etc.
  code: string;
  display: string;
  embedding: number[];
}

async function embedMedicalCodes(bundles: FHIRBundle[]) {
  const embedder = await pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2');
  
  // Extract all unique codes
  const codeMap = new Map<string, { system: string; code: string; display: string }>();
  
  for (const bundle of bundles) {
    for (const entry of bundle.entry) {
      const resource = entry.resource as any;
      
      // Extract codes from different resource types
      const codeableConcepts: any[] = [];
      
      if (resource.code?.coding) codeableConcepts.push(resource.code);
      if (resource.medicationCodeableConcept?.coding) codeableConcepts.push(resource.medicationCodeableConcept);
      if (resource.valueCodeableConcept?.coding) codeableConcepts.push(resource.valueCodeableConcept);
      
      for (const cc of codeableConcepts) {
        for (const coding of cc.coding || []) {
          const key = `${coding.system}|${coding.code}`;
          if (!codeMap.has(key)) {
            codeMap.set(key, {
              system: coding.system,
              code: coding.code,
              display: coding.display
            });
          }
        }
      }
    }
  }
  
  // Embed all codes
  const codes = Array.from(codeMap.values());
  const texts = codes.map(c => `${c.display} (${c.code})`);
  const embeddings = await embedder(texts, {
    pooling: 'mean',
    normalize: true
  });
  
  return codes.map((code, i) => ({
    ...code,
    embedding: embeddings.tolist()[i]
  }));
}

// Use case: Find similar conditions
async function findSimilarConditions(conditionText: string, limit = 10) {
  const embedder = await pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2');
  const queryEmbedding = await embedder(conditionText, {
    pooling: 'mean',
    normalize: true
  });
  
  const results = await client.search('medical_codes', {
    vector: queryEmbedding.tolist()[0],
    limit,
    filter: {
      must: [
        { key: 'system', match: { value: 'http://snomed.info/sct' } }
      ]
    }
  });
  
  return results.map(r => ({
    code: r.payload.code,
    display: r.payload.display,
    similarity: r.score
  }));
}
```

---

## Day 7: Production FHIR Pipeline

**Goal: Build a complete, production-ready system**

### Full Pipeline Architecture
```typescript
import Bull from 'bull';
import { createLogger } from 'winston';

const logger = createLogger({ /* config */ });

// Job queue for async embedding generation
const embeddingQueue = new Bull('fhir-embeddings', {
  redis: { host: 'localhost', port: 6379 }
});

// Pipeline orchestration
class FHIREmbeddingPipeline {
  private embedder: any;
  private vectorDB: QdrantClient;
  
  async initialize() {
    this.embedder = await pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2');
    this.vectorDB = new QdrantClient({ url: 'http://localhost:6333' });
    await this.setupCollections();
  }
  
  async setupCollections() {
    // Create collections for different granularities
    await this.vectorDB.createCollection('patients', {
      vectors: { size: 384, distance: 'Cosine' }
    });
    
    await this.vectorDB.createCollection('conditions', {
      vectors: { size: 384, distance: 'Cosine' }
    });
    
    await this.vectorDB.createCollection('medications', {
      vectors: { size: 384, distance: 'Cosine' }
    });
  }
  
  async processSyntheaBundle(bundle: FHIRBundle) {
    const startTime = Date.now();
    
    try {
      // Extract and embed patient summary
      const patientSummary = createPatientSummary(bundle);
      const patientEmbedding = await this.embedder(patientSummary, {
        pooling: 'mean',
        normalize: true
      });
      
      // Store patient embedding
      const patient = bundle.entry.find(e => e.resource.resourceType === 'Patient')?.resource as any;
      await this.vectorDB.upsert('patients', {
        points: [{
          id: uuidv4(),
          vector: patientEmbedding.tolist()[0],
          payload: {
            patientId: patient.id,
            summary: patientSummary,
            resourceCounts: this.countResources(bundle)
          }
        }]
      });
      
      // Extract and embed conditions
      const conditions = extractResourcesByType(bundle, 'Condition');
      for (const condition of conditions) {
        const conditionText = conditionToText(condition as any);
        const conditionEmbedding = await this.embedder(conditionText, {
          pooling: 'mean',
          normalize: true
        });
        
        await this.vectorDB.upsert('conditions', {
          points: [{
            id: uuidv4(),
            vector: conditionEmbedding.tolist()[0],
            payload: {
              patientId: patient.id,
              conditionId: (condition as any).id,
              text: conditionText,
              code: (condition as any).code.coding[0]?.code,
              display: (condition as any).code.coding[0]?.display
            }
          }]
        });
      }
      
      const duration = Date.now() - startTime;
      logger.info(`Processed bundle for patient ${patient.id} in ${duration}ms`);
      
    } catch (error) {
      logger.error('Failed to process bundle', { error });
      throw error;
    }
  }
  
  private countResources(bundle: FHIRBundle): Record<string, number> {
    return bundle.entry.reduce((acc, entry) => {
      const type = entry.resource.resourceType;
      acc[type] = (acc[type] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
  }
}

// Queue worker
embeddingQueue.process(async (job) => {
  const { bundlePath } = job.data;
  const bundle = JSON.parse(await readFile(bundlePath, 'utf-8'));
  
  const pipeline = new FHIREmbeddingPipeline();
  await pipeline.initialize();
  await pipeline.processSyntheaBundle(bundle);
  
  return { processed: true };
});

// API endpoint to trigger processing
app.post('/ingest/synthea', async (request, reply) => {
  const { syntheaDir } = request.body as { syntheaDir: string };
  
  const fhirDir = join(syntheaDir, 'output', 'fhir');
  const files = await readdir(fhirDir);
  const jsonFiles = files.filter(f => f.endsWith('.json'));
  
  // Queue all bundles for processing
  const jobs = await Promise.all(
    jsonFiles.map(file =>
      embeddingQueue.add({
        bundlePath: join(fhirDir, file)
      })
    )
  );
  
  return {
    queued: jobs.length,
    jobIds: jobs.map(j => j.id)
  };
});
```

---

## FHIR-Specific Use Cases to Explore

1. **Clinical Trial Matching**
    - Embed trial inclusion/exclusion criteria
    - Search for eligible patients based on conditions, demographics, medications

2. **Similar Patient Discovery**
    - Find patients with similar clinical profiles
    - Useful for treatment planning, outcome prediction

3. **Adverse Event Detection**
    - Embed medication combinations
    - Search for similar patients to identify potential adverse reactions

4. **Care Gap Analysis**
    - Identify patients missing recommended screenings/treatments
    - Based on condition and demographic profiles

5. **Clinical Documentation Search**
    - Embed DiagnosticReport narratives
    - Search across patient records for specific clinical findings

---

## Success Metrics for the Week

- [ ] Successfully loaded and parsed Synthea FHIR bundles
- [ ] Generated embeddings for 100+ patients across multiple strategies
- [ ] Built a vector database with FHIR-aware metadata
- [ ] Created a clinical search API with filtering
- [ ] Implemented at least one advanced use case (temporal, codes, or cohorts)
- [ ] Understand tradeoffs between embedding granularities (patient vs resource level)

---

## Resources

### FHIR-Specific
- **Synthea:** https://github.com/synthetichealth/synthea
- **FHIR Specification:** https://hl7.org/fhir/
- **FHIR Resource Examples:** https://hl7.org/fhir/resourcelist.html
- **HAPI FHIR (Java, but good docs):** https://hapifhir.io/

### Your Existing Knowledge
- You already have experience with FHIR knowledge graphs in Oracle
- You've worked with Synthea data before (1123 bundles → 4,460 examples)
- You understand FHIR resource structures and relationships

### TypeScript/JavaScript Resources
- **@xenova/transformers:** https://huggingface.co/docs/transformers.js
- **Qdrant JS Client:** https://qdrant.tech/documentation/frameworks/javascript/
- **LangChain.js:** https://js.langchain.com/ (has FHIR document loaders in Python, can adapt)

---

## Key Takeaway

Working with Synthea FHIR data gives you realistic healthcare scenarios while learning embeddings. The structured nature of FHIR resources teaches you important lessons about:
- Converting structured data to embeddable text
- Choosing appropriate granularity (patient vs resource)
- Handling temporal data
- Working with standardized medical terminologies
- Building domain-specific search systems

This experience directly translates to real EHR integration work.
