const app = require('./src/app');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '.env') });
const connectDB = require('./src/config/db');
const { ensureAdminUser } = require('./src/utils/seedadmin');

const PORT = process.env.PORT || 3000;

const startServer = async () => {
  await connectDB();
  await ensureAdminUser();

  app.listen(PORT, () => {
    console.log(`server is running on ${PORT}`);
  });
};

startServer();