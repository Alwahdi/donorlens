'use client';

import { useEffect, useState } from 'react';
import { useLatestUpdateQuery } from '@dl/api';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
    DialogFooter,
} from '@dl/ui/components/ui/dialog';
import { Button } from '@dl/ui/components/ui/button';
import { Badge } from '@dl/ui/components/ui/badge';
import ReactMarkdown from 'react-markdown';
import { Rocket, Star, Wrench, Info } from 'lucide-react';

const STORAGE_KEY = 'dl_last_seen_update_version';

export function AppUpdatesModal() {
    const { data: latestUpdate, isLoading } = useLatestUpdateQuery();
    const [open, setOpen] = useState(false);

    useEffect(() => {
        if (!isLoading && latestUpdate) {
            const lastSeenVersion = localStorage.getItem(STORAGE_KEY);

            // Show if no version seen yet OR if new version is different (and presumably newer)
            // Ideally we'd use semver compare, but string check is okay for simple cases
            // if we assume new updates always have different version strings.
            if (lastSeenVersion !== latestUpdate.version) {
                // Small delay to not conflict with other on-load animations
                const timer = setTimeout(() => {
                    setOpen(true);
                }, 1000);
                return () => clearTimeout(timer);
            }
        }
    }, [latestUpdate, isLoading]);

    const handleClose = () => {
        if (latestUpdate) {
            localStorage.setItem(STORAGE_KEY, latestUpdate.version);
        }
        setOpen(false);
    };

    if (!latestUpdate) return null;

    const icons = {
        feature: Star,
        improvement: Rocket,
        fix: Wrench,
        announcement: Info,
    };

    const TypeIcon = icons[latestUpdate.type as keyof typeof icons] || Info;

    return (
        <Dialog open={open} onOpenChange={(val) => !val && handleClose()}>
            <DialogContent className="max-w-xl max-h-[85vh] overflow-hidden flex flex-col">
                <DialogHeader className="pb-2 border-b">
                    <div className="flex items-center justify-between gap-4 pr-8">
                        <DialogTitle className="text-2xl flex items-center gap-2">
                            <span className="text-primary">What's New</span>
                            <Badge variant="outline" className="text-sm font-normal">
                                v{latestUpdate.version}
                            </Badge>
                        </DialogTitle>
                        <TypeIcon className="h-6 w-6 text-muted-foreground opacity-50 absolute right-12 top-6" />
                    </div>
                    <DialogDescription className="text-base font-medium text-foreground">
                        {latestUpdate.title}
                    </DialogDescription>
                </DialogHeader>

                <div className="flex-1 overflow-y-auto py-4 pr-1">
                    <div className="prose prose-sm dark:prose-invert max-w-none">
                        <ReactMarkdown>{latestUpdate.content}</ReactMarkdown>
                    </div>
                </div>

                <DialogFooter className="pt-2 border-t">
                    <Button onClick={handleClose} className="w-full sm:w-auto">
                        Got it
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
