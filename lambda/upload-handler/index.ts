import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, PutCommand } from '@aws-sdk/lib-dynamodb';
import { createSuccessResponse, createErrorResponse, generateId, DocumentMetadata } from './utils';

const s3Client = new S3Client({});
const dynamoClient = new DynamoDBClient({});
const docClient = DynamoDBDocumentClient.from(dynamoClient);

const DOCUMENTS_BUCKET = process.env.DOCUMENTS_BUCKET!;
const DOCUMENTS_TABLE = process.env.DOCUMENTS_TABLE!;

interface UploadRequest {
  fileName: string;
  contentType: string;
}

export const handler = async (event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> => {
  try {
    if (event.httpMethod === 'OPTIONS') {
      return createSuccessResponse({}, 200);
    }

    if (!event.body) {
      return createErrorResponse('Request body is required');
    }

    const { fileName, contentType }: UploadRequest = JSON.parse(event.body);

    if (!fileName || !contentType) {
      return createErrorResponse('fileName and contentType are required');
    }

    const allowedTypes = ['application/pdf', 'text/plain', 'text/markdown'];
    if (!allowedTypes.includes(contentType)) {
      return createErrorResponse(`Unsupported file type: ${contentType}. Allowed types: ${allowedTypes.join(', ')}`);
    }

    const documentId = generateId();
    const key = `documents/${documentId}/${fileName}`;

    const putObjectCommand = new PutObjectCommand({
      Bucket: DOCUMENTS_BUCKET,
      Key: key,
      ContentType: contentType,
    });

    const uploadUrl = await getSignedUrl(s3Client, putObjectCommand, {
      expiresIn: 3600,
    });

    const documentMetadata: DocumentMetadata = {
      documentId,
      fileName,
      contentType,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };

    await docClient.send(new PutCommand({
      TableName: DOCUMENTS_TABLE,
      Item: documentMetadata,
    }));

    return createSuccessResponse({
      documentId,
      uploadUrl,
      message: 'Upload URL generated successfully',
    });

  } catch (error) {
    console.error('Upload handler error:', error);
    return createErrorResponse('Internal server error', 500);
  }
};