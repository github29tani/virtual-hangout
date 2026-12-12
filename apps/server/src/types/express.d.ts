import 'express';

declare module 'express' {
  interface Request {
    user?: {
      id: string;
      username: string;
      role: string;
      email: string;
      status: string;
    };
    io?: import('socket.io').Server;
  }
}
