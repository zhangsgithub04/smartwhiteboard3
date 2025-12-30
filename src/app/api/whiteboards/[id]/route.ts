import { NextResponse } from 'next/server';
import dbConnect from '@/lib/mongodb';
import Whiteboard from '@/models/Whiteboard';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET(
    request: Request,
    context: { params: Promise<{ id: string }> }
) {
    try {
        const session = await getServerSession(authOptions);
        if (!session || !session.user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const { id } = await context.params;
        await dbConnect();
        const userId = (session.user as any).id;
        const whiteboard = await Whiteboard.findOne({ _id: id, userId });

        if (!whiteboard) {
            return NextResponse.json({ error: 'Whiteboard not found' }, { status: 404 });
        }

        return NextResponse.json(whiteboard);
    } catch (error) {
        console.error('Failed to fetch whiteboard:', error);
        return NextResponse.json({ error: 'Failed to fetch whiteboard' }, { status: 500 });
    }
}

export async function PUT(
    request: Request,
    context: { params: Promise<{ id: string }> }
) {
    try {
        const session = await getServerSession(authOptions);
        if (!session || !session.user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const { name, canvasData, connectorMetadata } = await request.json();
        const { id } = await context.params;
        await dbConnect();
        const userId = (session.user as any).id;

        const whiteboard = await Whiteboard.findOneAndUpdate(
            { _id: id, userId },
            {
                name,
                canvasData,
                connectorMetadata,
                updatedAt: new Date()
            },
            { new: true }
        );

        if (!whiteboard) {
            return NextResponse.json({ error: 'Whiteboard not found' }, { status: 404 });
        }

        return NextResponse.json(whiteboard);
    } catch (error) {
        console.error('Failed to update whiteboard:', error);
        return NextResponse.json({ error: 'Failed to update whiteboard' }, { status: 500 });
    }
}

export async function DELETE(
    request: Request,
    context: { params: Promise<{ id: string }> }
) {
    try {
        const session = await getServerSession(authOptions);
        if (!session || !session.user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const { id } = await context.params;
        await dbConnect();
        const userId = (session.user as any).id;
        const whiteboard = await Whiteboard.findOneAndDelete({ _id: id, userId });

        if (!whiteboard) {
            return NextResponse.json({ error: 'Whiteboard not found' }, { status: 404 });
        }

        return NextResponse.json({ message: 'Whiteboard deleted successfully' });
    } catch (error) {
        console.error('Failed to delete whiteboard:', error);
        return NextResponse.json({ error: 'Failed to delete whiteboard' }, { status: 500 });
    }
}
