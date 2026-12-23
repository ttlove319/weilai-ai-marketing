export interface TaskNode {
    id: string;
    description: string;
    nextPossibleSteps: string[]; // IDs of next steps
}

export interface TaskPrediction {
    nextStep: string;
    confidence: number;
    suggestion: string;
}

const TASK_GRAPH: Record<string, TaskNode> = {
    'generate_article': {
        id: 'generate_article',
        description: 'Generating content',
        nextPossibleSteps: ['publish_article', 'edit_article', 'preview_article']
    },
    'publish_article': {
        id: 'publish_article',
        description: 'Publishing content',
        nextPossibleSteps: ['share_article', 'view_article']
    },
    'edit_article': {
        id: 'edit_article',
        description: 'Editing content',
        nextPossibleSteps: ['publish_article', 'preview_article']
    },
    'crawl_content': {
        id: 'crawl_content',
        description: 'Crawling external content',
        nextPossibleSteps: ['generate_summary', 'generate_article']
    }
};

export class TaskPlanner {
    
    // Simple rule-based prediction based on current intent
    static predictNextStep(currentIntent: string): TaskPrediction | null {
        // Map natural language intent to graph node
        let nodeId = null;
        if (currentIntent.includes('生成文章') || currentIntent.includes('写作')) nodeId = 'generate_article';
        else if (currentIntent.includes('发布')) nodeId = 'publish_article';
        else if (currentIntent.includes('修改') || currentIntent.includes('编辑')) nodeId = 'edit_article';
        else if (currentIntent.includes('抓取') || currentIntent.includes('爬取')) nodeId = 'crawl_content';

        if (!nodeId || !TASK_GRAPH[nodeId]) return null;

        const node = TASK_GRAPH[nodeId];
        // For now, return the first likely step with high confidence
        // In a real system, we would track user history to weight these
        const nextId = node.nextPossibleSteps[0];
        
        let suggestion = '';
        if (nextId === 'publish_article') suggestion = '内容已生成，是否需要执行发布操作？';
        else if (nextId === 'share_article') suggestion = '发布成功，是否分享到社交媒体？';
        else if (nextId === 'generate_summary') suggestion = '抓取完成，是否生成摘要？';

        return {
            nextStep: nextId,
            confidence: 0.85, // Static confidence for this demo
            suggestion
        };
    }
}
