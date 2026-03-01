'use client';

import Link from 'next/link';
import { useAdminUpdatesQuery } from '@dl/api';
import { Plus, Rocket, Eye, Edit, Clock } from 'lucide-react';
import { Button } from '@dl/ui/components/ui/button';
import { Badge } from '@dl/ui/components/ui/badge';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@dl/ui/components/ui/table';
import { LoadingSpinner } from '@dl/ui/components';
import { formatDate } from '@/lib/format';

export default function AdminUpdatesPage() {
    const { data, isLoading } = useAdminUpdatesQuery();

    if (isLoading) {
        return <LoadingSpinner />;
    }

    const updates = data?.data || [];

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight">App Updates</h1>
                    <p className="text-muted-foreground">
                        Manage changelog entries and feature announcements.
                    </p>
                </div>
                <Button asChild>
                    <Link href="/admin/updates/new">
                        <Plus className="mr-2 h-4 w-4" /> New Update
                    </Link>
                </Button>
            </div>

            <div className="rounded-md border bg-card">
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Version</TableHead>
                            <TableHead>Title</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead>Type</TableHead>
                            <TableHead>Date</TableHead>
                            <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {updates.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={6} className="h-24 text-center">
                                    No updates found.
                                </TableCell>
                            </TableRow>
                        ) : (
                            updates.map((update) => (
                                <TableRow key={update.id}>
                                    <TableCell className="font-medium">{update.version}</TableCell>
                                    <TableCell>{update.title}</TableCell>
                                    <TableCell>
                                        <div className="flex items-center gap-2">
                                            {update.status === 'published' ? (
                                                <Badge variant="default" className="bg-emerald-500 hover:bg-emerald-600 border-0">
                                                    <Rocket className="mr-1 h-3 w-3" /> Published
                                                </Badge>
                                            ) : (
                                                <Badge variant="secondary">
                                                    <Edit className="mr-1 h-3 w-3" /> Draft
                                                </Badge>
                                            )}
                                        </div>
                                    </TableCell>
                                    <TableCell>
                                        <Badge variant="outline" className="capitalize">
                                            {update.type}
                                        </Badge>
                                    </TableCell>
                                    <TableCell className="text-muted-foreground text-sm">
                                        {update.published_at ? (
                                            <span title={formatDate(update.published_at)}>
                                                {formatDate(update.published_at)}
                                            </span>
                                        ) : (
                                            <span className="flex items-center gap-1">
                                                <Clock className="h-3 w-3" /> Created {formatDate(update.created_at)}
                                            </span>
                                        )}
                                    </TableCell>
                                    <TableCell className="text-right">
                                        <Button variant="ghost" size="sm" asChild>
                                            <Link href={`/admin/updates/${update.id}`}>
                                                View Details
                                            </Link>
                                        </Button>
                                    </TableCell>
                                </TableRow>
                            ))
                        )}
                    </TableBody>
                </Table>
            </div>
        </div>
    );
}
