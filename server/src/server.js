const http = require('http');
const { Server } = require('socket.io');
const app = require('./app');
const env = require('./config/env');
const { connectDB } = require('./config/db');
const { initSocketHandlers } = require('./sockets/socketHandler');

async function startServer() {
  await connectDB();
  console.warn('[RescueGrid] Connected to MongoDB:', env.mongoUri);

  const server = http.createServer(app);
  const io = new Server(server, {
    cors: {
      origin: env.clientUrl,
      credentials: true,
    },
  });

  initSocketHandlers(io);
  app.set('io', io);

  server.listen(env.port, () => {
    console.warn(`[RescueGrid] Server running on http://localhost:${env.port}`);
  });

  return server;
}

if (require.main === module) {
  startServer().catch((err) => {
    console.error('[RescueGrid] Failed to start server:', err);
    process.exit(1);
  });
}

module.exports = { startServer };
