import dynamic from 'next/dynamic';

const CreateCampaignWizard = dynamic(
  () =>
    import('@/components/campaigns/CreateCampaignWizard').then(
      (mod) => mod.CreateCampaignWizard
    ),
  {
    loading: () => (
      <div className="flex-1 p-6 space-y-6 animate-pulse">
        <div className="h-8 w-48 bg-gray-200 rounded" />
        <div className="h-96 bg-gray-200 rounded-lg" />
      </div>
    ),
  }
);

export default function NewCampaignPage() {
  return <CreateCampaignWizard />;
}
