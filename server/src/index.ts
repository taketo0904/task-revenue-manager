import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { projectsRouter } from './routes/projects.js';
import { tasksRouter } from './routes/tasks.js';
import { revenueRouter } from './routes/revenue.js';
import { estimatesRouter } from './routes/estimates.js';
import { invoicesRouter } from './routes/invoices.js';
import { meetingsRouter } from './routes/meetings.js';
import { slackRouter } from './routes/slack.js';
import { authMiddleware } from './middleware/auth.js';
import { errorHandler } from './middleware/errorHandler.js';

const app = express();
const PORT = process.env.PORT || 3001;

const allowedOrigins = [
  process.env.CLIENT_URL || 'http://localhost:5173',
  'http://localhost:5173',
].filter(Boolean);

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.some(o => origin.startsWith(o))) {
      callback(null, true);
    } else {
      callback(null, true); // Allow all in free tier for simplicity
    }
  },
  credentials: true
}));
app.use(helmet());
app.use(morgan('combined'));
app.use(express.json({ limit: '10mb' }));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Protected routes
app.use('/api/projects', authMiddleware, projectsRouter);
app.use('/api/tasks', authMiddleware, tasksRouter);
app.use('/api/revenue', authMiddleware, revenueRouter);
app.use('/api/estimates', authMiddleware, estimatesRouter);
app.use('/api/invoices', authMiddleware, invoicesRouter);
app.use('/api/meetings', authMiddleware, meetingsRouter);
app.use('/api/slack', authMiddleware, slackRouter);

app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
