import { prisma } from '@/app/lib/prisma';
import { generateEmbedding, cosineSimilarity } from '@/lib/ai/embedding';
import crypto from 'crypto';

export interface MemoryResult {
    content: string;
    score: number;
    createdAt: Date;
    role: string;
}

export class VectorStore {
    
    // Save a new memory
    static async saveMemory(conversationId: string, content: string, role: string) {
        try {
            const embedding = await generateEmbedding(content);
            if (!embedding) return null;

            return await prisma.conversationmemory.create({
                data: {
                    id: crypto.randomUUID(),
                    conversationId,
                    content,
                    role,
                    embedding: JSON.stringify(embedding)
                }
            });
        } catch (e) {
            console.error('Failed to save memory:', e);
            return null;
        }
    }

    // Search for relevant memories
    static async searchMemories(conversationId: string, query: string, limit: number = 5): Promise<MemoryResult[]> {
        try {
            const queryEmbedding = await generateEmbedding(query);
            if (!queryEmbedding) return [];

            // Fetch all memories for this conversation
            // Optimization: If too many, maybe fetch last 50 or use a sliding window if strictly local
            const memories = await prisma.conversationmemory.findMany({
                where: { conversationId },
                orderBy: { createdAt: 'desc' },
                take: 50 // Analyze last 50 memories for context
            });

            const results = memories.map(mem => {
                let vec: number[] = [];
                try {
                    if (mem.embedding) {
                        vec = JSON.parse(mem.embedding);
                    }
                } catch (e) {}

                if (vec.length === 0) return { content: mem.content, score: 0, createdAt: mem.createdAt, role: mem.role };

                const score = cosineSimilarity(queryEmbedding, vec);
                return {
                    content: mem.content,
                    score,
                    createdAt: mem.createdAt,
                    role: mem.role
                };
            });

            // Filter by threshold (e.g., > 0.7) and sort
            return results
                .filter(r => r.score > 0.6)
                .sort((a, b) => b.score - a.score)
                .slice(0, limit);

        } catch (e) {
            console.error('Failed to search memories:', e);
            return [];
        }
    }
}
