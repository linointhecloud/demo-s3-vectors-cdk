import { S3Event } from 'aws-lambda';
import { S3Client, GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, UpdateCommand, GetCommand } from '@aws-sdk/lib-dynamodb';
import { BedrockRuntimeClient, InvokeModelCommand } from '@aws-sdk/client-bedrock-runtime';
import pdfParse from 'pdf-parse';
import { chunkText, generateId, VectorChunk, DocumentMetadata } from './utils';

const s3Client = new S3Client({});
const dynamoClient = new DynamoDBClient({});
const docClient = DynamoDBDocumentClient.from(dynamoClient);
const bedrockClient = new BedrockRuntimeClient({ region: 'us-east-1' });

const DOCUMENTS_BUCKET = process.env.DOCUMENTS_BUCKET!;
const VECTORS_BUCKET = process.env.VECTORS_BUCKET!;
const DOCUMENTS_TABLE = process.env.DOCUMENTS_TABLE!;

const TITAN_MODEL_ID = 'amazon.titan-embed-text-v1';

export const handler = async (event: S3Event): Promise<void> => {
  for (const record of event.Records) {
    try {
      const bucket = record.s3.bucket.name;
      const key = decodeURIComponent(record.s3.object.key.replace(/\+/g, ' '));
      
      console.log(`Processing document: ${key}`);

      const documentId = extractDocumentId(key);
      if (!documentId) {
        console.error(`Could not extract documentId from key: ${key}`);
        continue;
      }

      await updateDocumentStatus(documentId, 'processing');

      const { contentType, text } = await extractTextFromDocument(bucket, key);
      
      if (!text || text.trim().length === 0) {
        await updateDocumentStatus(documentId, 'failed', 'No text content found');
        continue;
      }

      const chunks = chunkText(text, 500, 50);
      console.log(`Created ${chunks.length} chunks for document ${documentId}`);

      const vectorChunks: VectorChunk[] = [];

      for (let i = 0; i < chunks.length; i++) {
        const chunk = chunks[i];
        const embedding = await generateEmbedding(chunk);
        
        const vectorChunk: VectorChunk = {
          chunkId: generateId(),
          documentId,
          text: chunk,
          embedding,
          metadata: {
            chunkIndex: i,
            startChar: i * 450,
            endChar: i * 450 + chunk.length,
          },
        };

        vectorChunks.push(vectorChunk);
      }

      await saveVectorChunks(documentId, vectorChunks);
      await updateDocumentStatus(documentId, 'completed', undefined, chunks.length);

      console.log(`Successfully processed document ${documentId} with ${chunks.length} chunks`);

    } catch (error) {
      console.error('Error processing document:', error);
      
      const documentId = extractDocumentId(record.s3.object.key);
      if (documentId) {
        await updateDocumentStatus(documentId, 'failed', error instanceof Error ? error.message : 'Unknown error');
      }
    }
  }
};

function extractDocumentId(key: string): string | null {
  const match = key.match(/documents\/([^\/]+)\//);
  return match ? match[1] : null;
}

async function extractTextFromDocument(bucket: string, key: string): Promise<{ contentType: string; text: string }> {
  const getObjectCommand = new GetObjectCommand({
    Bucket: bucket,
    Key: key,
  });

  const response = await s3Client.send(getObjectCommand);
  const contentType = response.ContentType || '';
  
  if (!response.Body) {
    throw new Error('No document body found');
  }

  const buffer = Buffer.from(await response.Body.transformToByteArray());

  let text = '';

  if (contentType === 'application/pdf') {
    const pdfData = await pdfParse(buffer);
    text = pdfData.text;
  } else if (contentType === 'text/plain' || contentType === 'text/markdown') {
    text = buffer.toString('utf-8');
  } else {
    throw new Error(`Unsupported content type: ${contentType}`);
  }

  return { contentType, text };
}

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

async function saveVectorChunks(documentId: string, chunks: VectorChunk[]): Promise<void> {
  const key = `vectors/${documentId}.json`;
  
  const putObjectCommand = new PutObjectCommand({
    Bucket: VECTORS_BUCKET,
    Key: key,
    Body: JSON.stringify({
      documentId,
      chunks,
      createdAt: new Date().toISOString(),
    }),
    ContentType: 'application/json',
  });

  await s3Client.send(putObjectCommand);
}

async function updateDocumentStatus(
  documentId: string,
  status: DocumentMetadata['status'],
  error?: string,
  chunks?: number
): Promise<void> {
  const updateExpression = ['SET #status = :status, updatedAt = :updatedAt'];
  const expressionAttributeNames: Record<string, string> = {
    '#status': 'status',
  };
  const expressionAttributeValues: Record<string, any> = {
    ':status': status,
    ':updatedAt': new Date().toISOString(),
  };

  if (error) {
    updateExpression.push('#error = :error');
    expressionAttributeNames['#error'] = 'error';
    expressionAttributeValues[':error'] = error;
  }

  if (chunks !== undefined) {
    updateExpression.push('chunks = :chunks');
    expressionAttributeValues[':chunks'] = chunks;
  }

  const updateCommand = new UpdateCommand({
    TableName: DOCUMENTS_TABLE,
    Key: { documentId },
    UpdateExpression: updateExpression.join(', '),
    ExpressionAttributeNames: expressionAttributeNames,
    ExpressionAttributeValues: expressionAttributeValues,
  });

  await docClient.send(updateCommand);
}