'use client';

import { useState, useEffect, use } from 'react';
import { useRouter } from 'next/navigation';
import DOMPurify from 'dompurify';
import {
  ChevronLeft,
  Eye,
  ThumbsUp,
  ThumbsDown,
  Clock,
  Loader2,
  FileText,
  Check,
} from 'lucide-react';
import { Button } from '@dl/ui/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@dl/ui/components/ui/card';
import { Badge } from '@dl/ui/components/ui/badge';
import { kbApi, type KBArticle } from '@/api/knowledge-base';

function renderMarkdown(content: string) {
  const lines = content.split('\n');
  const elements: React.ReactNode[] = [];
  let listItems: string[] = [];
  let listKey = 0;

  const flushList = () => {
    if (listItems.length > 0) {
      elements.push(
        <ul
          key={`list-${listKey++}`}
          className="list-disc list-inside space-y-1 mb-4 text-foreground"
        >
          {listItems.map((item, i) => (
            <li key={i}>{item}</li>
          ))}
        </ul>
      );
      listItems = [];
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;

    if (line.startsWith('### ')) {
      flushList();
      elements.push(
        <h3 key={i} className="text-lg font-semibold text-foreground mt-6 mb-2">
          {line.slice(4)}
        </h3>
      );
    } else if (line.startsWith('## ')) {
      flushList();
      elements.push(
        <h2 key={i} className="text-xl font-bold text-foreground mt-8 mb-3">
          {line.slice(3)}
        </h2>
      );
    } else if (line.startsWith('# ')) {
      flushList();
      elements.push(
        <h1 key={i} className="text-2xl font-bold text-foreground mt-8 mb-3">
          {line.slice(2)}
        </h1>
      );
    } else if (line.startsWith('- ') || line.startsWith('* ')) {
      listItems.push(line.slice(2));
    } else if (/^\d+\.\s/.test(line)) {
      listItems.push(line.replace(/^\d+\.\s/, ''));
    } else if (line.startsWith('```')) {
      flushList();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i]!.startsWith('```')) {
        codeLines.push(lines[i]!);
        i++;
      }
      elements.push(
        <pre key={i} className="bg-muted rounded-md p-4 mb-4 overflow-x-auto text-sm font-mono">
          <code>{codeLines.join('\n')}</code>
        </pre>
      );
    } else if (line.startsWith('> ')) {
      flushList();
      elements.push(
        <blockquote
          key={i}
          className="border-l-4 border-primary/30 pl-4 py-1 mb-4 text-muted-foreground italic"
        >
          {line.slice(2)}
        </blockquote>
      );
    } else if (line.startsWith('---') || line.startsWith('***')) {
      flushList();
      elements.push(<hr key={i} className="my-6 border-border" />);
    } else if (line.trim() === '') {
      flushList();
    } else {
      flushList();
      const rendered = line
        .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
        .replace(/\*(.+?)\*/g, '<em>$1</em>')
        .replace(
          /`(.+?)`/g,
          '<code class="bg-muted px-1.5 py-0.5 rounded text-sm font-mono">$1</code>'
        )
        .replace(/\[(.+?)\]\((.+?)\)/g, (_: string, text: string, url: string) => {
          if (/^(javascript|data|vbscript):/i.test(url.trim())) return text;
          return `<a href="${url}" class="text-primary underline hover:no-underline" target="_blank" rel="noopener noreferrer">${text}</a>`;
        });
      const sanitized = DOMPurify.sanitize(rendered, {
        ALLOWED_TAGS: ['strong', 'em', 'code', 'a'],
        ALLOWED_ATTR: ['href', 'class', 'target', 'rel'],
      });
      elements.push(
        <p
          key={i}
          className="text-foreground mb-3 leading-relaxed"
          dangerouslySetInnerHTML={{ __html: sanitized }}
        />
      );
    }
  }

  flushList();
  return elements;
}

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

export default function KBArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const router = useRouter();
  const [article, setArticle] = useState<KBArticle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedbackSent, setFeedbackSent] = useState<'helpful' | 'not_helpful' | null>(null);
  const [feedbackLoading, setFeedbackLoading] = useState(false);

  useEffect(() => {
    setLoading(true);
    setError(null);
    kbApi
      .getArticle(slug)
      .then((res) => setArticle(res.data))
      .catch((err) => setError(err.message || 'Failed to load article'))
      .finally(() => setLoading(false));
  }, [slug]);

  const handleFeedback = async (helpful: boolean) => {
    if (!article || feedbackSent) return;
    setFeedbackLoading(true);
    try {
      await kbApi.submitFeedback(article.id, helpful);
      setFeedbackSent(helpful ? 'helpful' : 'not_helpful');
    } catch {
      // Silently fail feedback
    } finally {
      setFeedbackLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error || !article) {
    return (
      <div className="min-h-screen bg-background">
        <div className="max-w-4xl mx-auto px-6 py-8">
          <Button variant="ghost" size="sm" onClick={() => router.push('/dashboard/help/kb')}>
            <ChevronLeft className="h-4 w-4 mr-1" />
            Back to Knowledge Base
          </Button>
          <Card className="mt-6">
            <CardContent className="flex flex-col items-center justify-center py-16 text-center">
              <FileText className="h-12 w-12 text-muted-foreground/50 mb-4" />
              <h3 className="text-lg font-medium text-foreground mb-1">Article not found</h3>
              <p className="text-sm text-muted-foreground">
                {error || 'The article you are looking for does not exist or has been removed.'}
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-4xl mx-auto px-6 py-8">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => router.push('/dashboard/help/kb')}
          className="mb-6"
        >
          <ChevronLeft className="h-4 w-4 mr-1" />
          Back to Knowledge Base
        </Button>

        <article>
          <header className="mb-8">
            <h1 className="text-3xl font-bold text-foreground mb-3">{article.title}</h1>
            <div className="flex items-center flex-wrap gap-4 text-sm text-muted-foreground">
              {article.categoryName && <Badge variant="secondary">{article.categoryName}</Badge>}
              <span className="flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" />
                Updated {formatDate(article.updatedAt)}
              </span>
              <span className="flex items-center gap-1">
                <Eye className="h-3.5 w-3.5" />
                {article.viewCount} views
              </span>
            </div>
            {article.tags.length > 0 && (
              <div className="flex gap-1.5 flex-wrap mt-3">
                {article.tags.map((tag) => (
                  <Badge key={tag} variant="outline" className="text-xs">
                    {tag}
                  </Badge>
                ))}
              </div>
            )}
          </header>

          <Card>
            <CardContent className="p-6 lg:p-8">
              <div className="prose-sm max-w-none">{renderMarkdown(article.content)}</div>
            </CardContent>
          </Card>

          <Card className="mt-6">
            <CardContent className="p-6">
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                <h3 className="text-sm font-medium text-foreground">Was this article helpful?</h3>
                {feedbackSent ? (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Check className="h-4 w-4 text-green-500" />
                    Thanks for your feedback!
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={feedbackLoading}
                      onClick={() => handleFeedback(true)}
                      className="gap-1.5"
                    >
                      <ThumbsUp className="h-4 w-4" />
                      Yes
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={feedbackLoading}
                      onClick={() => handleFeedback(false)}
                      className="gap-1.5"
                    >
                      <ThumbsDown className="h-4 w-4" />
                      No
                    </Button>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </article>
      </div>
    </div>
  );
}
