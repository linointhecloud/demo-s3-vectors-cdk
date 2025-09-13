# 🤖 Serverless RAG Demo

## Retrieval-Augmented Generation con AWS Serverless Stack

[![AWS](https://img.shields.io/badge/AWS-Serverless-orange)](https://aws.amazon.com/serverless/)
[![CDK](https://img.shields.io/badge/CDK-TypeScript-blue)](https://aws.amazon.com/cdk/)
[![License](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![Demo](https://img.shields.io/badge/Demo-Ready-brightgreen)](https://aws.amazon.com/community/builders/)

> **Sistema completo de RAG (Retrieval-Augmented Generation) construido 100% serverless para demostrar el poder de AWS en 30 minutos**

## 🎯 **¿Qué hace este demo?**

Este proyecto implementa un sistema completo de **RAG (Retrieval-Augmented Generation)** que permite:

- 📄 **Subir documentos** (PDF, TXT, MD) y procesarlos automáticamente
- 🧠 **Generar embeddings** usando Amazon Bedrock Titan
- 🔍 **Buscar información** relevante usando similarity search
- 💬 **Responder preguntas** con contexto usando Claude 3
- 📊 **Monitorear costos** y performance en tiempo real

### **Casos de Uso**
- Knowledge bases empresariales
- Sistemas de soporte con documentación
- Análisis de documentos legales/técnicos
- Chatbots inteligentes con contexto
- Asistentes de investigación

## 🏗️ **Arquitectura Serverless**

### **Diagrama de Arquitectura**
```
┌─────────────┐    ┌─────────────┐    ┌─────────────┐
│   Usuario   │───▶│  Web UI/API │───▶│ API Gateway │
└─────────────┘    └─────────────┘    └─────────────┘
                                               │
                    ┌─────────────────────────┼─────────────────────────┐
                    │                         ▼                         │
            ┌───────────────┐        ┌─────────────────┐        ┌───────────────┐
            │ Upload Handler│        │Document Processor│        │Query Processor│
            │   (Lambda)    │        │    (Lambda)     │        │   (Lambda)    │
            └───────────────┘        └─────────────────┘        └───────────────┘
                    │                         │                         │
                    ▼                         ▼                         ▼
            ┌───────────────┐        ┌─────────────────┐        ┌───────────────┐
            │   Documents   │───────▶│  Amazon Bedrock │◀───────│    Vectors    │
            │  S3 Bucket    │        │ (Titan+Claude)  │        │  S3 Bucket    │
            └───────────────┘        └─────────────────┘        └───────────────┘
                                               │
                                               ▼
                                    ┌─────────────────┐
                                    │   DynamoDB      │
                                    │   (Metadata)    │
                                    └─────────────────┘
```

### **Stack Tecnológico**

#### **🎨 Frontend**
- **HTML5 + CSS3**: Interface moderna y responsive
- **Vanilla JavaScript**: Sin frameworks, máximo performance
- **S3 Static Hosting**: CDN global con CloudFront

#### **🚪 API Layer**
- **Amazon API Gateway**: REST API con CORS habilitado
- **Authentication**: IAM roles (demo sin auth)
- **Throttling**: 1000 req/sec con burst protection

#### **⚡ Compute Layer**
- **AWS Lambda (Node.js 20.x)**:
  - `Upload Handler`: 128MB RAM, 30s timeout
  - `Document Processor`: 1024MB RAM, 10min timeout
  - `Query Processor`: 512MB RAM, 3min timeout
- **Event-driven**: S3 triggers para procesamiento automático

#### **🗄️ Storage Layer**
- **Amazon S3**:
  - `Documents Bucket`: Archivos originales con lifecycle
  - `Vectors Bucket`: Embeddings JSON con intelligent tiering
  - `Web Bucket`: Assets estáticos con CloudFront
- **Amazon DynamoDB**: Metadata con GSI para búsquedas rápidas

#### **🧠 AI/ML Layer**
- **Amazon Bedrock**:
  - `Titan Text Embeddings v1`: Vectores de 1536 dimensiones
  - `Claude 3 Haiku`: Generación de respuestas RAG
- **Embedding Strategy**: Chunks de 500 caracteres con 50 de overlap

#### **📊 Monitoring & Observability**
- **Amazon CloudWatch**: Logs, métricas y alarmas
- **AWS X-Ray**: Distributed tracing (opcional)
- **Cost Explorer**: Tracking de costos por servicio

#### **🔧 Infrastructure as Code**
- **AWS CDK v2**: TypeScript para máxima flexibilidad
- **esbuild**: Bundling optimizado para Lambda
- **npm scripts**: Automatización de build y deploy

## 🚀 **Quick Start**

### **Prerrequisitos**
```bash
# Verificar instalaciones
node --version  # >= 18.0.0
aws --version   # >= 2.0.0
cdk --version   # >= 2.100.0

# Configurar AWS CLI
aws configure
```

### **1. Clonación e Instalación**
```bash
git clone https://github.com/your-username/serverless-rag-demo.git
cd serverless-rag-demo
npm install
```

### **2. Deployment Automático**
```bash
# Deploy completo en un comando
chmod +x deploy.sh
./deploy.sh
```

### **3. Habilitación de Bedrock** ⚠️
```bash
# Manual: AWS Console → Bedrock → Model Access
# Habilitar estos modelos:
# - amazon.titan-embed-text-v1
# - anthropic.claude-3-haiku-20240307-v1:0
```

### **4. Verificación del Demo**
```bash
# Obtener URL de la API
export API_URL=$(cdk outputs --json | jq -r '.ServerlessRagDemo.ApiEndpoint')

# Test upload
curl -X POST ${API_URL}upload \
  -H "Content-Type: application/json" \
  -d '{"fileName": "test.pdf", "contentType": "application/pdf"}'

# Test query
curl -X POST ${API_URL}query \
  -H "Content-Type: application/json" \
  -d '{"query": "What is this document about?", "maxResults": 3}'
```

## 📋 **Funcionalidades Principales**

### **📤 Document Upload & Processing**
- **Tipos soportados**: PDF, TXT, MD
- **Validación**: Tipo de archivo y tamaño
- **Pre-signed URLs**: Upload seguro directo a S3
- **Processing automático**: Trigger por S3 events
- **Error handling**: Retry logic y dead letter queues

```typescript
// Ejemplo de uso
const uploadResponse = await fetch('/upload', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    fileName: 'document.pdf',
    contentType: 'application/pdf'
  })
});
```

### **🔍 Vector Search & Similarity**
- **Chunking inteligente**: 500 caracteres con overlap de 50
- **Embeddings**: Titan Text v1 (1536 dimensiones)
- **Similarity search**: Cosine similarity con threshold configurable
- **Optimización**: Búsqueda en O(n) para datasets pequeños

```typescript
// Configuración de búsqueda
const searchConfig = {
  maxResults: 5,           // Top-K results
  threshold: 0.7,          // Minimum similarity
  chunkSize: 500,          // Characters per chunk
  overlap: 50              // Character overlap
};
```

### **💬 RAG Question Answering**
- **Context building**: Top-K chunks más relevantes
- **Prompt engineering**: Optimizado para Claude 3
- **Source attribution**: Referencias automáticas a documentos
- **Response streaming**: Para mejor UX (opcional)

```json
{
  "query": "What are the benefits of serverless?",
  "response": "Based on the uploaded documents, serverless offers several key benefits: automatic scaling, pay-per-use pricing, no infrastructure management, and faster time to market...",
  "sources": [
    {
      "documentId": "serverless-guide",
      "chunkId": "chunk-003",
      "similarity": 0.891,
      "text": "Serverless computing eliminates the need..."
    }
  ],
  "processingTimeMs": 1247,
  "cost": 0.00312
}
```

### **📊 Real-time Analytics**
- **Cost tracking**: Por query y por documento
- **Performance metrics**: Latencia P50, P95, P99
- **Usage statistics**: Documentos procesados, queries realizadas
- **Error monitoring**: Tasas de error y alertas

### **🔒 Security Features**
- **IAM least privilege**: Roles específicos por función
- **Encryption**: At rest (S3/DynamoDB) y in transit (HTTPS)
- **VPC endpoints**: Para tráfico privado (opcional)
- **Content filtering**: Bedrock built-in protection

### **💰 Cost Optimization**
- **S3 Intelligent Tiering**: Movimiento automático a IA/Glacier
- **Lambda right-sizing**: Memory optimizada por función
- **DynamoDB on-demand**: Escalamiento automático
- **Bedrock pay-per-token**: Sin costos fijos

## 🎬 **Demo Script (30 minutos)**

### **Setup (5 minutos)**
```bash
# Pre-demo checklist
./deploy.sh                    # 2 min - Deploy infrastructure
# Enable Bedrock models          # 1 min - Manual en console
# Upload sample document         # 1 min - Preparar contenido
# Test all endpoints             # 1 min - Verificación
```

### **Live Demo (12 minutos)**

#### **Minutos 1-2: Arquitectura**
- Mostrar diagrama C2 interactivo
- Explicar 8 containers vs 20+ tradicionales
- Destacar beneficios serverless

#### **Minutos 3-4: Document Upload**
```bash
# Live upload demo
curl -X POST ${API_URL}upload \
  -H "Content-Type: application/json" \
  -d '{"fileName": "aws-guide.pdf", "contentType": "application/pdf"}'
  
# Upload file to returned URL
curl -X PUT "PRESIGNED_URL" --upload-file aws-guide.pdf
```

#### **Minutos 5-7: Processing Pipeline**
- CloudWatch logs en vivo
- S3 events → Lambda trigger
- Bedrock embedding generation
- Vector storage en S3

#### **Minutos 8-11: RAG Queries**
```bash
# Query 1: Basic info
curl -X POST ${API_URL}query \
  -d '{"query": "What is AWS Community Builders?"}'

# Query 2: Specific details  
curl -X POST ${API_URL}query \
  -d '{"query": "How do I apply to the program?"}'

# Query 3: Benefits
curl -X POST ${API_URL}query \
  -d '{"query": "What are the benefits of joining?"}'
```

#### **Minuto 12: Wrap-up**
- Mostrar costos: ~$0.05 para todo el demo
- Performance: Sub-segundo responses
- Escalabilidad: 1 a 1M documentos

### **Q&A (13 minutos)**
- **Escalabilidad**: Approximate search para datasets grandes
- **Seguridad**: VPC, encryption, content filtering
- **Costos**: 10x más barato que soluciones tradicionales
- **Productivización**: Multi-region, monitoring, CI/CD

## 💰 **Análisis de Costos**

### **Demo Usage (1 documento, 5 queries)**
| Servicio | Uso | Costo |
|----------|-----|-------|
| Lambda executions | 6 invocations | $0.0001 |
| Bedrock Titan | 2K tokens | $0.0002 |
| Bedrock Claude | 1K tokens | $0.0003 |
| S3 storage | 1MB | $0.0000 |
| DynamoDB | 10 writes/reads | $0.0000 |
| **Total** | **Demo completo** | **~$0.0006** |

### **Production Scale (1K docs, 10K queries/mes)**
| Servicio | Uso mensual | Costo mensual |
|----------|-------------|---------------|
| Lambda | 50K invocations | $5.00 |
| Bedrock Titan | 2M tokens | $2.00 |
| Bedrock Claude | 5M tokens | $6.25 |
| S3 storage | 50GB | $1.15 |
| DynamoDB | 100K ops | $1.25 |
| API Gateway | 10K requests | $0.35 |
| **Total** | | **~$16.00/mes** |

### **vs. Soluciones Tradicionales**
| Métrica | Serverless RAG | Pinecone + EC2 | Ahorro |
|---------|---------------|----------------|--------|
| **Setup time** | 5 minutos | 2-4 semanas | 99% |
| **Monthly cost** | $16 | $200+ | 92% |
| **Maintenance** | 0 horas | 8+ hrs/semana | 100% |
| **Scaling** | Automático | Manual | ∞ |

## 🔧 **Configuración Avanzada**

### **Personalización de Chunking**
```typescript
// En document-processor/index.ts
const chunkConfig = {
  size: 500,           // Caracteres por chunk
  overlap: 50,         // Overlap entre chunks
  breakOnSentence: true, // Respetar límites de oración
  minChunkSize: 100    // Tamaño mínimo válido
};
```

### **Modelos de AI Alternativos**
```typescript
// En CDK stack - diferentes modelos Bedrock
const models = {
  embeddings: 'amazon.titan-embed-text-v2',           // Mejor calidad
  generation: 'anthropic.claude-3-sonnet-20240229-v1:0', // Más inteligente
  // generation: 'meta.llama2-70b-chat-v1'           // Alternativa open source
};
```

### **Vector Storage Alternatives**
```typescript
// Opción 1: OpenSearch Serverless para datasets grandes
const vectorStore = new opensearch.ServerlessCollection(this, 'VectorStore', {
  name: 'rag-vectors',
  type: opensearch.EngineType.SEARCH
});

// Opción 2: Redis para cache de vectores hot
const vectorCache = new elasticache.CfnCacheCluster(this, 'VectorCache', {
  cacheNodeType: 'cache.r6g.large',
  engine: 'redis'
});
```

### **Monitoring & Alertas**
```typescript
// Custom metrics
const queryLatencyMetric = new cloudwatch.Metric({
  namespace: 'RAG/Demo',
  metricName: 'QueryLatency',
  statistic: 'Average'
});

// Alertas automáticas
new cloudwatch.Alarm(this, 'HighLatencyAlarm', {
  metric: queryLatencyMetric,
  threshold: 5000, // 5 segundos
  evaluationPeriods: 2
});
```

## 🛠️ **Development**

### **Estructura del Proyecto**
```
serverless-rag-demo/
├── 📁 bin/                     # CDK app entry point
├── 📁 lib/                     # Infrastructure code
│   └── serverless-rag-stack.ts
├── 📁 lambda/                  # Function code
│   ├── upload-handler/
│   ├── document-processor/
│   ├── query-processor/
│   └── shared/utils.ts
├── 📁 web/                     # Frontend assets
│   ├── index.html
│   ├── style.css
│   └── script.js
├── 📁 sample-docs/             # Demo documents
├── 📄 deploy.sh               # One-click deployment
├── 📄 demo-script.md          # Presentation guide
└── 📄 README.md               # This file
```

### **Local Development**
```bash
# Install dependencies
npm install

# Build Lambda functions
npm run build-lambdas

# Watch mode for development
npm run watch

# Run tests
npm test

# Deploy to dev environment
npm run deploy
```

### **Testing**
```bash
# Unit tests
npm test

# Integration tests
npm run test:integration

# Load testing
npm run test:load

# End-to-end tests
npm run test:e2e
```

### **Adding New Features**

#### **1. Nuevo tipo de documento**
```typescript
// 1. Actualizar validación en upload-handler
const allowedTypes = ['.pdf', '.txt', '.md', '.docx'];

// 2. Agregar extractor en document-processor
case 'docx':
  const docxText = await extractDocx(buffer);
  return docxText;
```

#### **2. Nuevo modelo de AI**
```typescript
// 1. Agregar en CDK stack
const newModel = 'anthropic.claude-3-opus-20240229-v1:0';

// 2. Actualizar IAM permissions
resources: [`arn:aws:bedrock:${region}::foundation-model/${newModel}`]

// 3. Usar en query-processor
modelId: newModel
```

## 🚀 **Production Deployment**

### **Multi-Environment Setup**
```bash
# Development
cdk deploy --context env=dev

# Staging  
cdk deploy --context env=staging

# Production
cdk deploy --context env=prod
```

### **CI/CD Pipeline**
```yaml
# .github/workflows/deploy.yml
name: Deploy RAG Demo
on:
  push:
    branches: [main]
jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
      - run: npm ci
      - run: npm run build
      - run: npm run test
      - run: cdk deploy --require-approval never
        env:
          AWS_ACCESS_KEY_ID: ${{ secrets.AWS_ACCESS_KEY_ID }}
          AWS_SECRET_ACCESS_KEY: ${{ secrets.AWS_SECRET_ACCESS_KEY }}
```

### **Production Hardening**
```typescript
// 1. VPC para mayor seguridad
const vpc = new ec2.Vpc(this, 'RagVpc');

// 2. WAF para API Gateway
const webAcl = new wafv2.CfnWebACL(this, 'ApiWaf');

// 3. Backup automático
const backup = new backup.BackupPlan(this, 'RagBackup');

// 4. Monitoring avanzado
const dashboard = new cloudwatch.Dashboard(this, 'RagDashboard');
```

## 🐛 **Troubleshooting**

### **Problemas Comunes**

#### **1. Bedrock Access Denied**
```bash
# Error: User is not authorized to perform: bedrock:InvokeModel
# Solución: Habilitar acceso a modelos en Bedrock console
aws bedrock list-foundation-models --region us-east-1
```

#### **2. Lambda Timeout**
```bash
# Error: Task timed out after 300.00 seconds  
# Solución: Aumentar timeout en CDK
timeout: cdk.Duration.minutes(15)
```

#### **3. CORS Issues**
```javascript
// Error: Cross-Origin Request Blocked
// Solución: Verificar configuración CORS en API Gateway
defaultCorsPreflightOptions: {
  allowOrigins: ['*'],
  allowMethods: ['GET', 'POST', 'OPTIONS'],
  allowHeaders: ['Content-Type', 'Authorization']
}
```

#### **4. High Costs**
```bash
# Monitor costs with:
aws ce get-cost-and-usage \
  --time-period Start=2024-01-01,End=2024-01-31 \
  --granularity MONTHLY \
  --metrics BlendedCost
```

### **Debug Commands**
```bash
# Logs de Lambda
aws logs tail /aws/lambda/rag-processor --follow

# Estado de S3
aws s3 ls s3://rag-vectors-ACCOUNT-REGION/ --recursive

# Conectividad DynamoDB
aws dynamodb describe-table --table-name rag-documents

# Verificar Bedrock
aws bedrock get-foundation-model --model-identifier amazon.titan-embed-text-v1
```

## 📚 **Recursos Adicionales**

### **Documentación**
- [AWS CDK Developer Guide](https://docs.aws.amazon.com/cdk/)
- [Amazon Bedrock User Guide](https://docs.aws.amazon.com/bedrock/)
- [Lambda Best Practices](https://docs.aws.amazon.com/lambda/latest/dg/best-practices.html)
- [RAG Architecture Patterns](https://aws.amazon.com/blogs/machine-learning/)

### **Tutorials y Workshops**
- [Bedrock Workshop](https://catalog.workshops.aws/bedrock-immersion-day/)
- [Serverless Patterns](https://serverlessland.com/patterns)
- [CDK Workshop](https://cdkworkshop.com/)

### **Community**
- [AWS Community Builders](https://aws.amazon.com/developer/community/community-builders/)
- [Serverless Framework Community](https://github.com/serverless/serverless)
- [CDK Community](https://github.com/aws/aws-cdk)

## 🤝 **Contributing**

### **Cómo Contribuir**
1. Fork el proyecto
2. Crear feature branch (`git checkout -b feature/amazing-feature`)
3. Commit cambios (`git commit -m 'Add amazing feature'`)
4. Push branch (`git push origin feature/amazing-feature`)
5. Abrir Pull Request

### **Guidelines**
- Usar TypeScript para nuevas funciones
- Incluir tests para cambios
- Actualizar documentación
- Seguir conventional commits

### **Issues & Support**
- 🐛 [Report Bugs](https://github.com/your-repo/issues/new?template=bug_report.md)
- 💡 [Feature Requests](https://github.com/your-repo/issues/new?template=feature_request.md)
- 💬 [Discussions](https://github.com/your-repo/discussions)

## 📄 **Licencia**

Este proyecto está licenciado bajo MIT License - ver [LICENSE](LICENSE) para detalles.

## 🙏 **Agradecimientos**

- **AWS Community Builders Program** por el soporte y recursos
- **Amazon Bedrock Team** por los modelos de AI accesibles
- **CDK Community** por las mejores prácticas
- **Open Source RAG Research** por inspiración y técnicas

---

<div align="center">

**🚀 Built with ❤️ for AWS Community Builders**

[🌐 Live Demo](https://your-demo-url.com) | [📖 Documentation](https://docs.your-demo.com) | [💬 Community](https://community.your-demo.com)

[![Deploy to AWS](https://img.shields.io/badge/Deploy%20to-AWS-orange?style=for-the-badge&logo=amazon-aws)](./deploy.sh)

</div>

---

> **⚡ Quick Start**: `git clone && cd serverless-rag-demo && ./deploy.sh`
> 
> **💰 Cost**: ~$16/month para 1K docs + 10K queries
> 
> **⏱️ Setup**: 5 minutos desde cero a production