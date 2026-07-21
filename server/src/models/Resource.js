const mongoose = require('mongoose');

/**
 * Resource schema — plan §4 "resources" collection exactly.
 */
const resourceSchema = new mongoose.Schema(
  {
    title:      { type: String, required: true, trim: true, maxlength: 200 },
    type:       { type: String, enum: ['article', 'video', 'audio', 'exercise', 'hotline'], required: true },
    category:   [{ type: String, trim: true }],
    content:    { type: String, default: '' },            // body text / embed URL
    url:        { type: String, default: null },           // external link
    tags:       [{ type: String, trim: true }],
    duration:   { type: String, default: null },           // "5 min", "10 min"
    isPublished:{ type: Boolean, default: true },
    isFeatured: { type: Boolean, default: false },
    addedBy:    { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    viewCount:  { type: Number, default: 0 },
  },
  { timestamps: true }
);

resourceSchema.index({ category: 1, type: 1 });
resourceSchema.index({ isPublished: 1, isFeatured: -1, createdAt: -1 });
resourceSchema.index({ title: 'text', tags: 'text' });       // full-text search

module.exports = mongoose.model('Resource', resourceSchema);
