import { FabricObject, Path, Point, util, Triangle, Group, IText, Rect, ActiveSelection } from 'fabric';

export type ConnectorType = 'curve' | 'u-shape';

export interface ConnectorData {
    sourceObject?: FabricObject;
    targetObject?: FabricObject;
    sourcePort?: { x: number; y: number };
    targetPort?: { x: number; y: number };
    startPoint?: { x: number; y: number };
    endPoint?: { x: number; y: number };
    line: Path;
    head: Triangle;
    label?: Group;
    type: ConnectorType;
}

export class Connector {
    private connections: ConnectorData[] = [];

    /**
     * Get the normal vector for a port based on its relative coordinates
     */
    getPortNormal(x: number, y: number): { x: number; y: number } {
        if (Math.abs(y + 0.5) < 0.01) return { x: 0, y: -1 }; // Top
        if (Math.abs(x - 0.5) < 0.01) return { x: 1, y: 0 };  // Right
        if (Math.abs(y - 0.5) < 0.01) return { x: 0, y: 1 };  // Bottom
        if (Math.abs(x + 0.5) < 0.01) return { x: -1, y: 0 }; // Left
        return { x: 1, y: 0 }; // Default
    }

    /**
     * Calculate Bezier curve data between two points with normals
     */
    getCurveData(p1: { x: number; y: number }, p2: { x: number; y: number }, n1: { x: number; y: number }, n2: { x: number; y: number }) {
        const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
        const controlDist = Math.max(dist * 0.5, 50);

        const cp1 = {
            x: p1.x + n1.x * controlDist,
            y: p1.y + n1.y * controlDist
        };

        const cp2 = {
            x: p2.x + n2.x * controlDist,
            y: p2.y + n2.y * controlDist
        };

        return {
            path: `M ${p1.x} ${p1.y} C ${cp1.x} ${cp1.y} ${cp2.x} ${cp2.y} ${p2.x} ${p2.y}`,
            cp1,
            cp2
        };
    }

    /**
     * Calculate orthogonal (U-shape) path data between two points with normals
     */
    getOrthogonalData(p1: { x: number; y: number }, p2: { x: number; y: number }, n1: { x: number; y: number }, n2: { x: number; y: number }) {
        const offset = 30;
        const m1 = { x: p1.x + n1.x * offset, y: p1.y + n1.y * offset };
        const m2 = { x: p2.x + n2.x * offset, y: p2.y + n2.y * offset };

        let path = `M ${p1.x} ${p1.y} L ${m1.x} ${m1.y}`;

        if (n1.x !== 0) { // Horizontal start (Left/Right)
            if (n2.x !== 0) { // Horizontal end (Left/Right)
                if (n1.x === n2.x) {
                    // U-shape: same side
                    const targetX = n1.x > 0 ? Math.max(m1.x, m2.x) + offset : Math.min(m1.x, m2.x) - offset;
                    path += ` L ${targetX} ${m1.y} L ${targetX} ${m2.y} L ${m2.x} ${m2.y}`;
                } else {
                    // S-shape: opposite sides
                    const midX = (m1.x + m2.x) / 2;
                    path += ` L ${midX} ${m1.y} L ${midX} ${m2.y} L ${m2.x} ${m2.y}`;
                }
            } else { // Vertical end (Top/Bottom)
                // Staircase: Horizontal -> Vertical
                path += ` L ${m2.x} ${m1.y} L ${m2.x} ${m2.y}`;
            }
        } else { // Vertical start (Top/Bottom)
            if (n2.y !== 0) { // Vertical end (Top/Bottom)
                if (n1.y === n2.y) {
                    // U-shape: same side
                    const targetY = n1.y > 0 ? Math.max(m1.y, m2.y) + offset : Math.min(m1.y, m2.y) - offset;
                    path += ` L ${m1.x} ${targetY} L ${m2.x} ${targetY} L ${m2.x} ${m2.y}`;
                } else {
                    // S-shape: opposite sides
                    const midY = (m1.y + m2.y) / 2;
                    path += ` L ${m1.x} ${midY} L ${m2.x} ${midY} L ${m2.x} ${m2.y}`;
                }
            } else { // Horizontal end (Left/Right)
                // Staircase: Vertical -> Horizontal
                path += ` L ${m1.x} ${m2.y} L ${m2.x} ${m2.y}`;
            }
        }

        path += ` L ${p2.x} ${p2.y}`;

        return {
            path,
            cp1: m1,
            cp2: m2
        };
    }

