// group.route.js
import express from "express";
import { protectRoute } from "../middleware/auth.middleware.js";
import {
  createGroup,
  getUserGroups,
  sendGroupMessage,
  getGroupMessages,
  downloadGroupMessageFile,
} from "../controllers/group.controller.js";

const router = express.Router();

router.post("/", protectRoute, createGroup);
router.get("/", protectRoute, getUserGroups);
router.post("/message/:groupId", protectRoute, sendGroupMessage);
router.get("/message/:groupId", protectRoute, getGroupMessages);
router.get("/download/:messageId", protectRoute, downloadGroupMessageFile);

export default router;
