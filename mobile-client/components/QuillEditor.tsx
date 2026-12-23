import React, { useEffect, useRef, useState } from 'react';
import 'quill/dist/quill.snow.css';

interface QuillEditorProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}

const QuillEditor: React.FC<QuillEditorProps> = ({ value, onChange, placeholder, className }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const quillRef = useRef<any | null>(null);
  const isInitializedRef = useRef(false);
  const lastEmittedValueRef = useRef<string>('');

  useEffect(() => {
    let isMounted = true;

    const initQuill = async () => {
      if (typeof window === 'undefined' || !containerRef.current || isInitializedRef.current) return;

      try {
        const QuillModule = await import('quill');
        const Quill = QuillModule.default || QuillModule;

        if (!isMounted) return;

        // Double check container is empty
        if (containerRef.current.children.length > 0) return;

        const editorDiv = document.createElement('div');
        containerRef.current.appendChild(editorDiv);

        const q = new Quill(editorDiv, {
          theme: 'snow',
          placeholder: placeholder || '开始创作...',
          modules: {
            toolbar: [
                [{ 'header': [1, 2, 3, false] }],
                ['bold', 'italic', 'underline', 'strike', 'blockquote'],
                [{ 'list': 'ordered'}, { 'list': 'bullet' }],
                [{ 'align': [] }],
                [{ 'color': [] }, { 'background': [] }],
                ['link', 'image'],
                ['clean']
            ]
          }
        });

        quillRef.current = q;

        // Set initial value
        if (value) {
            try {
                q.clipboard.dangerouslyPasteHTML(value);
            } catch (e) {
                q.root.innerHTML = value;
            }
            lastEmittedValueRef.current = value;
        }

        q.on('text-change', () => {
          if (!isMounted) return;
          const html = q.root.innerHTML;
          if (html !== lastEmittedValueRef.current) {
            lastEmittedValueRef.current = html;
            onChange(html);
          }
        });

        isInitializedRef.current = true;

      } catch (error) {
        console.error('Quill init error:', error);
      }
    };

    initQuill();

    return () => {
      isMounted = false;
      // Cleanup logic if needed, but Quill doesn't have a destroy method that cleans DOM perfectly without issues
    };
  }, []);

  // Sync external changes
  useEffect(() => {
    if (quillRef.current && value !== undefined && value !== lastEmittedValueRef.current) {
        const currentHTML = quillRef.current.root.innerHTML;
        if (currentHTML !== value) {
            try {
                quillRef.current.clipboard.dangerouslyPasteHTML(value);
                lastEmittedValueRef.current = value;
            } catch (e) {
                // Ignore
            }
        }
    }
  }, [value]);

  return <div ref={containerRef} className={`${className} quill-editor-wrapper text-white`} />;
};

export default QuillEditor;
