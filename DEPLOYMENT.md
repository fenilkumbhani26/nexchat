# Nexchat — Production Deployment

## Prerequisites

- Node.js 18+
- MongoDB (local or Atlas)
- Domain with SSL (for production)

---

## 1. Backend Setup

### Environment Variables

Copy `.env.example` to `.env` in the backend folder:

```bash
cd backend
cp .env.example .env
```

Edit `.env` with production values:

| Variable | Description | Example |
|----------|-------------|---------|
| `NODE_ENV` | `production` | `production` |
| `PORT` | Server port | `5000` |
| `MONGO_URI` | MongoDB connection string | `mongodb+srv://user:pass@cluster.mongodb.net/nexchat` |
| `JWT_SECRET` | Strong random string (32+ chars) | Use: `openssl rand -base64 32` |
| `CLIENT_URL` | Frontend URL (for CORS) | `https://nexchat.yourdomain.com` |
| `SERVER_URL` | Backend URL (for file links) | `https://api.yourdomain.com` |

### Build & Run

```bash
cd backend
npm install
npm run build:frontend   # Builds frontend into dist
npm start
```

### With PM2 (recommended)

```bash
npm install -g pm2
cd backend
pm2 start server.js --name nexchat
pm2 save
pm2 startup
```

---

## 2. Frontend (standalone build)

If you serve the frontend separately (e.g. Vercel, Netlify):

```bash
cd frontend
echo "VITE_SERVER_URL=https://api.yourdomain.com" > .env.production
npm run build
```

Deploy the `dist/` folder. Ensure your hosting supports SPA routing (redirect all routes to `index.html`).

---

## 3. Combined Deployment (single server)

The backend can serve the built frontend when `NODE_ENV=production`:

1. Build frontend: `cd frontend && npm run build`
2. Set `CLIENT_URL` and `SERVER_URL` to your domain
3. Start backend: `npm start` (from backend folder)
4. Serve everything from one origin

---

## 4. Reverse Proxy (nginx)

When using nginx, set `X-Forwarded-For` and proxy to Node. The app uses `trust proxy` in production for correct client IP (rate limiting).

## 5. Security Checklist

- [ ] Use HTTPS (e.g. Let's Encrypt)
- [ ] Set a strong `JWT_SECRET` (32+ random chars)
- [ ] Restrict MongoDB network access
- [ ] Use environment variables (never commit `.env`)
- [ ] Keep `uploads/` outside public web root if storing sensitive files
- [ ] Configure reverse proxy (nginx) with rate limiting if needed

---

## 6. File Uploads

Uploads are stored in `backend/uploads/`. For production:

- Ensure the directory exists and is writable
- Consider using cloud storage (S3, Cloudinary) for scalability
- Set `SERVER_URL` so file URLs resolve correctly

---

## 7. Quick Commands

| Command | Description |
|---------|-------------|
| `npm run dev` | Development (backend) |
| `npm run build:frontend` | Build frontend |
| `npm start` | Production start |
