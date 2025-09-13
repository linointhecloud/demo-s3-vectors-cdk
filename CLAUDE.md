# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a serverless RAG (Retrieval-Augmented Generation) demo built on AWS using CDK. The system allows users to upload documents (PDF, TXT, MD), automatically processes them into embeddings using Amazon Bedrock Titan, and enables intelligent querying with context using Claude 3.

## Architecture

The system follows a serverless event-driven architecture with these key components:

- **Upload Handler Lambda**: Generates pre-signed URLs for secure S3 uploads
- **Document Processor Lambda**: Triggered by S3 events, extracts text and generates embeddings
- **Query Processor Lambda**: Handles search queries using vector similarity and RAG
- **Storage**: S3 buckets for documents and vectors, DynamoDB for metadata
- **AI/ML**: Amazon Bedrock (Titan embeddings + Claude 3 generation)
- **Frontend**: Static HTML/CSS/JS hosted on S3 with CloudFront

## Development Commands

Based on the README, this project uses:

```bash
# Install dependencies
npm install

# Build Lambda functions
npm run build-lambdas

# Watch mode for development
npm run watch

# Run tests
npm test

# Integration tests
npm run test:integration

# Load testing
npm run test:load

# End-to-end tests
npm run test:e2e

# Deploy to AWS
npm run deploy

# One-click deployment script
./deploy.sh
```

## Key Configuration

- **Chunking Strategy**: 500 characters per chunk with 50 character overlap
- **AI Models**: 
  - Embeddings: `amazon.titan-embed-text-v1` (1536 dimensions)
  - Generation: `anthropic.claude-3-haiku-20240307-v1:0`
- **Lambda Timeouts**: Upload (30s), Document Processor (10min), Query Processor (3min)
- **Supported File Types**: PDF, TXT, MD

## Project Structure

```
serverless-rag-demo/
├── bin/                     # CDK app entry point
├── lib/                     # Infrastructure code
│   └── serverless-rag-stack.ts
├── lambda/                  # Function code
│   ├── upload-handler/
│   ├── document-processor/
│   └── query-processor/
├── web/                     # Frontend assets
└── sample-docs/             # Demo documents
```

## Important Notes

- Before deployment, Bedrock model access must be manually enabled in AWS Console
- The system is designed for demonstration purposes with basic security (no authentication)
- Cost optimization features include S3 Intelligent Tiering and Lambda right-sizing
- Vector search uses cosine similarity with configurable threshold (default 0.7)