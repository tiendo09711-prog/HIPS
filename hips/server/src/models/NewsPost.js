const mongoose = require("mongoose");

const NewsPostSchema = new mongoose.Schema(
  {
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, trim: true },
    contentHtml: { type: String, default: "" },
    tags: { type: [String], default: [] },
    coverImageUrl: { type: String, default: "" },
    status: { type: String, enum: ["DRAFT", "PUBLISHED"], default: "DRAFT", index: true },
    publishedAt: { type: Date, default: null, index: true },
  },
  { collection: "newsPosts" }
);

NewsPostSchema.index({ tenantId: 1, slug: 1 }, { unique: true });

const NewsPost = mongoose.model("NewsPost", NewsPostSchema);

module.exports = { NewsPost };
