import User from "../models/user.model.js";
import Message from "../models/message.model.js";
import cloudinary from "../lib/cloudinary.js";
import { getReceiverSocketId, io } from "../lib/socket.js";
import axios from "axios";
// ✅ Get Users (excluding current user)
export const getUsersForSidebar = async (req, res) => {
  try {
    const loggedInUserId = req.user._id;
    const filteredUsers = await User.find({ _id: { $ne: loggedInUserId } }).select("-password");
    res.status(200).json(filteredUsers);
  } catch (error) {
    console.error("Error in getUsersForSidebar:", error.message);
    res.status(500).json({ error: "Internal server error" });
  }
};

// ✅ Get Private Chat Messages
export const getMessages = async (req, res) => {
  try {
    const { id: userToChatId } = req.params;
    const myId = req.user._id;

    const messages = await Message.find({
      $or: [
        { senderId: myId, receiverId: userToChatId },
        { senderId: userToChatId, receiverId: myId },
      ],
    }).populate("senderId", "fullName profilePic");

    res.status(200).json(messages);
  } catch (error) {
    console.log("Error in getMessages controller:", error.message);
    res.status(500).json({ error: "Internal server error" });
  }
};
// GET /api/messages/download/:messageId
export const downloadMessageFile = async (req, res) => {
  const { messageId } = req.params;

  try {
    const message = await Message.findById(messageId);
    const file = message?.file;

    if (!file?.url || !file?.name) {
      return res.status(404).json({ error: "File not found" });
    }

    // Fetch the file from Cloudinary using streaming
    const fileResponse = await axios({
      method: "get",
      url: file.url,
      responseType: "stream",
    });

    // Set headers to trigger download with correct filename (and extension)
    res.setHeader("Content-Disposition", `attachment; filename="${file.name}"`);
    res.setHeader("Content-Type", file.type || "application/octet-stream");

    // Pipe the file stream to client
    fileResponse.data.pipe(res);
  } catch (err) {
    console.error("❌ File download error:", err.message);
    res.status(500).json({ error: "Failed to download file" });
  }
};


export const sendMessage = async (req, res) => {
  try {
    const { text, image, file } = req.body;
    const { id: receiverId } = req.params;
    const senderId = req.user._id;

    if (!text?.trim() && !image && !file?.url) {
      return res.status(400).json({ error: "Empty message" });
    }

    let imageUrl = null;
    let uploadedFile = null;

    // ✅ Upload image
    if (image) {
      const uploadedImage = await cloudinary.uploader.upload(image, {
        folder: "chat_images",
        resource_type: "image",
      });
      imageUrl = uploadedImage.secure_url;
    }

    // ✅ Upload file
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
    folder: "chat_files",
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


    const newMessage = new Message({
      senderId,
      receiverId,
      text: text?.trim() || "",
      image: imageUrl,
      file: uploadedFile,
    });

    await newMessage.save();
    await newMessage.populate("senderId", "fullName profilePic");

    const receiverSocketId = getReceiverSocketId(receiverId);
    if (receiverSocketId) {
      io.to(receiverSocketId).emit("newMessage", newMessage);
    }

    res.status(201).json(newMessage);
  } catch (err) {
    console.error("❌ sendMessage error:", err.message);
    res.status(500).json({ error: "Internal server error" });
  }
};