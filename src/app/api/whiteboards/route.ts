import { NextResponse } from 'next/server';
import dbConnect from '@/lib/mongodb';
import Whiteboard from '@/models/Whiteboard';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';

export async function GET() {
    try {
        const session = await getServerSession(authOptions);
        if (!session || !session.user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        await dbConnect();
        const userId = (session.user as any).id;
        const whiteboards = await Whiteboard.find({ userId }).select('name updatedAt').sort({ updatedAt: -1 });

        return NextResponse.json(whiteboards);
    } catch (error) {
        console.error('Failed to fetch whiteboards:', error);
        return NextResponse.json({ error: 'Failed to fetch whiteboards' }, { status: 500 });
    }
}

export async function POST(request: Request) {
    try {
        const session = await getServerSession(authOptions);
        if (!session || !session.user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        await dbConnect();
        const { name } = await request.json();
        const userId = (session.user as any).id;

        const whiteboard = await Whiteboard.create({
            userId,
            name: name || 'Untitled Whiteboard',
            canvasData: { objects: [], version: '5.3.0' },
            connectorMetadata: [],
        });

        return NextResponse.json(whiteboard);
    } catch (error) {
        console.error('Failed to create whiteboard:', error);
        return NextResponse.json({ error: 'Failed to create whiteboard' }, { status: 500 });
    }
}
