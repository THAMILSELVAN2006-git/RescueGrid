# RescueGrid — AWS + Managed MongoDB Deployment Guide

> **Disclaimer:** RescueGrid is a coordination software prototype and is **not** certified or intended as a replacement for India's **112** or official emergency dispatch systems.

---

## Target Architecture

- **Frontend:** Built static React bundle (`client/dist/`) hosted on **Amazon S3 + CloudFront** (or ECS/Nginx container behind an ALB).
- **Backend API & Socket.IO:** Node.js container (`server/Dockerfile`) running on **Amazon ECS (Fargate)** or **EC2** behind an **Application Load Balancer (ALB)** with HTTPS (ACM certificate).
- **Database:** **MongoDB Atlas** (managed replica set on AWS `ap-south-1` Mumbai for Tamil Nadu low-latency).
- **File Uploads:** Replace local `server/uploads` disk storage with **Amazon S3** (or mount **Amazon EFS** at `/app/uploads` for multi-task ECS persistence).

---

## 1. Managed MongoDB (MongoDB Atlas on AWS `ap-south-1`)

1. Create a MongoDB Atlas cluster in region **AWS / Mumbai (`ap-south-1`)**.
2. Create a database user (`rescuegrid_app`) with `readWrite` permissions on the `rescuegrid` database.
3. Configure Network Access:
   - Prefer **VPC Peering** or **AWS PrivateLink** between your ECS/EC2 VPC and Atlas.
   - Alternatively, allowlist your NAT Gateway / EC2 Elastic IP.
4. Copy the SRV connection string:
   ```text
   mongodb+srv://rescuegrid_app:<PASSWORD>@<cluster>.mongodb.net/rescuegrid?retryWrites=true&w=majority
   ```
5. Store this URI in **AWS Secrets Manager** or **SSM Parameter Store** (never commit `.env` to Git).

---

## 2. Backend Deployment (ECS Fargate or EC2)

1. Build and push the backend image to **Amazon ECR**:
   ```bash
   aws ecr create-repository --repository-name rescuegrid-server --region ap-south-1
   docker build -t rescuegrid-server ./server
   docker tag rescuegrid-server:latest <ACCOUNT_ID>.dkr.ecr.ap-south-1.amazonaws.com/rescuegrid-server:latest
   docker push <ACCOUNT_ID>.dkr.ecr.ap-south-1.amazonaws.com/rescuegrid-server:latest
   ```
2. Set container environment variables (via Secrets Manager / Task Definition):
   - `PORT=5000`
   - `NODE_ENV=production`
   - `MONGO_URI=<Atlas SRV URI>`
   - `JWT_SECRET=<64-char random secret>`
   - `JWT_EXPIRES_IN=7d`
   - `CLIENT_URL=https://<your-cloudfront-or-domain>`
   - `UPLOAD_DIR=uploads`
   - `HOSPITAL_STALE_HOURS=6`
3. **Application Load Balancer (ALB) configuration:**
   - Health check path: `GET /api/health` (expects HTTP `200`).
   - Enable **Stickiness (Duration-based cookies)** on the target group if scaling `server` to >1 task with Socket.IO (or attach the `@socket.io/redis-adapter` backed by Amazon ElastiCache Redis for multi-instance fan-out).
   - Set ALB idle timeout to `120s` for long-lived WebSocket connections.

---

## 3. Frontend Deployment (S3 + CloudFront)

1. Build the client pointing to your HTTPS API domain:
   ```bash
   cd client
   VITE_API_URL=https://api.yourdomain.com/api VITE_SOCKET_URL=https://api.yourdomain.com npm run build
   ```
2. Sync `client/dist/` to a private S3 bucket fronted by **CloudFront** (Origin Access Control).
3. Configure CloudFront custom error responses (`403` and `404` → `/index.html` with `200`) so React Router client-side paths resolve cleanly.

---

## 4. Initial Seed & Verification

Run the seed script once from an authorized bastion/ECS one-off task if deploying a demo environment:

```bash
node src/seed/seed.js
```

Verify:
- `GET https://api.yourdomain.com/api/health` returns `{"success":true,"database":"connected"}`.
- Check Atlas metrics & `2dsphere` indexes on `emergencyrequests`, `ambulances`, `hospitals`, and `volunteertasks`.
