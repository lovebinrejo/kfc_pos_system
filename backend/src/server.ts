import http from 'node:http';
import { app } from './app';
import { env } from './config/env';
import { prisma } from './common/prisma';
import { initSockets } from './sockets';

const httpServer = http.createServer(app);
initSockets(httpServer);

async function start() {
  await prisma.$connect();
  httpServer.listen(env.PORT, () => {
    console.log(`Backend listening on http://localhost:${env.PORT} (${env.NODE_ENV})`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

process.on('SIGINT', async () => {
  await prisma.$disconnect();
  process.exit(0);
});
