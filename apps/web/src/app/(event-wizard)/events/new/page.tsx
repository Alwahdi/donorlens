import dynamic from 'next/dynamic';

const CreateEventWizard = dynamic(
  () =>
    import('@/components/events/CreateEventWizard').then(
      (mod) => mod.CreateEventWizard
    ),
  {
    loading: () => (
      <div className="flex-1 p-6 space-y-6">
        <div className="h-8 w-48 agent-shimmer rounded" />
        <div className="h-96 agent-shimmer rounded-lg" />
      </div>
    ),
  }
);

export default function NewEventPage() {
  return <CreateEventWizard />;
}
