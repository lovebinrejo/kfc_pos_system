import type { Server as HttpServer } from 'node:http';
import { Server } from 'socket.io';
import { env } from '../config/env';
import { verifyStaffAccessToken } from '../common/utils/jwt';

let io: Server | undefined;

export function initSockets(httpServer: HttpServer): Server {
  io = new Server(httpServer, {
    cors: { origin: env.CORS_ORIGIN, credentials: true },
  });

  const posNamespace = io.of('/pos');
  posNamespace.use((socket, next) => {
    const token = socket.handshake.auth?.token as string | undefined;
    if (!token) return next(new Error('Missing auth token'));
    try {
      socket.data.staff = verifyStaffAccessToken(token);
      next();
    } catch {
      next(new Error('Invalid or expired token'));
    }
  });
  posNamespace.on('connection', (socket) => {
    const staff = socket.data.staff as ReturnType<typeof verifyStaffAccessToken>;
    socket.join(`branch:${staff.branchId}`);
    if (staff.terminalId) socket.join(`terminal:${staff.terminalId}`);
  });

  const kitchenNamespace = io.of('/kitchen');
  kitchenNamespace.use((socket, next) => {
    const token = socket.handshake.auth?.token as string | undefined;
    if (!token) return next(new Error('Missing auth token'));
    try {
      socket.data.staff = verifyStaffAccessToken(token);
      next();
    } catch {
      next(new Error('Invalid or expired token'));
    }
  });
  kitchenNamespace.on('connection', (socket) => {
    const staff = socket.data.staff as ReturnType<typeof verifyStaffAccessToken>;
    const station = (socket.handshake.auth?.station as string | undefined) ?? 'KITCHEN';
    socket.join(`branch:${staff.branchId}:station:${station}`);
  });

  return io;
}

export function getIo(): Server {
  if (!io) throw new Error('Socket.io server has not been initialized yet');
  return io;
}

export function emitToBranch(branchId: string, event: string, payload: unknown) {
  getIo().of('/pos').to(`branch:${branchId}`).emit(event, payload);
}

export function emitToTerminal(terminalId: string, event: string, payload: unknown) {
  getIo().of('/pos').to(`terminal:${terminalId}`).emit(event, payload);
}

export function emitToKitchenStation(branchId: string, station: string, event: string, payload: unknown) {
  getIo().of('/kitchen').to(`branch:${branchId}:station:${station}`).emit(event, payload);
}
