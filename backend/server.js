const app = require('./src/app');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '.env') });
const connectDB = require('./src/config/db');
const { ensureAdminUser } = require('./src/utils/seedadmin');

const PORT = process.env.PORT || 3000;

const startServer = async () => {
  try {
    await connectDB();
    await ensureAdminUser();

    const server = app.listen(PORT, () => {
      console.log(`Apni Chai API server running on port ${PORT}`);
    });

    process.on('unhandledRejection', (err) => {
      console.error('Unhandled Promise Rejection:', err?.message || err);
      server.close(() => process.exit(1));
    });
  } catch (error) {
    console.error('Failed to start server:', error.message);
    process.exit(1);
  }
};

startServer();