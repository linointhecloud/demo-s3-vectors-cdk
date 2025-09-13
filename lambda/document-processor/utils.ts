export interface DocumentMetadata {
  documentId: string;
  fileName: string;
  contentType: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  createdAt: string;
  updatedAt?: string;
  chunks?: number;
  error?: string;
}

export interface VectorChunk {
  chunkId: string;
  documentId: string;
  text: string;
  embedding: number[];
  metadata: {
    chunkIndex: number;
    startChar: number;
    endChar: number;
  };
}

export interface QueryResult {
  documentId: string;
  chunkId: string;
  text: string;
  similarity: number;
  metadata: {
    fileName: string;
    chunkIndex: number;
  };
}

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Amz-Date, X-Api-Key',
};

export function createSuccessResponse<T>(data: T, statusCode = 200): any {
  return {
    statusCode,
    headers: corsHeaders,
    body: JSON.stringify({
      success: true,
      data,
    }),
  };
}

export function createErrorResponse(error: string, statusCode = 400): any {
  return {
    statusCode,
    headers: corsHeaders,
    body: JSON.stringify({
      success: false,
      error,
    }),
  };
}

export function chunkText(text: string, chunkSize = 500, overlap = 50): string[] {
  const chunks: string[] = [];
  let start = 0;

  while (start < text.length) {
    let end = start + chunkSize;
    
    if (end < text.length) {
      const nextSpace = text.indexOf(' ', end);
      if (nextSpace !== -1 && nextSpace - start < chunkSize + 100) {
        end = nextSpace;
      }
    } else {
      end = text.length;
    }

    chunks.push(text.slice(start, end).trim());
    start = Math.max(start + chunkSize - overlap, end - overlap);

    if (start >= text.length) break;
  }

  return chunks.filter(chunk => chunk.length > 50);
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length) {
    throw new Error('Vectors must have the same length');
  }

  let dotProduct = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < a.length; i++) {
    dotProduct += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }

  if (normA === 0 || normB === 0) {
    return 0;
  }

  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}

export function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
}