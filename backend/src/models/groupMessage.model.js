import mongoose from "mongoose";

const groupMessageSchema = new mongoose.Schema(
  {
    groupId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Group",
      required: true,
    },
    senderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    // ✅ Core message types
    text: {
      type: String,
      default: "",
    },
    image: {
      type: String, // Cloudinary image URL
      default: null,
    },

    // ✅ Multimedia file support
    file: {
      url: { type: String, default: null },  // Cloudinary file URL
      name: { type: String, default: null }, // Original file name
      type: { type: String, default: null }, // e.g., 'audio', 'video', 'pdf', 'zip'
    },
  },
  { timestamps: true }
);

const GroupMessage = mongoose.model("GroupMessage", groupMessageSchema);
export default GroupMessage;
