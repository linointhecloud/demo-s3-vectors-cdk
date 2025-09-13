import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { S3Client, GetObjectCommand } from '@aws-sdk/client-s3';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, ScanCommand } from '@aws-sdk/lib-dynamodb';
import { BedrockRuntimeClient, InvokeModelCommand } from '@aws-sdk/client-bedrock-runtime';
import { createSuccessResponse, createErrorResponse, cosineSimilarity, VectorChunk, QueryResult } from './utils';

const s3Client = new S3Client({});
const dynamoClient = new DynamoDBClient({});
const docClient = DynamoDBDocumentClient.from(dynamoClient);
const bedrockClient = new BedrockRuntimeClient({ region: 'us-east-1' });

const VECTORS_BUCKET = process.env.VECTORS_BUCKET!;
const DOCUMENTS_TABLE = process.env.DOCUMENTS_TABLE!;

const TITAN_MODEL_ID = 'amazon.titan-embed-text-v1';
const CLAUDE_MODEL_ID = 'anthropic.claude-3-haiku-20240307-v1:0';

interface QueryRequest {
  query: string;
  maxResults?: number;
  threshold?: number;
}

interface RAGResponse {
  query: string;
  response: string;
  sources: QueryResult[];
  processingTimeMs: number;
}

export const handler = async (event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> => {
  const startTime = Date.now();

  try {
    if (event.httpMethod === 'OPTIONS') {
      return createSuccessResponse({}, 200);
    }

    if (!event.body) {
      return createErrorResponse('Request body is required');
    }

    const { query, maxResults = 5, threshold = 0.7 }: QueryRequest = JSON.parse(event.body);

    if (!query || query.trim().length === 0) {
      return createErrorResponse('Query is required');
    }

    console.log(`Processing query: ${query}`);

    const queryEmbedding = await generateEmbedding(query);

    const relevantChunks = await findRelevantChunks(queryEmbedding, maxResults, threshold);

    if (relevantChunks.length === 0) {
      return createSuccessResponse({
        query,
        response: "I couldn't find any relevant information to answer your question. Please try rephrasing your query or upload more relevant documents.",
        sources: [],
        processingTimeMs: Date.now() - startTime,
      });
    }

    const context = relevantChunks.map(chunk => chunk.text).join('\n\n');
    const ragResponse = await generateRAGResponse(query, context);

    const response: RAGResponse = {
      query,
      response: ragResponse,
      sources: relevantChunks,
      processingTimeMs: Date.now() - startTime,
    };

    return createSuccessResponse(response);

  } catch (error) {
    console.error('Query processor error:', error);
    return createErrorResponse('Internal server error', 500);
  }
};

async function generateEmbedding(text: string): Promise<number[]> {
  const command = new InvokeModelCommand({
    modelId: TITAN_MODEL_ID,
    contentType: 'application/json',
    accept: 'application/json',
    body: JSON.stringify({
      inputText: text,
    }),
  });

  const response = await bedrockClient.send(command);
  const responseBody = JSON.parse(new TextDecoder().decode(response.body));
  
  return responseBody.embedding;
}

async function findRelevantChunks(
  queryEmbedding: number[],
  maxResults: number,
  threshold: number
): Promise<QueryResult[]> {
  const documents = await getCompletedDocuments();
  const allResults: QueryResult[] = [];

  for (const doc of documents) {
    try {
      const vectorChunks = await getVectorChunks(doc.documentId);
      
      for (const chunk of vectorChunks) {
        const similarity = cosineSimilarity(queryEmbedding, chunk.embedding);
        
        if (similarity >= threshold) {
          allResults.push({
            documentId: chunk.documentId,
            chunkId: chunk.chunkId,
            text: chunk.text,
            similarity,
            metadata: {
              fileName: doc.fileName,
              chunkIndex: chunk.metadata.chunkIndex,
            },
          });
        }
      }
    } catch (error) {
      console.error(`Error processing document ${doc.documentId}:`, error);
    }
  }

  return allResults
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, maxResults);
}

async function getCompletedDocuments(): Promise<{ documentId: string; fileName: string }[]> {
  const scanCommand = new ScanCommand({
    TableName: DOCUMENTS_TABLE,
    FilterExpression: '#status = :status',
    ExpressionAttributeNames: {
      '#status': 'status',
    },
    ExpressionAttributeValues: {
      ':status': 'completed',
    },
    ProjectionExpression: 'documentId, fileName',
  });

  const response = await docClient.send(scanCommand);
  return response.Items as { documentId: string; fileName: string }[];
}

async function getVectorChunks(documentId: string): Promise<VectorChunk[]> {
  const key = `vectors/${documentId}.json`;
  
  const getObjectCommand = new GetObjectCommand({
    Bucket: VECTORS_BUCKET,
    Key: key,
  });

  const response = await s3Client.send(getObjectCommand);
  
  if (!response.Body) {
    throw new Error(`No vector data found for document ${documentId}`);
  }

  const data = JSON.parse(await response.Body.transformToString());
  return data.chunks;
}

async function generateRAGResponse(query: string, context: string): Promise<string> {
  const prompt = `Human: You are a helpful AI assistant. Based on the provided context, please answer the following question. If the context doesn't contain enough information to answer the question, say so clearly.

Context:
${context}

Question: ${query}

Please provide a clear and helpful answer based on the context provided.`;

  const command = new InvokeModelCommand({
    modelId: CLAUDE_MODEL_ID,
    contentType: 'application/json',
    accept: 'application/json',
    body: JSON.stringify({
      anthropic_version: "bedrock-2023-05-31",
      max_tokens: 1000,
      messages: [
        {
          role: "user",
          content: prompt
        }
      ]
    }),
  });

  const response = await bedrockClient.send(command);
  const responseBody = JSON.parse(new TextDecoder().decode(response.body));
  
  return responseBody.content[0].text;
}