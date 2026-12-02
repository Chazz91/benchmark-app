'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import NavBar from '@/components/NavBar';
import PageHeader from '@/components/PageHeader';
import FileDropzone from '@/components/FileDropzone';
import { opensInlineInBrowser } from '@/lib/fileDisplay';
import { compressImageFile } from '@/lib/compressImageFile';

interface ConsultantDetail {
  id: string;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
  emergencyContactName: string | null;
  emergencyContactPhone: string | null;
  companyName?: string | null;
  gstNumber?: string | null;
  companyAddress?: string | null;
  discipline: string;
  title: string | null;
  officeBased: boolean;
  status: string;
  workingStatus: string;
  currentClient: { id: string; name: string } | null;
  currentRig: string | null;
  location: string | null;
  yearsExperience: number | null;
  summary: string | null;
  otherFormationNotes: string | null;
  userId: string | null;
  serviceOrderSheetUrl: string | null;
  serviceOrderSheetFileName: string | null;
  serviceOrderSheetStartDate: string | null;
  serviceOrderSheetEndDate: string | null;
  keywords: { keyword: { id: string; label: string; type: string }; source: string; confidence: number | null }[];
  resumes: { id: string; fileName: string; createdAt: string; isFormatted: boolean }[];
  tickets: {
    id: string;
    issueDate: string;
    expiryDate: string | null;
    documentUrl: string | null;
    ticketType: { label: string };
  }[];
  evaluations: {
    id: string;
    overallScore: number;
    overallComments: string | null;
    safetyScore: number;
    safetyComments: string | null;
    knowledgeScore: number;
    knowledgeComments: string | null;
    reportingScore: number;
    reportingComments: string | null;
    professionalismScore: number;
    professionalismComments: string | null;
    wouldRecommend: boolean | null;
    evaluatorName: string | null;
    evaluatorCompany: string | null;
    createdAt: string;
  }[];
}

