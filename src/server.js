import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express from 'express';
import swaggerUi from 'swagger-ui-express';
import authRoutes from './routes/auth.routes.js';
import chatRoutes from './routes/chat.routes.js';
import memberRoutes from './routes/members.routes.js';
import planRoutes from './routes/plans.routes.js';
import subscriptionRoutes from './routes/subscriptions.routes.js';
import categoryRoutes from './routes/categories.routes.js';
import productRoutes from './routes/products.routes.js';
import attendanceRoutes from './routes/attendance.routes.js';
import salesRoutes from './routes/sales.routes.js';
import reportsRoutes from './routes/reports.routes.js';
import membershipPaymentRoutes from './routes/membershipPayments.routes.js';
import dayPassesRoutes from './routes/dayPasses.routes.js';
import { errorHandler } from './middleware/errorHandler.js';
import { UPLOADS_DIR } from './services/productStorage.js';
import { testSequelizeConnection } from './config/database.js';
import { swaggerSpec } from './config/swagger.js';
import { fail, ok } from './utils/response.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const publicDir = path.resolve(__dirname, '../public');

export const app = express();
const port = Number(process.env.PORT || 3000);

app.use(cors());
app.use(express.json({ limit: '100kb' }));

// Static assets: uploaded product images & AyoFitness Web App
app.use('/uploads', express.static(UPLOADS_DIR));
app.use(express.static(publicDir));

// Swagger / OpenAPI documentation (Slide 16 PPT)
app.get('/api-docs.json', (_req, res) => res.json(swaggerSpec));
app.use(
  '/api-docs',
  swaggerUi.serve,
  swaggerUi.setup(swaggerSpec, {
    customSiteTitle: 'AyoFitness API Docs — Swagger UI',
    swaggerOptions: { persistAuthorization: true }
  })
);

app.get('/health', async (_req, res, next) => {
  try {
    await testSequelizeConnection();
    return ok(res, { status: 'ok', orm: 'sequelize', docs: '/api-docs' }, 'AyoFitness API aktif.');
  } catch (error) {
    return next(error);
  }
});

// REST API routes
app.use('/auth', authRoutes);
app.use('/chat', chatRoutes);
app.use('/members', memberRoutes);
app.use('/membership-plans', planRoutes);
app.use('/subscriptions', subscriptionRoutes);
app.use('/categories', categoryRoutes);
app.use('/products', productRoutes);
app.use('/attendance', attendanceRoutes);
app.use('/sales', salesRoutes);
app.use('/reports', reportsRoutes);
app.use('/membership-payments', membershipPaymentRoutes);
app.use('/day-passes', dayPassesRoutes);

// Web App SPA fallback for non-API browser navigation
app.get('/', (_req, res) => {
  res.sendFile(path.join(publicDir, 'index.html'));
});

app.use((_req, res) => fail(res, 404, 'Endpoint tidak ditemukan.'));
app.use(errorHandler);

// Start server only when executed directly (not when imported by Vercel serverless)
if (process.env.VERCEL !== '1') {
  app.listen(port, () => {
    console.log(`AyoFitness API berjalan di http://localhost:${port}`);
    console.log(`Swagger UI tersedia di http://localhost:${port}/api-docs`);
  });
}

export default app;
