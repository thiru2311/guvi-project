import Group from "../models/group.model.js";
import GroupMessage from "../models/groupMessage.model.js";
import { io } from "../lib/socket.js";
import cloudinary from "../lib/cloudinary.js";
import axios from "axios";

// ✅ Create Group
export const createGroup = async (req, res) => {
  const { name, members } = req.body;

  try {
    if (!name || members.length === 0) {
      return res.status(400).json({ message: "Name and members are required" });
    }

    const group = await Group.create({
      name,
      members: [...new Set([...members, req.user._id.toString()])],
      admin: req.user._id,
    });

    res.status(201).json(group);
  } catch (err) {
    res.status(500).json({ message: "Failed to create group", error: err.message });
  }
};

// ✅ Get Groups for Logged-in User
export const getUserGroups = async (req, res) => {
  try {
    const groups = await Group.find({ members: req.user._id }).populate("members", "fullName profilePic");
    res.json(groups);
  } catch (err) {
    res.status(500).json({ message: "Failed to fetch groups", error: err.message });
  }
};
export const downloadGroupMessageFile = async (req, res) => {
  const { messageId } = req.params;

  try {
    const message = await GroupMessage.findById(messageId);
    const file = message?.file;

    if (!file?.url || !file?.name) {
      return res.status(404).json({ error: "File not found" });
    }

    // Fetch the file from Cloudinary via Axios
    const fileResponse = await axios({
      method: "GET",
      url: file.url,
      responseType: "stream",
    });

    // Set download headers with correct file name and type
    res.setHeader("Content-Disposition", `attachment; filename="${file.name}"`);
    res.setHeader("Content-Type", file.type || "application/octet-stream");

    // Pipe the cloudinary file stream to the client
    fileResponse.data.pipe(res);
  } catch (err) {
    console.error("❌ File download error:", err.message);
    res.status(500).json({ error: "Failed to download file" });
  }
};

// ✅ Send Group Message (text + image + file)
export const sendGroupMessage = async (req, res) => {
  const { groupId } = req.params;
  const { text, image, file } = req.body;

  try {
    if (!text?.trim() && !image && !file?.url) {
      return res.status(400).json({ message: "Message cannot be empty" });
    }

    let imageUrl = null;
    let uploadedFile = null;

    // ✅ Image Upload (base64)
    if (image) {
      const uploadedImage = await cloudinary.uploader.upload(image, {
        folder: "group_chat_images",
        resource_type: "image",
      });
      imageUrl = uploadedImage.secure_url;
    }

    // ✅ File Upload (base64)
    if (file?.url && file?.name) {
      const parts = file.name.split(".");
      const ext = parts.pop()?.toLowerCase() || "";
      const baseName = parts.join(".") || "file";
    
      let resourceType = "raw";
    
      if (["jpg", "jpeg", "png", "gif", "webp"].includes(ext)) {
        resourceType = "image";
      } else if (["mp4", "mov", "mkv", "avi"].includes(ext)) {
        resourceType = "video";
      } else if (["mp3", "wav", "ogg"].includes(ext)) {
        resourceType = "video"; // Cloudinary uses video for audio
      }
    
      const uploadRes = await cloudinary.uploader.upload(file.url, {
        folder: "group_chat_files",
        resource_type: resourceType,
        public_id: baseName, // safe fallback
      });
    
      uploadedFile = {
        url: uploadRes.secure_url,
        name: uploadRes.original_filename && uploadRes.format
          ? `${uploadRes.original_filename}.${uploadRes.format}`
          : `${baseName}.${ext}`,
        type: file.type || uploadRes.resource_type || "application/octet-stream",
      };
    }

    const message = new GroupMessage({
      groupId,
      senderId: req.user._id,
      text: text?.trim() || "",
      image: imageUrl,
      file: uploadedFile,
    });

    await message.save();
    await message.populate("senderId", "fullName profilePic");

    io.to(groupId).emit("newGroupMessage", message);

    res.status(201).json(message);
  } catch (err) {
    console.error("❌ Error in sendGroupMessage:", err.message);
    res.status(500).json({ message: "Failed to send group message", error: err.message });
  }
};

// ✅ Get Group Chat Messages
export const getGroupMessages = async (req, res) => {
  const { groupId } = req.params;

  try {
    const messages = await GroupMessage.find({ groupId }).populate("senderId", "fullName profilePic");
    res.status(200).json(messages);
  } catch (err) {
    console.error("❌ Error in getGroupMessages:", err.message);
    res.status(500).json({ message: "Failed to fetch group messages", error: err.message });
  }
};
