
"use client";

import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Link from '@tiptap/extension-link';
import Image from '@tiptap/extension-image';
import Underline from '@tiptap/extension-underline';
import TextAlign from '@tiptap/extension-text-align';
import { 
  Bold, Italic, Underline as UnderlineIcon, Strikethrough, 
  Heading1, Heading2, List, ListOrdered, Quote, Code, 
  Link as LinkIcon, Image as ImageIcon, Undo, Redo,
  AlignLeft, AlignCenter, AlignRight, Upload
} from 'lucide-react';
import { useCallback, useRef, useEffect } from 'react';
import { ResizableImage } from './extensions/ResizableImage';

interface RichEditorProps {
  content: string;
  onChange: (content: string) => void;
}

const MenuBar = ({ editor }: { editor: any }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const addImage = useCallback(() => {
    if (!editor) return;
    const url = window.prompt('URL');

    if (url) {
      editor.chain().focus().setImage({ src: url }).run();
    }
  }, [editor]);

  const handleUpload = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!editor) return;
    const file = e.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });

      if (!res.ok) throw new Error('Upload failed');

      const data = await res.json();
      if (data.url) {
        editor.chain().focus().setImage({ src: data.url }).run();
      }
    } catch (error) {
      alert('图片上传失败');
      console.error(error);
    } finally {
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    }
  }, [editor]);

  const setLink = useCallback(() => {
    if (!editor) return;
    const previousUrl = editor.getAttributes('link').href;
    const url = window.prompt('URL', previousUrl);

    // cancelled
    if (url === null) {
      return;
    }

    // empty
    if (url === '') {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
      return;
    }

    // update
    editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run();
  }, [editor]);

  if (!editor) {
    return null;
  }

  const buttons = [
    {
      icon: <Bold size={18} />,
      title: 'Bold',
      action: () => editor.chain().focus().toggleBold().run(),
      isActive: editor.isActive('bold'),
    },
    {
      icon: <Italic size={18} />,
      title: 'Italic',
      action: () => editor.chain().focus().toggleItalic().run(),
      isActive: editor.isActive('italic'),
    },
    {
      icon: <UnderlineIcon size={18} />,
      title: 'Underline',
      action: () => editor.chain().focus().toggleUnderline().run(),
      isActive: editor.isActive('underline'),
    },
    {
      icon: <Strikethrough size={18} />,
      title: 'Strike',
      action: () => editor.chain().focus().toggleStrike().run(),
      isActive: editor.isActive('strike'),
    },
    { type: 'divider' },
    {
      icon: <Heading1 size={18} />,
      title: 'H1',
      action: () => editor.chain().focus().toggleHeading({ level: 1 }).run(),
      isActive: editor.isActive('heading', { level: 1 }),
    },
    {
      icon: <Heading2 size={18} />,
      title: 'H2',
      action: () => editor.chain().focus().toggleHeading({ level: 2 }).run(),
      isActive: editor.isActive('heading', { level: 2 }),
    },
    { type: 'divider' },
    {
      icon: <AlignLeft size={18} />,
      title: 'Left',
      action: () => editor.chain().focus().setTextAlign('left').run(),
      isActive: editor.isActive({ textAlign: 'left' }),
    },
    {
      icon: <AlignCenter size={18} />,
      title: 'Center',
      action: () => editor.chain().focus().setTextAlign('center').run(),
      isActive: editor.isActive({ textAlign: 'center' }),
    },
    {
      icon: <AlignRight size={18} />,
      title: 'Right',
      action: () => editor.chain().focus().setTextAlign('right').run(),
      isActive: editor.isActive({ textAlign: 'right' }),
    },
    { type: 'divider' },
    {
      icon: <List size={18} />,
      title: 'Bullet List',
      action: () => editor.chain().focus().toggleBulletList().run(),
      isActive: editor.isActive('bulletList'),
    },
    {
      icon: <ListOrdered size={18} />,
      title: 'Ordered List',
      action: () => editor.chain().focus().toggleOrderedList().run(),
      isActive: editor.isActive('orderedList'),
    },
    {
      icon: <Quote size={18} />,
      title: 'Blockquote',
      action: () => editor.chain().focus().toggleBlockquote().run(),
      isActive: editor.isActive('blockquote'),
    },
    {
      icon: <Code size={18} />,
      title: 'Code Block',
      action: () => editor.chain().focus().toggleCodeBlock().run(),
      isActive: editor.isActive('codeBlock'),
    },
    { type: 'divider' },
    {
      icon: <LinkIcon size={18} />,
      title: 'Link',
      action: setLink,
      isActive: editor.isActive('link'),
    },
    {
      icon: <ImageIcon size={18} />,
      title: 'Image URL',
      action: addImage,
      isActive: editor.isActive('image'),
    },
    { type: 'divider' },
    {
      icon: <Undo size={18} />,
      title: 'Undo',
      action: () => editor.chain().focus().undo().run(),
      disabled: !editor.can().undo(),
    },
    {
      icon: <Redo size={18} />,
      title: 'Redo',
      action: () => editor.chain().focus().redo().run(),
      disabled: !editor.can().redo(),
    },
  ];

  return (
    <div className="sticky top-0 z-20 flex flex-nowrap overflow-x-auto md:flex-wrap gap-1 p-2 border-b border-gray-800 bg-gray-900/90 backdrop-blur-md rounded-t-xl">
      <input 
        type="file" 
        ref={fileInputRef}
        onChange={handleUpload}
        className="hidden"
        accept="image/*"
      />
      {buttons.map((btn, index) => (
        btn.type === 'divider' ? (
          <div key={index} className="w-px h-6 shrink-0 bg-gray-800 mx-1 self-center" />
        ) : (
          <button
            key={index}
            onClick={btn.action}
            disabled={btn.disabled}
            className={`shrink-0 p-2 rounded hover:bg-gray-800 text-gray-400 hover:text-white transition-colors
              ${btn.isActive ? 'bg-gray-800 text-white' : ''}
              ${btn.disabled ? 'opacity-50 cursor-not-allowed' : ''}
            `}
            title={btn.title}
          >
            {btn.icon}
          </button>
        )
      ))}
      <button type="button" onClick={() => fileInputRef.current?.click()} className="shrink-0 p-2 rounded text-gray-400 transition-colors hover:bg-gray-800 hover:text-white" title="Upload Image">
        <Upload size={18} />
      </button>
    </div>
  );
};

