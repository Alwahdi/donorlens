'use client';

import { useState } from 'react';
import { ThumbsUp, ThumbsDown } from 'lucide-react';
import { useAIFeedbackMutation } from '@dl/api';
import { cn } from '@/lib/utils';

interface StreamFeedbackProps {
  messageId?: string;
  conversationId?: string;
}

export function StreamFeedback({ messageId, conversationId }: StreamFeedbackProps) {
  const [submitted, setSubmitted] = useState<-1 | 1 | null>(null);
  const [showComment, setShowComment] = useState(false);
  const [comment, setComment] = useState('');
  const { submit } = useAIFeedbackMutation();

  if (!messageId || !conversationId) return null;

  const handleRate = (rating: -1 | 1) => {
    if (submitted !== null) return;
    setSubmitted(rating);
    submit.mutate({ messageId, conversationId, rating });
    if (rating === -1) setShowComment(true);
  };

  const handleSubmitComment = () => {
    if (!comment.trim()) return;
    submit.mutate({ messageId, conversationId, rating: -1, comment: comment.trim() });
    setShowComment(false);
  };

  return (
    <div className="flex items-center gap-1 mt-1 ml-1">
      <button
        onClick={() => handleRate(1)}
        disabled={submitted !== null}
        className={cn(
          'p-1 rounded-md transition-colors',
          submitted === 1
            ? 'text-emerald-500'
            : submitted !== null
              ? 'text-muted-foreground/30 cursor-default'
              : 'text-muted-foreground/50 hover:text-emerald-500 hover:bg-emerald-500/10'
        )}
        title="Helpful"
      >
        <ThumbsUp className="h-3.5 w-3.5" />
      </button>
      <button
        onClick={() => handleRate(-1)}
        disabled={submitted !== null}
        className={cn(
          'p-1 rounded-md transition-colors',
          submitted === -1
            ? 'text-red-500'
            : submitted !== null
              ? 'text-muted-foreground/30 cursor-default'
              : 'text-muted-foreground/50 hover:text-red-500 hover:bg-red-500/10'
        )}
        title="Not helpful"
      >
        <ThumbsDown className="h-3.5 w-3.5" />
      </button>

      {showComment && (
        <div className="flex items-center gap-1.5 ml-1">
          <input
            type="text"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSubmitComment()}
            placeholder="What went wrong?"
            className="h-6 w-40 rounded-md border bg-background px-2 text-[11px] focus:outline-none focus:ring-1 focus:ring-primary"
            autoFocus
          />
          <button
            onClick={handleSubmitComment}
            className="text-[11px] text-primary hover:underline"
          >
            Send
          </button>
        </div>
      )}
    </div>
  );
}
