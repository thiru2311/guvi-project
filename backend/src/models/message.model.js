import mongoose from "mongoose";

const messageSchema = new mongoose.Schema(
  {
    senderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    receiverId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null, // Used only for private messages
    },
    groupId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Group",
      default: null, // Used only for group messages
    },

    // ✅ Core message fields
    text: {
      type: String,
      default: "",
    },
    image: {
      type: String, // Cloudinary URL for image
      default: null,
    },

    // ✅ Multimedia support (Cloudinary file upload)
    file: {
      url: { type: String, default: null },  // Cloudinary file URL
      name: { type: String, default: null }, // Original file name (e.g., "recording.mp3")
      type: { type: String, default: null }, // MIME-type base (audio, video, pdf, etc.)
    },
  },
  { timestamps: true }
);

// ✅ Utility method to check if message is for a group
messageSchema.methods.isGroupMessage = function () {
  return !!this.groupId;
};

const Message = mongoose.model("Message", messageSchema);

export default Message;