    /**
     * Get a point on a cubic Bezier curve at time t (0 to 1)
     */
    getBezierPoint(t: number, p0: { x: number; y: number }, p1: { x: number; y: number }, p2: { x: number; y: number }, p3: { x: number; y: number }) {
        const mt = 1 - t;
        const mt2 = mt * mt;
        const mt3 = mt2 * mt;
        const t2 = t * t;
        const t3 = t2 * t;

        return {
            x: mt3 * p0.x + 3 * mt2 * t * p1.x + 3 * mt * t2 * p2.x + t3 * p3.x,
            y: mt3 * p0.y + 3 * mt2 * t * p1.y + 3 * mt * t2 * p2.y + t3 * p3.y
        };
    }

    /**
     * Create a connector between two objects/points
     */
    createConnector(
        source: FabricObject | null,
        target: FabricObject | null,
        sourcePort: { x: number; y: number } | null,
        targetPort: { x: number; y: number } | null,
        startPoint: { x: number; y: number } | null,
        endPoint: { x: number; y: number } | null,
        strokeColor: string = '#000000',
        strokeWidth: number = 2,
        type: ConnectorType = 'curve'
    ): ConnectorData {
        let pStart: Point;
        let pEnd: Point;
        let n1 = { x: 0, y: 0 };
        let n2 = { x: 0, y: 0 };

        if (source && sourcePort) {
            const sMatrix = source.calcTransformMatrix();
            pStart = util.transformPoint(
                new Point(sourcePort.x * source.width!, sourcePort.y * source.height!),
                sMatrix
            );
            n1 = this.getPortNormal(sourcePort.x, sourcePort.y);
        } else if (startPoint) {
            pStart = new Point(startPoint.x, startPoint.y);
        } else {
            throw new Error("Invalid source for connector");
        }

        if (target && targetPort) {
            const tMatrix = target.calcTransformMatrix();
            pEnd = util.transformPoint(
                new Point(targetPort.x * target.width!, targetPort.y * target.height!),
                tMatrix
            );
            n2 = this.getPortNormal(targetPort.x, targetPort.y);
        } else if (endPoint) {
            pEnd = new Point(endPoint.x, endPoint.y);
        } else {
            throw new Error("Invalid target for connector");
        }

        const curve = type === 'u-shape'
            ? this.getOrthogonalData(pStart, pEnd, n1, n2)
            : this.getCurveData(pStart, pEnd, n1, n2);

        const line = new Path(curve.path, {
            stroke: strokeColor,
            strokeWidth: strokeWidth,
            fill: '',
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
            perPixelTargetFind: false,
            targetFindTolerance: 4,
            data: { isConnector: true },
            excludeFromExport: true
        });

        const angle = Math.atan2(pEnd.y - curve.cp2.y, pEnd.x - curve.cp2.x) * 180 / Math.PI;
        const headSize = 10 + strokeWidth;

        const head = new Triangle({
            left: pEnd.x,
            top: pEnd.y,
            originX: 'center',
            originY: 'center',
            width: headSize,
            height: headSize,
            fill: strokeColor,
            angle: angle + 90,
            selectable: false,
            evented: false,
            data: { isConnectorHead: true },
            excludeFromExport: true
        });

        const connection: ConnectorData = {
            sourceObject: source || undefined,
            targetObject: target || undefined,
            sourcePort: sourcePort || undefined,
            targetPort: targetPort || undefined,
            startPoint: startPoint || undefined,
            endPoint: endPoint || undefined,
            line,
            head,
            type
        };

        this.connections.push(connection);
        return connection;
    }

