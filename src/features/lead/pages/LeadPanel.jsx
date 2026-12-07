import { useState } from 'react';
import { Button, PageHeader, StatCard, Tabs } from '../../../shared/components/ui/index.js';
import { useApiStore } from '../../../app/store/useApiStore.js';
import { openModal } from '../../../app/store/overlayStore.js';
import { useSession } from '../../../app/hooks/useSession.js';
import { ApartmentInfoCard } from '../components/ApartmentInfoCard.jsx';
import { ApplicantsPanel } from '../components/ApplicantsPanel.jsx';
import { ManagedListingsTable } from '../components/ManagedListingsTable.jsx';
import { MembersPanel } from '../components/MembersPanel.jsx';

const selectSource = (s) => ({
  managedListings: s.managedListings,
  applications: s.applications,
  apartment: s.apartment,
  members: s.members,
});

/**
 * Apartment lead panel: room listings, applicants, roommates and the
 * apartment's details (invite code, delete).
 * @returns {JSX.Element}
 */
export default function LeadPanel() {
  const { user } = useSession();
  const { managedListings, applications, apartment, members } = useApiStore(selectSource);
  const [tab, setTab] = useState('listings');

  // Numbers for the tabs and the summary cards.
  const reviewable = applications.filter((a) => a.canReview);
  const pendingCount = reviewable.filter((a) => a.status !== 'approved').length;
  const approvedCount = reviewable.filter((a) => a.status === 'approved').length;
  const openListingsCount = managedListings.filter((l) => l.status === 'open').length;
  const totalViews = managedListings.reduce((sum, l) => sum + l.viewCount, 0);

  const tabs = [
    { key: 'listings', label: 'מודעות', count: managedListings.length },
    { key: 'applicants', label: 'מועמדים', count: pendingCount },
    { key: 'members', label: 'שותפים', count: members.length },
    { key: 'apartment', label: 'פרטי הדירה' },
  ];

  return (
    <div>
      <PageHeader
        title="ניהול הדירה"
        subtitle={`${apartment?.name ?? ''} · מודעות, מועמדים ושותפים`}
        actions={
          <Button icon="plus" onClick={() => openModal('listingForm', {})}>
            פרסום חדר
          </Button>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="מודעות פתוחות" value={openListingsCount} icon="home" />
        <StatCard label="מועמדים ממתינים" value={pendingCount} icon="users" tone="amber" />
        <StatCard label="צפיות במודעות" value={totalViews} icon="eye" tone="sky" />
        <StatCard label="אושרו" value={approvedCount} icon="check" tone="green" />
      </div>

      <Tabs tabs={tabs} active={tab} onChange={setTab} label="ניהול" />

      {tab === 'listings' && <ManagedListingsTable listings={managedListings} />}
      {tab === 'applicants' && <ApplicantsPanel applications={applications} />}
      {tab === 'members' && <MembersPanel members={members} apartment={apartment} currentUserId={user?.id} />}
      {tab === 'apartment' && <ApartmentInfoCard apartment={apartment} />}
    </div>
  );
}
