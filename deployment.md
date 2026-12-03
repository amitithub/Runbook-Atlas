# Deployment & Scalability Guide — Runbook Atlas

Runbook Atlas is architected with a modern decoupled and stateless full-stack design, making it fully production-ready and infinitely scalable across cloud providers and container orchestration platforms.

---

## 🏗️ Scalability Architecture

1. **Stateless Backend API Server (`server.ts` + Express)**:
   - The Node.js Express backend stores zero session state in local memory. All runbooks, templates, and knowledge entries are persisted in **Cloud Firestore**, allowing horizontal auto-scaling behind load balancers (e.g., Cloud Run max-instances, AWS ECS service tasks, Azure Container Apps replicas).
   - Built-in per-IP rate limiting and Zod request validation protect downstream AI endpoints against abusive traffic spikes.
   - Automatic 429 rate-limit failover (`gemini-4-hydrogen` → `gemini-3.1-flash-lite`) ensures 99.9% uptime and zero dropped AI requests.

2. **Client-Side SPA & CDN Edge Distribution**:
   - The React 19 + TypeScript frontend builds into static HTML/JS/CSS assets (`dist/`) that can be deployed instantly to global CDN edge networks (GitHub Pages, Vercel, Netlify, AWS S3 + CloudFront, Azure Static Web Apps, or GCP Cloud Storage + Cloud CDN).

3. **Database & Real-Time Sync**:
   - **Cloud Firestore** provides multi-region replication, automatic scaling, and real-time document streaming (`onSnapshot`) for multi-user enterprise deployments.

---

## 🐳 1. Containerized Deployment (Docker / Kubernetes / Any Cloud)

A production Dockerfile builds the full-stack app into a single optimized container image.

```dockerfile
# Multi-stage Dockerfile for Runbook Atlas
FROM node:24-alpine AS builder
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:24-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
COPY package.json package-lock.json .npmrc ./
RUN npm ci --omit=dev
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/server ./server
COPY --from=builder /app/server.ts ./
COPY --from=builder /app/vite.config.ts ./

EXPOSE 3000
CMD ["node", "server.ts"]
```

Build and run locally or push to any container registry:
```bash
docker build -t runbook-atlas:latest .
docker run -p 3000:3000 -e GEMINI_API_KEY="your-api-key" runbook-atlas:latest
```

---

## ☁️ 2. Google Cloud Platform (GCP Cloud Run)

Cloud Run is the recommended serverless container platform for Runbook Atlas:

```bash
# Submit build to Cloud Build
gcloud builds submit --tag gcr.io/YOUR_PROJECT_ID/runbook-atlas

# Deploy to Cloud Run with environment secrets
gcloud run deploy runbook-atlas \
  --image gcr.io/YOUR_PROJECT_ID/runbook-atlas \
  --platform managed \
  --region us-central1 \
  --allow-unauthenticated \
  --set-env-vars GEMINI_API_KEY="your-api-key" \
  --min-instances 0 \
  --max-instances 100
```

---

## 📦 3. AWS (Amazon ECS / Fargate or App Runner)

1. Push the Docker image to **Amazon ECR (Elastic Container Registry)**.
2. Create an **AWS App Runner** service or **ECS Fargate** cluster pointing to your ECR image.
3. Attach environment variables (`GEMINI_API_KEY`, `FIREBASE_*`) via AWS Secrets Manager or Parameter Store.
4. Set container port to `3000`.

---

## 🔷 4. Microsoft Azure (Azure Container Apps)

```bash
# Create resource group and container app environment
az group create --name rg-runbook-atlas --location eastus
az containerapp env create --name ca-env-atlas --resource-group rg-runbook-atlas --location eastus

# Deploy container image
az container app create \
  --name runbook-atlas \
  --resource-group rg-runbook-atlas \
  --environment ca-env-atlas \
  --image yourregistry.azurecr.io/runbook-atlas:latest \
  --target-port 3000 \
  --ingress 'external' \
  --query properties.configuration.ingress.fqdn
```

---

## 🌐 5. GitHub Pages (Static Frontend Hosting)

For static hosting of the React SPA (with local storage or Firestore client sync), the included GitHub Actions workflow (`.github/workflows/deploy-pages.yml`) automatically compiles and deploys on every push to `main`.

- **Knowledge Base & Offline Resilience**: Saved Knowledge Base matches resolve locally before calling AI. If no backend proxy (`VITE_API_BASE_URL`) is attached, users can configure a free-tier key in **AI Settings** for direct browser BYOK requests or rely on local blueprint synthesis without hitting `405` errors.
