'use client';

import { useState, useEffect } from 'react';
import { Loader2, Trash2, Search, RefreshCw, CheckCircle, AlertTriangle, Folder, ArrowUp, Upload, CloudUpload, Copy } from 'lucide-react';

interface MediaFile {
    name: string;
    url: string;
    size: number;
    createdAt: string;
    isUsed: boolean;
}

interface DirectoryItem {
    name: string;
    path: string;
}

export default function MediaPage() {
    const [images, setImages] = useState<MediaFile[]>([]);
    const [directories, setDirectories] = useState<DirectoryItem[]>([]);
    const [currentDir, setCurrentDir] = useState<string>('');
    const [loading, setLoading] = useState(true);
    const [cleaning, setCleaning] = useState(false);
    const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);
    const [searchTerm, setSearchTerm] = useState('');
    
    // Upload state
    const [isDragging, setIsDragging] = useState(false);
    const [dragCounter, setDragCounter] = useState(0);
    const [uploading, setUploading] = useState(false);

    useEffect(() => {
        fetchImages(currentDir);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [currentDir]);

    const fetchImages = async (dir?: string) => {
        try {
            setLoading(true);
            const url = dir ? `/api/admin/media?dir=${encodeURIComponent(dir)}` : '/api/admin/media';
            const res = await fetch(url);
            const data = await res.json();
            if (data.images) {
                setImages(data.images);
            }
            if (data.directories) {
                setDirectories(data.directories);
            } else {
                setDirectories([]);
            }
        } catch (error) {
            console.error('Failed to fetch media:', error);
            setMessage({ type: 'error', text: '获取素材列表失败' });
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async (filename: string) => {
        if (!confirm('确定要删除这张图片吗？')) return;

        try {
            const res = await fetch(`/api/admin/media?filename=${encodeURIComponent(filename)}`, {
                method: 'DELETE',
            });
            if (res.ok) {
                setMessage({ type: 'success', text: '删除成功' });
                fetchImages(currentDir);
            } else {
                throw new Error('Delete failed');
            }
        } catch (error) {
            setMessage({ type: 'error', text: '删除失败' });
        }
    };

    const handleCleanup = async () => {
        if (!confirm('确定要清理所有未使用的图片吗？此操作不可恢复！')) return;

        setCleaning(true);
        try {
            const res = await fetch('/api/admin/media?action=cleanup_unused', {
                method: 'DELETE',
            });
            const data = await res.json();
            if (data.success) {
                setMessage({ type: 'success', text: `清理完成，共删除 ${data.count} 张图片` });
                fetchImages(currentDir);
            } else {
                throw new Error('Cleanup failed');
            }
        } catch (error) {
            setMessage({ type: 'error', text: '清理失败' });
        } finally {
            setCleaning(false);
        }
    };

    const handleCopyUrl = async (url: string) => {
        try {
            await navigator.clipboard.writeText(url);
            setMessage({ type: 'success', text: '素材链接已复制' });
        } catch {
            setMessage({ type: 'error', text: '复制失败，请打开原图后手动复制' });
        }
    };

    // Upload Handlers
    const handleDragEnter = (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setDragCounter(prev => prev + 1);
        setIsDragging(true);
    };

    const handleDragLeave = (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setDragCounter(prev => {
            const newCounter = prev - 1;
            if (newCounter <= 0) {
                setIsDragging(false);
                return 0;
            }
            return newCounter;
        });
    };

    const handleDragOver = (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
    };

    const handleDrop = async (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(false);
        setDragCounter(0);

        const files = Array.from(e.dataTransfer.files);
        if (files.length > 0) {
            await handleUpload(files[0]);
        }
    };

    const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files.length > 0) {
            await handleUpload(e.target.files[0]);
        }
    };

    const handleUpload = async (file: File) => {
        // Validation
        const allowedTypes = ['image/png', 'video/mp4'];
        if (!allowedTypes.includes(file.type)) {
            setMessage({ type: 'error', text: '只支持 PNG 图片和 MP4 视频格式' });
            return;
        }

        const maxSize = 20 * 1024 * 1024; // 20MB
        if (file.size > maxSize) {
            setMessage({ type: 'error', text: '文件大小不能超过 20MB' });
            return;
        }

        setUploading(true);
        const formData = new FormData();
        formData.append('file', file);

        try {
            const res = await fetch('/api/upload', {
                method: 'POST',
                body: formData,
            });
            const data = await res.json();
            
            if (res.ok) {
                setMessage({ type: 'success', text: '上传成功' });
                fetchImages(currentDir);
            } else {
                throw new Error(data.error || 'Upload failed');
            }
        } catch (error: any) {
            console.error('Upload error:', error);
            setMessage({ type: 'error', text: error.message || '上传失败' });
        } finally {
            setUploading(false);
        }
    };

    const formatSize = (bytes: number) => {
        if (bytes === 0) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    };

    const formatDate = (dateStr: string) => {
        return new Date(dateStr).toLocaleString();
    };

    const filteredImages = images.filter(img => 
        img.name.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const unusedCount = images.filter(img => !img.isUsed).length;
    const breadcrumbs = ['uploads', ...currentDir.split('/').filter(Boolean)];
    const goUp = () => {
        if (!currentDir) return;
        const parts = currentDir.split('/').filter(Boolean);
        parts.pop();
        setCurrentDir(parts.join('/'));
    };

    return (
        <div 
            className="w-full h-full flex flex-col space-y-4 md:space-y-6 relative"
            onDragEnter={handleDragEnter}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
        >
            {/* Drag & Drop Overlay */}
            {isDragging && (
                <div className="absolute inset-0 z-50 bg-purple-500/20 backdrop-blur-sm border-2 border-dashed border-purple-500 rounded-xl flex flex-col items-center justify-center pointer-events-none">
                    <CloudUpload className="w-16 h-16 text-purple-400 mb-4 animate-bounce" />
                    <h3 className="text-2xl font-bold text-white mb-2">释放以上传文件</h3>
                    <p className="text-purple-200">支持 PNG, MP4 (最大 20MB)</p>
                </div>
            )}

            {/* Header */}
            <div className="relative z-30 flex flex-col justify-between gap-3 border-x-0 border-gray-800 bg-gray-900/95 p-3 shadow-xl backdrop-blur-md md:sticky md:top-0 md:flex-row md:items-center md:rounded-xl md:border md:p-4">
                <h1 className="text-xl font-bold text-white flex items-center gap-2">
                    素材库
                    <span className="text-sm font-normal text-gray-400">({images.length} 个文件)</span>
                </h1>

                <div className="flex items-center gap-2 overflow-x-auto text-xs text-gray-400">
                    {breadcrumbs.map((b, i) => {
                        const path = i === 0 ? '' : breadcrumbs.slice(1, i + 1).join('/');
                        const isLast = i === breadcrumbs.length - 1;
                        return (
                            <button
                                key={i}
                                onClick={() => setCurrentDir(path)}
                                className={`px-2 py-1 rounded ${isLast ? 'bg-gray-800 text-white' : 'hover:bg-gray-800 hover:text-white'}`}
                            >
                                {b}
                            </button>
                        );
                    })}
                    <button
                        onClick={goUp}
                        disabled={!currentDir}
                        className="ml-2 flex items-center gap-1 px-2 py-1 bg-gray-800 text-gray-300 rounded disabled:opacity-50"
                        title="上一级"
                    >
                        <ArrowUp className="w-3 h-3" /> 上一级
                    </button>
                </div>

                <div className="flex flex-wrap gap-2 md:gap-4">
                    <div className="relative min-w-0 flex-1 md:flex-none">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
                        <input 
                            type="text" 
                            placeholder="搜索图片..." 
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="bg-gray-950/90 border border-gray-800 rounded-lg pl-9 pr-4 py-2 text-sm text-white focus:border-purple-500 outline-none w-full md:w-64"
                        />
                    </div>

                    <div className="relative">
                        <input
                            type="file"
                            id="file-upload"
                            className="hidden"
                            accept=".png,.mp4"
                            onChange={handleFileSelect}
                            disabled={uploading}
                        />
                        <label
                            htmlFor="file-upload"
                            className={`flex items-center gap-2 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 cursor-pointer transition-colors ${uploading ? 'opacity-50 cursor-not-allowed' : ''}`}
                        >
                            {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                            上传
                        </label>
                    </div>
                    
                    <button
                        onClick={handleCleanup}
                        disabled={cleaning || unusedCount === 0}
                        className="flex items-center gap-2 px-4 py-2 bg-red-500/10 text-red-400 border border-red-500/20 rounded-lg hover:bg-red-500/20 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                    >
                        {cleaning ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                        一键清理未使用 ({unusedCount})
                    </button>

                    <button
                        onClick={() => fetchImages(currentDir)}
                        className="p-2 bg-gray-800 text-gray-400 rounded-lg hover:bg-gray-700 hover:text-white transition-colors"
                        title="刷新"
                    >
                        <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                    </button>
                </div>
            </div>

            {message && (
                <div className={`p-4 rounded-xl border ${
                    message.type === 'success' 
                        ? 'bg-green-500/10 border-green-500/20 text-green-400' 
                        : 'bg-red-500/10 border-red-500/20 text-red-400'
                } animate-fade-in flex justify-between items-center`}>
                    <span>{message.text}</span>
                    <button onClick={() => setMessage(null)} className="hover:text-white">
                        <span className="sr-only">关闭</span>
                        ×
                    </button>
                </div>
            )}

            {/* Grid */}
            <div className="bg-gray-900/90 backdrop-blur-sm p-3 md:p-6 rounded-none md:rounded-xl border-x-0 md:border border-gray-800 flex-1 overflow-y-auto min-h-0 pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-6">
                {directories.length > 0 && (
                    <div className="mb-6">
                        <h2 className="text-sm text-gray-400 mb-2">子文件夹</h2>
                        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
                            {directories.map((dir) => (
                                <button
                                    key={dir.path}
                                    onClick={() => setCurrentDir(dir.path)}
                                    className="flex items-center gap-2 p-3 bg-gray-950 border border-gray-800 rounded-xl hover:border-purple-500/50 transition-all text-left"
                                >
                                    <Folder className="w-4 h-4 text-yellow-400" />
                                    <span className="text-sm text-gray-300 truncate">{dir.name}</span>
                                </button>
                            ))}
                        </div>
                    </div>
                )}
                {loading && images.length === 0 ? (
                    <div className="flex items-center justify-center h-64">
                        <Loader2 className="w-8 h-8 animate-spin text-purple-500" />
                    </div>
                ) : filteredImages.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-64 text-gray-500">
                        <CloudUpload className="w-16 h-16 mb-4 opacity-20" />
                        <p className="mb-2">暂无文件</p>
                        <p className="text-sm">拖拽文件到此处或点击上方上传按钮</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
                        {filteredImages.map((img) => (
                            <div key={img.name} className="group relative bg-gray-950 border border-gray-800 rounded-xl overflow-hidden hover:border-purple-500/50 transition-all">
                                <div className="aspect-square relative bg-gray-900">
                                    {img.name.toLowerCase().endsWith('.mp4') ? (
                                        <video 
                                            src={img.url} 
                                            className="w-full h-full object-cover"
                                        />
                                    ) : (
                                        <img 
                                            src={img.url} 
                                            alt={img.name}
                                            className="w-full h-full object-cover"
                                            loading="lazy"
                                        />
                                    )}
                                    {/* Overlay */}
                                    <div className="admin-mobile-always-visible absolute inset-x-0 bottom-0 bg-black/70 opacity-100 transition-opacity flex items-center justify-center gap-2 py-2 md:inset-0 md:bg-black/90 md:opacity-0 md:group-hover:opacity-100 md:py-0">
                                        <a 
                                            href={img.url} 
                                            target="_blank" 
                                            rel="noopener noreferrer"
                                            className="p-2 bg-white/10 rounded-full hover:bg-white/20 text-white transition-colors"
                                            title="查看原图"
                                        >
                                            <Search className="w-4 h-4" />
                                        </a>
                                        <button
                                            onClick={() => void handleCopyUrl(img.url)}
                                            className="p-2 bg-white/10 rounded-full hover:bg-white/20 text-white transition-colors"
                                            title="复制链接"
                                        >
                                            <Copy className="w-4 h-4" />
                                        </button>
                                        <button 
                                            onClick={() => handleDelete(img.name)}
                                            className="p-2 bg-red-500/20 rounded-full hover:bg-red-500 text-red-400 hover:text-white transition-colors"
                                            title="删除"
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    </div>
                                    {/* Status Badge */}
                                    <div className="absolute top-2 right-2">
                                        {img.isUsed ? (
                                            <span className="px-2 py-0.5 bg-green-500/90 text-white text-[10px] font-bold rounded-full shadow-lg flex items-center gap-1">
                                                <CheckCircle className="w-3 h-3" /> 使用中
                                            </span>
                                        ) : (
                                            <span className="px-2 py-0.5 bg-gray-500/90 text-white text-[10px] font-bold rounded-full shadow-lg flex items-center gap-1">
                                                未使用
                                            </span>
                                        )}
                                    </div>
                                </div>
                                <div className="p-3">
                                    <div className="text-xs text-gray-300 font-medium truncate mb-1" title={img.name}>
                                        {img.name}
                                    </div>
                                    <div className="flex items-center justify-between text-[10px] text-gray-500">
                                        <span>{formatSize(img.size)}</span>
                                        <span>{formatDate(img.createdAt).split(' ')[0]}</span>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