export default function RichEditor({ content, onChange }: RichEditorProps) {
  const editor = useEditor({
    extensions: [
      StarterKit,
      Link.configure({
        openOnClick: false,
        HTMLAttributes: {
            class: 'text-cyan-400 hover:text-cyan-300 underline',
        }
      }),
      ResizableImage.configure({
        HTMLAttributes: {
            class: 'rounded-lg max-w-full',
        }
      }),
      Underline,
      TextAlign.configure({
        types: ['heading', 'paragraph'],
      }),
    ],
    content,
    editorProps: {
      attributes: {
        class: 'prose prose-invert max-w-none focus:outline-none min-h-[400px] p-4 text-white',
      },
      handlePaste: (_view: any, event: any) => {
        const e = event as ClipboardEvent;
        const items = e.clipboardData?.items;
        if (!items) return false;
        let file: File | null = null;
        for (let i = 0; i < items.length; i++) {
          const item = items[i];
          if (item && item.type && item.type.indexOf('image') !== -1) {
            file = item.getAsFile();
            break;
          }
        }
        if (!file) return false;
        e.preventDefault();
        const formData = new FormData();
        formData.append('file', file);
        (async () => {
          try {
            const res = await fetch('/api/upload', { method: 'POST', body: formData });
            if (!res.ok) return;
            const data = await res.json();
            if (data?.url && editor) {
              editor.chain().focus().setImage({ src: data.url }).run();
            }
          } catch {}
        })();
        return true;
      },
    },
    onUpdate: ({ editor }) => {
      onChange(editor.getHTML());
    },
    immediatelyRender: false,
  });

  // Sync content when it changes externally (e.g. async fetch)
  useEffect(() => {
    if (editor && content !== editor.getHTML()) {
      editor.commands.setContent(content);
    }
  }, [content, editor]);

  return (
    <div className="w-full min-h-full bg-gray-950/90 border border-gray-800 rounded-xl focus-within:border-purple-500 focus-within:ring-1 focus-within:ring-purple-500 flex flex-col">
      <MenuBar editor={editor} />
      <EditorContent editor={editor} className="flex-1" />
    </div>
  );
}
