import 'dotenv/config';
import http from 'node:http';
import express from 'express';
import cors from 'cors';
import { initSocket } from './socket.js';
import { actorMiddleware } from './middleware/actor.js';
import dashboardRoutes from './routes/dashboard.routes.js';
import incidentsRoutes from './routes/incidents.routes.js';
import zonesRoutes from './routes/zones.routes.js';
import tasksRoutes from './routes/tasks.routes.js';
import vendorsRoutes from './routes/vendors.routes.js';
import auditRoutes, { resetDemoHandler } from './routes/audit.routes.js';

const app = express();

app.use(cors({ origin: process.env.CORS_ORIGIN || '*' }));
app.use(express.json({ limit: '2mb' }));
app.use(actorMiddleware);

app.get('/api/v1/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'eventpulse-backend',
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/v1/dashboard', dashboardRoutes);
app.use('/api/v1/incidents', incidentsRoutes);
app.use('/api/v1/zones', zonesRoutes);
app.use('/api/v1/tasks', tasksRoutes);
app.use('/api/v1/vendors', vendorsRoutes);
app.use('/api/v1/audit-logs', auditRoutes);
app.post('/api/v1/demo/reset', resetDemoHandler);

app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

app.use((err, req, res, next) => {
  console.error('[error]', err && err.message ? err.message : err);
  const status = err && (err.status || err.statusCode) ? err.status || err.statusCode : 500;
  res.status(status).json({ error: (err && err.message) || 'Internal Server Error' });
});

const server = http.createServer(app);

initSocket(server);

const PORT = process.env.PORT || 8000;

server.listen(PORT, '0.0.0.0', () => {
  console.log(`EventPulse backend running on http://localhost:${PORT}`);
  console.log(`Socket.IO ready on ws://localhost:${PORT}`);
});