    /**
     * Update all connections
     */
    updateConnectors() {
        this.connections.forEach(conn => {
            this.updateConnection(conn);
        });
    }

    /**
     * Get absolute matrix for an object, accounting for groups
     */
    private getAbsoluteMatrix(obj: FabricObject): number[] {
        let matrix = obj.calcTransformMatrix();
        // If object is in a group (including ActiveSelection), we need to multiply by group's matrix
        if (obj.group) {
            const groupMatrix = obj.group.calcTransformMatrix();
            matrix = util.multiplyTransformMatrices(groupMatrix, matrix);
        }
        return matrix;
    }

    /**
     * Update a specific connection
     */
    private updateConnection(conn: ConnectorData) {
        const { sourceObject, targetObject, sourcePort, targetPort, startPoint, endPoint, line, head, label, type } = conn;

        let pStart: Point;
        let pEnd: Point;
        let n1 = { x: 0, y: 0 };
        let n2 = { x: 0, y: 0 };

        if (sourceObject && sourcePort) {
            const sMatrix = this.getAbsoluteMatrix(sourceObject);
            pStart = util.transformPoint(
                new Point(sourcePort.x * sourceObject.width!, sourcePort.y * sourceObject.height!),
                sMatrix as any
            );
            n1 = this.getPortNormal(sourcePort.x, sourcePort.y);
        } else if (startPoint) {
            pStart = new Point(startPoint.x, startPoint.y);
        } else {
            return; // Invalid state
        }

        if (targetObject && targetPort) {
            const tMatrix = this.getAbsoluteMatrix(targetObject);
            pEnd = util.transformPoint(
                new Point(targetPort.x * targetObject.width!, targetPort.y * targetObject.height!),
                tMatrix as any
            );
            n2 = this.getPortNormal(targetPort.x, targetPort.y);
        } else if (endPoint) {
            pEnd = new Point(endPoint.x, endPoint.y);
        } else {
            return; // Invalid state
        }

        const curve = type === 'u-shape'
            ? this.getOrthogonalData(pStart, pEnd, n1, n2)
            : this.getCurveData(pStart, pEnd, n1, n2);

        const tempPath = new Path(curve.path);
        line.set({
            path: tempPath.path,
            left: tempPath.left,
            top: tempPath.top,
            width: tempPath.width,
            height: tempPath.height,
            pathOffset: tempPath.pathOffset
        });
        line.setCoords();

        // If the line is part of a selection, we need to make sure it doesn't get offset
        if ((line as any).group) {
            (line as any).group.setCoords();
        }
        if (line.canvas) line.canvas.requestRenderAll();

        const angle = Math.atan2(pEnd.y - curve.cp2.y, pEnd.x - curve.cp2.x) * 180 / Math.PI;
        const headSize = 10 + (line.strokeWidth || 2);

        head.set({
            left: pEnd.x,
            top: pEnd.y,
            angle: angle + 90,
            width: headSize,
            height: headSize
        });
        head.setCoords();

        if (label) {
            let midPoint;
            if (type === 'u-shape') {
                midPoint = { x: (pStart.x + pEnd.x) / 2, y: (pStart.y + pEnd.y) / 2 };
            } else {
                midPoint = this.getBezierPoint(0.5, pStart, (curve as any).cp1, (curve as any).cp2, pEnd);
            }
            label.set({
                left: midPoint.x,
                top: midPoint.y
            });
            label.setCoords();
        }
    }

    /**
     * Update connections for a specific object or a selection of objects
     */
    updateConnectorsForObject(obj: FabricObject) {
        // More robust check for selection
        const isSelection = obj.type === 'activeSelection' || obj instanceof ActiveSelection;
        const objects = isSelection ? (obj as any).getObjects() : [obj];

        this.connections.forEach(conn => {
            if (objects.includes(conn.sourceObject) || objects.includes(conn.targetObject) || objects.includes(conn.line)) {
                this.updateConnection(conn);
            }
        });
    }

