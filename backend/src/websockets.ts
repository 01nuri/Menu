import { Server } from 'socket.io';
import { Server as HttpServer } from 'http';
import { logger } from './utils/logger';

let io: Server;

export const setupWebSockets = (server: HttpServer) => {
  io = new Server(server, {
    cors: {
      origin: true,
      methods: ['GET', 'POST', 'PUT'],
      credentials: true
    }
  });

  io.on('connection', (socket) => {
    logger.info(`Socket connected: ${socket.id}`);

    socket.on('joinOrder', (trackingToken: string) => {
      socket.join(trackingToken);
      logger.info(`Socket ${socket.id} joined order room: ${trackingToken}`);
    });

    socket.on('join_admin', () => {
      socket.join('admin_room');
      logger.info(`Socket ${socket.id} joined admin room`);
    });

    socket.on('join_courier', (courierId: string) => {
      socket.join(`courier_${courierId}`);
      logger.info(`Socket ${socket.id} joined courier room: courier_${courierId}`);
    });

    socket.on('disconnect', () => {
      logger.info(`Socket disconnected: ${socket.id}`);
    });
  });

  return io;
};

export const getIO = () => {
  if (!io) {
    throw new Error('Socket.io is not initialized');
  }
  return io;
};
