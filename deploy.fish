#!/usr/bin/env fish

# Serverless RAG Demo - One-Click Deployment Script (Fish Shell)
# This script deploys the complete serverless RAG system to AWS

# Exit on any error (Fish shell doesn't support set -e like bash)
# We'll use explicit error checking instead

echo "🚀 Starting Serverless RAG Demo Deployment"
echo "=========================================="

# Function to print colored output
function print_status
    echo -e "\033[0;34m[INFO]\033[0m $argv"
end

function print_success
    echo -e "\033[0;32m[SUCCESS]\033[0m $argv"
end

function print_warning
    echo -e "\033[1;33m[WARNING]\033[0m $argv"
end

function print_error
    echo -e "\033[0;31m[ERROR]\033[0m $argv"
end

# Check prerequisites
print_status "Checking prerequisites..."

# Check Node.js
if not command -q node
    print_error "Node.js is not installed. Please install Node.js 18+ and try again."
    exit 1
end

set NODE_VERSION (node --version | cut -d'v' -f2 | cut -d'.' -f1)
if test $NODE_VERSION -lt 18
    print_error "Node.js version 18+ is required. Current version: "(node --version)
    exit 1
end
print_success "Node.js "(node --version)" ✓"

# Check AWS CLI
if not command -q aws
    print_error "AWS CLI is not installed. Please install AWS CLI and configure credentials."
    exit 1
end
print_success "AWS CLI "(aws --version | cut -d' ' -f1)" ✓"

# Check CDK
if not command -q cdk
    print_warning "CDK not found. Installing CDK globally..."
    npm install -g aws-cdk
end
print_success "CDK "(cdk --version 2>/dev/null; or echo 'installed')" ✓"

# Check AWS credentials
if not aws sts get-caller-identity --profile admin-linointhecloud >/dev/null 2>&1
    print_error "AWS credentials not configured. Please run 'aws configure' first."
    exit 1
end

set AWS_ACCOUNT (aws sts get-caller-identity --profile admin-linointhecloud --query Account --output text)
set AWS_REGION (aws configure get region --profile admin-linointhecloud)
print_success "AWS Account: $AWS_ACCOUNT, Region: $AWS_REGION ✓"

# Install dependencies
print_status "Installing dependencies..."
if not test -d node_modules
    npm install
    print_success "Dependencies installed ✓"
else
    print_success "Dependencies already installed ✓"
end

# Build TypeScript
print_status "Building TypeScript..."
npm run build
print_success "TypeScript compiled ✓"

# Bootstrap CDK (if needed)
print_status "Checking CDK bootstrap..."
if not aws cloudformation describe-stacks --stack-name CDKToolkit --region "$AWS_REGION" --profile admin-linointhecloud >/dev/null 2>&1
    print_warning "CDK not bootstrapped. Bootstrapping..."
    cdk bootstrap --profile admin-linointhecloud
    print_success "CDK bootstrapped ✓"
else
    print_success "CDK already bootstrapped ✓"
end

# Deploy the stack
print_status "Deploying Serverless RAG Demo stack..."
cdk deploy --require-approval never --outputs-file outputs.json --profile admin-linointhecloud

if test $status -eq 0
    print_success "Stack deployed successfully ✓"
else
    print_error "Stack deployment failed"
    exit 1
end

# Extract outputs
set API_ENDPOINT ""
set WEBSITE_URL ""
set DOCUMENTS_BUCKET ""
set VECTORS_BUCKET ""

if test -f outputs.json
    set API_ENDPOINT (cat outputs.json | jq -r '.ServerlessRagDemo.ApiEndpoint // empty')
    set WEBSITE_URL (cat outputs.json | jq -r '.ServerlessRagDemo.WebsiteURL // empty')
    set DOCUMENTS_BUCKET (cat outputs.json | jq -r '.ServerlessRagDemo.DocumentsBucketName // empty')
    set VECTORS_BUCKET (cat outputs.json | jq -r '.ServerlessRagDemo.VectorsBucketName // empty')
end

# Upload website assets
if test -n "$WEBSITE_URL" -a -d web
    print_status "Uploading website assets..."
    
    # Extract bucket name from website URL
    set WEB_BUCKET (echo "$WEBSITE_URL" | sed 's/https:\/\///' | cut -d'.' -f1)
    
    # Upload web files
    aws s3 sync web/ s3://$WEB_BUCKET/ --delete --profile admin-linointhecloud
    print_success "Website assets uploaded ✓"
end

# Display deployment information
echo ""
echo "🎉 Deployment Complete!"
echo "======================"
echo ""

if test -n "$API_ENDPOINT"
    echo -e "\033[0;32mAPI Endpoint:\033[0m $API_ENDPOINT"
end

if test -n "$WEBSITE_URL"
    echo -e "\033[0;32mWebsite URL:\033[0m $WEBSITE_URL"
end

if test -n "$DOCUMENTS_BUCKET"
    echo -e "\033[0;32mDocuments Bucket:\033[0m $DOCUMENTS_BUCKET"
end

if test -n "$VECTORS_BUCKET"
    echo -e "\033[0;32mVectors Bucket:\033[0m $VECTORS_BUCKET"
end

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
if test -n "$API_ENDPOINT"
    echo "🧪 Testing API endpoints..."
    
    # Test upload endpoint
    if curl -s -X POST "$API_ENDPOINT/upload" \
        -H "Content-Type: application/json" \
        -d '{"fileName": "test.txt", "contentType": "text/plain"}' >/dev/null
        print_success "Upload endpoint working ✓"
    else
        print_warning "Upload endpoint test failed (might be normal if Bedrock access not enabled)"
    end
end

echo ""
print_success "🚀 Your Serverless RAG Demo is ready!"

# Clean up
rm -f outputs.json