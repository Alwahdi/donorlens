'use client';

import { motion } from 'framer-motion';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@dl/ui/components/ui/tabs';
import { Upload, Download, History } from 'lucide-react';
import { ImportWizard } from '@/components/import-export/ImportWizard';
import { ExportPanel } from '@/components/import-export/ExportPanel';
import { ImportHistoryTable } from '@/components/import-export/ImportHistoryTable';

export default function ImportExportPage() {
  return (
    <div className="container mx-auto py-8 max-w-5xl">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="space-y-8"
      >
        <div>
          <h1 className="text-3xl font-bold">Import / Export</h1>
          <p className="text-muted-foreground mt-1">
            Bulk import contacts, donations, campaigns, and events or export your data
          </p>
        </div>

        <Tabs defaultValue="import" className="space-y-6">
          <TabsList>
            <TabsTrigger value="import" className="gap-2">
              <Upload className="h-4 w-4" />
              Import
            </TabsTrigger>
            <TabsTrigger value="export" className="gap-2">
              <Download className="h-4 w-4" />
              Export
            </TabsTrigger>
            <TabsTrigger value="history" className="gap-2">
              <History className="h-4 w-4" />
              History
            </TabsTrigger>
          </TabsList>

          <TabsContent value="import">
            <ImportWizard />
          </TabsContent>

          <TabsContent value="export">
            <ExportPanel />
          </TabsContent>

          <TabsContent value="history">
            <ImportHistoryTable />
          </TabsContent>
        </Tabs>
      </motion.div>
    </div>
  );
}
