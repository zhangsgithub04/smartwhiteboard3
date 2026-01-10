'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Canvas, FabricObject, Rect, Circle, Triangle, Line, Path, IText, PencilBrush, ActiveSelection, Polygon, util, Control, Point, Image as FabricImage } from 'fabric';
import { Connector } from './connector';
import { StickyNote } from './sticky-note';
import { EditableShape } from './editable-shape';
import { ImageObject } from './image-object';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Slider } from '@/components/ui/slider';
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/components/ui/popover';
import {
    MousePointer2,
    Square,
    Circle as CircleIcon,
    Triangle as TriangleIcon,
    Minus,
    Type,
    Pencil,
    Eraser,
    Download,
    Upload,
    Trash2,
    Undo2,
    Redo2,
    ZoomIn,
    ZoomOut,
    Maximize,
    Palette,
    ArrowRight,
    ArrowUp,
    ArrowDown,
    Diamond,
    RectangleHorizontal,
    X,
    IterationCcw,
    Database,
    StickyNote as StickyNoteIcon,
    Cloud,
    Loader2,
    LogOut,
    Plus,
    Layout,
    ChevronRight,
    Settings2,
    Trash,
    Edit2,
    Image as ImageIcon,
    Sparkles,
    Send,
    Share2,
    Lock,
    Globe,
} from 'lucide-react';
import { signOut } from 'next-auth/react';
import { useRouter } from 'next/navigation';

type Tool = 'select' | 'rectangle' | 'circle' | 'triangle' | 'line' | 'text' | 'draw' | 'eraser' | 'connector' | 'diamond' | 'parallelogram' | 'rounded-rect' | 'database' | 'sticky-note' | 'image' | 'capsule';

const COLORS = [
    '#000000', '#ffffff', '#ef4444', '#f97316', '#f59e0b', '#eab308',
    '#84cc16', '#22c55e', '#10b981', '#14b8a6', '#06b6d4', '#0ea5e9',
    '#3b82f6', '#6366f1', '#8b5cf6', '#a855f7', '#d946ef', '#ec4899',
];

interface WhiteboardProps {
    initialBoardId?: string;
}

