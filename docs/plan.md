# Embedding Generation Pipeline - 1 Week Discovery Path (JavaScript/TypeScript)

## Overview
A practical 1-week discovery path to build real embedding generation experience using JavaScript/TypeScript, from foundations to production-ready patterns.

---

## Day 1-2: Foundations & Simple Implementation

**Goal: Get embeddings working locally**

### Morning - Setup & Basics
- Install core libraries: `@xenova/transformers` (Transformers.js - runs models in Node.js/browser)
- Alternative: Use OpenAI/Cohere APIs with `openai` or `cohere-ai` npm packages
- Run your first embedding generation with a pre-trained model (start with `Xenova/all-MiniLM-L6-v2`)
- Embed 100-1000 text samples (use a simple dataset like Wikipedia snippets or your own documents)
- Implement basic similarity search with cosine similarity (write your own or use `ml-distance`)

### Afternoon - Understand the mechanics
- Experiment with different models via Transformers.js
- Measure embedding dimensions, generation speed, memory usage
- Try different normalization strategies
- Visualize embeddings in 2D using visualization libraries (D3.js, Plotly)
- Compare local models vs API-based embeddings (OpenAI, Cohere)

### Example Code Structure
```typescript
import { pipeline } from '@xenova/transformers';

// Load embedding model
const embedder = await pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2');

// Generate embeddings
const texts = ['sample text 1', 'sample text 2'];
const embeddings = await embedder(texts, { pooling: 'mean', normalize: true });

// Cosine similarity
function cosineSimilarity(a: number[], b: number[]): number {
  const dotProduct = a.reduce((sum, val, i) => sum + val * b[i], 0);
  return dotProduct; // assuming normalized vectors
}
```

---

## Day 3: Scaling & Batching

**Goal: Handle larger datasets efficiently**

### Project: Embed 10K-100K documents
- Implement proper batching logic with async/await patterns
- Use streaming for large file processing (Node.js streams)
- Add progress tracking with libraries like `cli-progress`
- Handle edge cases: empty strings, very long texts, encoding errors
- Implement checkpointing (save progress to JSON/JSONL, resume on failure)
- Profile performance with `console.time()` or `perf_hooks`

### Key Technologies
- **Concurrency:** Use `p-limit` or `p-queue` for controlled parallel processing
- **File I/O:** `fs/promises` for async file operations
- **Streaming:** `readline` for line-by-line processing of large files

### Example Batching Pattern
```typescript
import pLimit from 'p-limit';

const limit = pLimit(10); // Process 10 batches concurrently
const batchSize = 32;

async function embedDocuments(documents: string[]) {
  const batches = chunk(documents, batchSize);
  
  const results = await Promise.all(
    batches.map((batch, i) => 
      limit(async () => {
        console.log(`Processing batch ${i + 1}/${batches.length}`);
        return await embedder(batch, { pooling: 'mean', normalize: true });
      })
    )
  );
  
  return results.flat();
}
```

**Key learning:** Measure throughput (embeddings/second) and identify bottlenecks

---

## Day 4: Vector Storage & Retrieval

**Goal: Make embeddings queryable**

### Morning - In-Memory Vector Search
- Implement simple vector search with arrays
- Try `hnswlib-node` for fast approximate nearest neighbor search
- Build indices and measure query latency
- Compare exact vs approximate search

### Afternoon - Vector Database
- Set up a vector DB with TypeScript SDK:
    - **Qdrant:** `@qdrant/js-client-rest`
    - **Pinecone:** `@pinecone-database/pinecone`
    - **Weaviate:** `weaviate-ts-client`
    - **Chroma:** `chromadb` (has TypeScript support)
- Migrate your embeddings with metadata
- Implement filtered search (search within subsets)
- Try hybrid search (combine dense embeddings with keyword filters)

### Example with Qdrant
```typescript
import { QdrantClient } from '@qdrant/js-client-rest';

const client = new QdrantClient({ url: 'http://localhost:6333' });

// Create collection
await client.createCollection('documents', {
  vectors: { size: 384, distance: 'Cosine' }
});

// Insert embeddings
await client.upsert('documents', {
  points: documents.map((doc, i) => ({
    id: i,
    vector: embeddings[i],
    payload: { text: doc, source: 'wiki' }
  }))
});

// Search
const results = await client.search('documents', {
  vector: queryEmbedding,
  limit: 5
});
```

---

## Day 5: Production Patterns

**Goal: Build a realistic pipeline**

