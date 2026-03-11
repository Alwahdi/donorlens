'use client';

import { useState, useCallback, useRef } from 'react';
import { motion } from 'framer-motion';
import {
  Database,
  Search,
  Save,
  Trash2,
  Play,
  ChevronDown,
  ChevronUp,
  Clock,
  Sparkles,
} from 'lucide-react';
import { Button } from '@dl/ui/components/ui';
import { cn } from '@dl/ui/lib/utils';
import { containerVariants, itemVariants } from '@/lib/motion';
import { EmptyState } from '@/components/ui/empty-state';
import { toast } from 'sonner';
import {
  useDataExplorerMutations,
  useSavedQueriesQuery,
  type DataExplorerResult,
  type SavedQuery,
} from '@dl/api';
import { QueryResults } from '@/components/data-explorer/QueryResults';
import { AutoChart } from '@/components/data-explorer/AutoChart';

const EXAMPLE_QUESTIONS = [
  'How many donors do we have by status?',
  'Total donations by month this year',
  'Top 10 donors by total giving',
  'Average donation amount by campaign',
  'How many event attendees checked in?',
  'Pledges with outstanding balances',
];

export default function DataExplorerPage() {
  const [question, setQuestion] = useState('');
  const [result, setResult] = useState<DataExplorerResult | null>(null);
  const [showSql, setShowSql] = useState(false);
  const [saveName, setSaveName] = useState('');
  const [showSaveInput, setShowSaveInput] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const { query: queryMutation, save: saveMutation, deleteSaved } = useDataExplorerMutations();
  const { data: savedQueries, isLoading: savedLoading } = useSavedQueriesQuery();

  const handleQuery = useCallback(
    async (q?: string) => {
      const text = q ?? question;
      if (!text.trim()) return;

      setResult(null);
      setShowSaveInput(false);

      try {
        const data = await queryMutation.mutateAsync(text);
        setResult(data);
      } catch (err: any) {
        toast.error(err.message || 'Query failed');
      }
    },
    [question, queryMutation]
  );

  const handleSave = useCallback(async () => {
    if (!result || !saveName.trim()) return;

    try {
      await saveMutation.mutateAsync({
        name: saveName.trim(),
        naturalLanguage: question,
        generatedSql: result.sql,
        visualizationHint: result.visualizationHint,
      });
      toast.success('Query saved');
      setSaveName('');
      setShowSaveInput(false);
    } catch (err: any) {
      toast.error(err.message || 'Failed to save');
    }
  }, [result, saveName, question, saveMutation]);

  const handleRunSaved = useCallback(
    (saved: SavedQuery) => {
      setQuestion(saved.naturalLanguage);
      handleQuery(saved.naturalLanguage);
    },
    [handleQuery]
  );

  const handleDeleteSaved = useCallback(
    async (id: string) => {
      try {
        await deleteSaved.mutateAsync(id);
        toast.success('Query deleted');
      } catch {
        toast.error('Failed to delete');
      }
    },
    [deleteSaved]
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleQuery();
      }
    },
    [handleQuery]
  );

  return (
    <motion.div
      className="space-y-5"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      {/* Header */}
      <motion.div variants={itemVariants} className="flex items-center justify-between">
        <div>
          <h1 className="text-[18px] font-semibold tracking-tight text-foreground">
            Data Explorer
          </h1>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            Ask questions about your data in plain English
          </p>
        </div>
      </motion.div>

      {/* Query Input */}
      <motion.div variants={itemVariants} className="space-y-3">
        <div className="relative">
          <textarea
            ref={inputRef}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="e.g., How many donations did we receive last month?"
            rows={2}
            className={cn(
              'w-full rounded-lg border border-border/60 bg-card px-4 py-3 pr-24 text-[14px] text-foreground',
              'placeholder:text-muted-foreground/60 resize-none',
              'focus:outline-none focus:ring-2 focus:ring-ring/20 focus:border-ring transition-all'
            )}
          />
          <Button
            size="sm"
            className="absolute right-2 bottom-2 text-[13px]"
            onClick={() => handleQuery()}
            disabled={!question.trim() || queryMutation.isPending}
          >
            {queryMutation.isPending ? (
              <>
                <Sparkles className="mr-1.5 h-3.5 w-3.5 animate-pulse" />
                Thinking...
              </>
            ) : (
              <>
                <Play className="mr-1.5 h-3.5 w-3.5" />
                Ask
              </>
            )}
          </Button>
        </div>

        {/* Example questions */}
        {!result && !queryMutation.isPending && (
          <div className="flex flex-wrap gap-2">
            {EXAMPLE_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => {
                  setQuestion(q);
                  handleQuery(q);
                }}
                className={cn(
                  'rounded-full border border-border/60 bg-card px-3 py-1 text-[12px] text-muted-foreground',
                  'hover:border-border hover:text-foreground hover:bg-muted/50 transition-all'
                )}
              >
                {q}
              </button>
            ))}
          </div>
        )}
      </motion.div>

      {/* Results */}
      {result && (
        <motion.div
          variants={itemVariants}
          className="space-y-4 rounded-xl border border-border/60 bg-card p-5"
        >
          {/* Actions bar */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowSql(!showSql)}
                className="flex items-center gap-1 text-[12px] text-muted-foreground hover:text-foreground transition-colors"
              >
                {showSql ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
                {showSql ? 'Hide' : 'Show'} SQL
              </button>
            </div>
            <div className="flex items-center gap-2">
              {showSaveInput ? (
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={saveName}
                    onChange={(e) => setSaveName(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSave()}
                    placeholder="Query name..."
                    className="h-7 w-48 rounded-md border border-border/60 bg-background px-2 text-[12px] focus:outline-none focus:ring-1 focus:ring-ring/20"
                    autoFocus
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 text-[12px]"
                    onClick={handleSave}
                    disabled={!saveName.trim() || saveMutation.isPending}
                  >
                    Save
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 text-[12px]"
                    onClick={() => setShowSaveInput(false)}
                  >
                    Cancel
                  </Button>
                </div>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 text-[12px]"
                  onClick={() => setShowSaveInput(true)}
                >
                  <Save className="mr-1.5 h-3 w-3" />
                  Save Query
                </Button>
              )}
            </div>
          </div>

          {/* SQL preview */}
          {showSql && (
            <pre className="overflow-x-auto rounded-md bg-muted/30 border border-border/40 p-3 text-[12px] text-muted-foreground font-mono leading-relaxed">
              {result.sql}
            </pre>
          )}

          {/* Chart */}
          <AutoChart
            visualizationHint={result.visualizationHint}
            columns={result.columns}
            rows={result.rows}
          />

          {/* Table */}
          {(result.visualizationHint === 'table' || result.rows.length > 1) && (
            <QueryResults columns={result.columns} rows={result.rows} rowCount={result.rowCount} />
          )}
        </motion.div>
      )}

      {/* Saved Queries */}
      {savedQueries && savedQueries.length > 0 && (
        <motion.div variants={itemVariants} className="space-y-3">
          <h2 className="text-[14px] font-medium text-foreground">Saved Queries</h2>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {savedQueries.map((sq: SavedQuery) => (
              <div
                key={sq.id}
                className="group flex flex-col rounded-lg border border-border/60 bg-card p-3 transition-all hover:border-border hover:shadow-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <h3 className="text-[13px] font-medium text-foreground truncate">{sq.name}</h3>
                    <p className="mt-0.5 text-[12px] text-muted-foreground line-clamp-2">
                      {sq.naturalLanguage}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteSaved(sq.id);
                    }}
                    className="shrink-0 rounded-md p-1 text-muted-foreground opacity-0 group-hover:opacity-100 hover:text-destructive hover:bg-destructive/10 transition-all"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="mt-2 flex items-center justify-between">
                  <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
                    <Clock className="h-3 w-3" />
                    {new Date(sq.createdAt).toLocaleDateString()}
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 text-[11px] px-2"
                    onClick={() => handleRunSaved(sq)}
                  >
                    <Play className="mr-1 h-3 w-3" />
                    Run
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </motion.div>
      )}

      {/* Empty state when no result and no saved */}
      {!result &&
        !queryMutation.isPending &&
        (!savedQueries || savedQueries.length === 0) &&
        !savedLoading && (
          <motion.div variants={itemVariants}>
            <EmptyState
              icon={Database}
              title="Explore your data"
              description="Type a question above to query your donations, donors, campaigns, events, and more using natural language."
            />
          </motion.div>
        )}
    </motion.div>
  );
}