export default function Whiteboard({ initialBoardId }: WhiteboardProps) {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const fabricCanvasRef = useRef<Canvas | null>(null);
    const imageInputRef = useRef<HTMLInputElement>(null);
    const connectorRef = useRef<Connector>(new Connector());
    const [activeTool, setActiveTool] = useState<Tool>('select');
    const [strokeColor, setStrokeColor] = useState('#000000');
    const [fillColor, setFillColor] = useState('#3b82f6');
    const [strokeWidth, setStrokeWidth] = useState(2);
    const [isDrawing, setIsDrawing] = useState(false);
    const drawingObjectRef = useRef<FabricObject | null>(null);
    const [connectorSource, setConnectorSource] = useState<FabricObject | null>(null);
    const [selectedConnector, setSelectedConnector] = useState<Path | null>(null);
    const [popupPosition, setPopupPosition] = useState({ left: 0, top: 0 });
    const [connectorLabel, setConnectorLabel] = useState('');
    const [isSaving, setIsSaving] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [boards, setBoards] = useState<any[]>([]);
    const [publicBoards, setPublicBoards] = useState<any[]>([]);
    const [currentBoardId, setCurrentBoardId] = useState<string | null>(initialBoardId || null);
    const [boardName, setBoardName] = useState('Main Whiteboard');
    const [isEditingName, setIsEditingName] = useState(false);
    const [isSidebarOpen, setIsSidebarOpen] = useState(true);
    const [isCanvasReady, setIsCanvasReady] = useState(false);
    const [selectedObject, setSelectedObject] = useState<FabricObject | null>(null);
    const [objectToolbarPosition, setObjectToolbarPosition] = useState({ left: 0, top: 0 });
    const [objectInfo, setObjectInfo] = useState({ width: 0, height: 0, x: 0, y: 0 });
    const [isAiPanelOpen, setIsAiPanelOpen] = useState(false);
    const [aiPrompt, setAiPrompt] = useState('');
    const [isGeneratingAi, setIsGeneratingAi] = useState(false);
    const [isPublic, setIsPublic] = useState(false);
    const [isReadOnly, setIsReadOnly] = useState(false);
    const [isShareOpen, setIsShareOpen] = useState(false);
    const [activeTab, setActiveTab] = useState<'my-boards' | 'public-boards'>('my-boards');

    const router = useRouter();

    // Sync URL with current board
    useEffect(() => {
        if (currentBoardId) {
            const newUrl = `/board/${currentBoardId}`;
            if (window.location.pathname !== newUrl) {
                window.history.pushState(null, '', newUrl);
            }
        }
    }, [currentBoardId]);

    // Handle browser back/forward buttons
    useEffect(() => {
        const handlePopState = () => {
            const path = window.location.pathname;
            const match = path.match(/\/board\/([^\/]+)/);
            if (match && match[1]) {
                setCurrentBoardId(match[1]);
            } else if (path === '/') {
                // Handle going back to root (maybe clear board or load default)
                // For now, let's just let it be, or we could reload the page
            }
        };

        window.addEventListener('popstate', handlePopState);
        return () => window.removeEventListener('popstate', handlePopState);
    }, []);

    const activeToolRef = useRef<Tool>(activeTool);
    const strokeColorRef = useRef(strokeColor);
    const fillColorRef = useRef(fillColor);
    const strokeWidthRef = useRef(strokeWidth);
    const isDrawingRef = useRef(isDrawing);
    const [connectorType, setConnectorType] = useState<'curve' | 'u-shape'>('curve');
    const connectorSourceRef = useRef(connectorSource);
    const connectorTypeRef = useRef(connectorType);

    // Refs for advanced connector logic
    const tempLineRef = useRef<Path | null>(null);
    const tempHeadRef = useRef<Triangle | null>(null);
    const connectorPopupRef = useRef<HTMLDivElement>(null);
    const tempSourcePortRef = useRef<{ x: number; y: number } | null>(null);
    const hoverTargetRef = useRef<FabricObject | null>(null);
    const hoverPortMarkersRef = useRef<FabricObject[]>([]);

    useEffect(() => { activeToolRef.current = activeTool; }, [activeTool]);
    useEffect(() => { strokeColorRef.current = strokeColor; }, [strokeColor]);
    useEffect(() => { fillColorRef.current = fillColor; }, [fillColor]);
    useEffect(() => { strokeWidthRef.current = strokeWidth; }, [strokeWidth]);
    useEffect(() => { isDrawingRef.current = isDrawing; }, [isDrawing]);
    useEffect(() => { connectorSourceRef.current = connectorSource; }, [connectorSource]);
    useEffect(() => { connectorTypeRef.current = connectorType; }, [connectorType]);

    // Update connector selectability when tool changes
    useEffect(() => {
        if (!fabricCanvasRef.current) return;
        const canvas = fabricCanvasRef.current;
        const objects = canvas.getObjects();

        objects.forEach(obj => {
            if (connectorRef.current.isConnector(obj) && obj instanceof Path) {
                // Only update the line part of the connector
                const isConnectorLine = (obj as any).data?.isConnector === true;
                if (isConnectorLine) {
                    obj.set({
                        selectable: activeTool === 'select',
                        evented: true,
                        hoverCursor: activeTool === 'select' ? 'pointer' : 'default'
                    });
                }
            }
        });
        canvas.requestRenderAll();
    }, [activeTool]);

    // Helper for rendering connector ports
    const renderPort = (ctx: CanvasRenderingContext2D, left: number, top: number, styleOverride: any, fabricObject: FabricObject) => {
        ctx.save();
        ctx.translate(left, top);
        ctx.fillStyle = '#3498db';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 6, 0, 2 * Math.PI);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
    };

    const generateId = () => Math.random().toString(36).substring(2, 9);

    const fetchBoards = async () => {
        try {
            const response = await fetch('/api/whiteboards');
            if (response.ok) {
                const data = await response.json();
                // Handle both old format (array) and new format (object)
                if (Array.isArray(data)) {
                    setBoards(data);
                    setPublicBoards([]);
                } else {
                    setBoards(data.myWhiteboards || []);
                    setPublicBoards(data.publicWhiteboards || []);
                }

                if (!currentBoardId && data.myWhiteboards && data.myWhiteboards.length > 0) {
                    setCurrentBoardId(data.myWhiteboards[0]._id);
                    setBoardName(data.myWhiteboards[0].name);
                } else if (!currentBoardId && Array.isArray(data) && data.length > 0) {
                    setCurrentBoardId(data[0]._id);
                    setBoardName(data[0].name);
                }
            }
        } catch (error) {
            console.error('Failed to fetch boards:', error);
        }
    };

    const createNewBoard = async () => {
        setIsLoading(true);
        try {
            const response = await fetch('/api/whiteboards', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name: 'New Whiteboard' }),
            });
            const newBoard = await response.json();
            if (newBoard._id) {
                setBoards(prev => [newBoard, ...prev]);
                setCurrentBoardId(newBoard._id);
                setBoardName(newBoard.name);
            }
        } catch (error) {
            console.error('Failed to create board:', error);
        } finally {
            setIsLoading(false);
        }
    };

    const switchBoard = async (id: string) => {
        if (id === currentBoardId) return;

        // Save current board before switching
        if (currentBoardId) {
            await saveWhiteboard();
        }

        setCurrentBoardId(id);
        const board = boards.find(b => b._id === id);
        if (board) setBoardName(board.name);
    };

    const deleteBoard = async (id: string, e: React.MouseEvent) => {
        e.stopPropagation();
        if (!confirm('Are you sure you want to delete this board?')) return;

        try {
            await fetch(`/api/whiteboards/${id}`, { method: 'DELETE' });
            const updatedBoards = boards.filter(b => b._id !== id);
            setBoards(updatedBoards);

            if (currentBoardId === id) {
                if (updatedBoards.length > 0) {
                    switchBoard(updatedBoards[0]._id);
                } else {
                    setCurrentBoardId(null);
                    setBoardName('No Board Selected');
                    if (fabricCanvasRef.current) {
                        fabricCanvasRef.current.clear();
                        connectorRef.current.clear();
                    }
                }
            }
        } catch (error) {
            console.error('Failed to delete board:', error);
        }
    };

    const saveWhiteboard = async () => {
        if (!fabricCanvasRef.current || !currentBoardId) return;
        setIsSaving(true);
        console.log('Saving whiteboard...', currentBoardId);
        try {
            const canvasData = (fabricCanvasRef.current as any).toJSON(['data']);
            const connectorMetadata = connectorRef.current.getMetadata();

            const response = await fetch(`/api/whiteboards/${currentBoardId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name: boardName, canvasData, connectorMetadata, isPublic, isReadOnly }),
            });

            if (!response.ok) {
                throw new Error(`Failed to save: ${response.statusText}`);
            }

            console.log('Whiteboard saved successfully');
            // Update board name in list if it changed
            setBoards(prev => prev.map(b => b._id === currentBoardId ? { ...b, name: boardName } : b));
        } catch (error) {
            console.error('Failed to save whiteboard:', error);
        } finally {
            setIsSaving(false);
        }
    };

    const loadWhiteboard = async (id?: string) => {
        const boardId = id || currentBoardId;
        if (!fabricCanvasRef.current || !boardId) return;
        setIsLoading(true);
        console.log('Loading whiteboard...', boardId);
        try {
            const response = await fetch(`/api/whiteboards/${boardId}`);
            if (response.status === 401 || response.status === 403) {
                if (initialBoardId) {
                    // If we are on a specific board page and unauthorized, it means it's private
                    alert("You do not have access to this private board.");
                    window.location.href = '/'; // Redirect to home
                    return;
                }
            }
            if (!response.ok) {
                throw new Error(`Failed to load: ${response.statusText}`);
            }
            const data = await response.json();



            const canvas = fabricCanvasRef.current;
            connectorRef.current.clear();
            canvas.clear();
            canvas.backgroundColor = '#ffffff';

            if (data && data.canvasData && Object.keys(data.canvasData).length > 0) {
                // Filter out legacy connectors from canvas data to prevent duplicates
                if (data.canvasData.objects) {
                    data.canvasData.objects = data.canvasData.objects.filter((obj: any) =>
                        !obj.data?.isConnector && !obj.data?.isConnectorHead && !obj.data?.isConnectorLabel
                    );
                }

                console.log('Loading canvas data...');
                await canvas.loadFromJSON(data.canvasData);
                console.log('Canvas data loaded');

                // Re-establish connectors
                if (data.connectorMetadata) {
                    const objects = canvas.getObjects();
                    data.connectorMetadata.forEach((meta: any) => {
                        const source = objects.find(obj => (obj as any).data?.uid === meta.sourceId);
                        const target = objects.find(obj => (obj as any).data?.uid === meta.targetId);

                        if ((source || meta.startPoint) && (target || meta.endPoint)) {
                            const conn = connectorRef.current.createConnector(
                                source || null,
                                target || null,
                                meta.sourcePort || null,
                                meta.targetPort || null,
                                meta.startPoint || null,
                                meta.endPoint || null,
                                meta.strokeColor,
                                meta.strokeWidth,
                                meta.type || 'curve'
                            );
                            canvas.add(conn.line);
                            canvas.add(conn.head);
                            setupObjectControls(conn.line);
                            setupObjectControls(conn.head);
                            canvas.sendObjectToBack(conn.line);
                            canvas.bringObjectToFront(conn.head);

                            if (meta.label) {
                                connectorRef.current.setLabel(conn.line, meta.label);
                            }
                        }
                    });
                }
            }
            setBoardName(data.name);
            setIsPublic(data.isPublic || false);
            setIsReadOnly(data.isReadOnly || false);
            canvas.renderAll();
        } catch (error) {
            console.error('Failed to load whiteboard:', error);
        } finally {
            setIsLoading(false);
        }
    };

    const clearHoverState = (canvas: Canvas) => {
        if (hoverTargetRef.current) {
            hoverTargetRef.current.set('opacity', 1);
            hoverTargetRef.current = null;
        }
        hoverPortMarkersRef.current.forEach(m => canvas.remove(m));
        hoverPortMarkersRef.current = [];
    };

    const changeObjectFillColor = (color: string) => {
        if (!selectedObject || !fabricCanvasRef.current) return;

        if (selectedObject.type === 'sticky-note' || selectedObject.type === 'editable-shape') {
            const group = selectedObject as any;
            const bg = group.getObjects()[0];
            if (bg) {
                bg.set('fill', color);
            }
        } else {
            selectedObject.set('fill', color);
        }
        fabricCanvasRef.current.renderAll();
    };

    const changeObjectStrokeColor = (color: string) => {
        if (!selectedObject || !fabricCanvasRef.current) return;

        if (selectedObject.type === 'sticky-note' || selectedObject.type === 'editable-shape') {
            const group = selectedObject as any;
            const bg = group.getObjects()[0];
            if (bg) {
                bg.set('stroke', color);
            }
        } else {
            selectedObject.set('stroke', color);
        }
        fabricCanvasRef.current.renderAll();
    };

    const updateHoverTarget = (canvas: Canvas, x: number, y: number, excludeObjects: FabricObject[]) => {
        let foundTarget = null;
        const objects = canvas.getObjects();
        for (let i = objects.length - 1; i >= 0; i--) {
            const obj = objects[i];
            if (excludeObjects.includes(obj) || hoverPortMarkersRef.current.includes(obj)) continue;
            if (connectorRef.current.isConnector(obj)) continue;
            if (obj.containsPoint(new Point(x, y))) {
                foundTarget = obj;
                break;
            }
        }

        if (foundTarget !== hoverTargetRef.current) {
            clearHoverState(canvas);

            if (foundTarget) {
                hoverTargetRef.current = foundTarget;
                foundTarget.set('opacity', 0.7);

                const ports = [
                    { x: 0, y: -0.5 }, { x: 0.5, y: 0 }, { x: 0, y: 0.5 }, { x: -0.5, y: 0 }
                ];
                const tMatrix = foundTarget.calcTransformMatrix();

                ports.forEach(p => {
                    const pt = util.transformPoint(
                        new Point(p.x * foundTarget.width, p.y * foundTarget.height),
                        tMatrix
                    );

                    const marker = new Circle({
                        left: pt.x,
                        top: pt.y,
                        radius: 5,
                        fill: '#3498db',
                        stroke: 'white',
                        strokeWidth: 1,
                        originX: 'center',
                        originY: 'center',
                        selectable: false,
                        evented: false
                    });
                    canvas.add(marker);
                    canvas.bringObjectToFront(marker);
                    hoverPortMarkersRef.current.push(marker);
                });
            }
        }
        return foundTarget;
    };

    const onPortDrag = (eventData: any, transform: any, x: number, y: number, portX: number, portY: number) => {
        const target = transform.target;
        const canvas = target.canvas;
        if (!canvas) return false;

        const matrix = target.calcTransformMatrix();
        const pStart = util.transformPoint(
            new Point(portX * target.width, portY * target.height),
            matrix
        );
        const n1 = connectorRef.current.getPortNormal(portX, portY);
        const n2 = { x: -n1.x, y: -n1.y };

        const curve = connectorTypeRef.current === 'u-shape'
            ? connectorRef.current.getOrthogonalData(pStart, { x, y }, n1, n2)
            : connectorRef.current.getCurveData(pStart, { x, y }, n1, n2);

        if (tempLineRef.current) {
            canvas.remove(tempLineRef.current);
        }

        const tempLine = new Path(curve.path, {
            stroke: strokeColorRef.current,
            strokeWidth: strokeWidthRef.current,
            fill: '',
            selectable: false,
            evented: false,
            opacity: 0.5
        });
        tempLineRef.current = tempLine;
        canvas.add(tempLine);

        if (!tempHeadRef.current) {
            const tempHead = new Triangle({
                width: 10 + strokeWidthRef.current,
                height: 10 + strokeWidthRef.current,
                fill: strokeColorRef.current,
                left: x,
                top: y,
                originX: 'center',
                originY: 'center',
                angle: 0,
                selectable: false,
                evented: false,
                opacity: 0.5
            });
            tempHeadRef.current = tempHead;
            canvas.add(tempHead);
            tempSourcePortRef.current = { x: portX, y: portY };
        }

        const angle = Math.atan2(y - curve.cp2.y, x - curve.cp2.x) * 180 / Math.PI;
        tempHeadRef.current!.set({ left: x, top: y, angle: angle + 90 });
        canvas.bringObjectToFront(tempHeadRef.current!);

        updateHoverTarget(canvas, x, y, [target, tempLineRef.current!, tempHeadRef.current!]);

        canvas.requestRenderAll();
        return true;
    };

    const onPortDrop = (eventData: any, transform: any, x: number, y: number) => {
        const source = transform.target;
        const canvas = source.canvas;
        if (!canvas) return true;

        clearHoverState(canvas);

        let target = null;
        let targetPort = null;

        const objects = canvas.getObjects();
        for (let i = objects.length - 1; i >= 0; i--) {
            const obj = objects[i];
            if (obj === source || obj === tempLineRef.current || obj === tempHeadRef.current) continue;
            if (connectorRef.current.isConnector(obj)) continue;
            if (obj.containsPoint(new Point(x, y))) {
                target = obj;
                break;
            }
        }

        if (target) {
            const ports = [
                { x: 0, y: -0.5 }, { x: 0.5, y: 0 }, { x: 0, y: 0.5 }, { x: -0.5, y: 0 }
            ];

            let minD = Infinity;
            let bestP = null;

            const matrix = target.calcTransformMatrix();
            ports.forEach(p => {
                const pt = util.transformPoint(
                    new Point(p.x * target.width, p.y * target.height),
                    matrix
                );
                const d = Math.hypot(pt.x - x, pt.y - y);
                if (d < minD) {
                    minD = d;
                    bestP = p;
                }
            });
            targetPort = bestP;
        }

        if (target && targetPort && tempLineRef.current && tempSourcePortRef.current) {
            const conn = connectorRef.current.createConnector(
                source,
                target,
                tempSourcePortRef.current,
                targetPort,
                null,
                null,
                strokeColorRef.current,
                strokeWidthRef.current,
                connectorTypeRef.current
            );
            canvas.add(conn.line);
            canvas.add(conn.head);
            setupObjectControls(conn.line);
            setupObjectControls(conn.head);
            canvas.sendObjectToBack(conn.line);
            canvas.bringObjectToFront(conn.head);
        }

        if (tempLineRef.current) canvas.remove(tempLineRef.current);
        if (tempHeadRef.current) canvas.remove(tempHeadRef.current);
        tempLineRef.current = null;
        tempHeadRef.current = null;
        tempSourcePortRef.current = null;

        canvas.requestRenderAll();
        return true;
    };

    const setupObjectControls = (obj: FabricObject) => {
        const isConnectorPart = connectorRef.current.isConnector(obj);

        if (isConnectorPart) {
            const isConnectorLine = obj instanceof Path && (obj as any).data?.isConnector === true;
            if (!isConnectorLine) {
                obj.set({
                    selectable: false,
                    evented: false,
                    hasControls: false,
                    hasBorders: false,
                    lockMovementX: true,
                    lockMovementY: true
                });
            } else {
                obj.set({
                    selectable: activeToolRef.current === 'select',
                    evented: true,
                    hasControls: false,
                    hasBorders: false,
                    lockMovementX: true,
                    lockMovementY: true,
                    lockScalingX: true,
                    lockScalingY: true,
                    lockRotation: true,
                    lockSkewingX: true,
                    lockSkewingY: true,
                    hoverCursor: 'pointer',
                    moveCursor: 'default'
                });
            }
            return;
        }

        if (obj.type === 'sticky-note') return;

        if (!obj.controls.portTop) {
            const createPort = (x: number, y: number, offsetX = 0, offsetY = 0) => {
                return new Control({
                    x, y, offsetX, offsetY,
                    cursorStyle: 'crosshair',
                    actionHandler: (e, t, px, py) => onPortDrag(e, t, px, py, x, y),
                    mouseUpHandler: onPortDrop,
                    render: renderPort,
                    actionName: 'connector'
                });
            };

            obj.controls.portTop = createPort(0, -0.5, 0, -10);
            obj.controls.portBottom = createPort(0, 0.5, 0, 10);
            obj.controls.portLeft = createPort(-0.5, 0, -10, 0);
            obj.controls.portRight = createPort(0.5, 0, 10, 0);
        }
    };

    // Initialize canvas once
    useEffect(() => {
        if (!canvasRef.current || fabricCanvasRef.current) return;

        const canvas = new Canvas(canvasRef.current, {
            width: window.innerWidth - 100,
            height: window.innerHeight - 100,
            backgroundColor: '#ffffff',
        });

        fabricCanvasRef.current = canvas;

        // Handle window resize
        const handleResize = () => {
            if (fabricCanvasRef.current && containerRef.current) {
                const width = containerRef.current.clientWidth;
                const height = containerRef.current.clientHeight;
                fabricCanvasRef.current.setDimensions({ width, height });
                fabricCanvasRef.current.renderAll();
            }
        };

        // Initial size
        handleResize();

        window.addEventListener('resize', handleResize);

        // Track object movement to update connectors
        const updateConnectors = (e: any) => {
            if (e.target) connectorRef.current.updateConnectorsForObject(e.target);
            canvas.renderAll();
        };

        canvas.on('object:moving', updateConnectors);
        canvas.on('object:scaling', updateConnectors);
        canvas.on('object:rotating', updateConnectors);
        canvas.on('object:skewing', updateConnectors);

        canvas.on('object:modified', updateConnectors);

        // Update object toolbar position during transformations
        const updateObjectToolbar = (e: any) => {
            if (e.target && selectedObject === e.target) {
                const boundingRect = e.target.getBoundingRect();
                setObjectToolbarPosition({
                    left: boundingRect.left + boundingRect.width / 2,
                    top: boundingRect.top - 10
                });
                setObjectInfo({
                    width: Math.round(e.target.getScaledWidth()),
                    height: Math.round(e.target.getScaledHeight()),
                    x: Math.round(e.target.left || 0),
                    y: Math.round(e.target.top || 0)
                });
            }
        };

        canvas.on('object:moving', updateObjectToolbar);
        canvas.on('object:scaling', updateObjectToolbar);
        canvas.on('object:rotating', updateObjectToolbar);

        // Prevent connector movement - block the transform before it happens
        canvas.on('before:transform', (e: any) => {
            const target = e.transform?.target;
            if (!target) return;

            const isConnector = connectorRef.current.isConnector(target);
            const isConnectorGroup = target.type === 'activeSelection' &&
                (target as any).getObjects().every((obj: any) => connectorRef.current.isConnector(obj));

            if (isConnector || isConnectorGroup) {
                const action = e.transform.action;
                if (action === 'drag') {
                    return false;
                }
            }
        });

        // Enforce lock properties on connectors when added
        canvas.on('object:added', (e) => {
            if (e.target && connectorRef.current.isConnector(e.target)) {
                e.target.set({
                    selectable: false,
                    evented: false,
                    hasControls: false,
                    hasBorders: false,
                    lockMovementX: true,
                    lockMovementY: true,
                    lockScalingX: true,
                    lockScalingY: true,
                    lockRotation: true,
                    lockSkewingX: true,
                    lockSkewingY: true,
                });
            }
        });

        canvas.on('object:removed', (options) => {
            const obj = options.target;
            if (!obj) return;

            const isConnectorLine = obj instanceof Path && (obj as any).data?.isConnector === true;

            if (isConnectorLine) {
                connectorRef.current.removeConnector(obj);
            } else if (!connectorRef.current.isConnector(obj)) {
                // If it's a regular object (like a sticky note), remove its connectors
                connectorRef.current.removeConnectorsForObject(obj);
            }
        });

        canvas.on('object:added', (options) => {
            const obj = options.target;
            if (obj) {
                if (!(obj as any).data?.uid) {
                    if (!(obj as any).data) (obj as any).data = {};
                    (obj as any).data.uid = generateId();
                }
                setupObjectControls(obj);
            }
        });

        // Handle double click for sticky notes, editable shapes, and connectors
        canvas.on('mouse:dblclick', (options) => {
            const pointer = canvas.getScenePoint(options.e);

            // Check if we clicked on a connector
            const objects = canvas.getObjects();
            for (const obj of objects) {
                if (connectorRef.current.isConnector(obj) && obj instanceof Path) {
                    const path = obj as Path;
                    // Check if click is near the path
                    if (path.containsPoint(pointer)) {
                        setSelectedConnector(path);
                        const boundingRect = path.getBoundingRect();
                        setPopupPosition({
                            left: boundingRect.left + boundingRect.width / 2,
                            top: boundingRect.top - 50
                        });
                        const conn = connectorRef.current.getConnection(path);
                        setConnectorLabel(conn?.label?.getObjects()[1] instanceof IText ? (conn.label.getObjects()[1] as IText).text : '');
                        return;
                    }
                }
            }

            // Handle editable objects
            const target = options.target as any;
            if (target) {
                let editableObj = null;
                if (target.type === 'sticky-note' || target.type === 'editable-shape') {
                    editableObj = target;
                } else if (target.group && (target.group.type === 'sticky-note' || target.group.type === 'editable-shape')) {
                    editableObj = target.group;
                } else if (target instanceof StickyNote || target instanceof EditableShape) {
                    editableObj = target;
                }

                if (editableObj && typeof editableObj.enterEditing === 'function') {
                    editableObj.enterEditing();
                }
            } else {
                // Create sticky note on double click in empty space
                const sticky = new StickyNote('Double click to edit', {
                    left: pointer.x,
                    top: pointer.y,
                    width: 200,
                    height: 200,
                    fill: fillColorRef.current || '#fef08a'
                });
                canvas.add(sticky);
                canvas.setActiveObject(sticky);
                // We need to wait for the object to be fully added/rendered before entering editing
                // but enterEditing handles its own state.
                // However, since we just added it, let's make sure it's selected.
                sticky.enterEditing();
                canvas.renderAll();
            }
        });

        // Handle selection for object toolbar
        const handleSelection = (e: any) => {
            const selection = e.selected || [];
            const connectors = selection.filter((obj: any) => connectorRef.current.isConnector(obj));
            const others = selection.filter((obj: any) => !connectorRef.current.isConnector(obj));

            if (connectors.length > 0) {
                // We need to handle this on the next tick to ensure the selection is fully established
                setTimeout(() => {
                    const activeObj = canvas.getActiveObject();
                    if (activeObj && activeObj.type === 'activeSelection') {
                        if (others.length > 0) {
                            // Mixed selection: Remove connectors from the selection
                            // This ensures that moving the selection only moves the shapes,
                            // and the connectors update automatically to follow them.
                            connectors.forEach((c: any) => {
                                (activeObj as any).removeWithUpdate(c);
                            });
                        } else {
                            // Only connectors selected: Lock the group movement
                            // This prevents dragging a group of connectors away from their objects
                            activeObj.set({
                                lockMovementX: true,
                                lockMovementY: true,
                                lockScalingX: true,
                                lockScalingY: true,
                                lockRotation: true,
                                lockSkewingX: true,
                                lockSkewingY: true,
                            });
                        }
                        canvas.requestRenderAll();
                    }
                }, 0);
            }

            const obj = e.selected?.[0] || e.target;
            if (obj && !connectorRef.current.isConnector(obj)) {
                setSelectedObject(obj);
                const boundingRect = obj.getBoundingRect();
                setObjectToolbarPosition({
                    left: boundingRect.left + boundingRect.width / 2,
                    top: boundingRect.top - 10
                });
                setObjectInfo({
                    width: Math.round(obj.getScaledWidth()),
                    height: Math.round(obj.getScaledHeight()),
                    x: Math.round(obj.left || 0),
                    y: Math.round(obj.top || 0)
                });
            } else {
                setSelectedObject(null);
            }
        };

        canvas.on('selection:created', handleSelection);
        canvas.on('selection:updated', handleSelection);
        canvas.on('selection:cleared', () => {
            setSelectedObject(null);
        });

        // Close connector popup when clicking elsewhere (but not on the popup itself)
        canvas.on('mouse:down', (options) => {
            // Check if click is on the popup element
            const clickEvent = options.e as MouseEvent;
            if (connectorPopupRef.current && connectorPopupRef.current.contains(clickEvent.target as Node)) {
                return; // Don't close if clicking inside the popup
            }

            const pointer = canvas.getScenePoint(options.e);
            let clickedOnConnector = false;

            const objects = canvas.getObjects();
            for (const obj of objects) {
                if (connectorRef.current.isConnector(obj) && obj instanceof Path) {
                    const path = obj as Path;
                    if (path.containsPoint(pointer)) {
                        clickedOnConnector = true;
                        break;
                    }
                }
            }

            if (!clickedOnConnector && selectedConnector) {
                setSelectedConnector(null);
            }
        });

        // Mouse event handlers
        const handleMouseDown = (options: any) => {
            const canvas = fabricCanvasRef.current;
            if (!canvas) return;
            const target = options.target;
            const currentTool = activeToolRef.current;

            if (target && currentTool !== 'select' && currentTool !== 'eraser' && currentTool !== 'connector') {
                if (!connectorRef.current.isConnector(target)) {
                    setActiveTool('select');
                    setTimeout(() => {
                        if (fabricCanvasRef.current) {
                            fabricCanvasRef.current.setActiveObject(target);
                            fabricCanvasRef.current.renderAll();
                        }
                    }, 0);
                    return;
                }
            }

            if (currentTool === 'select') return;

            setIsDrawing(true);
            const pointer = canvas.getScenePoint(options.e);
            const x = pointer.x;
            const y = pointer.y;

            switch (currentTool) {
                case 'rectangle':
                    const rect = new Rect({ width: 100, height: 100, fill: fillColorRef.current, stroke: strokeColorRef.current, strokeWidth: strokeWidthRef.current });
                    const editableRect = new EditableShape(rect, '', { left: x, top: y, selectable: false, evented: false });
                    drawingObjectRef.current = editableRect;
                    canvas.add(editableRect);
                    break;
                case 'rounded-rect':
                    const roundedRect = new Rect({ width: 100, height: 100, rx: 20, ry: 20, fill: fillColorRef.current, stroke: strokeColorRef.current, strokeWidth: strokeWidthRef.current });
                    const editableRoundedRect = new EditableShape(roundedRect, '', { left: x, top: y, selectable: false, evented: false });
                    drawingObjectRef.current = editableRoundedRect;
                    canvas.add(editableRoundedRect);
                    break;
                case 'diamond':
                    const diamond = new Path('M 50 0 L 100 50 L 50 100 L 0 50 Z', { width: 100, height: 100, fill: fillColorRef.current, stroke: strokeColorRef.current, strokeWidth: strokeWidthRef.current });
                    const editableDiamond = new EditableShape(diamond, '', { left: x, top: y, selectable: false, evented: false });
                    drawingObjectRef.current = editableDiamond;
                    canvas.add(editableDiamond);
                    break;
                case 'parallelogram':
                    const parallelogram = new Path('M 20 0 L 100 0 L 80 100 L 0 100 Z', { width: 100, height: 100, fill: fillColorRef.current, stroke: strokeColorRef.current, strokeWidth: strokeWidthRef.current });
                    const editableParallelogram = new EditableShape(parallelogram, '', { left: x, top: y, selectable: false, evented: false });
                    drawingObjectRef.current = editableParallelogram;
                    canvas.add(editableParallelogram);
                    break;
                case 'circle':
                    const circle = new Circle({ radius: 50, fill: fillColorRef.current, stroke: strokeColorRef.current, strokeWidth: strokeWidthRef.current });
                    const editableCircle = new EditableShape(circle, '', { left: x, top: y, selectable: false, evented: false });
                    drawingObjectRef.current = editableCircle;
                    canvas.add(editableCircle);
                    break;
                case 'triangle':
                    const triangle = new Triangle({ width: 100, height: 100, fill: fillColorRef.current, stroke: strokeColorRef.current, strokeWidth: strokeWidthRef.current });
                    const editableTriangle = new EditableShape(triangle, '', { left: x, top: y, selectable: false, evented: false });
                    drawingObjectRef.current = editableTriangle;
                    canvas.add(editableTriangle);
                    break;
                case 'line':
                    const line = new Line([x, y, x, y], { stroke: strokeColorRef.current, strokeWidth: strokeWidthRef.current, selectable: false, evented: false });
                    drawingObjectRef.current = line;
                    canvas.add(line);
                    break;
                case 'database':
                    const db = new Path('M 0 15 A 50 15 0 1 1 100 15 V 85 A 50 15 0 1 1 0 85 Z M 0 15 A 50 15 0 1 0 100 15', { width: 100, height: 100, fill: fillColorRef.current, stroke: strokeColorRef.current, strokeWidth: strokeWidthRef.current });
                    const editableDb = new EditableShape(db, '', { left: x, top: y, selectable: false, evented: false });
                    drawingObjectRef.current = editableDb;
                    canvas.add(editableDb);
                    break;
                case 'capsule':
                    const capsule = new Rect({ width: 120, height: 60, rx: 30, ry: 30, fill: fillColorRef.current, stroke: strokeColorRef.current, strokeWidth: strokeWidthRef.current });
                    const editableCapsule = new EditableShape(capsule, '', { left: x, top: y, selectable: false, evented: false });
                    drawingObjectRef.current = editableCapsule;
                    canvas.add(editableCapsule);
                    break;
                case 'sticky-note':
                    const sticky = new StickyNote('Double click to edit', { left: x, top: y, width: 0, height: 0, fill: fillColorRef.current || '#fef08a', selectable: false, evented: false, data: { startX: x, startY: y } } as any);
                    drawingObjectRef.current = sticky;
                    canvas.add(sticky);
                    break;
                case 'text':
                    const text = new IText('Double click to edit', { left: x, top: y, fill: strokeColorRef.current, fontSize: 20, fontFamily: 'Inter, sans-serif' });
                    canvas.add(text);
                    text.set({ selectable: true });
                    canvas.setActiveObject(text);
                    text.enterEditing();
                    setActiveTool('select');
                    break;
                case 'draw':
                    canvas.isDrawingMode = true;
                    const brush = new PencilBrush(canvas);
                    brush.color = strokeColorRef.current;
                    brush.width = strokeWidthRef.current;
                    canvas.freeDrawingBrush = brush;
                    break;
                case 'eraser':
                    const eraserTarget = canvas.findTarget(options.e);
                    if (eraserTarget && typeof eraserTarget === 'object' && 'target' in eraserTarget && eraserTarget.target) {
                        canvas.remove(eraserTarget.target);
                    }
                    break;
                case 'connector':
                    const clickedTarget = canvas.findTarget(options.e);
                    let sourceObj = null;
                    if (clickedTarget && typeof clickedTarget === 'object' && 'target' in clickedTarget && clickedTarget.target) {
                        const clickedObject = clickedTarget.target;
                        if (!connectorRef.current.isConnector(clickedObject)) {
                            sourceObj = clickedObject;
                        }
                    }
                    setConnectorSource(sourceObj);
                    const tempLine = new Line([x, y, x, y], { stroke: strokeColorRef.current, strokeWidth: strokeWidthRef.current, strokeDashArray: [5, 5], selectable: false, evented: false, opacity: 0.5 });
                    drawingObjectRef.current = tempLine;
                    canvas.add(tempLine);
                    break;
            }
            canvas.renderAll();
        };


        const handleMouseMove = (options: any) => {
            if (!isDrawingRef.current || !drawingObjectRef.current) return;
            const canvas = fabricCanvasRef.current;
            if (!canvas) return;
            const pointer = canvas.getScenePoint(options.e);
            const x = pointer.x;
            const y = pointer.y;

            switch (activeToolRef.current) {
                case 'rectangle':
                case 'rounded-rect':
                case 'diamond':
                case 'parallelogram':
                case 'database':
                case 'triangle':
                    const editable = drawingObjectRef.current as EditableShape;
                    const shape = editable.getObjects()[0];
                    const sL = editable.left || 0, sT = editable.top || 0;
                    const w = Math.abs(x - sL), h = Math.abs(y - sT);

                    editable.set({ left: (x + sL) / 2, top: (y + sT) / 2, width: w, height: h });
                    shape.set({ width: w, height: h, left: 0, top: 0 });
                    if (shape instanceof Path) {
                        shape.set({ scaleX: w / 100, scaleY: h / 100 });
                    }
                    editable.getText().set({ left: 0, top: 0, width: Math.max(w - 20, 1) });
                    editable.setCoords();
                    break;
                case 'circle':
                    const editableCircle = drawingObjectRef.current as EditableShape;
                    const circle = editableCircle.getObjects()[0] as Circle;
                    const radius = Math.sqrt(Math.pow(x - (editableCircle.left || 0), 2) + Math.pow(y - (editableCircle.top || 0), 2));
                    circle.set({ radius });
                    editableCircle.set({ width: radius * 2, height: radius * 2 });
                    editableCircle.getText().set({ width: Math.max(radius * 2 - 20, 1) });
                    editableCircle.setCoords();
                    break;
                case 'sticky-note':
                    const sticky = drawingObjectRef.current as any;
                    const sX = sticky.data?.startX ?? sticky.left ?? 0, sY = sticky.data?.startY ?? sticky.top ?? 0;
                    const stickyW = Math.abs(x - sX), stickyH = Math.abs(y - sY);
                    sticky.set({ left: (x + sX) / 2, top: (y + sY) / 2, width: stickyW, height: stickyH });
                    sticky.getBackground().set({ width: stickyW, height: stickyH, left: 0, top: 0 });
                    sticky.getText().set({ left: 0, top: 0, width: Math.max(stickyW - 40, 1) });
                    sticky.setCoords();
                    break;
                case 'line':
                case 'connector':
                    (drawingObjectRef.current as Line).set({ x2: x, y2: y });
                    if (activeToolRef.current === 'connector' && connectorSourceRef.current) {
                        updateHoverTarget(canvas, x, y, [connectorSourceRef.current, drawingObjectRef.current!]);
                    }
                    break;
            }
            canvas.renderAll();
        };

        const handleMouseUp = (options: any) => {
            const canvas = fabricCanvasRef.current;
            if (!canvas) return;
            const currentTool = activeToolRef.current;
            const currentConnectorSource = connectorSourceRef.current;

            if (currentTool === 'connector' && drawingObjectRef.current) {
                const pointer = canvas.getScenePoint(options.e);
                const startLine = drawingObjectRef.current as Line;
                const startPoint = { x: startLine.x1!, y: startLine.y1! };

                let target = hoverTargetRef.current;
                let targetPort = { x: -0.5, y: 0 }; // Default

                // Try to find target if not hovering
                if (!target) {
                    const objects = canvas.getObjects();
                    for (let i = objects.length - 1; i >= 0; i--) {
                        const obj = objects[i];
                        if (obj === drawingObjectRef.current || connectorRef.current.isConnector(obj)) continue;
                        if (obj.containsPoint(pointer)) {
                            target = obj;
                            break;
                        }
                    }
                }

                if (target) {
                    const t = target;
                    const ports = [
                        { x: 0, y: -0.5 }, { x: 0.5, y: 0 }, { x: 0, y: 0.5 }, { x: -0.5, y: 0 }
                    ];
                    let minD = Infinity;
                    const matrix = t.calcTransformMatrix();
                    ports.forEach(p => {
                        const pt = util.transformPoint(
                            new Point(p.x * (t.width || 0), p.y * (t.height || 0)),
                            matrix
                        );
                        const d = Math.hypot(pt.x - pointer.x, pt.y - pointer.y);
                        if (d < minD) {
                            minD = d;
                            targetPort = p;
                        }
                    });
                }

                // Prevent connecting to self if source is object
                if (target && currentConnectorSource && target === currentConnectorSource) {
                    target = null;
                }

                const conn = connectorRef.current.createConnector(
                    currentConnectorSource || null,
                    target || null,
                    currentConnectorSource ? { x: 0.5, y: 0 } : null, // Default source port for click-move-click
                    target ? targetPort : null,
                    currentConnectorSource ? null : startPoint,
                    target ? null : { x: pointer.x, y: pointer.y },
                    strokeColorRef.current,
                    strokeWidthRef.current
                );
                canvas.add(conn.line);
                canvas.add(conn.head);
                setupObjectControls(conn.line);
                setupObjectControls(conn.head);
                canvas.sendObjectToBack(conn.line);
                canvas.bringObjectToFront(conn.head);

                clearHoverState(canvas);
                if (drawingObjectRef.current) canvas.remove(drawingObjectRef.current);
                setConnectorSource(null);
            }

            if (currentTool === 'sticky-note' && isDrawingRef.current) setActiveTool('select');
            setIsDrawing(false);
            drawingObjectRef.current = null;
            if (currentTool === 'draw') canvas.isDrawingMode = false;
            canvas.renderAll();
        };

        const handleMouseOver = (options: any) => {
            const canvas = fabricCanvasRef.current;
            if (!canvas || activeToolRef.current !== 'select' || isDrawingRef.current) return;
            const target = options.target;
            if (target && !connectorRef.current.isConnector(target)) {
                if (canvas.getActiveObject() !== target) {
                    canvas.setActiveObject(target);
                    canvas.renderAll();
                }
            }
        };

        canvas.on('mouse:down', handleMouseDown);
        canvas.on('mouse:move', handleMouseMove);
        canvas.on('mouse:up', handleMouseUp);
        canvas.on('mouse:over', handleMouseOver);
        setIsCanvasReady(true);


        return () => {
            window.removeEventListener('resize', handleResize);
            if (fabricCanvasRef.current) {
                fabricCanvasRef.current.dispose();
                fabricCanvasRef.current = null;
            }
        };
    }, []);

    useEffect(() => {
        fetchBoards();
    }, []);

    // Load board when currentBoardId changes
    useEffect(() => {
        if (currentBoardId && isCanvasReady) {
            loadWhiteboard(currentBoardId);
        }
    }, [currentBoardId, isCanvasReady]);

    // Handle resize when sidebar toggles
    useEffect(() => {
        const timer = setTimeout(() => {
            if (fabricCanvasRef.current && containerRef.current) {
                const width = containerRef.current.clientWidth;
                const height = containerRef.current.clientHeight;
                fabricCanvasRef.current.setDimensions({ width, height });
                fabricCanvasRef.current.renderAll();
            }
        }, 300); // Wait for sidebar transition
        return () => clearTimeout(timer);
    }, [isSidebarOpen]);

    // Auto-save every 60 seconds
    useEffect(() => {
        if (!currentBoardId) return;

        const timer = setInterval(() => {
            if (!isSaving) {
                saveWhiteboard();
            }
        }, 60000);
        return () => clearInterval(timer);
    }, [currentBoardId]);

    // Update canvas settings when tool changes
    useEffect(() => {
        const canvas = fabricCanvasRef.current;
        if (!canvas) return;

        canvas.selection = activeTool === 'select';
        canvas.isDrawingMode = activeTool === 'draw';
        canvas.defaultCursor = activeTool === 'select' ? 'default' : 'crosshair';
        canvas.hoverCursor = activeTool === 'select' ? 'move' : 'crosshair';

        canvas.forEachObject((obj) => {
            const isConnectorPart = connectorRef.current.isConnector(obj);
            const isConnectorLine = obj instanceof Path && (obj as any).data?.isConnector === true;

            // Make all connector parts completely non-selectable
            if (isConnectorPart) {
                obj.selectable = false;
                obj.evented = false;
                obj.hasControls = false;
                obj.hasBorders = false;
                obj.lockMovementX = true;
                obj.lockMovementY = true;
            } else {
                obj.selectable = activeTool === 'select';
                obj.evented = true;

                if (activeTool === 'select') {
                    obj.hasControls = true;
                    obj.hasBorders = true;
                    setupObjectControls(obj);
                } else {
                    obj.hasControls = false;
                    obj.hasBorders = false;
                }
            }
        });

        if (activeTool !== 'select') {
            canvas.discardActiveObject();
        }

        canvas.renderAll();
    }, [activeTool]);

    // Handle keyboard shortcuts
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            // Don't delete if user is typing in an input or editing text
            if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
                return;
            }

            const canvas = fabricCanvasRef.current;
            if (!canvas) return;

            // Check if we're editing text
            const activeObject = canvas.getActiveObject();
            if (activeObject instanceof IText && (activeObject as any).isEditing) {
                return;
            }

            if ((e.key === 'Delete' || e.key === 'Backspace') && activeTool === 'select') {
                const activeObjects = canvas.getActiveObjects();
                if (activeObjects.length > 0) {
                    activeObjects.forEach((obj) => {
                        canvas.remove(obj);
                    });
                    canvas.discardActiveObject();
                    canvas.renderAll();
                }
            }

            // Duplicate shortcut (Cmd+D or Ctrl+D)
            if ((e.metaKey || e.ctrlKey) && e.key === 'd' && activeTool === 'select') {
                e.preventDefault();
                const activeObjects = canvas.getActiveObjects();
                if (activeObjects.length > 0) {
                    activeObjects.forEach(async (obj) => {
                        const cloned = await obj.clone();
                        cloned.set({
                            left: (obj.left || 0) + 20,
                            top: (obj.top || 0) + 20,
                        });
                        canvas.add(cloned);
                    });
                    canvas.renderAll();
                }
            }

            // Select All (Cmd+A or Ctrl+A)
            if ((e.metaKey || e.ctrlKey) && e.key === 'a' && activeTool === 'select') {
                e.preventDefault();
                canvas.discardActiveObject();
                const objs = canvas.getObjects().filter(obj => !connectorRef.current.isConnector(obj));
                if (objs.length > 0) {
                    const selection = new ActiveSelection(objs, { canvas });
                    canvas.setActiveObject(selection);
                    canvas.renderAll();
                }
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [activeTool]);

    const handleToolChange = (tool: Tool | 'ai') => {
        if (tool === 'ai') {
            setIsAiPanelOpen(true);
            return;
        }
        if (tool === 'image') {
            imageInputRef.current?.click();
            return;
        }
        if (connectorSource) {
            connectorSource.set({ strokeWidth: (connectorSource.strokeWidth || 2) - 2 });
            setConnectorSource(null);
        }
        setActiveTool(tool as Tool);
    };

    const handleClear = () => {
        if (fabricCanvasRef.current) {
            fabricCanvasRef.current.clear();
            fabricCanvasRef.current.backgroundColor = '#ffffff';
            fabricCanvasRef.current.renderAll();
        }
    };

    const handleDownload = () => {
        if (!fabricCanvasRef.current) return;
        const dataURL = fabricCanvasRef.current.toDataURL({
            format: 'png',
            quality: 1,
            multiplier: 1,
        });
        const link = document.createElement('a');
        link.download = 'whiteboard.png';
        link.href = dataURL;
        link.click();
    };

    const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file || !fabricCanvasRef.current) return;

        const reader = new FileReader();
        reader.onload = (event) => {
            const data = event.target?.result as string;
            fabricCanvasRef.current?.loadFromJSON(data, () => {
                fabricCanvasRef.current?.renderAll();
            });
        };
        reader.readAsText(file);
    };

    const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file || !fabricCanvasRef.current) return;

        const reader = new FileReader();
        reader.onload = (event) => {
            const imgObj = new Image();
            imgObj.src = event.target?.result as string;
            imgObj.onload = () => {
                const fabricImg = new FabricImage(imgObj);
                // Scale down if too big
                if (fabricImg.width! > 500) {
                    fabricImg.scaleToWidth(500);
                }
                const imageObject = new ImageObject(fabricImg, {
                    left: 100,
                    top: 100,
                });
                fabricCanvasRef.current?.add(imageObject);
                fabricCanvasRef.current?.setActiveObject(imageObject);
                fabricCanvasRef.current?.renderAll();

                // Reset to select tool
                setActiveTool('select');
            }
        };
        reader.readAsDataURL(file);
        // Reset input
        e.target.value = '';
    };

    const handleAiGenerate = async () => {
        if (!aiPrompt.trim() || !fabricCanvasRef.current) return;
        setIsGeneratingAi(true);
        try {
            const response = await fetch('/api/ai/generate-diagram', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ prompt: aiPrompt }),
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.message || data.error || 'Failed to generate diagram');

            const canvas = fabricCanvasRef.current;
            const idMap = new Map<string, FabricObject>();

            // Add shapes
            for (const shapeData of data.shapes) {
                let shape: FabricObject;
                const commonProps = {
                    fill: shapeData.fill || fillColorRef.current,
                    stroke: shapeData.stroke || strokeColorRef.current,
                    strokeWidth: shapeData.strokeWidth || strokeWidthRef.current,
                    width: shapeData.width || 120,
                    height: shapeData.height || 80,
                };

                switch (shapeData.type) {
                    case 'rectangle':
                        shape = new Rect(commonProps);
                        break;
                    case 'rounded-rect':
                        shape = new Rect({ ...commonProps, rx: 20, ry: 20 });
                        break;
                    case 'circle':
                        shape = new Circle({ ...commonProps, radius: (commonProps.width || 100) / 2 });
                        break;
                    case 'triangle':
                        shape = new Triangle(commonProps);
                        break;
                    case 'diamond':
                        shape = new Path('M 50 0 L 100 50 L 50 100 L 0 50 Z', commonProps);
                        break;
                    case 'parallelogram':
                        shape = new Path('M 20 0 L 100 0 L 80 100 L 0 100 Z', commonProps);
                        break;
                    case 'database':
                        shape = new Path('M 0 15 A 50 15 0 1 1 100 15 V 85 A 50 15 0 1 1 0 85 Z M 0 15 A 50 15 0 1 0 100 15', commonProps);
                        break;
                    case 'capsule':
                        shape = new Rect({ ...commonProps, rx: (commonProps.height || 60) / 2, ry: (commonProps.height || 60) / 2 });
                        break;
                    default:
                        shape = new Rect(commonProps);
                }

                const editable = new EditableShape(shape, shapeData.text || '', {
                    left: shapeData.x || 100,
                    top: shapeData.y || 100,
                });

                if (!(editable as any).data) (editable as any).data = {};
                (editable as any).data.uid = generateId();

                canvas.add(editable);
                setupObjectControls(editable);
                idMap.set(shapeData.id, editable);
            }

            // Add connectors
            for (const connData of data.connectors) {
                const source = idMap.get(connData.sourceId);
                const target = idMap.get(connData.targetId);
                if (source && target) {
                    const conn = connectorRef.current.createConnector(
                        source,
                        target,
                        connData.sourcePort || { x: 0, y: 0.5 },
                        connData.targetPort || { x: 0, y: -0.5 },
                        null,
                        null,
                        connData.strokeColor || strokeColorRef.current,
                        connData.strokeWidth || strokeWidthRef.current,
                        connData.type || 'curve'
                    );
                    canvas.add(conn.line);
                    canvas.add(conn.head);
                    setupObjectControls(conn.line);
                    setupObjectControls(conn.head);
                    canvas.sendObjectToBack(conn.line);
                    canvas.bringObjectToFront(conn.head);
                    if (connData.label) {
                        connectorRef.current.setLabel(conn.line, connData.label);
                    }
                }
            }

            canvas.renderAll();
            setIsAiPanelOpen(false);
            setAiPrompt('');
        } catch (error: any) {
            console.error('Failed to generate diagram:', error);
            alert(`Failed to generate diagram: ${error.message || 'Please try again.'}`);
        } finally {
            setIsGeneratingAi(false);
        }
    };

    const handleUndo = () => {
        // Implement undo functionality
        if (!fabricCanvasRef.current) return;
        const objects = fabricCanvasRef.current.getObjects();
        if (objects.length > 0) {
            fabricCanvasRef.current.remove(objects[objects.length - 1]);
            fabricCanvasRef.current.renderAll();
        }
    };

    const handleZoomIn = () => {
        if (!fabricCanvasRef.current) return;
        const zoom = fabricCanvasRef.current.getZoom();
        fabricCanvasRef.current.setZoom(zoom * 1.1);
    };

    const handleZoomOut = () => {
        if (!fabricCanvasRef.current) return;
        const zoom = fabricCanvasRef.current.getZoom();
        fabricCanvasRef.current.setZoom(zoom * 0.9);
    };

    const handleResetZoom = () => {
        if (!fabricCanvasRef.current) return;
        fabricCanvasRef.current.setZoom(1);
    };

    const handleConnectorWidthChange = (width: number) => {
        if (selectedConnector) {
            selectedConnector.set('strokeWidth', width);
            const conn = connectorRef.current.getConnection(selectedConnector);
            if (conn) {
                conn.head.set({
                    width: 15 + width,
                    height: 15 + width
                });
            }
            fabricCanvasRef.current?.renderAll();
        }
    };

    const handleConnectorLabelChange = (text: string) => {
        if (selectedConnector) {
            setConnectorLabel(text);
            connectorRef.current.setLabel(selectedConnector, text);
            fabricCanvasRef.current?.renderAll();
        }
    };

    const tools = [
        { id: 'select' as Tool, icon: MousePointer2, label: 'Select' },
        { id: 'rectangle' as Tool, icon: Square, label: 'Process (Rect)' },
        { id: 'rounded-rect' as Tool, icon: RectangleHorizontal, label: 'Process (Rounded)' },
        { id: 'capsule' as Tool, icon: CircleIcon, label: 'Start/End (Capsule)' },
        { id: 'diamond' as Tool, icon: Diamond, label: 'Decision (Diamond)' },
        { id: 'parallelogram' as Tool, icon: IterationCcw, label: 'Input/Output' },
        { id: 'database' as Tool, icon: Database, label: 'Database' },
        { id: 'sticky-note' as Tool, icon: StickyNoteIcon, label: 'Sticky Note' },
        { id: 'circle' as Tool, icon: CircleIcon, label: 'Connector (Circle)' },
        { id: 'triangle' as Tool, icon: TriangleIcon, label: 'Triangle' },
        { id: 'line' as Tool, icon: Minus, label: 'Line' },
        { id: 'text' as Tool, icon: Type, label: 'Text' },
        { id: 'draw' as Tool, icon: Pencil, label: 'Draw' },
        { id: 'image' as Tool, icon: ImageIcon, label: 'Image' },
        { id: 'eraser' as Tool, icon: Eraser, label: 'Eraser' },
        { id: 'ai' as any, icon: Sparkles, label: 'AI Diagram' },
    ];

    return (
        <div className="flex h-screen w-screen bg-slate-50 dark:bg-slate-950 overflow-hidden">
            {/* Sidebar Backdrop (Mobile only) */}
            {isSidebarOpen && (
                <div
                    className="fixed inset-0 bg-slate-900/20 backdrop-blur-sm z-40 md:hidden"
                    onClick={() => setIsSidebarOpen(false)}
                />
            )}

            {/* Board Sidebar */}
            <div className={`fixed inset-y-0 left-0 z-50 md:relative transition-all duration-300 ease-in-out border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col overflow-hidden ${isSidebarOpen ? 'w-64 translate-x-0' : 'w-0 -translate-x-full md:translate-x-0'}`}>
                <div className="p-4 border-b border-slate-200 dark:border-slate-800 min-w-[256px]">
                    <div className="flex items-center justify-between mb-4">
                        <h2 className="font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                            <Layout className="h-5 w-5 text-blue-500" />
                            Whiteboards
                        </h2>
                        <div className="flex items-center gap-1">
                            <Button variant="ghost" size="icon" onClick={createNewBoard} className="h-8 w-8 text-slate-500 hover:text-blue-600">
                                <Plus className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="icon" onClick={() => setIsSidebarOpen(false)} className="h-8 w-8 md:hidden">
                                <ChevronRight className="h-4 w-4 rotate-180" />
                            </Button>
                        </div>
                    </div>

                    <div className="flex p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                        <button
                            onClick={() => setActiveTab('my-boards')}
                            className={`flex-1 text-xs font-medium py-1.5 rounded-md transition-all ${activeTab === 'my-boards'
                                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-sm'
                                    : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                                }`}
                        >
                            My Boards
                        </button>
                        <button
                            onClick={() => setActiveTab('public-boards')}
                            className={`flex-1 text-xs font-medium py-1.5 rounded-md transition-all ${activeTab === 'public-boards'
                                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-sm'
                                    : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                                }`}
                        >
                            Community
                        </button>
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto p-2 space-y-1">
                    {activeTab === 'my-boards' ? (
                        <>
                            {boards.map((board) => (
                                <div
                                    key={board._id}
                                    onClick={() => switchBoard(board._id)}
                                    className={`group flex items-center justify-between p-2 rounded-lg cursor-pointer transition-colors ${currentBoardId === board._id
                                        ? 'bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400'
                                        : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400'
                                        }`}
                                >
                                    <span className="text-sm font-medium truncate flex-1">{board.name}</span>
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        onClick={(e) => deleteBoard(board._id, e)}
                                        className="h-6 w-6 opacity-0 group-hover:opacity-100 hover:text-red-500 transition-opacity"
                                    >
                                        <Trash className="h-3 w-3" />
                                    </Button>
                                </div>
                            ))}
                        </>
                    ) : (
                        <>
                            {publicBoards.length === 0 ? (
                                <div className="p-4 text-center text-sm text-slate-500">
                                    No public boards found.
                                </div>
                            ) : (
                                publicBoards.map((board) => (
                                    <div
                                        key={board._id}
                                        onClick={() => switchBoard(board._id)}
                                        className={`group flex items-center justify-between p-2 rounded-lg cursor-pointer transition-colors ${currentBoardId === board._id
                                            ? 'bg-purple-50 dark:bg-purple-900/20 text-purple-600 dark:text-purple-400'
                                            : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400'
                                            }`}
                                    >
                                        <div className="flex items-center gap-2 overflow-hidden">
                                            <Globe className="h-3 w-3 text-slate-400 flex-shrink-0" />
                                            <span className="text-sm font-medium truncate flex-1">{board.name}</span>
                                        </div>
                                    </div>
                                ))
                            )}
                        </>
                    )}
                </div>
                <div className="p-4 border-t border-slate-200 dark:border-slate-800">
                    <Button
                        variant="ghost"
                        className="w-full justify-start gap-2 text-slate-500 hover:text-orange-600 hover:bg-orange-50 dark:hover:bg-orange-900/20"
                        onClick={() => signOut()}
                    >
                        <LogOut className="h-4 w-4" />
                        Sign Out
                    </Button>
                </div>
            </div>

            {/* Main Content Area */}
            <div className="flex-1 flex flex-col relative">
                {/* Top Bar */}
                <div className="h-14 border-b border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md flex items-center justify-between px-4 z-20">
                    <div className="flex items-center gap-4">
                        <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
                            className="text-slate-500"
                        >
                            <Layout className="h-5 w-5" />
                        </Button>
                        <div className="flex items-center gap-2 max-w-[120px] sm:max-w-[200px] md:max-w-none">
                            {isEditingName ? (
                                <input
                                    autoFocus
                                    value={boardName}
                                    onChange={(e) => setBoardName(e.target.value)}
                                    onBlur={() => {
                                        setIsEditingName(false);
                                        saveWhiteboard();
                                    }}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                            setIsEditingName(false);
                                            saveWhiteboard();
                                        }
                                    }}
                                    className="bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded text-sm font-semibold outline-none focus:ring-2 focus:ring-blue-500 w-full"
                                />
                            ) : (
                                <h1
                                    className="text-sm font-semibold text-slate-800 dark:text-slate-100 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 px-2 py-1 rounded flex items-center gap-2 truncate"
                                    onClick={() => setIsEditingName(true)}
                                >
                                    <span className="truncate">{boardName}</span>
                                    <Edit2 className="h-3 w-3 text-slate-400 shrink-0" />
                                </h1>
                            )}
                        </div>
                        <Button
                            variant="ghost"
                            size="icon"
                            onClick={createNewBoard}
                            className="text-slate-500 hover:text-blue-600"
                            title="Create New Whiteboard"
                        >
                            <Plus className="h-5 w-5" />
                        </Button>
                    </div>

                    <div className="flex items-center gap-1 sm:gap-2">
                        <div className="flex items-center gap-0.5 sm:gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg">
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={handleUndo}
                                className="h-8 w-8 sm:w-auto sm:px-2 text-slate-600 dark:text-slate-400"
                            >
                                <Undo2 className="h-4 w-4" />
                            </Button>
                            <Separator orientation="vertical" className="h-4 hidden sm:block" />
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={handleZoomOut}
                                className="h-8 w-8 sm:w-auto sm:px-2 text-slate-600 dark:text-slate-400"
                            >
                                <ZoomOut className="h-4 w-4" />
                            </Button>
                            <span className="text-[10px] sm:text-xs font-medium text-slate-500 min-w-[2.5rem] sm:min-w-[3rem] text-center">
                                {Math.round((fabricCanvasRef.current?.getZoom() || 1) * 100)}%
                            </span>
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={handleZoomIn}
                                className="h-8 w-8 sm:w-auto sm:px-2 text-slate-600 dark:text-slate-400"
                            >
                                <ZoomIn className="h-4 w-4" />
                            </Button>
                        </div>
                        <Popover open={isShareOpen} onOpenChange={setIsShareOpen}>
                            <PopoverTrigger asChild>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    className="gap-2 h-8 sm:h-9 px-2 sm:px-4"
                                >
                                    <Share2 className="h-4 w-4" />
                                    <span className="hidden sm:inline">Share</span>
                                </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-80 p-4" align="end">
                                <div className="space-y-4">
                                    <h4 className="font-medium leading-none">Share Settings</h4>
                                    <p className="text-sm text-slate-500">
                                        Manage access to this whiteboard.
                                    </p>
                                    <div className="space-y-4">
                                        <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-2">
                                                <Globe className="h-4 w-4 text-slate-500" />
                                                <div className="flex flex-col">
                                                    <span className="text-sm font-medium">Public Access</span>
                                                    <span className="text-xs text-slate-500">Anyone with the link can view</span>
                                                </div>
                                            </div>
                                            <input
                                                type="checkbox"
                                                checked={isPublic}
                                                onChange={(e) => {
                                                    setIsPublic(e.target.checked);
                                                    // Auto-save when settings change
                                                    setTimeout(saveWhiteboard, 100);
                                                }}
                                                className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                                            />
                                        </div>
                                        <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-2">
                                                <Lock className="h-4 w-4 text-slate-500" />
                                                <div className="flex flex-col">
                                                    <span className="text-sm font-medium">Read Only</span>
                                                    <span className="text-xs text-slate-500">Prevent others from editing</span>
                                                </div>
                                            </div>
                                            <input
                                                type="checkbox"
                                                checked={isReadOnly}
                                                onChange={(e) => {
                                                    setIsReadOnly(e.target.checked);
                                                    // Auto-save when settings change
                                                    setTimeout(saveWhiteboard, 100);
                                                }}
                                                className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                                            />
                                        </div>
                                    </div>
                                    {isPublic && (
                                        <div className="pt-2">
                                            <div className="flex items-center gap-2 p-2 bg-slate-100 dark:bg-slate-800 rounded text-xs text-slate-600 dark:text-slate-400 break-all">
                                                {typeof window !== 'undefined' ? window.location.href : ''}
                                            </div>
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                className="w-full mt-2 h-7 text-xs"
                                                onClick={() => {
                                                    navigator.clipboard.writeText(window.location.href);
                                                }}
                                            >
                                                Copy Link
                                            </Button>
                                        </div>
                                    )}
                                </div>
                            </PopoverContent>
                        </Popover>
                        <Button
                            variant="default"
                            size="sm"
                            onClick={saveWhiteboard}
                            disabled={isSaving}
                            className="bg-blue-600 hover:bg-blue-700 text-white gap-2 h-8 sm:h-9 px-2 sm:px-4"
                        >
                            {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Cloud className="h-4 w-4" />}
                            <span className="hidden sm:inline">Save</span>
                        </Button>
                    </div>
                </div>

                <div className="flex-1 flex overflow-hidden relative">
                    {/* Floating Toolbar */}
                    <Card className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 p-1 sm:p-2 flex flex-col gap-1 sm:gap-2 shadow-2xl border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-slate-900/90 backdrop-blur-lg z-30 scale-90 sm:scale-100 origin-left">
                        <TooltipProvider>
                            <div className="flex flex-col gap-1">
                                {tools.map((tool) => (
                                    <Tooltip key={tool.id}>
                                        <TooltipTrigger asChild>
                                            <Button
                                                variant={activeTool === tool.id ? 'default' : 'ghost'}
                                                size="icon"
                                                onClick={() => handleToolChange(tool.id)}
                                                className={`h-10 w-10 transition-all ${activeTool === tool.id
                                                    ? 'bg-blue-600 text-white shadow-lg'
                                                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                                                    }`}
                                            >
                                                <tool.icon className="h-5 w-5" />
                                            </Button>
                                        </TooltipTrigger>
                                        <TooltipContent side="right">
                                            <p>{tool.label}</p>
                                        </TooltipContent>
                                    </Tooltip>
                                ))}
                            </div>

                            <Separator />

                            <div className="flex flex-col gap-1">
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <Button
                                            variant={activeTool === 'connector' && connectorType === 'curve' ? 'default' : 'ghost'}
                                            size="icon"
                                            onClick={() => {
                                                setConnectorType('curve');
                                                handleToolChange('connector');
                                            }}
                                            className={`h-10 w-10 transition-all ${activeTool === 'connector' && connectorType === 'curve'
                                                ? 'bg-blue-600 text-white shadow-lg'
                                                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                                                }`}
                                        >
                                            <ArrowRight className="h-5 w-5" />
                                        </Button>
                                    </TooltipTrigger>
                                    <TooltipContent side="right">
                                        <p>Curved Connector</p>
                                    </TooltipContent>
                                </Tooltip>
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <Button
                                            variant={activeTool === 'connector' && connectorType === 'u-shape' ? 'default' : 'ghost'}
                                            size="icon"
                                            onClick={() => {
                                                setConnectorType('u-shape');
                                                handleToolChange('connector');
                                            }}
                                            className={`h-10 w-10 transition-all ${activeTool === 'connector' && connectorType === 'u-shape'
                                                ? 'bg-blue-600 text-white shadow-lg'
                                                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                                                }`}
                                        >
                                            <IterationCcw className="h-5 w-5 rotate-90" />
                                        </Button>
                                    </TooltipTrigger>
                                    <TooltipContent side="right">
                                        <p>U-Shape Connector</p>
                                    </TooltipContent>
                                </Tooltip>
                            </div>

                            <Separator />

                            <div className="flex flex-col gap-2 p-1">
                                <Popover>
                                    <PopoverTrigger asChild>
                                        <button
                                            className="w-8 h-8 rounded-full border-2 border-white shadow-sm ring-1 ring-slate-200"
                                            style={{ backgroundColor: strokeColor }}
                                        />
                                    </PopoverTrigger>
                                    <PopoverContent className="w-64" side="right">
                                        <div className="grid grid-cols-6 gap-2">
                                            {COLORS.map((color) => (
                                                <button
                                                    key={color}
                                                    className="w-8 h-8 rounded-md border border-slate-200 hover:scale-110 transition-transform"
                                                    style={{ backgroundColor: color }}
                                                    onClick={() => setStrokeColor(color)}
                                                />
                                            ))}
                                        </div>
                                    </PopoverContent>
                                </Popover>

                                <Popover>
                                    <PopoverTrigger asChild>
                                        <button
                                            className="w-8 h-8 rounded-full border-2 border-white shadow-sm ring-1 ring-slate-200"
                                            style={{ backgroundColor: fillColor }}
                                        />
                                    </PopoverTrigger>
                                    <PopoverContent className="w-64" side="right">
                                        <div className="grid grid-cols-6 gap-2">
                                            {COLORS.map((color) => (
                                                <button
                                                    key={color}
                                                    className="w-8 h-8 rounded-md border border-slate-200 hover:scale-110 transition-transform"
                                                    style={{ backgroundColor: color }}
                                                    onClick={() => setFillColor(color)}
                                                />
                                            ))}
                                        </div>
                                    </PopoverContent>
                                </Popover>
                            </div>

                            <Separator />

                            <div className="flex flex-col gap-1">
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            onClick={() => {
                                                const canvas = fabricCanvasRef.current;
                                                if (!canvas) return;
                                                const activeObjects = canvas.getActiveObjects();
                                                if (activeObjects.length > 0) {
                                                    activeObjects.forEach((obj) => canvas.remove(obj));
                                                    canvas.discardActiveObject();
                                                    canvas.renderAll();
                                                }
                                            }}
                                            className="h-10 w-10 text-slate-600 dark:text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20"
                                        >
                                            <Trash2 className="h-5 w-5" />
                                        </Button>
                                    </TooltipTrigger>
                                    <TooltipContent side="right">
                                        <p>Delete Selected</p>
                                    </TooltipContent>
                                </Tooltip>

                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            onClick={handleDownload}
                                            className="h-10 w-10 text-slate-600 dark:text-slate-400"
                                        >
                                            <Download className="h-5 w-5" />
                                        </Button>
                                    </TooltipTrigger>
                                    <TooltipContent side="right">
                                        <p>Download as Image</p>
                                    </TooltipContent>
                                </Tooltip>
                            </div>
                        </TooltipProvider>
                    </Card>

                    {/* AI Panel */}
                    {isAiPanelOpen && (
                        <Card className="absolute right-4 top-20 w-80 p-4 shadow-2xl border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 backdrop-blur-lg z-40 flex flex-col gap-4 animate-in slide-in-from-right-4 duration-300">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <Sparkles className="h-5 w-5 text-purple-500" />
                                    <h3 className="font-bold text-slate-800 dark:text-slate-100">AI Diagram Generator</h3>
                                </div>
                                <Button variant="ghost" size="icon" onClick={() => setIsAiPanelOpen(false)} className="h-8 w-8">
                                    <X className="h-4 w-4" />
                                </Button>
                            </div>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                                Describe the diagram you want to create (e.g., "A login flow with error handling" or "A database schema for a blog").
                            </p>
                            <textarea
                                value={aiPrompt}
                                onChange={(e) => setAiPrompt(e.target.value)}
                                placeholder="Describe your diagram..."
                                className="w-full h-32 p-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none focus:ring-2 focus:ring-purple-500 resize-none"
                            />
                            <Button
                                onClick={handleAiGenerate}
                                disabled={isGeneratingAi || !aiPrompt.trim()}
                                className="bg-purple-600 hover:bg-purple-700 text-white gap-2"
                            >
                                {isGeneratingAi ? (
                                    <>
                                        <Loader2 className="h-4 w-4 animate-spin" />
                                        Generating...
                                    </>
                                ) : (
                                    <>
                                        <Send className="h-4 w-4" />
                                        Generate Diagram
                                    </>
                                )}
                            </Button>
                        </Card>
                    )}

                    {/* Canvas Area */}
                    <div ref={containerRef} className="flex-1 relative overflow-hidden bg-slate-50 dark:bg-slate-950">
                        <input
                            type="file"
                            ref={imageInputRef}
                            className="hidden"
                            accept="image/*"
                            onChange={handleImageUpload}
                        />
                        <canvas ref={canvasRef} />

                        {/* Connector Popup */}
                        {selectedConnector && (
                            <Card
                                ref={connectorPopupRef}
                                className="absolute p-3 flex flex-col gap-3 shadow-2xl border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md z-50"
                                style={{
                                    left: popupPosition.left,
                                    top: popupPosition.top,
                                    transform: 'translate(-50%, -100%)',
                                    marginTop: '-10px'
                                }}
                            >
                                <div className="flex flex-col gap-2 min-w-[200px]">
                                    <div className="flex items-center justify-between mb-1">
                                        <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">Edit Connector</p>
                                        <button
                                            onClick={() => setSelectedConnector(null)}
                                            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                                        >
                                            <X className="h-4 w-4" />
                                        </button>
                                    </div>
                                    <p className="text-xs font-medium text-slate-600 dark:text-slate-400">Connector Width</p>
                                    <Slider
                                        value={[selectedConnector.strokeWidth || 2]}
                                        min={1}
                                        max={10}
                                        step={1}
                                        onValueChange={([val]) => handleConnectorWidthChange(val)}
                                    />
                                    <Separator className="my-1" />
                                    <p className="text-xs font-medium text-slate-600 dark:text-slate-400">Label</p>
                                    <input
                                        type="text"
                                        value={connectorLabel}
                                        onChange={(e) => handleConnectorLabelChange(e.target.value)}
                                        className="text-sm p-1 rounded border border-slate-200 dark:border-slate-700 bg-transparent outline-none focus:ring-1 focus:ring-blue-500"
                                        placeholder="Enter label..."
                                    />
                                </div>
                            </Card>
                        )}

                        {/* Object Toolbar */}
                        {selectedObject && !selectedConnector && (
                            <Card
                                className="absolute p-3 flex gap-3 shadow-2xl border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md z-50"
                                style={{
                                    left: objectToolbarPosition.left,
                                    top: objectToolbarPosition.top,
                                    transform: 'translate(-50%, -100%)',
                                    marginTop: '-10px'
                                }}
                            >
                                <div className="flex items-center gap-3">
                                    {/* Fill Color */}
                                    <div className="flex flex-col gap-1">
                                        <p className="text-[10px] font-medium text-slate-500 dark:text-slate-400 text-center">Fill</p>
                                        <Popover>
                                            <PopoverTrigger asChild>
                                                <button
                                                    className="w-8 h-8 rounded-md border-2 border-white shadow-sm ring-1 ring-slate-200 hover:scale-110 transition-transform"
                                                    style={{ backgroundColor: (selectedObject as any).fill || '#3b82f6' }}
                                                />
                                            </PopoverTrigger>
                                            <PopoverContent className="w-64" side="bottom">
                                                <div className="grid grid-cols-6 gap-2">
                                                    {COLORS.map((color) => (
                                                        <button
                                                            key={color}
                                                            className="w-8 h-8 rounded-md border border-slate-200 hover:scale-110 transition-transform"
                                                            style={{ backgroundColor: color }}
                                                            onClick={() => changeObjectFillColor(color)}
                                                        />
                                                    ))}
                                                </div>
                                            </PopoverContent>
                                        </Popover>
                                    </div>

                                    {/* Stroke Color */}
                                    <div className="flex flex-col gap-1">
                                        <p className="text-[10px] font-medium text-slate-500 dark:text-slate-400 text-center">Border</p>
                                        <Popover>
                                            <PopoverTrigger asChild>
                                                <button
                                                    className="w-8 h-8 rounded-md border-2 border-white shadow-sm ring-1 ring-slate-200 hover:scale-110 transition-transform"
                                                    style={{ backgroundColor: (selectedObject as any).stroke || '#000000' }}
                                                />
                                            </PopoverTrigger>
                                            <PopoverContent className="w-64" side="bottom">
                                                <div className="grid grid-cols-6 gap-2">
                                                    {COLORS.map((color) => (
                                                        <button
                                                            key={color}
                                                            className="w-8 h-8 rounded-md border border-slate-200 hover:scale-110 transition-transform"
                                                            style={{ backgroundColor: color }}
                                                            onClick={() => changeObjectStrokeColor(color)}
                                                        />
                                                    ))}
                                                </div>
                                            </PopoverContent>
                                        </Popover>
                                    </div>

                                    <Separator orientation="vertical" className="h-12" />

                                    {/* Object Info */}
                                    <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                                        <div className="flex flex-col gap-0.5">
                                            <div className="flex items-center gap-1">
                                                <span className="font-medium">W:</span>
                                                <span className="font-mono">{objectInfo.width}px</span>
                                            </div>
                                            <div className="flex items-center gap-1">
                                                <span className="font-medium">H:</span>
                                                <span className="font-mono">{objectInfo.height}px</span>
                                            </div>
                                        </div>
                                        <Separator orientation="vertical" className="h-8" />
                                        <div className="flex flex-col gap-0.5">
                                            <div className="flex items-center gap-1">
                                                <span className="font-medium">X:</span>
                                                <span className="font-mono">{objectInfo.x}px</span>
                                            </div>
                                            <div className="flex items-center gap-1">
                                                <span className="font-medium">Y:</span>
                                                <span className="font-mono">{objectInfo.y}px</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </Card>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
