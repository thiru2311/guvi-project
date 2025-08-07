import express from "express";
import http from "http";
import cors from "cors";
import { Server } from "socket.io";

const app = express();

// ✅ Apply CORS to Express routes
app.use(cors({
  origin: "http://localhost:5173",
  credentials: true,
}));

app.use(express.json()); // for body parsing (optional)

// HTTP server
const server = http.createServer(app);

// ✅ CORS for Socket.IO (optional because it's handled above too)
const io = new Server(server, {
  cors: {
    origin: "http://localhost:5173",
    credentials: true,
  },
});

// Online users map
const userSocketMap = {}; // { userId: socketId }

export function getReceiverSocketId(userId) {
  return userSocketMap[userId];
}

// ✅ Socket.IO connection
io.on("connection", (socket) => {
  console.log("✅ A user connected:", socket.id);

  const userId = socket.handshake.query.userId;
  if (userId) {
    userSocketMap[userId] = socket.id;
    io.emit("getOnlineUsers", Object.keys(userSocketMap));
  }

  // ✅ PRIVATE MESSAGE
  socket.on("sendMessage", (message) => {
    const receiverSocketId = getReceiverSocketId(message.receiverId);
    if (receiverSocketId) {
      io.to(receiverSocketId).emit("newMessage", message);
    }
  });

  // ✅ GROUP CHAT JOIN
  socket.on("joinGroup", (groupId) => {
    socket.join(groupId);
    console.log(`🔵 User ${socket.id} joined group room: ${groupId}`);
  });

  // ✅ GROUP MESSAGE
  socket.on("sendGroupMessage", (message) => {
    if (!message?.groupId) return;
    io.to(message.groupId).emit("newGroupMessage", message);
  });

  // ✅ DISCONNECT
  socket.on("disconnect", () => {
    console.log("❌ A user disconnected:", socket.id);
    if (userId) {
      delete userSocketMap[userId];
      io.emit("getOnlineUsers", Object.keys(userSocketMap));
    }
  });
});

export { io, app, server };
