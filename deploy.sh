#!/bin/bash

# Serverless RAG Demo - One-Click Deployment Script
# This script deploys the complete serverless RAG system to AWS

set -e  # Exit on any error

echo "🚀 Starting Serverless RAG Demo Deployment"
echo "=========================================="

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check prerequisites
print_status "Checking prerequisites..."

# Check Node.js
if ! command -v node &> /dev/null; then
    print_error "Node.js is not installed. Please install Node.js 18+ and try again."
    exit 1
fi

NODE_VERSION=$(node --version | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 18 ]; then
    print_error "Node.js version 18+ is required. Current version: $(node --version)"
    exit 1
fi
print_success "Node.js $(node --version) ✓"

# Check AWS CLI
if ! command -v aws &> /dev/null; then
    print_error "AWS CLI is not installed. Please install AWS CLI and configure credentials."
    exit 1
fi
print_success "AWS CLI $(aws --version | cut -d' ' -f1) ✓"

# Check CDK
if ! command -v cdk &> /dev/null; then
    print_warning "CDK not found. Installing CDK globally..."
    npm install -g aws-cdk
fi
print_success "CDK $(cdk --version 2>/dev/null || echo 'installed') ✓"

# Check AWS credentials
if ! aws sts get-caller-identity &> /dev/null; then
    print_error "AWS credentials not configured. Please run 'aws configure' first."
    exit 1
fi

AWS_ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
AWS_REGION=$(aws configure get region)
print_success "AWS Account: $AWS_ACCOUNT, Region: $AWS_REGION ✓"

# Install dependencies
print_status "Installing dependencies..."
if [ ! -d "node_modules" ]; then
    npm install
    print_success "Dependencies installed ✓"
else
    print_success "Dependencies already installed ✓"
fi

# Build TypeScript
print_status "Building TypeScript..."
npm run build
print_success "TypeScript compiled ✓"

# Bootstrap CDK (if needed)
print_status "Checking CDK bootstrap..."
if ! aws cloudformation describe-stacks --stack-name CDKToolkit --region "$AWS_REGION" &> /dev/null; then
    print_warning "CDK not bootstrapped. Bootstrapping..."
    cdk bootstrap
    print_success "CDK bootstrapped ✓"
else
    print_success "CDK already bootstrapped ✓"
fi

# Deploy the stack
print_status "Deploying Serverless RAG Demo stack..."
cdk deploy --require-approval never --outputs-file outputs.json

if [ $? -eq 0 ]; then
    print_success "Stack deployed successfully ✓"
else
    print_error "Stack deployment failed"
    exit 1
fi

# Extract outputs
if [ -f "outputs.json" ]; then
    API_ENDPOINT=$(cat outputs.json | jq -r '.ServerlessRagDemo.ApiEndpoint // empty')
    WEBSITE_URL=$(cat outputs.json | jq -r '.ServerlessRagDemo.WebsiteURL // empty')
    DOCUMENTS_BUCKET=$(cat outputs.json | jq -r '.ServerlessRagDemo.DocumentsBucketName // empty')
    VECTORS_BUCKET=$(cat outputs.json | jq -r '.ServerlessRagDemo.VectorsBucketName // empty')
fi

# Upload website assets
if [ -n "$WEBSITE_URL" ] && [ -d "web" ]; then
    print_status "Uploading website assets..."
    
    # Extract bucket name from website URL
    WEB_BUCKET=$(echo "$WEBSITE_URL" | sed 's/https:\/\///' | cut -d'.' -f1)
    
    # Upload web files
    aws s3 sync web/ s3://${WEB_BUCKET}/ --delete
    print_success "Website assets uploaded ✓"
fi

# Display deployment information
echo ""
echo "🎉 Deployment Complete!"
echo "======================"
echo ""

if [ -n "$API_ENDPOINT" ]; then
    echo -e "${GREEN}API Endpoint:${NC} $API_ENDPOINT"
fi

if [ -n "$WEBSITE_URL" ]; then
    echo -e "${GREEN}Website URL:${NC} $WEBSITE_URL"
fi

if [ -n "$DOCUMENTS_BUCKET" ]; then
    echo -e "${GREEN}Documents Bucket:${NC} $DOCUMENTS_BUCKET"
fi

if [ -n "$VECTORS_BUCKET" ]; then
    echo -e "${GREEN}Vectors Bucket:${NC} $VECTORS_BUCKET"
fi

echo ""
echo "📋 Next Steps:"
echo "=============="
echo "1. 🔐 Enable Bedrock model access in AWS Console:"
echo "   - Go to Amazon Bedrock → Model access"
echo "   - Enable: amazon.titan-embed-text-v1"
echo "   - Enable: anthropic.claude-3-haiku-20240307-v1:0"
echo ""
echo "2. 🌐 Visit your website and configure the API endpoint"
echo ""
echo "3. 📄 Upload some documents and start asking questions!"
echo ""

# Test endpoints (optional)
if [ -n "$API_ENDPOINT" ]; then
    echo "🧪 Testing API endpoints..."
    
    # Test upload endpoint
    if curl -s -X POST "$API_ENDPOINT/upload" \
        -H "Content-Type: application/json" \
        -d '{"fileName": "test.txt", "contentType": "text/plain"}' > /dev/null; then
        print_success "Upload endpoint working ✓"
    else
        print_warning "Upload endpoint test failed (might be normal if Bedrock access not enabled)"
    fi
fi

echo ""
print_success "🚀 Your Serverless RAG Demo is ready!"

# Clean up
rm -f outputs.json