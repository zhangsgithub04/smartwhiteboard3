'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Canvas, FabricObject, Rect, Circle, Triangle, Line, Path, IText, PencilBrush, ActiveSelection, Polygon, util, Control, Point } from 'fabric';
import { Connector } from './connector';
import { StickyNote } from './sticky-note';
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
    IterationCcw,
    Database,
    StickyNote as StickyNoteIcon,
} from 'lucide-react';

type Tool = 'select' | 'rectangle' | 'circle' | 'triangle' | 'line' | 'text' | 'draw' | 'eraser' | 'connector' | 'diamond' | 'parallelogram' | 'rounded-rect' | 'database' | 'sticky-note';

const COLORS = [
    '#000000', '#ffffff', '#ef4444', '#f97316', '#f59e0b', '#eab308',
    '#84cc16', '#22c55e', '#10b981', '#14b8a6', '#06b6d4', '#0ea5e9',
    '#3b82f6', '#6366f1', '#8b5cf6', '#a855f7', '#d946ef', '#ec4899',
];

export default function Whiteboard() {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const fabricCanvasRef = useRef<Canvas | null>(null);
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

    const activeToolRef = useRef<Tool>(activeTool);
    const strokeColorRef = useRef(strokeColor);
    const fillColorRef = useRef(fillColor);
    const strokeWidthRef = useRef(strokeWidth);
    const isDrawingRef = useRef(isDrawing);
    const connectorSourceRef = useRef(connectorSource);

    // Refs for advanced connector logic
    const tempLineRef = useRef<Path | null>(null);
    const tempHeadRef = useRef<Triangle | null>(null);
    const tempSourcePortRef = useRef<{ x: number; y: number } | null>(null);
    const hoverTargetRef = useRef<FabricObject | null>(null);
    const hoverPortMarkersRef = useRef<FabricObject[]>([]);

    useEffect(() => { activeToolRef.current = activeTool; }, [activeTool]);
    useEffect(() => { strokeColorRef.current = strokeColor; }, [strokeColor]);
    useEffect(() => { fillColorRef.current = fillColor; }, [fillColor]);
    useEffect(() => { strokeWidthRef.current = strokeWidth; }, [strokeWidth]);
    useEffect(() => { isDrawingRef.current = isDrawing; }, [isDrawing]);
    useEffect(() => { connectorSourceRef.current = connectorSource; }, [connectorSource]);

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

    const clearHoverState = (canvas: Canvas) => {
        if (hoverTargetRef.current) {
            hoverTargetRef.current.set('opacity', 1);
            hoverTargetRef.current = null;
        }
        hoverPortMarkersRef.current.forEach(m => canvas.remove(m));
        hoverPortMarkersRef.current = [];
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

        const curve = connectorRef.current.getCurveData(pStart, { x, y }, n1, n2);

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
        tempHeadRef.current.set({ left: x, top: y, angle: angle + 90 });
        tempHeadRef.current.bringToFront();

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
                strokeColorRef.current,
                strokeWidthRef.current
            );
            canvas.add(conn.line);
            canvas.add(conn.head);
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
        const isConnector = connectorRef.current.isConnector(obj);
        if (isConnector || obj.type === 'sticky-note') return;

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
            if (fabricCanvasRef.current) {
                fabricCanvasRef.current.setDimensions({
                    width: window.innerWidth - 100,
                    height: window.innerHeight - 100,
                });
                fabricCanvasRef.current.renderAll();
            }
        };

        window.addEventListener('resize', handleResize);

        // Track object movement to update connectors
        canvas.on('object:moving', (e) => {
            if (e.target) connectorRef.current.updateConnectorsForObject(e.target);
            canvas.renderAll();
        });

        canvas.on('object:modified', (e) => {
            if (e.target) connectorRef.current.updateConnectorsForObject(e.target);
            canvas.renderAll();
        });

        canvas.on('object:removed', (options) => {
            const obj = options.target;
            if (obj instanceof Path && connectorRef.current.isConnector(obj)) {
                connectorRef.current.removeConnector(obj);
            } else if (obj) {
                connectorRef.current.removeConnectorsForObject(obj);
            }
        });

        canvas.on('object:added', (options) => {
            const obj = options.target;
            if (obj) setupObjectControls(obj);
        });

        // Handle double click for sticky notes
        canvas.on('mouse:dblclick', (options) => {
            const target = options.target as any;
            if (target) {
                // Find the sticky note group if we clicked a child
                let stickyNote = null;
                if (target.type === 'sticky-note') {
                    stickyNote = target;
                } else if (target.group && target.group.type === 'sticky-note') {
                    stickyNote = target.group;
                } else if (target instanceof StickyNote) {
                    stickyNote = target;
                }

                if (stickyNote && typeof stickyNote.enterEditing === 'function') {
                    stickyNote.enterEditing();
                }
            }
        });

        // Handle selection for connector popup
        const handleSelection = (e: any) => {
            const obj = e.selected?.[0] || e.target;
            if (obj && connectorRef.current.isConnector(obj)) {
                const path = obj as Path;
                setSelectedConnector(path);
                const boundingRect = path.getBoundingRect();
                setPopupPosition({
                    left: boundingRect.left + boundingRect.width / 2,
                    top: boundingRect.top - 50
                });
                const conn = connectorRef.current.getConnection(path);
                setConnectorLabel(conn?.label?.getObjects()[1] instanceof IText ? (conn.label.getObjects()[1] as IText).text : '');
            } else {
                setSelectedConnector(null);
            }
        };

        canvas.on('selection:created', handleSelection);
        canvas.on('selection:updated', handleSelection);
        canvas.on('selection:cleared', () => setSelectedConnector(null));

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
                    const rect = new Rect({ left: x, top: y, width: 0, height: 0, fill: fillColorRef.current, stroke: strokeColorRef.current, strokeWidth: strokeWidthRef.current, selectable: false, evented: false });
                    drawingObjectRef.current = rect;
                    canvas.add(rect);
                    break;
                case 'rounded-rect':
                    const roundedRect = new Rect({ left: x, top: y, width: 0, height: 0, rx: 20, ry: 20, fill: fillColorRef.current, stroke: strokeColorRef.current, strokeWidth: strokeWidthRef.current, selectable: false, evented: false });
                    drawingObjectRef.current = roundedRect;
                    canvas.add(roundedRect);
                    break;
                case 'diamond':
                    const diamond = new Path('M 50 0 L 100 50 L 50 100 L 0 50 Z', { left: x, top: y, width: 0, height: 0, fill: fillColorRef.current, stroke: strokeColorRef.current, strokeWidth: strokeWidthRef.current, selectable: false, evented: false });
                    drawingObjectRef.current = diamond;
                    canvas.add(diamond);
                    break;
                case 'parallelogram':
                    const parallelogram = new Path('M 20 0 L 100 0 L 80 100 L 0 100 Z', { left: x, top: y, width: 0, height: 0, fill: fillColorRef.current, stroke: strokeColorRef.current, strokeWidth: strokeWidthRef.current, selectable: false, evented: false });
                    drawingObjectRef.current = parallelogram;
                    canvas.add(parallelogram);
                    break;
                case 'circle':
                    const circle = new Circle({ left: x, top: y, radius: 0, fill: fillColorRef.current, stroke: strokeColorRef.current, strokeWidth: strokeWidthRef.current, selectable: false, evented: false });
                    drawingObjectRef.current = circle;
                    canvas.add(circle);
                    break;
                case 'triangle':
                    const triangle = new Triangle({ left: x, top: y, width: 0, height: 0, fill: fillColorRef.current, stroke: strokeColorRef.current, strokeWidth: strokeWidthRef.current, selectable: false, evented: false });
                    drawingObjectRef.current = triangle;
                    canvas.add(triangle);
                    break;
                case 'line':
                    const line = new Line([x, y, x, y], { stroke: strokeColorRef.current, strokeWidth: strokeWidthRef.current, selectable: false, evented: false });
                    drawingObjectRef.current = line;
                    canvas.add(line);
                    break;
                case 'database':
                    const db = new Path('M 0 15 A 50 15 0 1 1 100 15 V 85 A 50 15 0 1 1 0 85 Z M 0 15 A 50 15 0 1 0 100 15', { left: x, top: y, width: 0, height: 0, fill: fillColorRef.current, stroke: strokeColorRef.current, strokeWidth: strokeWidthRef.current, selectable: false, evented: false });
                    drawingObjectRef.current = db;
                    canvas.add(db);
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
                    if (clickedTarget && typeof clickedTarget === 'object' && 'target' in clickedTarget && clickedTarget.target) {
                        const clickedObject = clickedTarget.target;
                        if (!connectorRef.current.isConnector(clickedObject)) {
                            setConnectorSource(clickedObject);
                            const tempLine = new Line([x, y, x, y], { stroke: strokeColorRef.current, strokeWidth: strokeWidthRef.current, strokeDashArray: [5, 5], selectable: false, evented: false, opacity: 0.5 });
                            drawingObjectRef.current = tempLine;
                            canvas.add(tempLine);
                        }
                    }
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
                    const rect = drawingObjectRef.current as Rect;
                    const rL = rect.left || 0, rT = rect.top || 0;
                    rect.set({ width: Math.abs(x - rL), height: Math.abs(y - rT) });
                    if (x < rL) rect.set({ left: x });
                    if (y < rT) rect.set({ top: y });
                    rect.setCoords();
                    break;
                case 'diamond':
                case 'parallelogram':
                case 'database':
                    const shape = drawingObjectRef.current as Path;
                    const sL = shape.left || 0, sT = shape.top || 0;
                    shape.set({ scaleX: Math.abs(x - sL) / 100, scaleY: Math.abs(y - sT) / 100 });
                    if (x < sL) shape.set({ left: x });
                    if (y < sT) shape.set({ top: y });
                    shape.setCoords();
                    break;
                case 'sticky-note':
                    const sticky = drawingObjectRef.current as any;
                    const sX = sticky.data?.startX ?? sticky.left ?? 0, sY = sticky.data?.startY ?? sticky.top ?? 0;
                    const w = Math.abs(x - sX), h = Math.abs(y - sY);
                    sticky.set({ left: (x + sX) / 2, top: (y + sY) / 2, width: w, height: h });
                    sticky.getBackground().set({ width: w, height: h, left: 0, top: 0 });
                    sticky.getText().set({ left: 0, top: 0, width: Math.max(w - 40, 1) });
                    sticky.setCoords();
                    break;
                case 'circle':
                    const circle = drawingObjectRef.current as Circle;
                    circle.set({ radius: Math.sqrt(Math.pow(x - (circle.left || 0), 2) + Math.pow(y - (circle.top || 0), 2)) });
                    circle.setCoords();
                    break;
                case 'triangle':
                    const tri = drawingObjectRef.current as Triangle;
                    const tL = tri.left || 0, tT = tri.top || 0;
                    tri.set({ width: Math.abs(x - tL), height: Math.abs(y - tT) });
                    if (x < tL) tri.set({ left: x });
                    if (y < tT) tri.set({ top: y });
                    tri.setCoords();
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

            if (currentTool === 'connector' && currentConnectorSource) {
                const pointer = canvas.getScenePoint(options.e);

                let target = hoverTargetRef.current;
                let targetPort = { x: -0.5, y: 0 }; // Default

                if (target) {
                    const ports = [
                        { x: 0, y: -0.5 }, { x: 0.5, y: 0 }, { x: 0, y: 0.5 }, { x: -0.5, y: 0 }
                    ];
                    let minD = Infinity;
                    const matrix = target.calcTransformMatrix();
                    ports.forEach(p => {
                        const pt = util.transformPoint(
                            new Point(p.x * target.width, p.y * target.height),
                            matrix
                        );
                        const d = Math.hypot(pt.x - pointer.x, pt.y - pointer.y);
                        if (d < minD) {
                            minD = d;
                            targetPort = p;
                        }
                    });

                    if (target !== currentConnectorSource && !connectorRef.current.isConnector(target)) {
                        const conn = connectorRef.current.createConnector(
                            currentConnectorSource,
                            target,
                            { x: 0.5, y: 0 }, // Default source port for click-move-click
                            targetPort,
                            strokeColorRef.current,
                            strokeWidthRef.current
                        );
                        canvas.add(conn.line);
                        canvas.add(conn.head);
                        canvas.sendObjectToBack(conn.line);
                        canvas.bringObjectToFront(conn.head);
                    }
                }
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

        return () => {
            window.removeEventListener('resize', handleResize);
            if (fabricCanvasRef.current) {
                fabricCanvasRef.current.dispose();
                fabricCanvasRef.current = null;
            }
        };
    }, []);

    // Update canvas settings when tool changes
    useEffect(() => {
        const canvas = fabricCanvasRef.current;
        if (!canvas) return;

        canvas.selection = activeTool === 'select';
        canvas.isDrawingMode = activeTool === 'draw';
        canvas.defaultCursor = activeTool === 'select' ? 'default' : 'crosshair';
        canvas.hoverCursor = activeTool === 'select' ? 'move' : 'crosshair';

        canvas.forEachObject((obj) => {
            const isConnector = connectorRef.current.isConnector(obj);
            obj.selectable = activeTool === 'select';
            obj.evented = true;

            if (activeTool === 'select') {
                obj.hasControls = !isConnector;
                obj.hasBorders = !isConnector;
                obj.lockMovementX = isConnector;
                obj.lockMovementY = isConnector;
                setupObjectControls(obj);
            } else {
                obj.hasControls = false;
                obj.hasBorders = false;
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

    const handleToolChange = (tool: Tool) => {
        if (connectorSource) {
            connectorSource.set({ strokeWidth: (connectorSource.strokeWidth || 2) - 2 });
            setConnectorSource(null);
        }
        setActiveTool(tool);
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
        { id: 'rounded-rect' as Tool, icon: RectangleHorizontal, label: 'Start/End (Rounded)' },
        { id: 'diamond' as Tool, icon: Diamond, label: 'Decision (Diamond)' },
        { id: 'parallelogram' as Tool, icon: IterationCcw, label: 'Input/Output' },
        { id: 'database' as Tool, icon: Database, label: 'Database' },
        { id: 'sticky-note' as Tool, icon: StickyNoteIcon, label: 'Sticky Note' },
        { id: 'circle' as Tool, icon: CircleIcon, label: 'Connector (Circle)' },
        { id: 'triangle' as Tool, icon: TriangleIcon, label: 'Triangle' },
        { id: 'line' as Tool, icon: Minus, label: 'Line' },
        { id: 'text' as Tool, icon: Type, label: 'Text' },
        { id: 'draw' as Tool, icon: Pencil, label: 'Draw' },
        { id: 'connector' as Tool, icon: ArrowRight, label: 'Arrow' },
        { id: 'eraser' as Tool, icon: Eraser, label: 'Eraser' },
    ];

    return (
        <div className="flex h-screen w-screen bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800">
            {/* Toolbar */}
            <Card className="m-4 p-4 flex flex-col gap-4 shadow-xl border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/80 backdrop-blur-lg">
                <div className="flex flex-col gap-2">
                    <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-300">Tools</h2>
                    <TooltipProvider>
                        {tools.map((tool) => (
                            <Tooltip key={tool.id}>
                                <TooltipTrigger asChild>
                                    <Button
                                        variant={activeTool === tool.id ? 'default' : 'ghost'}
                                        size="icon"
                                        onClick={() => handleToolChange(tool.id)}
                                        className={`transition-all ${activeTool === tool.id
                                            ? 'bg-gradient-to-br from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 shadow-lg'
                                            : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                                            }`}
                                    >
                                        <tool.icon className="h-4 w-4" />
                                    </Button>
                                </TooltipTrigger>
                                <TooltipContent side="right">
                                    <p>{tool.label}</p>
                                </TooltipContent>
                            </Tooltip>
                        ))}
                    </TooltipProvider>
                </div>

                <Separator />

                {/* Color Pickers */}
                <div className="flex flex-col gap-3">
                    <div>
                        <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mb-2">Stroke</p>
                        <Popover>
                            <PopoverTrigger asChild>
                                <Button
                                    variant="outline"
                                    className="w-full h-10 p-1 border-2"
                                    style={{ borderColor: strokeColor }}
                                >
                                    <div
                                        className="w-full h-full rounded"
                                        style={{ backgroundColor: strokeColor }}
                                    />
                                </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-64" side="right">
                                <div className="grid grid-cols-6 gap-2">
                                    {COLORS.map((color) => (
                                        <button
                                            key={color}
                                            className="w-8 h-8 rounded-md border-2 border-slate-200 dark:border-slate-700 hover:scale-110 transition-transform"
                                            style={{ backgroundColor: color }}
                                            onClick={() => setStrokeColor(color)}
                                        />
                                    ))}
                                </div>
                            </PopoverContent>
                        </Popover>
                    </div>

                    <div>
                        <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mb-2">Fill</p>
                        <Popover>
                            <PopoverTrigger asChild>
                                <Button
                                    variant="outline"
                                    className="w-full h-10 p-1 border-2"
                                    style={{ borderColor: fillColor }}
                                >
                                    <div
                                        className="w-full h-full rounded"
                                        style={{ backgroundColor: fillColor }}
                                    />
                                </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-64" side="right">
                                <div className="grid grid-cols-6 gap-2">
                                    {COLORS.map((color) => (
                                        <button
                                            key={color}
                                            className="w-8 h-8 rounded-md border-2 border-slate-200 dark:border-slate-700 hover:scale-110 transition-transform"
                                            style={{ backgroundColor: color }}
                                            onClick={() => setFillColor(color)}
                                        />
                                    ))}
                                </div>
                            </PopoverContent>
                        </Popover>
                    </div>

                    <div>
                        <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mb-2">
                            Width: {strokeWidth}px
                        </p>
                        <Slider
                            value={[strokeWidth]}
                            onValueChange={(value) => setStrokeWidth(value[0])}
                            min={1}
                            max={20}
                            step={1}
                            className="w-full"
                        />
                    </div>
                </div>

                <Separator />

                {/* Actions */}
                <div className="flex flex-col gap-2">
                    <TooltipProvider>
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={handleUndo}
                                    className="hover:bg-slate-100 dark:hover:bg-slate-800"
                                >
                                    <Undo2 className="h-4 w-4" />
                                </Button>
                            </TooltipTrigger>
                            <TooltipContent side="right">
                                <p>Undo</p>
                            </TooltipContent>
                        </Tooltip>

                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={handleZoomIn}
                                    className="hover:bg-slate-100 dark:hover:bg-slate-800"
                                >
                                    <ZoomIn className="h-4 w-4" />
                                </Button>
                            </TooltipTrigger>
                            <TooltipContent side="right">
                                <p>Zoom In</p>
                            </TooltipContent>
                        </Tooltip>

                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={handleZoomOut}
                                    className="hover:bg-slate-100 dark:hover:bg-slate-800"
                                >
                                    <ZoomOut className="h-4 w-4" />
                                </Button>
                            </TooltipTrigger>
                            <TooltipContent side="right">
                                <p>Zoom Out</p>
                            </TooltipContent>
                        </Tooltip>

                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={handleResetZoom}
                                    className="hover:bg-slate-100 dark:hover:bg-slate-800"
                                >
                                    <Maximize className="h-4 w-4" />
                                </Button>
                            </TooltipTrigger>
                            <TooltipContent side="right">
                                <p>Reset Zoom</p>
                            </TooltipContent>
                        </Tooltip>

                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => {
                                        const canvas = fabricCanvasRef.current;
                                        if (!canvas) return;
                                        const activeObjects = canvas.getActiveObjects();
                                        activeObjects.forEach(obj => canvas.bringObjectToFront(obj));
                                        canvas.renderAll();
                                    }}
                                    className="hover:bg-slate-100 dark:hover:bg-slate-800"
                                >
                                    <ArrowUp className="h-4 w-4" />
                                </Button>
                            </TooltipTrigger>
                            <TooltipContent side="right">
                                <p>Bring to Front</p>
                            </TooltipContent>
                        </Tooltip>

                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => {
                                        const canvas = fabricCanvasRef.current;
                                        if (!canvas) return;
                                        const activeObjects = canvas.getActiveObjects();
                                        activeObjects.forEach(obj => canvas.sendObjectToBack(obj));
                                        // Ensure connectors stay at the very back
                                        canvas.getObjects().forEach(obj => {
                                            if (connectorRef.current.isConnector(obj)) {
                                                canvas.sendObjectToBack(obj);
                                            }
                                        });
                                        canvas.renderAll();
                                    }}
                                    className="hover:bg-slate-100 dark:hover:bg-slate-800"
                                >
                                    <ArrowDown className="h-4 w-4" />
                                </Button>
                            </TooltipTrigger>
                            <TooltipContent side="right">
                                <p>Send to Back</p>
                            </TooltipContent>
                        </Tooltip>

                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={handleDownload}
                                    className="hover:bg-slate-100 dark:hover:bg-slate-800"
                                >
                                    <Download className="h-4 w-4" />
                                </Button>
                            </TooltipTrigger>
                            <TooltipContent side="right">
                                <p>Download</p>
                            </TooltipContent>
                        </Tooltip>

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
                                    className="hover:bg-red-100 dark:hover:bg-red-900/20 hover:text-red-600"
                                >
                                    <Trash2 className="h-4 w-4" />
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
                                    onClick={handleClear}
                                    className="hover:bg-red-100 dark:hover:bg-red-900/20 hover:text-red-600"
                                >
                                    <Maximize className="h-4 w-4 rotate-45" />
                                </Button>
                            </TooltipTrigger>
                            <TooltipContent side="right">
                                <p>Clear Canvas</p>
                            </TooltipContent>
                        </Tooltip>
                    </TooltipProvider>
                </div>
            </Card>

            {/* Canvas Area */}
            <div className="flex-1 relative overflow-hidden">
                <canvas ref={canvasRef} className="shadow-inner" />

                {/* Connector Popup */}
                {selectedConnector && (
                    <Card
                        className="absolute p-3 flex flex-col gap-3 shadow-2xl border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md z-50"
                        style={{
                            left: popupPosition.left,
                            top: popupPosition.top,
                            transform: 'translate(-50%, -100%)',
                            marginTop: '-10px'
                        }}
                    >
                        <div className="flex flex-col gap-2 min-w-[200px]">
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

                {/* Bottom Controls */}
                <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-2 p-2 rounded-full bg-white/80 dark:bg-slate-900/80 backdrop-blur-lg shadow-2xl border border-slate-200 dark:border-slate-700">
                </div>
            </div>
        </div>
    );
}