    /**
     * Remove a connector by any of its parts (line, head, or label)
     */
    removeConnector(part: FabricObject) {
        const index = this.connections.findIndex(c => c.line === part || c.head === part || c.label === part);
        if (index > -1) {
            const conn = this.connections[index];
            const canvas = conn.line.canvas || conn.head.canvas || (conn.label && conn.label.canvas);

            if (canvas) {
                if (conn.line !== part) canvas.remove(conn.line);
                if (conn.head !== part) canvas.remove(conn.head);
                if (conn.label && conn.label !== part) canvas.remove(conn.label);
            }
            this.connections.splice(index, 1);
        }
    }

    /**
     * Remove all connectors for an object
     */
    removeConnectorsForObject(obj: FabricObject) {
        const toRemove = this.connections.filter(c => c.sourceObject === obj || c.targetObject === obj);
        toRemove.forEach(conn => {
            if (conn.line.canvas) {
                conn.line.canvas.remove(conn.line);
                conn.line.canvas.remove(conn.head);
                if (conn.label) conn.line.canvas.remove(conn.label);
            }
        });
        this.connections = this.connections.filter(c => c.sourceObject !== obj && c.targetObject !== obj);
    }

    /**
     * Check if an object is a connector part (line, head, or label)
     */
    isConnector(obj: FabricObject | null | undefined): boolean {
        if (!obj) return false;
        return (obj as any).data?.isConnector === true ||
            (obj as any).data?.isConnectorHead === true ||
            (obj as any).data?.isConnectorLabel === true;
    }

    /**
     * Get connections
     */
    getConnections() {
        return this.connections;
    }

    /**
     * Get connection for any part (line, head, or label)
     */
    getConnection(part: FabricObject) {
        return this.connections.find(c => c.line === part || c.head === part || c.label === part);
    }

    /**
     * Set or update label for a connection
     */
    setLabel(line: Path, text: string) {
        const conn = this.connections.find(c => c.line === line);
        if (!conn) return;

        const canvas = line.canvas;
        if (!canvas) return;

        if (conn.label) {
            canvas.remove(conn.label);
        }

        if (!text.trim()) {
            conn.label = undefined;
            return;
        }

        const textObj = new IText(text, {
            fontSize: 12,
            fill: '#ffffff',
            originX: 'center',
            originY: 'center',
            fontFamily: 'sans-serif'
        });

        const rectObj = new Rect({
            fill: '#333333',
            rx: 10,
            ry: 10,
            originX: 'center',
            originY: 'center',
            width: textObj.width + 20,
            height: textObj.height + 10,
            stroke: '#555',
            strokeWidth: 1
        });

        const label = new Group([rectObj, textObj], {
            originX: 'center',
            originY: 'center',
            selectable: false,
            evented: false,
        });
        (label as any).data = { isConnectorLabel: true };
        label.excludeFromExport = true;

        conn.label = label;
        canvas.add(label);
        this.updateConnection(conn);
        canvas.bringObjectToFront(label);
    }

    /**
     * Get metadata for all connections for persistence
     */
    getMetadata() {
        return this.connections.map(conn => ({
            sourceId: conn.sourceObject ? (conn.sourceObject as any).data?.uid : undefined,
            targetId: conn.targetObject ? (conn.targetObject as any).data?.uid : undefined,
            sourcePort: conn.sourcePort,
            targetPort: conn.targetPort,
            startPoint: conn.startPoint,
            endPoint: conn.endPoint,
            strokeColor: conn.line.stroke,
            strokeWidth: conn.line.strokeWidth,
            label: conn.label ? (conn.label.getObjects()[1] as IText).text : undefined,
            type: conn.type
        }));
    }

    /**
     * Clear all connections (used before loading)
     */
    clear() {
        this.connections = [];
    }
}
