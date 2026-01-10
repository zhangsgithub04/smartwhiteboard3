import mongoose from 'mongoose';

const WhiteboardSchema = new mongoose.Schema({
    userId: {
        type: String,
        required: true,
        index: true,
    },
    name: {
        type: String,
        default: 'Main Whiteboard',
    },
    canvasData: {
        type: Object,
        required: true,
    },
    connectorMetadata: {
        type: Array,
        default: [],
    },
    updatedAt: {
        type: Date,
        default: Date.now,
    },
    isPublic: {
        type: Boolean,
        default: false,
    },
    isReadOnly: {
        type: Boolean,
        default: false,
    },
});

export default mongoose.models.Whiteboard || mongoose.model('Whiteboard', WhiteboardSchema);
