import { NodeViewWrapper, ReactNodeViewRenderer } from '@tiptap/react';
import Image from '@tiptap/extension-image';
import { useEffect, useRef, useState } from 'react';

const formatWidth = (w: string | number | null | undefined) => {
  if (!w) return '100%';
  if (w === '100%') return '100%';
  if (typeof w === 'number') return `${w}px`;
  if (/^\d+$/.test(w as string)) return `${w}px`;
  return w as string;
};

const ResizableImageComponent = (props: any) => {
  const { node, updateAttributes, selected } = props;
  const [width, setWidth] = useState(formatWidth(node.attrs.width));
  const [resizing, setResizing] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);

  // Sync state with node attributes
  useEffect(() => {
    setWidth(formatWidth(node.attrs.width));
  }, [node.attrs.width]);

  const onMouseDown = (event: React.MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    setResizing(true);
    
    const startX = event.clientX;
    const startWidth = imgRef.current?.offsetWidth || 0;

    const onMouseMove = (e: MouseEvent) => {
      e.preventDefault(); // Prevent text selection
      const currentX = e.clientX;
      const diffX = currentX - startX;
      // Limit minimum width to 50px
      const newWidth = Math.max(50, startWidth + diffX);
      setWidth(`${newWidth}px`);
    };

    const onMouseUp = (e: MouseEvent) => {
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
      setResizing(false);
      
      const currentX = e.clientX;
      const diffX = currentX - startX;
      const newWidth = Math.max(50, startWidth + diffX);
      updateAttributes({ width: `${newWidth}px` });
    };

    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
  };

  return (
    <NodeViewWrapper 
      as="span"
      className={`relative inline-block max-w-full leading-none select-none group ${selected || resizing ? 'ring-2 ring-purple-500 rounded-lg' : ''}`} 
      style={{ width: width === '100%' ? '100%' : 'auto' }}
    >
      <img
        ref={imgRef}
        src={node.attrs.src}
        alt={node.attrs.alt}
        title={node.attrs.title}
        className="rounded-lg max-w-full block"
        style={{ width: width === '100%' ? '100%' : width, height: 'auto' }}
        draggable={false} // Disable native drag to prevent conflict with resize
      />
      
      {/* Resize Handle */}
      {(selected || resizing) && (
        <div
          className="absolute bottom-2 right-2 w-3 h-3 bg-purple-500 border border-white cursor-nwse-resize rounded-sm shadow-md z-50 hover:bg-purple-600 transition-colors hover:scale-125"
          onMouseDown={onMouseDown}
          title="拖动调整大小"
        />
      )}
    </NodeViewWrapper>
  );
};

export const ResizableImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      width: {
        default: '100%',
        renderHTML: attributes => {
          const w = formatWidth(attributes.width);
          if (w === '100%') {
            return {};
          }
          return {
            style: `width: ${w}`,
          };
        },
        parseHTML: element => element.style.width || element.getAttribute('width'),
      },
    };
  },

  addNodeView() {
    return ReactNodeViewRenderer(ResizableImageComponent);
  },
});

export default ResizableImage;
