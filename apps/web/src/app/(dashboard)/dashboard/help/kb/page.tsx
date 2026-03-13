'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  Search,
  BookOpen,
  Eye,
  ThumbsUp,
  ChevronLeft,
  Loader2,
  FolderOpen,
  FileText,
} from 'lucide-react';
import { Button } from '@dl/ui/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@dl/ui/components/ui/card';
import { Input } from '@dl/ui/components/ui/input';
import { Badge } from '@dl/ui/components/ui/badge';
import { kbApi, type KBCategory, type KBArticle } from '@/api/knowledge-base';

export default function KnowledgeBasePage() {
  const router = useRouter();
  const [categories, setCategories] = useState<KBCategory[]>([]);
  const [articles, setArticles] = useState<KBArticle[]>([]);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const fetchArticles = useCallback(
    async (categorySlug: string | null, query: string, pg: number) => {
      setLoading(true);
      try {
        const params: Record<string, unknown> = { page: pg, limit: 12 };
        if (categorySlug) params.category = categorySlug;
        if (query.trim()) params.search = query.trim();

        const res = await kbApi.getArticles(params);
        setArticles(res.data);
        setTotalPages(res.meta.totalPages);
      } catch {
        setArticles([]);
        setTotalPages(1);
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    kbApi
      .getCategories()
      .then((res) => setCategories(res.data))
      .catch(() => setCategories([]));
  }, []);

  useEffect(() => {
    fetchArticles(selectedCategory, search, page);
  }, [selectedCategory, search, page, fetchArticles]);

  const handleSearch = (value: string) => {
    setSearch(value);
    setPage(1);
  };

  const handleCategorySelect = (slug: string | null) => {
    setSelectedCategory(slug);
    setPage(1);
  };

  const helpfulRatio = (article: KBArticle) => {
    const total = article.helpfulCount + article.notHelpfulCount;
    if (total === 0) return null;
    return Math.round((article.helpfulCount / total) * 100);
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-6xl mx-auto px-6 py-8">
        <div className="flex items-center gap-3 mb-6">
          <Button variant="ghost" size="sm" onClick={() => router.push('/dashboard/help')}>
            <ChevronLeft className="h-4 w-4 mr-1" />
            Back to Help
          </Button>
        </div>

        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <BookOpen className="h-7 w-7 text-primary" />
            <h1 className="text-3xl font-bold text-foreground">Knowledge Base</h1>
          </div>
          <p className="text-muted-foreground">
            Browse articles and guides to get the most out of DonorLens
          </p>
        </div>

        <div className="relative mb-6">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search articles..."
            value={search}
            onChange={(e) => handleSearch(e.target.value)}
            className="pl-10"
          />
        </div>

        <div className="flex flex-col lg:flex-row gap-6">
          <aside className="lg:w-56 shrink-0">
            <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">
              Categories
            </h3>
            <div className="flex flex-row lg:flex-col gap-2 flex-wrap">
              <Button
                variant={selectedCategory === null ? 'default' : 'ghost'}
                size="sm"
                className="justify-start"
                onClick={() => handleCategorySelect(null)}
              >
                <FolderOpen className="h-4 w-4 mr-2" />
                All Articles
              </Button>
              {categories.map((cat) => (
                <Button
                  key={cat.id}
                  variant={selectedCategory === cat.slug ? 'default' : 'ghost'}
                  size="sm"
                  className="justify-start"
                  onClick={() => handleCategorySelect(cat.slug)}
                >
                  <FolderOpen className="h-4 w-4 mr-2" />
                  {cat.name}
                </Button>
              ))}
            </div>
          </aside>

          <div className="flex-1 min-w-0">
            {loading ? (
              <div className="flex items-center justify-center py-20">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : articles.length === 0 ? (
              <Card>
                <CardContent className="flex flex-col items-center justify-center py-16 text-center">
                  <FileText className="h-12 w-12 text-muted-foreground/50 mb-4" />
                  <h3 className="text-lg font-medium text-foreground mb-1">No articles found</h3>
                  <p className="text-sm text-muted-foreground max-w-sm">
                    {search
                      ? `No results for "${search}". Try a different search term.`
                      : 'No articles have been published yet. Check back soon.'}
                  </p>
                </CardContent>
              </Card>
            ) : (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {articles.map((article) => {
                    const ratio = helpfulRatio(article);
                    return (
                      <Card
                        key={article.id}
                        className="hover:shadow-md transition-shadow cursor-pointer"
                        onClick={() => router.push(`/dashboard/help/kb/${article.slug}`)}
                      >
                        <CardHeader className="pb-2">
                          <div className="flex items-start justify-between gap-2">
                            <CardTitle className="text-base leading-snug line-clamp-2">
                              {article.title}
                            </CardTitle>
                          </div>
                          {article.categoryName && (
                            <Badge variant="secondary" className="w-fit text-xs">
                              {article.categoryName}
                            </Badge>
                          )}
                        </CardHeader>
                        <CardContent>
                          {article.excerpt && (
                            <p className="text-sm text-muted-foreground line-clamp-3 mb-3">
                              {article.excerpt}
                            </p>
                          )}
                          <div className="flex items-center gap-4 text-xs text-muted-foreground">
                            <span className="flex items-center gap-1">
                              <Eye className="h-3.5 w-3.5" />
                              {article.viewCount}
                            </span>
                            {ratio !== null && (
                              <span className="flex items-center gap-1">
                                <ThumbsUp className="h-3.5 w-3.5" />
                                {ratio}% helpful
                              </span>
                            )}
                            {article.tags.length > 0 && (
                              <div className="flex gap-1 flex-wrap">
                                {article.tags.slice(0, 2).map((tag) => (
                                  <Badge
                                    key={tag}
                                    variant="outline"
                                    className="text-[10px] px-1.5 py-0"
                                  >
                                    {tag}
                                  </Badge>
                                ))}
                              </div>
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>

                {totalPages > 1 && (
                  <div className="flex items-center justify-center gap-2 mt-6">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => p - 1)}
                    >
                      Previous
                    </Button>
                    <span className="text-sm text-muted-foreground">
                      Page {page} of {totalPages}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={page >= totalPages}
                      onClick={() => setPage((p) => p + 1)}
                    >
                      Next
                    </Button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
