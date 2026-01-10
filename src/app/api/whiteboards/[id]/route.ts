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
        const { id } = await context.params;
        await dbConnect();

        // Try to find the whiteboard
        const whiteboard = await Whiteboard.findById(id);

        if (!whiteboard) {
            return NextResponse.json({ error: 'Whiteboard not found' }, { status: 404 });
        }

        // Check access
        const isOwner = session?.user && (session.user as any).id === whiteboard.userId;
        const isPublic = whiteboard.isPublic;

        if (!isOwner && !isPublic) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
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

        const { name, canvasData, connectorMetadata, isPublic, isReadOnly } = await request.json();
        const { id } = await context.params;
        await dbConnect();
        const userId = (session.user as any).id;

        // First check if the whiteboard exists and if the user is the owner
        const existingWhiteboard = await Whiteboard.findById(id);

        if (!existingWhiteboard) {
            return NextResponse.json({ error: 'Whiteboard not found' }, { status: 404 });
        }

        // Only owner can update
        if (existingWhiteboard.userId !== userId) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
        }

        const updateData: any = {
            updatedAt: new Date()
        };

        if (name !== undefined) updateData.name = name;
        if (canvasData !== undefined) updateData.canvasData = canvasData;
        if (connectorMetadata !== undefined) updateData.connectorMetadata = connectorMetadata;
        if (isPublic !== undefined) updateData.isPublic = isPublic;
        if (isReadOnly !== undefined) updateData.isReadOnly = isReadOnly;

        const whiteboard = await Whiteboard.findByIdAndUpdate(
            id,
            updateData,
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
