# Deploy TeleCure

This setup deploys the React client to Vercel, the Express/Socket.IO API to
Render, and persistent data to MongoDB Atlas. It is not a clinical safety or
availability certification.

## 1. Create the MongoDB database

1. Create a MongoDB Atlas cluster and database user.
2. Configure Atlas network access so the Render service can connect. Render
   instances may use changing outbound IPs; use a static-egress option if your
   Atlas policy requires a restricted IP allowlist.
3. Copy the Atlas connection string and replace its database name with
   `telecure`. Keep the credentials private.

## 2. Deploy the API to Render

1. Create a Render Blueprint from this repository and use the root
   `render.yaml`. Set the prompted `MONGODB_URI` and `CLIENT_URL` values.
2. Set `CLIENT_URL` to the exact Vercel production origin, for example
   `https://telecure.vercel.app`. Multiple allowed origins can be comma
   separated. Avoid `*`.
3. Render generates `JWT_SECRET` from the Blueprint. Keep it configured and
   private; changing it invalidates existing login tokens.
4. Wait for `/api/health` to report `"ok": true`. The health check returns 503
   when MongoDB is unavailable.
5. In the Render service shell, create the initial administrator using the
   Render environment and the command `npm run create-admin`. Provide
   `ADMIN_NAME`, `ADMIN_EMAIL`, and a unique `ADMIN_PASSWORD` of at least 12
   characters for that command. Do not use the development demo accounts.

For real-time emergency workflows, use an always-on Render instance. A
sleeping/free instance can introduce cold-start delays and is unsuitable for
time-critical use.

## 3. Deploy the client to Vercel

1. Import the repository in Vercel and set **Root Directory** to `client`.
2. Add these environment variables for the Production environment (and Preview
   if preview deployments should connect to the API):
   - `VITE_API_URL`: `https://<your-render-service>.onrender.com/api`
   - `VITE_SOCKET_URL`: `https://<your-render-service>.onrender.com`
3. Optionally add `VITE_GOOGLE_CLIENT_ID` if Google Sign-In is configured.
4. Deploy. The Vercel rewrite serves the SPA on direct visits to client routes.
   The build fails if either API URL is missing.

If you change the Vercel domain, update Render's `CLIENT_URL` and redeploy the
API. If you change the Render service URL, update both Vite variables and
redeploy the client.

## Local development

Copy `client/.env.example` to `client/.env` and `server/.env.example` to
`server/.env`, then install dependencies and run the client and server from
their respective directories. The server may use local MongoDB or its
development-only embedded MongoDB fallback. Demo users are created only in
non-production environments. Never use `npm run seed` against production.
