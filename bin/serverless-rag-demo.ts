#!/usr/bin/env node
import 'source-map-support/register';
import * as cdk from 'aws-cdk-lib';
import { ServerlessRagStack } from '../lib/serverless-rag-stack';

const app = new cdk.App();
new ServerlessRagStack(app, 'ServerlessRagDemo', {
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: process.env.CDK_DEFAULT_REGION,
  },
});