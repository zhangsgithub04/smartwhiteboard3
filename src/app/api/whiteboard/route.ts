import { NextResponse } from 'next/server';
import dbConnect from '@/lib/mongodb';
import Whiteboard from '@/models/Whiteboard';
import { getServerSession } from 'next-auth';

export async function GET() {
    try {
        const session = await getServerSession();
        if (!session || !session.user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        await dbConnect();
        // Find whiteboard for this user (or create a default one if none exists)
        const whiteboard = await Whiteboard.findOne({ userId: (session.user as any).id }).sort({ updatedAt: -1 });
        return NextResponse.json(whiteboard || { canvasData: {}, connectorMetadata: [] });
    } catch (error) {
        console.error('Failed to fetch whiteboard:', error);
        return NextResponse.json({ error: 'Failed to fetch whiteboard' }, { status: 500 });
    }
}

export async function POST(request: Request) {
    try {
        const session = await getServerSession();
        if (!session || !session.user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        await dbConnect();
        const body = await request.json();
        const { canvasData, connectorMetadata } = body;
        const userId = (session.user as any).id;

        let whiteboard = await Whiteboard.findOne({ userId });
        if (whiteboard) {
            whiteboard.canvasData = canvasData;
            whiteboard.connectorMetadata = connectorMetadata;
            whiteboard.updatedAt = new Date();
            await whiteboard.save();
        } else {
            whiteboard = await Whiteboard.create({
                userId,
                canvasData,
                connectorMetadata,
            });
        }

        return NextResponse.json(whiteboard);
    } catch (error) {
        console.error('Failed to save whiteboard:', error);
        return NextResponse.json({ error: 'Failed to save whiteboard' }, { status: 500 });
    }
}
