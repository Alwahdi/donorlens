'use client';

import { useState, useCallback, useRef } from 'react';
import { motion } from 'framer-motion';
import {
  Database,
  Play,
  Save,
  Trash2,
  ChevronDown,
  ChevronUp,
  Clock,
  Sparkles,
  Code2,
  MessageSquare,
  LayoutTemplate,
  BookOpen,
  AlertCircle,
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
import { TemplateGrid } from '@/components/data-explorer/TemplateGrid';
import { SchemaReference } from '@/components/data-explorer/SchemaReference';
import type { QueryTemplate } from '@/components/data-explorer/query-templates';

type TabMode = 'ask' | 'sql' | 'templates';

const EXAMPLE_QUESTIONS = [
  'How many donors do we have by status?',
  'Total donations by month this year',
  'Top 10 donors by total giving',
  'Average donation amount by campaign',
  'How many event attendees checked in?',
  'Pledges with outstanding balances',
];

export default function DataExplorerPage() {
  const [tab, setTab] = useState<TabMode>('ask');
  const [question, setQuestion] = useState('');
  const [rawSql, setRawSql] = useState('');
  const [result, setResult] = useState<DataExplorerResult | null>(null);
  const [showSql, setShowSql] = useState(false);
  const [saveName, setSaveName] = useState('');
  const [showSaveInput, setShowSaveInput] = useState(false);
  const [showSchema, setShowSchema] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const {
    query: queryMutation,
    executeSql: executeSqlMutation,
    save: saveMutation,
    deleteSaved,
  } = useDataExplorerMutations();
  const { data: savedQueries, isLoading: savedLoading } = useSavedQueriesQuery();

  const isLoading = queryMutation.isPending || executeSqlMutation.isPending;

  const handleAskQuery = useCallback(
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

  const handleSqlExecute = useCallback(async () => {
    if (!rawSql.trim()) return;

    setResult(null);
    setShowSaveInput(false);

    try {
      const data = await executeSqlMutation.mutateAsync({ sql: rawSql });
      setResult(data);
    } catch (err: any) {
      toast.error(err.message || 'Query failed');
    }
  }, [rawSql, executeSqlMutation]);

  const handleTemplateSelect = useCallback(
    async (template: QueryTemplate) => {
      setRawSql(template.sql);
      setQuestion(template.question);
      setResult(null);
      setShowSaveInput(false);

      try {
        const data = await executeSqlMutation.mutateAsync({
          sql: template.sql,
          visualizationHint: template.visualizationHint,
        });
        setResult(data);
        setTab('sql');
        setShowSql(false);
      } catch (err: any) {
        toast.error(err.message || 'Query failed');
        setTab('sql');
      }
    },
    [executeSqlMutation]
  );

  const handleSave = useCallback(async () => {
    if (!result || !saveName.trim()) return;

    try {
      await saveMutation.mutateAsync({
        name: saveName.trim(),
        naturalLanguage: question || 'Custom SQL query',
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
    async (saved: SavedQuery) => {
      setQuestion(saved.naturalLanguage);
      setRawSql(saved.generatedSql);
      setResult(null);

      try {
        const data = await executeSqlMutation.mutateAsync({
          sql: saved.generatedSql,
          visualizationHint: saved.visualizationHint,
        });
        setResult(data);
      } catch (err: any) {
        toast.error(err.message || 'Query failed');
      }
    },
    [executeSqlMutation]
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
      if (tab === 'ask' && e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleAskQuery();
      }
      if (tab === 'sql' && e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        handleSqlExecute();
      }
    },
    [tab, handleAskQuery, handleSqlExecute]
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
            Query your data with natural language, SQL, or pre-built templates
          </p>
        </div>
      </motion.div>

      {/* Tabs */}
      <motion.div
        variants={itemVariants}
        className="flex items-center gap-1 rounded-lg bg-muted/30 p-1 w-fit"
      >
        {[
          { id: 'ask' as const, label: 'Ask', icon: MessageSquare },
          { id: 'sql' as const, label: 'SQL', icon: Code2 },
          { id: 'templates' as const, label: 'Templates', icon: LayoutTemplate },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={cn(
              'flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[13px] transition-all',
              tab === t.id
                ? 'bg-background text-foreground shadow-sm font-medium'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <t.icon className="h-3.5 w-3.5" />
            {t.label}
          </button>
        ))}
      </motion.div>

      {/* Ask Tab */}
      {tab === 'ask' && (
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
              onClick={() => handleAskQuery()}
              disabled={!question.trim() || isLoading}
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

          {!result && !isLoading && (
            <div className="flex flex-wrap gap-2">
              {EXAMPLE_QUESTIONS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => {
                    setQuestion(q);
                    handleAskQuery(q);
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
      )}

      {/* SQL Tab */}
      {tab === 'sql' && (
        <motion.div variants={itemVariants} className="space-y-3">
          <div className="flex gap-4">
            <div className="flex-1 space-y-2">
              <div className="relative">
                <textarea
                  value={rawSql}
                  onChange={(e) => setRawSql(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={`SELECT c.first_name, c.last_name, c.total_given / 100.0 AS total_dollars\nFROM contacts c\nWHERE c.organization_id = $1\nORDER BY c.total_given DESC\nLIMIT 10`}
                  rows={8}
                  spellCheck={false}
                  className={cn(
                    'w-full rounded-lg border border-border/60 bg-card px-4 py-3 text-[13px] text-foreground font-mono',
                    'placeholder:text-muted-foreground/40 resize-y',
                    'focus:outline-none focus:ring-2 focus:ring-ring/20 focus:border-ring transition-all',
                    'leading-relaxed'
                  )}
                />
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Button
                    size="sm"
                    className="text-[13px]"
                    onClick={handleSqlExecute}
                    disabled={!rawSql.trim() || isLoading}
                  >
                    {executeSqlMutation.isPending ? (
                      <>
                        <Sparkles className="mr-1.5 h-3.5 w-3.5 animate-pulse" />
                        Running...
                      </>
                    ) : (
                      <>
                        <Play className="mr-1.5 h-3.5 w-3.5" />
                        Run Query
                      </>
                    )}
                  </Button>
                  <span className="text-[11px] text-muted-foreground">
                    {navigator.platform?.includes('Mac') ? '\u2318' : 'Ctrl'}+Enter to run
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowSchema(!showSchema)}
                  className={cn(
                    'flex items-center gap-1.5 text-[12px] transition-colors',
                    showSchema ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  Schema
                </button>
              </div>
              <div className="flex items-start gap-1.5 rounded-md bg-muted/30 border border-border/40 px-3 py-2">
                <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5 text-muted-foreground" />
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  Only SELECT queries allowed.{' '}
                  <span className="font-mono">organization_id = $1</span> is auto-injected if
                  missing. Results limited to 1,000 rows. 10s timeout.
                </p>
              </div>
            </div>
            {showSchema && (
              <div className="w-64 shrink-0 rounded-lg border border-border/60 bg-card p-3 overflow-y-auto max-h-[400px]">
                <SchemaReference />
              </div>
            )}
          </div>
        </motion.div>
      )}

      {/* Templates Tab */}
      {tab === 'templates' && (
        <motion.div variants={itemVariants}>
          <TemplateGrid onSelect={handleTemplateSelect} />
        </motion.div>
      )}

      {/* Results */}
      {result && (
        <motion.div
          variants={itemVariants}
          className="space-y-4 rounded-xl border border-border/60 bg-card p-5"
        >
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

          {showSql && (
            <pre className="overflow-x-auto rounded-md bg-muted/30 border border-border/40 p-3 text-[12px] text-muted-foreground font-mono leading-relaxed">
              {result.sql}
            </pre>
          )}

          <AutoChart
            visualizationHint={result.visualizationHint}
            columns={result.columns}
            rows={result.rows}
          />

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

      {/* Empty state */}
      {!result &&
        !isLoading &&
        tab === 'ask' &&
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
