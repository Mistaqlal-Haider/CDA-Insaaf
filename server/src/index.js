const express = require('express');
const http = require('http');
const cors = require('cors');
const morgan = require('morgan');
const path = require('path');
require('dotenv').config();

const connectDB = require('./config/db');
const { initSocket } = require('./config/socket');
const errorHandler = require('./middleware/errorHandler');

// ─── Route Imports ───────────────────────────────────────────────────────────
const authRoutes         = require('./routes/auth.routes');
const userRoutes         = require('./routes/user.routes');
const complaintRoutes    = require('./routes/complaint.routes');
const adminRoutes        = require('./routes/admin.routes');
const notificationRoutes = require('./routes/notificationRoutes');
const reportRoutes       = require('./routes/report.routes');
const departmentRoutes   = require('./routes/department.routes');
const categoryRoutes     = require('./routes/category.routes');

// ─── App Setup ───────────────────────────────────────────────────────────────
const app = express();
const server = http.createServer(app);

connectDB();
initSocket(server);

// ─── Global Middleware ────────────────────────────────────────────────────────
app.use(cors({ origin: process.env.CLIENT_ORIGIN, credentials: true }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(morgan(process.env.NODE_ENV === 'development' ? 'dev' : 'combined'));

app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// ─── API Routes ───────────────────────────────────────────────────────────────
app.use('/api/auth',          authRoutes);
app.use('/api/users',         userRoutes);
app.use('/api/complaints',    complaintRoutes);
app.use('/api/admin',         adminRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/reports',       reportRoutes);
app.use('/api/departments',   departmentRoutes);
app.use('/api/categories',    categoryRoutes);

app.get('/api/health', (req, res) => {
  res.json({ status: 'CDA-Insaaf API is running', timestamp: new Date() });
});

// ─── Global Error Handler ─────────────────────────────────────────────────────
app.use(errorHandler);

// ─── Start Server ─────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`✅ CDA-Insaaf server running on port ${PORT} [${process.env.NODE_ENV}]`);
});