### Project: End-to-end RAG system with Express/Fastify
- Build a REST API with Express or Fastify
- Ingest a real dataset (arxiv papers, documentation, your company's docs)
- Implement chunking strategy with `langchain` or custom logic
- Handle chunk overlap for context preservation
- Add metadata (source, date, author) to results
- Implement caching with Redis

### Tech Stack
- **API Framework:** Express.js or Fastify
- **Text Processing:** `langchain` for document loading and chunking
- **Validation:** Zod for request/response validation
- **Caching:** `ioredis` for Redis integration

### Example API Structure
```typescript
import Fastify from 'fastify';
import { z } from 'zod';

const app = Fastify();

const SearchSchema = z.object({
  query: z.string(),
  limit: z.number().default(5)
});

app.post('/search', async (request, reply) => {
  const { query, limit } = SearchSchema.parse(request.body);
  
  // Generate query embedding
  const queryEmbedding = await embedder(query, { 
    pooling: 'mean', 
    normalize: true 
  });
  
  // Search vector DB
  const results = await vectorDB.search(queryEmbedding, limit);
  
  return { results };
});
```

**Bonus:** Implement incremental updates - add new documents without re-embedding everything

---

## Day 6: Optimization & Monitoring

**Goal: Make it production-ready**

### Focus areas
- Implement proper error handling with custom error classes
- Add monitoring with `prom-client` (Prometheus metrics)
- Structured logging with `pino` or `winston`
- Add request tracing with correlation IDs
- Implement rate limiting with `express-rate-limit`
- Try worker threads for CPU-intensive tasks
- Profile with Node.js built-in profiler or `clinic.js`

### Monitoring Example
```typescript
import { register, Counter, Histogram } from 'prom-client';

const embeddingDuration = new Histogram({
  name: 'embedding_generation_duration_seconds',
  help: 'Duration of embedding generation',
  buckets: [0.1, 0.5, 1, 2, 5]
});

const embeddingErrors = new Counter({
  name: 'embedding_generation_errors_total',
  help: 'Total embedding generation errors'
});

// In your embedding function
async function generateEmbedding(text: string) {
  const end = embeddingDuration.startTimer();
  try {
    const result = await embedder(text);
    return result;
  } catch (error) {
    embeddingErrors.inc();
    throw error;
  } finally {
    end();
  }
}

// Metrics endpoint
app.get('/metrics', async (request, reply) => {
  reply.header('Content-Type', register.contentType);
  return register.metrics();
});
```

**Experiment:** Set up a simple load test with `autocannon` - can you handle 1000 queries/second?

---

## Day 7: Advanced Topics & Real-world Scenarios

**Goal: Explore specialized techniques**

### Pick 2-3 based on interest:

**Background Processing:**
- Use Bull or BullMQ for job queues
- Implement worker processes for async embedding generation
- Add job status tracking and retries

**Edge Deployment:**
- Run Transformers.js in the browser or edge functions (Cloudflare Workers, Vercel Edge)
- Explore model quantization for smaller bundle sizes
- Try WebGPU acceleration

**API Integration:**
- Compare different embedding APIs (OpenAI, Cohere, Voyage AI)
- Implement fallback strategies
- Add response caching

**Evaluation:**
- Implement retrieval metrics (MRR, NDCG, Recall@k)
- Create a test suite with Jest or Vitest
- Build a simple benchmark dashboard

**Real-time Processing:**
- Implement WebSocket-based real-time search
- Use Server-Sent Events for progress updates
- Add subscription-based updates with Redis pub/sub

### Example with Bull Queue
```typescript
import Queue from 'bull';

const embeddingQueue = new Queue('embeddings', {
  redis: { host: 'localhost', port: 6379 }
});

// Producer
app.post('/embed', async (request, reply) => {
  const job = await embeddingQueue.add({
    documents: request.body.documents
  });
  
  return { jobId: job.id };
});

// Worker
embeddingQueue.process(async (job) => {
  const { documents } = job.data;
  const embeddings = await embedDocuments(documents);
  await saveToVectorDB(embeddings);
  return { processed: documents.length };
});

// Status endpoint
app.get('/embed/:jobId', async (request, reply) => {
  const job = await embeddingQueue.getJob(request.params.jobId);
  return {
    status: await job.getState(),
    progress: job.progress()
  };
});
```

---

## Practical Project Ideas

Choose one to implement throughout the week:

1. **Personal knowledge base:** Embed all your notes/documents, build a semantic search interface with Next.js
2. **Code search:** Embed GitHub repos, search by natural language description (use Transformers.js in browser)
3. **Customer support chatbot:** Embed FAQ/documentation, build RAG-powered chat with streaming responses
4. **Research assistant:** Embed academic papers, find similar papers or relevant sections with web UI

---

## TypeScript/JavaScript Specific Resources

### Libraries & Tools
- **@xenova/transformers** - Run transformer models in Node.js and browser
- **langchain** - Document loading, chunking, and RAG patterns
- **hnswlib-node** - Fast approximate nearest neighbor search
- **Zod** - Runtime type validation
- **Fastify/Express** - API frameworks
- **Bull/BullMQ** - Job queues for background processing
- **prom-client** - Prometheus metrics
- **pino/winston** - Structured logging

### Vector Databases with TypeScript SDKs
- Qdrant (`@qdrant/js-client-rest`)
- Pinecone (`@pinecone-database/pinecone`)
- Weaviate (`weaviate-ts-client`)
- Chroma (`chromadb`)

### Testing & Monitoring
- **Jest/Vitest** - Testing frameworks
- **autocannon** - HTTP load testing
- **clinic.js** - Performance profiling
- **0x** - Flamegraph profiling

---

## Success Metrics for the Week

- [ ] Can embed 100K+ documents efficiently with TypeScript
- [ ] Built a working retrieval API with proper types
- [ ] Understand the performance/quality tradeoffs
- [ ] Have a deployable prototype with monitoring
- [ ] Comfortable with async patterns and batching in Node.js

---

## Key Takeaway

The key is to build something real that you'd actually use - the hands-on experience with real data and real problems will teach you more than any tutorial. TypeScript gives you excellent tooling and type safety throughout the pipeline.

---

## Typical Embedding Generation Pipeline Architecture (TypeScript)

### Basic Pipeline Flow

**1. Data Preparation**
```typescript
import { RecursiveCharacterTextSplitter } from 'langchain/text_splitter';
import { readFile } from 'fs/promises';

async function prepareDocuments(filePath: string) {
  const content = await readFile(filePath, 'utf-8');
  
  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize: 512,
    chunkOverlap: 50
  });
  
  const chunks = await splitter.splitText(content);
  return chunks.filter(chunk => chunk.trim().length > 0);
}
```

**2. Preprocessing & Batching**
```typescript
function* batchIterator<T>(items: T[], batchSize: number) {
  for (let i = 0; i < items.length; i += batchSize) {
    yield items.slice(i, i + batchSize);
  }
}

async function processBatches(documents: string[]) {
  const results = [];
  for (const batch of batchIterator(documents, 32)) {
    const embeddings = await embedder(batch, { 
      pooling: 'mean', 
      normalize: true 
    });
    results.push(...embeddings);
  }
  return results;
}
```

**3. Model Inference**
```typescript
import { pipeline } from '@xenova/transformers';

class EmbeddingService {
  private embedder: any;
  
  async initialize() {
    this.embedder = await pipeline(
      'feature-extraction',
      'Xenova/all-MiniLM-L6-v2'
    );
  }
  
  async embed(texts: string | string[]) {
    return await this.embedder(texts, {
      pooling: 'mean',
      normalize: true
    });
  }
}
```

**4. Storage with Type Safety**
```typescript
import { z } from 'zod';

const DocumentSchema = z.object({
  id: z.string(),
  text: z.string(),
  embedding: z.array(z.number()),
  metadata: z.object({
    source: z.string(),
    timestamp: z.date()
  })
});

type Document = z.infer<typeof DocumentSchema>;

async function storeDocuments(docs: Document[]) {
  await vectorDB.upsert(docs);
}
```

### Real-world Considerations

**Batching strategy:**
```typescript
import pLimit from 'p-limit';

const limit = pLimit(5); // Control concurrency

async function embedWithConcurrency(documents: string[]) {
  const batches = chunk(documents, 32);
  
  return Promise.all(
    batches.map(batch => 
      limit(() => embedder(batch, { pooling: 'mean', normalize: true }))
    )
  );
}
```

**Error handling:**
```typescript
class EmbeddingError extends Error {
  constructor(
    message: string,
    public readonly cause?: Error,
    public readonly input?: string
  ) {
    super(message);
    this.name = 'EmbeddingError';
  }
}

async function safeEmbed(text: string) {
  try {
    return await embedder(text);
  } catch (error) {
    throw new EmbeddingError(
      'Failed to generate embedding',
      error as Error,
      text
    );
  }
}
```

### Example Architecture for Scale
```
Raw Data (files/API) 
  → Express/Fastify API 
  → Bull Queue (Redis) 
  → Worker Processes (embedding generation)
  → Vector DB (Qdrant/Pinecone)
  → Search API
```

### Common Patterns

**For text embeddings:**
```typescript
// Using Transformers.js locally
import { pipeline } from '@xenova/transformers';

// Or using OpenAI API
import OpenAI from 'openai';
const openai = new OpenAI();

const embedding = await openai.embeddings.create({
  model: 'text-embedding-3-small',
  input: 'Your text here'
});
```

**For large-scale production:**
- Use worker threads for CPU-intensive operations
- Implement job queues with Bull/BullMQ
- Add Redis caching for frequently accessed embeddings
- Use connection pooling for database operations
- Monitor with Prometheus metrics
- Implement graceful shutdown handling
- 