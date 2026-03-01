'use client';

import { use, useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAdminUpdateDetailQuery, useUpdateMutations } from '@dl/api';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Loader2, ArrowLeft, Save, Trash2, Globe } from 'lucide-react';
import { Button } from '@dl/ui/components/ui/button';
import { Input } from '@dl/ui/components/ui/input';
import { Textarea } from '@dl/ui/components/ui/textarea';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@dl/ui/components/ui/select';
import {
    Form,
    FormControl,
    FormDescription,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from '@dl/ui/components/ui/form';
import { Badge } from '@dl/ui/components/ui/badge';
import { toast } from 'sonner';
import Link from 'next/link';

const formSchema = z.object({
    version: z.string().min(1, 'Version is required').max(50),
    title: z.string().min(1, 'Title is required').max(255),
    content: z.string().min(1, 'Content is required'),
    type: z.enum(['feature', 'improvement', 'fix', 'announcement']),
    status: z.enum(['draft', 'published']),
});

type FormValues = z.infer<typeof formSchema>;

export default function AdminUpdateDetailPage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = use(params);
    const router = useRouter();
    const isNew = id === 'new';
    const { data: update, isLoading } = useAdminUpdateDetailQuery(id);
    const { createUpdate, updateUpdate, deleteUpdate } = useUpdateMutations();

    const form = useForm<FormValues>({
        resolver: zodResolver(formSchema),
        defaultValues: {
            version: '',
            title: '',
            content: '',
            type: 'feature',
            status: 'draft',
        },
    });

    useEffect(() => {
        if (update) {
            form.reset({
                version: update.version,
                title: update.title,
                content: update.content,
                type: update.type,
                status: update.status,
            });
        }
    }, [update, form]);

    async function onSubmit(data: FormValues) {
        try {
            if (isNew) {
                await createUpdate.mutateAsync(data);
                toast.success('Update created successfully');
                router.push('/admin/updates');
            } else {
                await updateUpdate.mutateAsync({ id: id, data });
                toast.success('Update saved successfully');
            }
        } catch (error) {
            toast.error('Failed to save update');
            console.error(error);
        }
    }

    async function handleDelete() {
        if (confirm('Are you sure you want to delete this update?')) {
            try {
                await deleteUpdate.mutateAsync(id);
                toast.success('Update deleted');
                router.push('/admin/updates');
            } catch (error) {
                toast.error('Failed to delete update');
            }
        }
    }

    if (isLoading && !isNew) {
        return (
            <div className="flex items-center justify-center p-12">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
        );
    }

    return (
        <div className="max-w-4xl mx-auto space-y-6">
            <div className="flex items-center gap-4">
                <Link href="/admin/updates">
                    <Button variant="ghost" size="icon">
                        <ArrowLeft className="h-4 w-4" />
                    </Button>
                </Link>
                <div className="flex-1">
                    <h1 className="text-2xl font-bold tracking-tight">
                        {isNew ? 'Create New Update' : 'Edit Update'}
                    </h1>
                </div>
                {!isNew && (
                    <Button variant="destructive" size="icon" onClick={handleDelete}>
                        <Trash2 className="h-4 w-4" />
                    </Button>
                )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 space-y-6">
                    <Form {...form}>
                        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                            <div className="rounded-xl border bg-card p-6 space-y-4">
                                <FormField
                                    control={form.control}
                                    name="title"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Title</FormLabel>
                                            <FormControl>
                                                <Input placeholder="e.g. New Reporting Engine" {...field} />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />

                                <FormField
                                    control={form.control}
                                    name="content"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Content (Markdown)</FormLabel>
                                            <FormControl>
                                                <Textarea
                                                    placeholder="Describe the changes..."
                                                    className="min-h-[300px] font-mono text-sm"
                                                    {...field}
                                                />
                                            </FormControl>
                                            <FormDescription>
                                                Supports Markdown. Use ## for headers, - for lists.
                                            </FormDescription>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                            </div>

                            <div className="flex justify-end gap-3">
                                <Button variant="outline" asChild>
                                    <Link href="/admin/updates">Cancel</Link>
                                </Button>
                                <Button type="submit" disabled={createUpdate.isPending || updateUpdate.isPending}>
                                    {(createUpdate.isPending || updateUpdate.isPending) && (
                                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                    )}
                                    <Save className="mr-2 h-4 w-4" />
                                    {isNew ? 'Create Update' : 'Save Changes'}
                                </Button>
                            </div>
                        </form>
                    </Form>
                </div>

                <div className="space-y-6">
                    <div className="rounded-xl border bg-card p-6 space-y-4">
                        <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wider">
                            Configuration
                        </h3>

                        <FormField
                            control={form.control}
                            name="version"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Version</FormLabel>
                                    <FormControl>
                                        <Input placeholder="1.0.0" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        <FormField
                            control={form.control}
                            name="type"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Type</FormLabel>
                                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                                        <FormControl>
                                            <SelectTrigger>
                                                <SelectValue placeholder="Select type" />
                                            </SelectTrigger>
                                        </FormControl>
                                        <SelectContent>
                                            <SelectItem value="feature">Feature</SelectItem>
                                            <SelectItem value="improvement">Improvement</SelectItem>
                                            <SelectItem value="fix">Fix</SelectItem>
                                            <SelectItem value="announcement">Announcement</SelectItem>
                                        </SelectContent>
                                    </Select>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        <FormField
                            control={form.control}
                            name="status"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Status</FormLabel>
                                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                                        <FormControl>
                                            <SelectTrigger>
                                                <SelectValue placeholder="Select status" />
                                            </SelectTrigger>
                                        </FormControl>
                                        <SelectContent>
                                            <SelectItem value="draft">Draft</SelectItem>
                                            <SelectItem value="published">Published</SelectItem>
                                        </SelectContent>
                                    </Select>
                                    <FormDescription>
                                        Published updates are visible to all users immediately.
                                    </FormDescription>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                    </div>
                </div>
            </div>
        </div>
    );
}
