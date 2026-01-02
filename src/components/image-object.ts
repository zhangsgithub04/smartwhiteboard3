import { Group, Image, GroupProps, classRegistry, FabricObject } from 'fabric';

export class ImageObject extends Group {
    static type = 'image-object';

    private image: Image;

    constructor(image: Image, options: Partial<GroupProps> = {}) {
        // Ensure image is centered
        image.set({
            originX: 'center',
            originY: 'center',
            left: 0,
            top: 0,
        });

        const { layoutManager, ...cleanOptions } = options as any;

        super([image], {
            ...cleanOptions,
            originX: 'center',
            originY: 'center',
            subTargetCheck: false,
            interactive: true,
            layout: 'fixed' as any,
        });

        // Manually set layout to prevent layoutManager errors
        (this as any).layoutManager = {
            performLayout: () => { },
            getLayoutResult: () => ({ center: { x: 0, y: 0 }, size: { x: this.width || 0, y: this.height || 0 } }),
            toObject: () => ({ type: 'fixed' })
        };

        this.type = 'image-object';
        this.image = image;
    }

    public getImage(): Image {
        return this.image;
    }

    // @ts-ignore
    toObject(propertiesToInclude: any[] = []) {
        // Ensure layoutManager has toObject before calling super.toObject
        if ((this as any).layoutManager && typeof (this as any).layoutManager.toObject !== 'function') {
            (this as any).layoutManager.toObject = () => ({ type: 'fixed' });
        }
        return super.toObject([...propertiesToInclude, 'data']);
    }

    static async fromObject(object: any) {
        const objects = await Promise.all(object.objects.map((obj: any) => (classRegistry.getClass(obj.type) as any).fromObject(obj)));
        const image = objects[0] as Image;
        const imageObject = new ImageObject(image, object);
        imageObject.set(object);

        // Ensure layout manager is set
        (imageObject as any).layoutManager = {
            performLayout: () => { },
            getLayoutResult: () => ({ center: { x: 0, y: 0 }, size: { x: imageObject.width || 0, y: imageObject.height || 0 } }),
            toObject: () => ({ type: 'fixed' })
        };

        return imageObject;
    }
}

classRegistry.setClass(ImageObject);