function daysUntil(dateStr: string) {
  const diff = new Date(dateStr).getTime() - Date.now();
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

export default function ConsultantDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { data: session } = useSession();
  const id = params.id as string;
  const [consultant, setConsultant] = useState<ConsultantDetail | null>(null);
  const [uploading, setUploading] = useState(false);
  const [deletingResumeId, setDeletingResumeId] = useState<string | null>(null);
  const [generatingResume, setGeneratingResume] = useState(false);
  const [generateMessage, setGenerateMessage] = useState('');
  const [uploadMessage, setUploadMessage] = useState('');
  const [bulkFiles, setBulkFiles] = useState<File[]>([]);
  const [bulkUploading, setBulkUploading] = useState(false);
  const [bulkResults, setBulkResults] = useState<{ fileName: string; type: string; message: string }[] | null>(null);
  const [editingSummary, setEditingSummary] = useState(false);
  const [summaryDraft, setSummaryDraft] = useState('');
  const [savingSummary, setSavingSummary] = useState(false);
  const [regeneratingSummary, setRegeneratingSummary] = useState(false);
  const [statusSaving, setStatusSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [editingContact, setEditingContact] = useState(false);
  const [editEmail, setEditEmail] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editEmergencyContactName, setEditEmergencyContactName] = useState('');
  const [editEmergencyContactPhone, setEditEmergencyContactPhone] = useState('');
  const [editLocation, setEditLocation] = useState('');
  const [editTitle, setEditTitle] = useState('');
  const [editDiscipline, setEditDiscipline] = useState('');
  const [editOfficeBased, setEditOfficeBased] = useState(false);
  const [editFirstName, setEditFirstName] = useState('');
  const [editLastName, setEditLastName] = useState('');
  const [editWorkingStatus, setEditWorkingStatus] = useState('AVAILABLE');
  const [editCurrentClientId, setEditCurrentClientId] = useState('');
  const [editCurrentRig, setEditCurrentRig] = useState('');
  const [clients, setClients] = useState<{ id: string; name: string }[]>([]);
  const [editingCsa, setEditingCsa] = useState(false);
  const [editCompanyName, setEditCompanyName] = useState('');
  const [editGstNumber, setEditGstNumber] = useState('');
  const [editCompanyAddress, setEditCompanyAddress] = useState('');
  const [savingCsa, setSavingCsa] = useState(false);
  const [agreements, setAgreements] = useState<
    {
      id: string;
      effectiveDate: string;
      contractStart: string;
      contractEnd: string;
      emailedAt: string | null;
      signedUploadedAt: string | null;
    }[]
  >([]);
  const [newEffectiveDate, setNewEffectiveDate] = useState('');
  const [newContractStart, setNewContractStart] = useState('');
  const [newContractEnd, setNewContractEnd] = useState('');
  const [generatingCsa, setGeneratingCsa] = useState(false);
  const [csaMessage, setCsaMessage] = useState('');
  const [uploadingSignedId, setUploadingSignedId] = useState<string | null>(null);
  const [deletingAgreementId, setDeletingAgreementId] = useState<string | null>(null);
  const [savingContact, setSavingContact] = useState(false);
  const [sendingReminder, setSendingReminder] = useState(false);
  const [reminderSent, setReminderSent] = useState(false);
  const [profileLinkCopied, setProfileLinkCopied] = useState(false);
  const [copyingInvite, setCopyingInvite] = useState(false);
  const [inviteCopied, setInviteCopied] = useState(false);
  const [sosFile, setSosFile] = useState<File | null>(null);
  const [sosStartDate, setSosStartDate] = useState('');
  const [sosEndDate, setSosEndDate] = useState('');
  const [sosUploading, setSosUploading] = useState(false);
  const [sosMessage, setSosMessage] = useState('');
  const [sosDeleting, setSosDeleting] = useState(false);
  const [sosParsingDates, setSosParsingDates] = useState(false);
  const [ticketUploadFiles, setTicketUploadFiles] = useState<File[]>([]);
  const [ticketUploading, setTicketUploading] = useState(false);
  const [ticketUploadResults, setTicketUploadResults] = useState<
    { fileName: string; type: string; message: string }[] | null
  >(null);
  const [editingTicketId, setEditingTicketId] = useState<string | null>(null);
  const [editIssueDate, setEditIssueDate] = useState('');
  const [editExpiryDate, setEditExpiryDate] = useState('');
  const [editNoExpiry, setEditNoExpiry] = useState(false);
  const [savingTicket, setSavingTicket] = useState(false);
  const [deletingTicketId, setDeletingTicketId] = useState<string | null>(null);
  const [allTicketTypes, setAllTicketTypes] = useState<{ id: string; label: string; hasExpiry: boolean }[]>([]);
  const [newTicketTypeId, setNewTicketTypeId] = useState('');
  const [newIssueDate, setNewIssueDate] = useState('');
  const [newExpiryDate, setNewExpiryDate] = useState('');
  const [newNoExpiry, setNewNoExpiry] = useState(false);
  const [newTicketFile, setNewTicketFile] = useState<File | null>(null);
  const [addingTicket, setAddingTicket] = useState(false);

  const load = useCallback(() => {
    fetch(`/api/consultants/${id}`)
      .then((r) => r.json())
      .then((d) => setConsultant(d.consultant));
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    fetch('/api/admin/clients')
      .then((r) => r.json())
      .then((d) => setClients(d.clients || []));
  }, []);

  useEffect(() => {
    fetch('/api/admin/ticket-types')
      .then((r) => r.json())
      .then((d) => setAllTicketTypes(d.ticketTypes || []));
  }, []);

  const loadAgreements = useCallback(() => {
    fetch(`/api/consultants/${id}/agreements`)
      .then((r) => r.json())
      .then((d) => setAgreements(d.agreements || []));
  }, [id]);

  useEffect(() => {
    if (session?.user?.role === 'ADMIN') loadAgreements();
  }, [session?.user?.role, loadAgreements]);

  async function handleStatusChange(newStatus: string) {
    setStatusSaving(true);
    await fetch(`/api/consultants/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: newStatus }),
    });
    setStatusSaving(false);
    load();
  }

  async function handleDelete() {
    const confirmed = window.confirm(
      `Permanently delete ${consultant?.firstName} ${consultant?.lastName}? This removes their profile, tickets, resumes, and evaluations. This cannot be undone.`
    );
    if (!confirmed) return;

    setDeleting(true);
    const res = await fetch(`/api/consultants/${id}`, { method: 'DELETE' });
    setDeleting(false);

    if (res.ok) {
      router.push('/consultants');
    } else {
      alert('Failed to delete consultant.');
    }
  }

  async function handleCopyInviteLink() {
    setCopyingInvite(true);
    const res = await fetch(`/api/consultants/${id}/invite-link`, { method: 'POST' });
    const data = await res.json();
    setCopyingInvite(false);

    if (!res.ok) {
      alert(data.error || 'Failed to get invite link');
      return;
    }

    const url = `${window.location.origin}/signup/${data.token}`;
    await navigator.clipboard.writeText(url);
    setInviteCopied(true);
    setTimeout(() => setInviteCopied(false), 2500);
  }

  function startEditingContact() {
    setEditFirstName(consultant?.firstName || '');
    setEditLastName(consultant?.lastName || '');
    setEditEmail(consultant?.email || '');
    setEditPhone(consultant?.phone || '');
    setEditEmergencyContactName(consultant?.emergencyContactName || '');
    setEditEmergencyContactPhone(consultant?.emergencyContactPhone || '');
    setEditLocation(consultant?.location || '');
    setEditTitle(consultant?.title || '');
    setEditDiscipline(consultant?.discipline || 'ALL');
    setEditOfficeBased(consultant?.officeBased || false);
    setEditWorkingStatus(consultant?.workingStatus || 'AVAILABLE');
    setEditCurrentClientId(consultant?.currentClient?.id || '');
    setEditCurrentRig(consultant?.currentRig || '');
    setEditingContact(true);
  }

  async function handleSaveContact() {
    if (!editFirstName.trim() || !editLastName.trim()) {
      alert('First and last name cannot be empty');
      return;
    }
    setSavingContact(true);
    // Same rule as the consultant's own self-service toggle: going back to Available always
    // clears whatever client/rig was on file, rather than leaving stale data behind.
    const isWorking = editWorkingStatus === 'WORKING';
    await fetch(`/api/consultants/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        firstName: editFirstName.trim(),
        lastName: editLastName.trim(),
        email: editEmail || null,
        phone: editPhone || null,
        emergencyContactName: editEmergencyContactName || null,
        emergencyContactPhone: editEmergencyContactPhone || null,
        location: editLocation || null,
        title: editTitle || null,
        discipline: editDiscipline,
        officeBased: editOfficeBased,
        workingStatus: editWorkingStatus,
        currentClientId: isWorking ? editCurrentClientId || null : null,
        currentRig: isWorking ? editCurrentRig || null : null,
      }),
    });
    setSavingContact(false);
    setEditingContact(false);
    load();
  }

  function startEditingCsa() {
    setEditCompanyName(consultant?.companyName || '');
    setEditGstNumber(consultant?.gstNumber || '');
    setEditCompanyAddress(consultant?.companyAddress || '');
    setEditingCsa(true);
  }

  async function handleSaveCsa() {
    setSavingCsa(true);
    await fetch(`/api/consultants/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        companyName: editCompanyName || null,
        gstNumber: editGstNumber || null,
        companyAddress: editCompanyAddress || null,
      }),
    });
    setSavingCsa(false);
    setEditingCsa(false);
    load();
  }

  async function handleGenerateCsa() {
    if (!newEffectiveDate || !newContractStart || !newContractEnd) {
      alert('Please fill in the effective date and contract start/end dates.');
      return;
    }
    setGeneratingCsa(true);
    setCsaMessage('');
    const res = await fetch(`/api/consultants/${id}/agreements`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        effectiveDate: newEffectiveDate,
        contractStart: newContractStart,
        contractEnd: newContractEnd,
      }),
    });
    const data = await res.json();
    setGeneratingCsa(false);
    if (!res.ok) {
      setCsaMessage(data.error || 'Failed to generate CSA');
      return;
    }
    setCsaMessage(data.emailed ? 'Generated and emailed to the consultant.' : `Generated, but not emailed: ${data.emailError}`);
    setNewEffectiveDate('');
    setNewContractStart('');
    setNewContractEnd('');
    loadAgreements();
  }

  async function handleUploadSigned(agreementId: string, file: File | undefined) {
    if (!file) return;
    setUploadingSignedId(agreementId);
    const formData = new FormData();
    formData.append('file', file);
    await fetch(`/api/agreements/${agreementId}/signed`, { method: 'POST', body: formData });
    setUploadingSignedId(null);
    loadAgreements();
  }

  async function handleDeleteAgreement(agreementId: string) {
    if (!confirm('Delete this CSA? This cannot be undone.')) return;
    setDeletingAgreementId(agreementId);
    await fetch(`/api/agreements/${agreementId}`, { method: 'DELETE' });
    setDeletingAgreementId(null);
    loadAgreements();
  }

  async function handleSendReminder() {
    setSendingReminder(true);
    const res = await fetch(`/api/consultants/${id}/send-profile-reminder`, { method: 'POST' });
    const data = await res.json();
    setSendingReminder(false);

    if (!res.ok) {
      alert(data.error || 'Failed to send reminder');
      return;
    }
    setReminderSent(true);
    setTimeout(() => setReminderSent(false), 2500);
  }

  async function handleCopyProfileLink() {
    await navigator.clipboard.writeText(`${window.location.origin}/my-profile`);
    setProfileLinkCopied(true);
    setTimeout(() => setProfileLinkCopied(false), 2500);
  }

  function startEditingSummary() {
    setSummaryDraft(consultant?.summary || '');
    setEditingSummary(true);
  }

  async function handleSaveSummary() {
    setSavingSummary(true);
    await fetch(`/api/consultants/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ summary: summaryDraft || null }),
    });
    setSavingSummary(false);
    setEditingSummary(false);
    load();
  }

  async function handleRegenerateSummary() {
    setRegeneratingSummary(true);
    const res = await fetch(`/api/consultants/${id}/regenerate-summary`, { method: 'POST' });
    const data = await res.json();
    setRegeneratingSummary(false);

    if (!res.ok) {
      alert(data.error || 'Failed to regenerate summary');
      return;
    }
    setSummaryDraft(data.summary);
    setEditingSummary(true); // show the new draft for review before it's considered "saved"
    load();
  }

  async function handleGenerateResume() {
    setGeneratingResume(true);
    setGenerateMessage('Reading resume and writing the Benchmark-formatted version… this can take a minute.');

    const res = await fetch(`/api/consultants/${id}/generate-resume`, { method: 'POST' });
    const data = await res.json();
    setGeneratingResume(false);

    if (!res.ok) {
      setGenerateMessage(data.error || 'Failed to generate resume');
      return;
    }
    setGenerateMessage('Done! The polished resume has been added below.');
    load();
  }

  async function handleDeleteResume(resumeId: string) {
    const confirmed = window.confirm('Delete this resume? This cannot be undone.');
    if (!confirmed) return;

    setDeletingResumeId(resumeId);
    await fetch(`/api/resumes/${resumeId}`, { method: 'DELETE' });
    setDeletingResumeId(null);
    load();
  }

  async function handleBulkUpload() {
    if (bulkFiles.length === 0) return;
    setBulkUploading(true);
    setBulkResults(null);

    const formData = new FormData();
    bulkFiles.forEach((f) => formData.append('files', f));

    const res = await fetch(`/api/consultants/${id}/bulk-upload`, { method: 'POST', body: formData });
    const data = await res.json();
    setBulkUploading(false);

    if (res.ok) {
      setBulkResults(data.results || []);
      setBulkFiles([]);
      load();
    } else {
      setBulkResults([{ fileName: '', type: 'error', message: data.error || 'Upload failed' }]);
    }
  }

  async function handleSosFileSelected(file: File | null) {
    setSosFile(file);
    if (!file) return;

    setSosParsingDates(true);
    setSosMessage('Reading dates from the document…');
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/admin/service-order-sheet/parse-dates', { method: 'POST', body: formData });
      const data = await res.json();
      if (data.startDate) setSosStartDate(data.startDate);
      if (data.endDate) setSosEndDate(data.endDate);
      setSosMessage(
        data.startDate || data.endDate
          ? 'Dates filled in from the document — double-check them below before uploading.'
          : "Couldn't find dates in the document — enter them manually below."
      );
    } catch {
      setSosMessage("Couldn't read dates from the document — enter them manually below.");
    } finally {
      setSosParsingDates(false);
    }
  }

  async function handleSosUpload() {
    if (!sosFile) return;
    setSosUploading(true);
    setSosMessage('');

    const formData = new FormData();
    formData.append('file', sosFile);
    if (sosStartDate) formData.append('startDate', sosStartDate);
    if (sosEndDate) formData.append('endDate', sosEndDate);

    const res = await fetch(`/api/consultants/${id}/service-order-sheet`, { method: 'POST', body: formData });
    const data = await res.json();
    setSosUploading(false);

    if (!res.ok) {
      setSosMessage(data.error || 'Upload failed');
      return;
    }
    setSosFile(null);
    setSosStartDate('');
    setSosEndDate('');
    setSosMessage('Uploaded.');
    load();
  }

  async function handleSosDelete() {
    const confirmed = window.confirm('Remove the service order sheet on file for this consultant?');
    if (!confirmed) return;

    setSosDeleting(true);
    await fetch(`/api/consultants/${id}/service-order-sheet`, { method: 'DELETE' });
    setSosDeleting(false);
    load();
  }

  async function handleTicketUpload() {
    if (ticketUploadFiles.length === 0) return;

    setTicketUploading(true);
    setTicketUploadResults(null);
    const formData = new FormData();
    for (const f of ticketUploadFiles) {
      formData.append('files', await compressImageFile(f));
    }

    try {
      const res = await fetch(`/api/consultants/${id}/tickets/upload`, { method: 'POST', body: formData });
      const data = await res.json();

      if (!res.ok) {
        alert(data.error || 'Failed to upload ticket(s)');
        return;
      }

      setTicketUploadResults(data.results);
      setTicketUploadFiles([]);
      load();
    } catch (err) {
      // A timed-out or otherwise failed request can come back as something other than JSON
      // (e.g. a gateway error page) - without this, res.json() above would throw and leave
      // the button stuck on "Reading..." forever with no indication anything went wrong.
      alert(
        'Upload failed or timed out - this can happen with a very large photo. Try a smaller image, or fewer at once.'
      );
      console.error('Ticket upload failed:', err);
    } finally {
      setTicketUploading(false);
    }
  }

  function startEditingTicket(ticket: ConsultantDetail['tickets'][number]) {
    setEditingTicketId(ticket.id);
    setEditIssueDate(ticket.issueDate.slice(0, 10));
    setEditExpiryDate(ticket.expiryDate ? ticket.expiryDate.slice(0, 10) : '');
    setEditNoExpiry(!ticket.expiryDate);
  }

  async function handleSaveTicket(ticketId: string) {
    if (!editIssueDate || (!editNoExpiry && !editExpiryDate)) {
      alert('Issue date and expiry date (or no-expiry) are required');
      return;
    }
    setSavingTicket(true);
    const res = await fetch(`/api/tickets/${ticketId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        issueDate: editIssueDate,
        expiryDate: editNoExpiry ? null : editExpiryDate,
        noExpiry: editNoExpiry,
      }),
    });
    setSavingTicket(false);
    if (!res.ok) {
      const data = await res.json();
      alert(data.error || 'Failed to save ticket');
      return;
    }
    setEditingTicketId(null);
    load();
  }

  function onSelectNewTicketType(ticketTypeId: string) {
    setNewTicketTypeId(ticketTypeId);
    const type = allTicketTypes.find((t) => t.id === ticketTypeId);
    setNewNoExpiry(type ? !type.hasExpiry : false);
  }

  async function handleAddTicket() {
    if (!newTicketTypeId || !newIssueDate || (!newNoExpiry && !newExpiryDate)) {
      alert('Please select a ticket type, issue date, and expiry date (or mark it as no-expiry).');
      return;
    }
    setAddingTicket(true);
    const formData = new FormData();
    formData.append('ticketTypeId', newTicketTypeId);
    formData.append('issueDate', newIssueDate);
    formData.append('noExpiry', newNoExpiry ? 'true' : 'false');
    if (!newNoExpiry) formData.append('expiryDate', newExpiryDate);
    if (newTicketFile) formData.append('file', await compressImageFile(newTicketFile));

    const res = await fetch(`/api/consultants/${id}/tickets`, { method: 'POST', body: formData });
    setAddingTicket(false);
    if (!res.ok) {
      const data = await res.json();
      alert(data.error || 'Failed to add ticket');
      return;
    }
    setNewTicketTypeId('');
    setNewIssueDate('');
    setNewExpiryDate('');
    setNewNoExpiry(false);
    setNewTicketFile(null);
    load();
  }

  async function handleDeleteTicket(ticketId: string, label: string) {
    const confirmed = window.confirm(`Delete the ${label} ticket for this consultant? This cannot be undone.`);
    if (!confirmed) return;

    setDeletingTicketId(ticketId);
    const res = await fetch(`/api/tickets/${ticketId}`, { method: 'DELETE' });
    setDeletingTicketId(null);
    if (!res.ok) {
      alert('Failed to delete ticket');
      return;
    }
    load();
  }

  async function handleUpload(file: File | undefined) {
    if (!file) return;

    setUploading(true);
    setUploadMessage('Uploading and parsing with Claude…');

    const formData = new FormData();
    formData.append('file', file);
    formData.append('consultantId', id);

    try {
      const res = await fetch('/api/resumes/parse', { method: 'POST', body: formData });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed');
      setUploadMessage(`Done — extracted ${data.parsed.keywords.length} keywords.`);
      load();
    } catch (err) {
      setUploadMessage((err as Error).message);
    } finally {
      setUploading(false);
    }
  }

  if (!consultant) {
    return (
      <div>
        <NavBar />
        <p className="p-8 text-sm text-slate-500">Loading…</p>
      </div>
    );
  }

  const keywordsByType = consultant.keywords.reduce<Record<string, typeof consultant.keywords>>((acc, k) => {
    (acc[k.keyword.type] ||= []).push(k);
    return acc;
  }, {});

  return (
    <div>
      <NavBar />
      <PageHeader
        title={`${consultant.firstName} ${consultant.lastName}`}
        subtitle={`${consultant.title || 'No title'}${consultant.location ? ` · ${consultant.location}` : ''}`}
        action={
          <div className="flex items-center gap-2">
            {consultant.workingStatus === 'WORKING' && (
              <span className="rounded-full bg-blue-500/20 px-3 py-1 text-sm font-medium text-blue-100">
                Working{consultant.currentClient ? ` — ${consultant.currentClient.name}` : ''}
                {consultant.currentRig ? ` (${consultant.currentRig})` : ''}
              </span>
            )}
            {consultant.workingStatus === 'AVAILABLE' && (
              <span className="rounded-full bg-green-500/20 px-3 py-1 text-sm font-medium text-green-100">
                Available
              </span>
            )}
            {['ADMIN', 'RECRUITER'].includes(session?.user?.role || '') ? (
              <select
                value={consultant.status}
                onChange={(e) => handleStatusChange(e.target.value)}
                disabled={statusSaving}
                className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-sm font-medium text-white disabled:opacity-50"
              >
                <option value="ACTIVE" className="text-slate-900">Active</option>
                <option value="BENCH" className="text-slate-900">Bench</option>
                <option value="PLACED" className="text-slate-900">Placed</option>
                <option value="INACTIVE" className="text-slate-900">Inactive</option>
              </select>
            ) : (
              <span className="rounded-full bg-white/10 px-3 py-1 text-sm font-medium text-white">
                {consultant.status}
              </span>
            )}
            {session?.user?.role === 'ADMIN' && (
              <button
                onClick={handleDelete}
                disabled={deleting}
                className="rounded-full border border-red-400/40 bg-red-500/20 px-3 py-1 text-sm font-medium text-red-100 hover:bg-red-500/30 disabled:opacity-50"
              >
                {deleting ? 'Deleting…' : 'Delete'}
              </button>
            )}
          </div>
        }
      />
      <main className="mx-auto max-w-4xl px-6 py-8">
        <button
          onClick={() => {
            // If there's nowhere to go back to (opened directly via a shared link, a new tab,
            // etc.), router.back() would just leave the app entirely - fall back to the main
            // consultants list instead.
            if (window.history.length > 1) {
              router.back();
            } else {
              router.push('/consultants');
            }
          }}
          className="mb-4 text-sm text-brand-700 hover:underline"
        >
          ← Back
        </button>
        {!consultant.userId && (
          <div className="mb-6 flex items-center justify-between rounded-2xl border border-gold-400/50 bg-gold-500/10 p-4">
            <div>
              <p className="text-sm font-semibold text-brand-900">No login yet</p>
              <p className="text-sm text-slate-600">
                This consultant hasn&apos;t set up their own login. If the invite email never
                arrived (or email isn&apos;t set up yet), copy the link directly and share it with
                them another way.
              </p>
            </div>
            <button
              onClick={handleCopyInviteLink}
              disabled={copyingInvite}
              className="shrink-0 rounded-lg bg-gold-500 px-4 py-2 text-sm font-bold text-brand-900 hover:bg-gold-600 disabled:opacity-50"
            >
              {copyingInvite ? 'Getting link…' : inviteCopied ? 'Link copied!' : 'Copy invite link'}
            </button>
          </div>
        )}

        <div className="mb-6 rounded-2xl border border-slate-200 bg-white p-4">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-800">Contact Info &amp; Title</h2>
            <div className="flex gap-2">
              {consultant.userId && (
                <>
                  <button
                    onClick={handleSendReminder}
                    disabled={sendingReminder}
                    className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-200 disabled:opacity-50"
                  >
                    {sendingReminder ? 'Sending…' : reminderSent ? 'Sent!' : 'Send complete-profile reminder'}
                  </button>
                  <button
                    onClick={handleCopyProfileLink}
                    className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-200"
                  >
                    {profileLinkCopied ? 'Copied!' : 'Copy profile link'}
                  </button>
                </>
              )}
              {!editingContact && (
                <button
                  onClick={startEditingContact}
                  className="rounded-md bg-gold-500 px-2.5 py-1 text-xs font-bold text-brand-900 hover:bg-gold-600"
                >
                  Edit
                </button>
              )}
            </div>
          </div>

          {editingContact ? (
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-xs text-slate-400">First Name</label>
                  <input
                    value={editFirstName}
                    onChange={(e) => setEditFirstName(e.target.value)}
                    className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-400">Last Name</label>
                  <input
                    value={editLastName}
                    onChange={(e) => setEditLastName(e.target.value)}
                    className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-5">
                <div>
                  <label className="mb-1 block text-xs text-slate-400">Discipline</label>
                  <select
                    value={editDiscipline}
                    onChange={(e) => setEditDiscipline(e.target.value)}
                    className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm"
                  >
                    <option value="DRILLING">Drilling</option>
                    <option value="COMPLETIONS">Completions</option>
                    <option value="LEASE_CONSTRUCTION">Lease Construction</option>
                    <option value="ALL">All / Multiple</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-400">Job Title</label>
                  <input
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    placeholder="e.g. Wellsite Supervisor"
                    className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-400">Email</label>
                  <input
                    type="email"
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                    className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-400">Phone</label>
                  <input
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-400">Location</label>
                  <input
                    value={editLocation}
                    onChange={(e) => setEditLocation(e.target.value)}
                    className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-400">Emergency Contact Name</label>
                  <input
                    value={editEmergencyContactName}
                    onChange={(e) => setEditEmergencyContactName(e.target.value)}
                    className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-400">Emergency Contact Phone</label>
                  <input
                    value={editEmergencyContactPhone}
                    onChange={(e) => setEditEmergencyContactPhone(e.target.value)}
                    className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs text-slate-400">Working Status</label>
                  <select
                    value={editWorkingStatus}
                    onChange={(e) => setEditWorkingStatus(e.target.value)}
                    className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm"
                  >
                    <option value="AVAILABLE">Available</option>
                    <option value="WORKING">Working</option>
                  </select>
                </div>
                {editWorkingStatus === 'WORKING' && (
                  <>
                    <div>
                      <label className="mb-1 block text-xs text-slate-400">Current Client</label>
                      <select
                        value={editCurrentClientId}
                        onChange={(e) => setEditCurrentClientId(e.target.value)}
                        className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm"
                      >
                        <option value="">Select a client…</option>
                        {clients.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs text-slate-400">Current Rig</label>
                      <input
                        value={editCurrentRig}
                        onChange={(e) => setEditCurrentRig(e.target.value)}
                        placeholder="e.g. Rig 42"
                        className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm"
                      />
                    </div>
                  </>
                )}
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-600">
                <input
                  type="checkbox"
                  checked={editOfficeBased}
                  onChange={(e) => setEditOfficeBased(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300"
                />
                Office-based (e.g. Superintendent) — skip the required-tickets checklist and
                expiry reminder emails
              </label>
              <div className="flex gap-2">
                <button
                  onClick={handleSaveContact}
                  disabled={savingContact}
                  className="rounded-md bg-green-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-50"
                >
                  {savingContact ? 'Saving…' : 'Save'}
                </button>
                <button
                  onClick={() => setEditingContact(false)}
                  className="rounded-md bg-slate-100 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-200"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-3 lg:grid-cols-5">
              <div className="min-w-0">
                <p className="text-xs text-slate-400">Discipline</p>
                <p className="text-slate-700">
                  {consultant.discipline === 'DRILLING' && 'Drilling'}
                  {consultant.discipline === 'COMPLETIONS' && 'Completions'}
                  {consultant.discipline === 'LEASE_CONSTRUCTION' && 'Lease Construction'}
                  {consultant.discipline === 'ALL' && 'All / Multiple'}
                </p>
              </div>
              <div className="min-w-0">
                <p className="text-xs text-slate-400">Job Title</p>
                <p className="truncate text-slate-700">{consultant.title || 'Not on file'}</p>
                {consultant.officeBased && (
                  <p className="mt-0.5 text-xs font-medium text-slate-400">
                    Office-based — no ticket reminders
                  </p>
                )}
              </div>
              <div className="min-w-0">
                <p className="text-xs text-slate-400">Email</p>
                {consultant.email ? (
                  <a
                    href={`mailto:${consultant.email}`}
                    className="block break-words text-brand-700 hover:underline"
                  >
                    {consultant.email}
                  </a>
                ) : (
                  <p className="text-slate-400">Not on file</p>
                )}
              </div>
              <div className="min-w-0">
                <p className="text-xs text-slate-400">Phone</p>
                {consultant.phone ? (
                  <a href={`tel:${consultant.phone}`} className="block break-words text-brand-700 hover:underline">
                    {consultant.phone}
                  </a>
                ) : (
                  <p className="text-slate-400">Not on file</p>
                )}
              </div>
              <div className="min-w-0">
                <p className="text-xs text-slate-400">Location</p>
                <p className="truncate text-slate-700">{consultant.location || 'Not on file'}</p>
              </div>
              <div className="min-w-0">
                <p className="text-xs text-slate-400">Emergency Contact</p>
                {consultant.emergencyContactName || consultant.emergencyContactPhone ? (
                  <>
                    <p className="truncate text-slate-700">{consultant.emergencyContactName || '—'}</p>
                    {consultant.emergencyContactPhone && (
                      <a
                        href={`tel:${consultant.emergencyContactPhone}`}
                        className="block break-words text-brand-700 hover:underline"
                      >
                        {consultant.emergencyContactPhone}
                      </a>
                    )}
                  </>
                ) : (
                  <p className="text-slate-400">Not on file</p>
                )}
              </div>
            </div>
          )}
        </div>

        {session?.user?.role === 'ADMIN' && (
          <div className="mb-6 rounded-2xl border border-slate-200 bg-white p-4">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-800">Business Info (CSA)</h2>
              {!editingCsa && (
                <button
                  onClick={startEditingCsa}
                  className="rounded-md bg-gold-500 px-2.5 py-1 text-xs font-bold text-brand-900 hover:bg-gold-600"
                >
                  Edit
                </button>
              )}
            </div>
            <p className="mb-3 text-xs text-slate-400">
              The consultant's own incorporated business - visible only to Admins and to the
              consultant themselves.
            </p>

            {editingCsa ? (
              <div className="space-y-2">
                <div>
                  <label className="mb-1 block text-xs text-slate-400">Company Name</label>
                  <input
                    value={editCompanyName}
                    onChange={(e) => setEditCompanyName(e.target.value)}
                    className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-400">GST Number</label>
                  <input
                    value={editGstNumber}
                    onChange={(e) => setEditGstNumber(e.target.value)}
                    className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-400">Company Address</label>
                  <textarea
                    value={editCompanyAddress}
                    onChange={(e) => setEditCompanyAddress(e.target.value)}
                    rows={2}
                    className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={handleSaveCsa}
                    disabled={savingCsa}
                    className="rounded-md bg-green-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-50"
                  >
                    {savingCsa ? 'Saving…' : 'Save'}
                  </button>
                  <button
                    onClick={() => setEditingCsa(false)}
                    className="rounded-md bg-slate-100 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-200"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
                <div className="min-w-0">
                  <p className="text-xs text-slate-400">Company Name</p>
                  <p className="truncate text-slate-700">{consultant.companyName || 'Not on file'}</p>
                </div>
                <div className="min-w-0">
                  <p className="text-xs text-slate-400">GST Number</p>
                  <p className="truncate text-slate-700">{consultant.gstNumber || 'Not on file'}</p>
                </div>
                <div className="min-w-0">
                  <p className="text-xs text-slate-400">Company Address</p>
                  <p className="whitespace-pre-line text-slate-700">{consultant.companyAddress || 'Not on file'}</p>
                </div>
              </div>
            )}

            <div className="mt-4 border-t border-slate-100 pt-4">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                Generate a Consulting Services Agreement
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs text-slate-400">Effective Date</label>
                  <input
                    type="date"
                    value={newEffectiveDate}
                    onChange={(e) => setNewEffectiveDate(e.target.value)}
                    className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-400">Contract Start</label>
                  <input
                    type="date"
                    value={newContractStart}
                    onChange={(e) => setNewContractStart(e.target.value)}
                    className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-400">Contract End</label>
                  <input
                    type="date"
                    value={newContractEnd}
                    onChange={(e) => setNewContractEnd(e.target.value)}
                    className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm"
                  />
                </div>
              </div>
              <button
                onClick={handleGenerateCsa}
                disabled={generatingCsa}
                className="mt-2 rounded-lg bg-brand-800 px-4 py-1.5 text-sm font-bold text-white hover:bg-brand-900 disabled:opacity-50"
              >
                {generatingCsa ? 'Generating…' : 'Generate & Email CSA'}
              </button>
              {csaMessage && <p className="mt-2 text-xs text-slate-500">{csaMessage}</p>}

              {agreements.length > 0 && (
                <ul className="mt-4 space-y-2 text-sm">
                  {agreements.map((a) => (
                    <li key={a.id} className="rounded-lg border border-slate-200 p-3">
                      <p className="text-slate-700">
                        {new Date(a.contractStart).toLocaleDateString('en-CA')} –{' '}
                        {new Date(a.contractEnd).toLocaleDateString('en-CA')}
                      </p>
                      <p className="text-xs text-slate-400">
                        {a.emailedAt ? 'Emailed to consultant' : 'Not emailed'}
                        {' · '}
                        {a.signedUploadedAt ? 'Signed copy on file' : 'Awaiting signed copy'}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-3">
                        <a
                          href={`/api/agreements/${a.id}/document`}
                          className="text-xs font-medium text-brand-700 hover:underline"
                        >
                          Save unsigned copy
                        </a>
                        {a.signedUploadedAt ? (
                          <a
                            href={`/api/agreements/${a.id}/document?type=signed`}
                            className="text-xs font-medium text-brand-700 hover:underline"
                          >
                            Save signed copy
                          </a>
                        ) : (
                          <label className="text-xs font-medium text-brand-700 hover:underline cursor-pointer">
                            {uploadingSignedId === a.id ? 'Uploading…' : 'Upload signed copy'}
                            <input
                              type="file"
                              className="hidden"
                              disabled={uploadingSignedId === a.id}
                              onChange={(e) => handleUploadSigned(a.id, e.target.files?.[0])}
                            />
                          </label>
                        )}
                        <button
                          onClick={() => handleDeleteAgreement(a.id)}
                          disabled={deletingAgreementId === a.id}
                          className="text-xs font-medium text-red-600 hover:underline disabled:opacity-50"
                        >
                          {deletingAgreementId === a.id ? 'Deleting…' : 'Delete'}
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        <div className="mb-6 rounded-2xl border border-slate-200 bg-white p-4">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-800">Summary</h2>
            <div className="flex gap-2">
              <button
                onClick={handleRegenerateSummary}
                disabled={regeneratingSummary}
                className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-200 disabled:opacity-50"
              >
                {regeneratingSummary ? 'Regenerating…' : 'Regenerate with AI'}
              </button>
              {!editingSummary && (
                <button
                  onClick={startEditingSummary}
                  className="rounded-md bg-gold-500 px-2.5 py-1 text-xs font-bold text-brand-900 hover:bg-gold-600"
                >
                  Edit
                </button>
              )}
            </div>
          </div>

          {editingSummary ? (
            <div>
              <textarea
                value={summaryDraft}
                onChange={(e) => setSummaryDraft(e.target.value)}
                rows={5}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
              <div className="mt-2 flex gap-2">
                <button
                  onClick={handleSaveSummary}
                  disabled={savingSummary}
                  className="rounded-md bg-green-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-50"
                >
                  {savingSummary ? 'Saving…' : 'Save'}
                </button>
                <button
                  onClick={() => setEditingSummary(false)}
                  className="rounded-md bg-slate-100 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-200"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <p className="text-sm text-slate-600">{consultant.summary || 'No summary on file yet.'}</p>
          )}
        </div>

        {consultant.otherFormationNotes && (
          <div className="mb-6 rounded-2xl border border-gold-400/40 bg-gold-500/10 p-4">
            <h2 className="mb-1 text-sm font-semibold text-brand-900">Other Formation (self-reported)</h2>
            <p className="text-sm text-brand-900">{consultant.otherFormationNotes}</p>
          </div>
        )}

        <div className="mb-6 rounded-2xl border border-slate-200 bg-white p-4">
          <h2 className="mb-3 text-sm font-semibold text-slate-800">Keywords &amp; Skills</h2>
          {Object.keys(keywordsByType).length === 0 ? (
            <p className="text-sm text-slate-400">No keywords tagged yet. Upload a resume to auto-extract them.</p>
          ) : (
            Object.entries(keywordsByType).map(([type, kws]) => (
              <div key={type} className="mb-3">
                <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-400">{type}</p>
                <div className="flex flex-wrap gap-1.5">
                  {kws.map((k) => (
                    <span
                      key={k.keyword.id}
                      title={k.source === 'PARSED' ? `AI-extracted (confidence ${(k.confidence ?? 0).toFixed(2)})` : 'Manually tagged'}
                      className="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-700"
                    >
                      {k.keyword.label} {k.source === 'PARSED' && '✨'}
                    </span>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>

        <div className="mb-6 rounded-2xl border border-slate-200 bg-white p-4">
          <h2 className="mb-3 text-sm font-semibold text-slate-800">Tickets (Certifications)</h2>

          <FileDropzone
            onFiles={(files) => setTicketUploadFiles(files)}
            disabled={ticketUploading}
            className="mb-4 bg-slate-50"
          >
            <p className="mb-2 text-xs text-slate-500">
              Upload a ticket photo or PDF, or drag and drop it here — it reads the certification
              name and issue/expiry dates automatically. Unlike the general file uploader below,
              everything here is always saved as a ticket, never mistaken for a resume.
            </p>
            <input
              type="file"
              multiple
              accept="image/*,.pdf"
              onChange={(e) => setTicketUploadFiles(Array.from(e.target.files || []))}
              disabled={ticketUploading}
              className="text-sm"
            />
            {ticketUploadFiles.length > 0 && (
              <p className="mt-1 text-xs text-slate-500">{ticketUploadFiles.length} file(s) selected</p>
            )}
            <div>
              <button
                onClick={handleTicketUpload}
                disabled={ticketUploadFiles.length === 0 || ticketUploading}
                className="mt-2 rounded-lg bg-brand-800 px-4 py-1.5 text-sm font-bold text-white hover:bg-brand-900 disabled:opacity-50"
              >
                {ticketUploading ? 'Reading…' : 'Upload Ticket(s)'}
              </button>
            </div>
            {ticketUploadResults && (
              <ul className="mt-3 space-y-1 text-xs">
                {ticketUploadResults.map((r, i) => (
                  <li
                    key={i}
                    className={
                      r.type === 'error' ? 'text-red-700' : r.type === 'skipped' ? 'text-slate-400' : 'text-slate-600'
                    }
                  >
                    <span className="font-medium">{r.fileName}</span>: {r.message}
                  </li>
                ))}
              </ul>
            )}
          </FileDropzone>

          <div className="mb-4 rounded-lg border border-slate-200 p-3">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
              Or add one manually
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <select
                value={newTicketTypeId}
                onChange={(e) => onSelectNewTicketType(e.target.value)}
                className="rounded-md border border-slate-300 px-2 py-1.5 text-sm sm:col-span-3"
              >
                <option value="">Select a ticket type…</option>
                {allTicketTypes.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
              <div>
                <label className="mb-1 block text-xs text-slate-400">Issue Date</label>
                <input
                  type="date"
                  value={newIssueDate}
                  onChange={(e) => setNewIssueDate(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-400">Expiry Date</label>
                <input
                  type="date"
                  value={newExpiryDate}
                  onChange={(e) => setNewExpiryDate(e.target.value)}
                  disabled={newNoExpiry}
                  className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm disabled:bg-slate-50 disabled:text-slate-400"
                />
              </div>
              <div className="flex items-end">
                <button
                  onClick={handleAddTicket}
                  disabled={addingTicket}
                  className="w-full rounded-lg bg-brand-800 px-3 py-1.5 text-sm font-bold text-white hover:bg-brand-900 disabled:opacity-50"
                >
                  {addingTicket ? 'Adding…' : 'Add Ticket'}
                </button>
              </div>
            </div>
            <label className="mt-2 flex items-center gap-2 text-xs text-slate-600">
              <input
                type="checkbox"
                checked={newNoExpiry}
                onChange={(e) => setNewNoExpiry(e.target.checked)}
              />
              This ticket doesn&apos;t expire
            </label>
            <div className="mt-2">
              <label className="mb-1 block text-xs text-slate-400">Document (optional) — e.g. a WCB letter</label>
              <input
                type="file"
                onChange={(e) => setNewTicketFile(e.target.files?.[0] || null)}
                className="text-sm"
              />
            </div>
          </div>

          {consultant.tickets.length === 0 ? (
            <p className="text-sm text-slate-400">No tickets on file yet.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {consultant.tickets.map((t) => {
                const days = t.expiryDate ? daysUntil(t.expiryDate) : null;
                const isEditing = editingTicketId === t.id;

                if (isEditing) {
                  return (
                    <li key={t.id} className="rounded-lg border border-slate-200 p-3">
                      <p className="mb-2 font-medium text-slate-700">{t.ticketType.label}</p>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <div>
                          <label className="mb-1 block text-xs text-slate-400">Issue Date</label>
                          <input
                            type="date"
                            value={editIssueDate}
                            onChange={(e) => setEditIssueDate(e.target.value)}
                            className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs text-slate-400">Expiry Date</label>
                          <input
                            type="date"
                            value={editExpiryDate}
                            onChange={(e) => setEditExpiryDate(e.target.value)}
                            disabled={editNoExpiry}
                            className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm disabled:bg-slate-50 disabled:text-slate-400"
                          />
                        </div>
                      </div>
                      <label className="mt-2 flex items-center gap-2 text-xs text-slate-600">
                        <input
                          type="checkbox"
                          checked={editNoExpiry}
                          onChange={(e) => setEditNoExpiry(e.target.checked)}
                        />
                        This ticket doesn&apos;t expire
                      </label>
                      <div className="mt-3 flex gap-2">
                        <button
                          onClick={() => handleSaveTicket(t.id)}
                          disabled={savingTicket}
                          className="rounded-md bg-green-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-green-700 disabled:opacity-50"
                        >
                          {savingTicket ? 'Saving…' : 'Save'}
                        </button>
                        <button
                          onClick={() => setEditingTicketId(null)}
                          className="rounded-md bg-slate-100 px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-200"
                        >
                          Cancel
                        </button>
                      </div>
                    </li>
                  );
                }

                return (
                  <li key={t.id} className="flex items-center justify-between gap-2">
                    <span className="text-slate-700">
                      {t.ticketType.label}
                      {t.documentUrl && (
                        <>
                          {' '}
                          <a
                            href={`/api/tickets/${t.id}/document`}
                            target="_blank"
                            rel="noreferrer"
                            className="text-xs text-brand-700 hover:underline"
                          >
                            (view document)
                          </a>
                        </>
                      )}
                    </span>
                    <span className="flex items-center gap-2">
                      {days === null ? (
                        <span className="text-slate-400">N/A (no expiry)</span>
                      ) : (
                        <span className={days < 0 ? 'text-red-600' : days <= 60 ? 'text-amber-600' : 'text-slate-500'}>
                          {days < 0
                            ? `Expired ${new Date(t.expiryDate!).toLocaleDateString('en-CA')}`
                            : `Expires ${new Date(t.expiryDate!).toLocaleDateString('en-CA')}`}
                        </span>
                      )}
                      <button
                        onClick={() => startEditingTicket(t)}
                        className="rounded-md bg-slate-100 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-200"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDeleteTicket(t.id, t.ticketType.label)}
                        disabled={deletingTicketId === t.id}
                        className="rounded-md bg-red-50 px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-100 disabled:opacity-50"
                      >
                        {deletingTicketId === t.id ? 'Deleting…' : 'Delete'}
                      </button>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="mb-6 rounded-2xl border border-slate-200 bg-white p-4">
          <h2 className="mb-3 text-sm font-semibold text-slate-800">Service Order Sheet</h2>
          {consultant.serviceOrderSheetFileName ? (
            <div className="mb-3 flex items-center justify-between text-sm">
              <span>
                <a
                  href={`/api/consultants/${id}/service-order-sheet`}
                  {...(opensInlineInBrowser(consultant.serviceOrderSheetFileName)
                    ? { target: '_blank', rel: 'noreferrer' }
                    : {})}
                  className="text-brand-700 hover:underline"
                >
                  {consultant.serviceOrderSheetFileName}
                </a>
                {(consultant.serviceOrderSheetStartDate || consultant.serviceOrderSheetEndDate) && (
                  <span className="ml-2 text-xs text-slate-500">
                    {consultant.serviceOrderSheetStartDate &&
                      new Date(consultant.serviceOrderSheetStartDate).toLocaleDateString('en-CA')}
                    {consultant.serviceOrderSheetStartDate && consultant.serviceOrderSheetEndDate && ' – '}
                    {consultant.serviceOrderSheetEndDate &&
                      new Date(consultant.serviceOrderSheetEndDate).toLocaleDateString('en-CA')}
                  </span>
                )}
              </span>
              <button
                onClick={handleSosDelete}
                disabled={sosDeleting}
                className="text-xs font-medium text-red-600 hover:underline disabled:opacity-50"
              >
                {sosDeleting ? 'Removing…' : 'Remove'}
              </button>
            </div>
          ) : (
            <p className="mb-3 text-sm text-slate-400">No service order sheet on file yet.</p>
          )}

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs text-slate-500">Start date (optional)</label>
              <input
                type="date"
                value={sosStartDate}
                onChange={(e) => setSosStartDate(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-500">End date (optional)</label>
              <input
                type="date"
                value={sosEndDate}
                onChange={(e) => setSosEndDate(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-500">File</label>
              <FileDropzone onFiles={(files) => handleSosFileSelected(files[0] || null)} disabled={sosParsingDates}>
                <input
                  type="file"
                  onChange={(e) => handleSosFileSelected(e.target.files?.[0] || null)}
                  disabled={sosParsingDates}
                  className="w-full text-sm"
                />
              </FileDropzone>
            </div>
          </div>
          <button
            onClick={handleSosUpload}
            disabled={!sosFile || sosUploading || sosParsingDates}
            className="mt-3 rounded-lg bg-gold-500 px-4 py-1.5 text-sm font-bold text-brand-900 hover:bg-gold-600 disabled:opacity-50"
          >
            {sosUploading ? 'Uploading…' : consultant.serviceOrderSheetFileName ? 'Replace' : 'Upload'}
          </button>
          {sosMessage && <p className="mt-2 text-xs text-slate-500">{sosMessage}</p>}
        </div>

        <div className="mb-6 rounded-2xl border border-slate-200 bg-white p-4">
          <h2 className="mb-3 text-sm font-semibold text-slate-800">Evaluations</h2>
          {consultant.evaluations.length === 0 ? (
            <p className="text-sm text-slate-400">No evaluations submitted yet.</p>
          ) : (
            <ul className="space-y-3 text-sm">
              {consultant.evaluations.map((e) => (
                <li key={e.id} className="border-b border-slate-100 pb-3 last:border-0">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-slate-800">
                      {e.evaluatorName}
                      {e.evaluatorCompany ? ` · ${e.evaluatorCompany}` : ''}
                    </span>
                    {e.wouldRecommend !== null && (
                      <span
                        className={
                          e.wouldRecommend
                            ? 'rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700'
                            : 'rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700'
                        }
                      >
                        {e.wouldRecommend ? 'Would recommend' : 'Would not recommend'}
                      </span>
                    )}
                  </div>
                  <div className="mt-1 space-y-1.5 text-xs text-slate-500">
                    <div>
                      <span className="font-medium text-slate-700">Safety: {e.safetyScore}/5</span>
                      {e.safetyComments && <p className="text-slate-600">{e.safetyComments}</p>}
                    </div>
                    <div>
                      <span className="font-medium text-slate-700">Knowledge: {e.knowledgeScore}/5</span>
                      {e.knowledgeComments && <p className="text-slate-600">{e.knowledgeComments}</p>}
                    </div>
                    <div>
                      <span className="font-medium text-slate-700">Reporting: {e.reportingScore}/5</span>
                      {e.reportingComments && <p className="text-slate-600">{e.reportingComments}</p>}
                    </div>
                    <div>
                      <span className="font-medium text-slate-700">Professionalism: {e.professionalismScore}/5</span>
                      {e.professionalismComments && <p className="text-slate-600">{e.professionalismComments}</p>}
                    </div>
                    <div>
                      <span className="font-medium text-slate-700">Overall: {e.overallScore}/5</span>
                      {e.overallComments && <p className="text-slate-600">{e.overallComments}</p>}
                    </div>
                  </div>
                  <p className="mt-1 text-xs text-slate-400">{new Date(e.createdAt).toLocaleDateString('en-CA')}</p>
                  <Link href={`/admin/evaluations/${e.id}`} className="text-xs font-medium text-brand-700 hover:underline">
                    View full evaluation →
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <h2 className="mb-3 text-sm font-semibold text-slate-800">Resumes</h2>
          <ul className="mb-4 space-y-1 text-sm text-slate-600">
            {consultant.resumes.map((r) => (
              <li key={r.id} className="flex items-center justify-between">
                <span>
                  <a
                    href={`/api/resumes/${r.id}/view`}
                    {...(opensInlineInBrowser(r.fileName) ? { target: '_blank', rel: 'noreferrer' } : {})}
                    className="text-brand-700 hover:underline"
                  >
                    {r.fileName}
                  </a>{' '}
                  {r.isFormatted && (
                    <span className="ml-1 rounded-full bg-gold-500/20 px-2 py-0.5 text-xs font-medium text-brand-900">
                      Benchmark Format
                    </span>
                  )}{' '}
                  — {new Date(r.createdAt).toLocaleDateString()}
                </span>
                <span className="flex shrink-0 items-center gap-3">
                  <a
                    href={`/api/resumes/${r.id}/view?download=1`}
                    className="text-xs font-medium text-brand-700 hover:underline"
                  >
                    Save
                  </a>
                  <button
                    onClick={() => handleDeleteResume(r.id)}
                    disabled={deletingResumeId === r.id}
                    className="text-xs font-medium text-red-600 hover:underline disabled:opacity-50"
                  >
                    {deletingResumeId === r.id ? 'Deleting…' : 'Delete'}
                  </button>
                </span>
              </li>
            ))}
            {consultant.resumes.length === 0 && <li className="text-slate-400">No resumes uploaded yet.</li>}
          </ul>

          <div className="mb-4">
            <button
              onClick={handleGenerateResume}
              disabled={generatingResume}
              className="rounded-lg bg-brand-800 px-4 py-2 text-sm font-bold text-white hover:bg-brand-900 disabled:opacity-50"
            >
              {generatingResume ? 'Generating…' : 'Generate Polished Benchmark Resume'}
            </button>
            {generateMessage && <p className="mt-2 text-xs text-slate-500">{generateMessage}</p>}
          </div>

          <FileDropzone onFiles={(files) => handleUpload(files[0])} disabled={uploading} className="inline-block">
            <label className="inline-block cursor-pointer rounded-lg bg-gold-500 px-4 py-2 text-sm font-bold text-brand-900 hover:bg-gold-600">
              {uploading ? 'Processing…' : 'Upload resume (PDF/DOCX)'}
              <input
                type="file"
                accept=".pdf,.docx"
                className="hidden"
                onChange={(e) => handleUpload(e.target.files?.[0])}
                disabled={uploading}
              />
            </label>
            <p className="mt-1 text-xs text-slate-500">or drag and drop a file here</p>
          </FileDropzone>
          {uploadMessage && <p className="mt-2 text-xs text-slate-500">{uploadMessage}</p>}

          <div className="mt-4 border-t border-slate-100 pt-4">
            <h3 className="mb-1 text-sm font-semibold text-slate-800">Upload Multiple Files</h3>
            <FileDropzone onFiles={(files) => setBulkFiles(files)} disabled={bulkUploading} className="bg-slate-50">
            <p className="mb-2 text-xs text-slate-500">
              Select several files at once (updated resumes, certification photos, driver&apos;s
              license, etc.), or drag and drop them here &mdash; it automatically figures out
              which is which, the same way the Bulk Folder Import does. Sensitive-named files are
              skipped automatically.
            </p>
            <input
              type="file"
              multiple
              onChange={(e) => setBulkFiles(Array.from(e.target.files || []))}
              className="text-sm"
            />
            {bulkFiles.length > 0 && (
              <p className="mt-1 text-xs text-slate-500">{bulkFiles.length} file(s) selected</p>
            )}
            <div>
              <button
                onClick={handleBulkUpload}
                disabled={bulkFiles.length === 0 || bulkUploading}
                className="mt-2 rounded-lg bg-brand-800 px-4 py-1.5 text-sm font-bold text-white hover:bg-brand-900 disabled:opacity-50"
              >
                {bulkUploading ? 'Processing…' : 'Upload All'}
              </button>
            </div>

            {bulkResults && (
              <ul className="mt-3 max-h-64 space-y-1 overflow-y-auto text-xs">
                {bulkResults.map((r, i) => (
                  <li
                    key={i}
                    className={
                      r.type === 'error'
                        ? 'text-red-700'
                        : r.type === 'skipped'
                        ? 'text-slate-400'
                        : 'text-slate-600'
                    }
                  >
                    <span className="font-medium">{r.fileName}</span>: {r.message}
                  </li>
                ))}
              </ul>
            )}
            </FileDropzone>
          </div>
        </div>
      </main>
    </div>
  );
}