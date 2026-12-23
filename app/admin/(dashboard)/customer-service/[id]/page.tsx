'use client';

import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { useParams } from 'next/navigation';
import ChatWindow from '../components/ChatWindow';

export default function ConversationDetailPage() {
  const params = useParams<{ id: string }>();
  const conversationId = Array.isArray(params.id) ? params.id[0] : params.id;

  return (
    <div className="h-[calc(100dvh-8rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] min-h-[420px] md:h-[calc(100vh-8rem)] md:max-w-6xl md:mx-auto">
      <ChatWindow
        conversationId={conversationId}
        headerActions={
          <Link href="/admin/customer-service" className="inline-flex min-h-10 items-center gap-2 rounded-lg px-3 text-gray-300 hover:bg-gray-800" aria-label="返回消息列表">
            <ArrowLeft size={20} /><span className="hidden sm:inline">返回</span>
          </Link>
        }
      />
    </div>
  );
}
