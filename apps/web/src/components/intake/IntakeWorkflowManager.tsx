import React, { useState } from 'react';
import {
  Users,
  Search,
  Plus,
  ArrowRight,
  Phone,
  Mail,
  ShieldCheck,
  AlertTriangle,
  FileCheck,
  Building2,
  Calendar,
  CheckCircle2,
  XCircle,
  Clock,
  UserCheck,
  FileText,
  DollarSign,
  Briefcase,
  Layers,
  AlertOctagon,
  ChevronRight,
  Eye,
  Edit,
  Trash2,
  Car,
  Scale,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { IntakeLead, IntakePartyInput, IntakeKycRetainer } from '../../types';

function isReadyForMatterConversion(intake: IntakeLead): boolean {
  const conflictCleared = ['clear', 'overridden_approved'].includes(intake.conflictCheck?.status ?? '');
  const kyc = intake.kycRetainer;
  return conflictCleared
    && Boolean(kyc?.idVerified && kyc.warrantToActSigned && kyc.retainerAgreementSigned && kyc.termsAccepted)
    && kyc?.partnerApproval === 'approved';
}

export const IntakeWorkflowManager: React.FC = () => {
  const {
    intakes,
    createIntakeLead,
    runConflictSearch,
    recordConflictClearance,
    updateIntakeKycRetainer,
    setIntakePartnerApproval,
    declineIntake,
    convertIntakeWithWorkflow,
    setSelectedMatterId,
    setActiveWorkspace,
    currentUser,
    users,
    branches,
    hasUserPermission,
  } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [filterDisposition, setFilterDisposition] = useState<string>('all');
  const [selectedIntake, setSelectedIntake] = useState<IntakeLead | null>(null);

  // Modal controls
  const [showNewIntakeModal, setShowNewIntakeModal] = useState(false);
  const [showConflictModal, setShowConflictModal] = useState(false);
  const [showKycRetainerModal, setShowKycRetainerModal] = useState(false);
  const [showConvertModal, setShowConvertModal] = useState(false);

  // New Intake Form State
  const [formData, setFormData] = useState<{
    clientName: string;
    phone: string;
    email: string;
    nationalId: string;
    incidentDate: string;
    incidentLocation: string;
    practiceArea: string;
    source: string;
    briefDescription: string;
    potentialParties: IntakePartyInput[];
  }>({
    clientName: '',
    phone: '',
    email: '',
    nationalId: '',
    incidentDate: '',
    incidentLocation: '',
    practiceArea: 'Personal Injury',
    source: '',
    briefDescription: '',
    potentialParties: [],
  });

  // Potential Party temporary sub-form
  const [partyForm, setPartyForm] = useState<IntakePartyInput>({
    id: '',
    name: '',
    role: 'defendant',
    idOrRegNumber: '',
    phone: '',
    insuranceCompany: '',
    policyOrClaimNumber: '',
    notes: '',
  });

  // Conflict Review Form State
  const [clearanceNotes, setClearanceNotes] = useState('');
  const [partnerDecisionNotes, setPartnerDecisionNotes] = useState('');
  const [declineReason, setDeclineReason] = useState('');
  const [showDeclineEditor, setShowDeclineEditor] = useState(false);
  const [kycDraft, setKycDraft] = useState<IntakeKycRetainer | null>(null);
  const [pendingAction, setPendingAction] = useState(false);
  const [actionError, setActionError] = useState('');

  // Conversion Staffing Options
  const [convertSupervisingId, setConvertSupervisingId] = useState('');
  const [convertStageOwnerId, setConvertStageOwnerId] = useState('');
  const [convertClerkId, setConvertClerkId] = useState('');
  const [convertFinanceId, setConvertFinanceId] = useState('');
  const [convertOriginatingBranchId, setConvertOriginatingBranchId] = useState('');
  const [convertResponsibleBranchId, setConvertResponsibleBranchId] = useState('');
  const [convertInitialAction, setConvertInitialAction] = useState('Execute Warrant to Act & dispatch clerk for certified police abstract.');

  const filteredIntakes = intakes.filter((lead) => {
    if (filterDisposition !== 'all' && lead.disposition !== filterDisposition) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      lead.clientName.toLowerCase().includes(q) ||
      lead.phone.includes(q) ||
      lead.briefDescription.toLowerCase().includes(q) ||
      (lead.nationalId && lead.nationalId.includes(q))
    );
  });

  const openKycChecklist = (intake: IntakeLead) => {
    setActionError('');
    setKycDraft(intake.kycRetainer ?? {
      idDocumentType: 'National ID',
      idNumber: intake.nationalId ?? '',
      idVerified: false,
      kycDocuments: [],
      warrantToActSigned: false,
      retainerAgreementSigned: false,
      retainerDepositPaid: false,
      termsAccepted: false,
      partnerApproval: 'pending',
    });
    setShowKycRetainerModal(true);
  };

  const handleAddPotentialParty = () => {
    if (!partyForm.name.trim()) return;
    const newP: IntakePartyInput = {
      ...partyForm,
      id: `pt-tmp-${Date.now()}`,
    };
    setFormData((prev) => ({
      ...prev,
      potentialParties: [...prev.potentialParties, newP],
    }));
    setPartyForm({
      id: '',
      name: '',
      role: 'defendant',
      idOrRegNumber: '',
      phone: '',
      insuranceCompany: '',
      policyOrClaimNumber: '',
      notes: '',
    });
  };

  const handleRemovePotentialParty = (id: string) => {
    setFormData((prev) => ({
      ...prev,
      potentialParties: prev.potentialParties.filter((p) => p.id !== id),
    }));
  };

  const handleCreateIntakeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError('');
    setPendingAction(true);
    try {
      const newLead = await createIntakeLead({
        clientName: formData.clientName.trim(),
        phone: formData.phone.trim(),
        ...(formData.email.trim() ? { email: formData.email.trim() } : {}),
        ...(formData.nationalId.trim() ? { nationalId: formData.nationalId.trim() } : {}),
        ...(formData.incidentDate ? { incidentDate: formData.incidentDate } : {}),
        ...(formData.incidentLocation.trim() ? { incidentLocation: formData.incidentLocation.trim() } : {}),
        practiceArea: formData.practiceArea,
        ...(formData.source.trim() ? { source: formData.source.trim() } : {}),
        briefDescription: formData.briefDescription.trim(),
        assignedIntakeOwnerId: currentUser.id,
        potentialParties: formData.potentialParties,
      });
      setShowNewIntakeModal(false);
      setSelectedIntake(newLead);
      setFormData({
        clientName: '', phone: '', email: '', nationalId: '', incidentDate: '', incidentLocation: '',
        practiceArea: 'Personal Injury', source: '', briefDescription: '', potentialParties: [],
      });
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'The intake could not be saved. Check the connection and try again.');
    } finally {
      setPendingAction(false);
    }
  };

  const handleRunLiveConflict = async (intake: IntakeLead) => {
    setActionError('');
    setPendingAction(true);
    try {
      const check = await runConflictSearch(intake.id);
      const latest = intakes.find((item) => item.id === intake.id) ?? intake;
      setSelectedIntake({ ...latest, conflictCheck: check, disposition: check.status === 'clear' ? 'conflict_cleared' : 'under_review' });
      setShowConflictModal(true);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Conflict search failed. No result was recorded.');
    } finally {
      setPendingAction(false);
    }
  };

  const handleClearConflict = async () => {
    if (!selectedIntake) return;
    setActionError('');
    if (selectedIntake.conflictCheck?.status === 'clear') {
      setShowConflictModal(false);
      return;
    }
    if (!clearanceNotes.trim()) {
      setActionError('Partner justification is required to approve a possible match.');
      return;
    }
    setPendingAction(true);
    try {
      const conflict = await recordConflictClearance(selectedIntake.id, clearanceNotes.trim());
      setSelectedIntake((previous) => previous ? { ...previous, conflictCheck: conflict, disposition: 'conflict_cleared' } : previous);
      setShowConflictModal(false);
      setClearanceNotes('');
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Partner conflict decision was not saved.');
    } finally {
      setPendingAction(false);
    }
  };

  const handleDeclineIntake = async (intakeId: string, reason: string) => {
    setActionError('');
    setPendingAction(true);
    try {
      const declined = await declineIntake(intakeId, reason);
      if (selectedIntake?.id === intakeId) setSelectedIntake(declined);
      setDeclineReason('');
      setShowDeclineEditor(false);
      setShowConflictModal(false);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'The intake decline was not saved.');
    } finally {
      setPendingAction(false);
    }
  };

  const openConversion = (intake: IntakeLead) => {
    setActionError('');
    setSelectedIntake(intake);
    const activeBranches = branches.filter((branch) => branch.isActive);
    const branchDefault = activeBranches.some((branch) => branch.id === currentUser.homeBranchId)
      ? currentUser.homeBranchId
      : activeBranches[0]?.id ?? '';
    setConvertSupervisingId(users.find((user) => user.roles.includes('managing_partner') || user.roles.includes('senior_partner'))?.id ?? '');
    setConvertStageOwnerId(users.some((user) => user.id === currentUser.id) ? currentUser.id : '');
    setConvertClerkId(users.find((user) => user.roles.includes('court_clerk') || user.roles.includes('administrator'))?.id ?? '');
    setConvertFinanceId(users.find((user) => user.roles.includes('finance_officer') || user.roles.includes('managing_partner'))?.id ?? '');
    setConvertOriginatingBranchId(branchDefault);
    setConvertResponsibleBranchId(branchDefault);
    setShowConvertModal(true);
  };

  const handleKycSave = async () => {
    if (!selectedIntake || !kycDraft) return;
    setActionError('');
    setPendingAction(true);
    try {
      const updated = await updateIntakeKycRetainer(selectedIntake.id, kycDraft);
      setSelectedIntake(updated);
      setKycDraft(updated.kycRetainer ?? kycDraft);
      setShowKycRetainerModal(false);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'The KYC checklist was not saved.');
    } finally {
      setPendingAction(false);
    }
  };

  const handlePartnerKycDecision = async (decision: IntakeKycRetainer['partnerApproval']) => {
    if (!selectedIntake) return;
    setActionError('');
    setPendingAction(true);
    try {
      const updated = await setIntakePartnerApproval(selectedIntake.id, decision, partnerDecisionNotes.trim() || undefined);
      setSelectedIntake(updated);
      setPartnerDecisionNotes('');
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Partner approval was not saved.');
    } finally {
      setPendingAction(false);
    }
  };

  const handleConvertWithWorkflowAction = async () => {
    if (!selectedIntake) return;
    setActionError('');
    if (!convertSupervisingId || !convertOriginatingBranchId || !convertResponsibleBranchId) {
      setActionError('Select an active supervising partner and both active branches before opening the matter.');
      return;
    }
    setPendingAction(true);
    try {
      const newMatter = await convertIntakeWithWorkflow(selectedIntake.id, {
        supervisingUserId: convertSupervisingId,
        originatingBranchId: convertOriginatingBranchId,
        responsibleBranchId: convertResponsibleBranchId,
        ...(convertStageOwnerId ? { stageOwnerId: convertStageOwnerId } : {}),
        ...(convertClerkId ? { courtClerkId: convertClerkId } : {}),
        ...(convertFinanceId ? { financeContactId: convertFinanceId } : {}),
        ...(convertInitialAction.trim() ? { initialAction: convertInitialAction.trim() } : {}),
      });
      setShowConvertModal(false);
      setSelectedIntake(null);
      setSelectedMatterId(newMatter.id);
      setActiveWorkspace('matters');
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Matter conversion failed. Check the intake prerequisites and try again.');
    } finally {
      setPendingAction(false);
    }
  };

  return (
    <div className="space-y-6">
      {actionError && (
        <div role="alert" className="rounded-lg border border-rose-700 bg-rose-950/60 px-4 py-3 text-sm text-rose-100">
          {actionError}
        </div>
      )}
      {/* Top Banner & Intake Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-slate-900/90 border border-slate-800 p-4 rounded-xl">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-medium uppercase tracking-wider">New Inquiries</span>
            <Clock className="w-4 h-4 text-blue-400" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-slate-100">
            {intakes.filter((i) => i.disposition === 'inquiry' || i.disposition === 'new').length}
          </div>
          <div className="text-[10px] text-slate-500 mt-1">Pending conflict evaluation</div>
        </div>

        <div className="bg-slate-900/90 border border-slate-800 p-4 rounded-xl">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-medium uppercase tracking-wider">Conflict Review</span>
            <AlertTriangle className="w-4 h-4 text-amber-400" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-amber-400">
            {intakes.filter((i) => i.conflictCheck?.status === 'possible_match' || i.conflictCheck?.status === 'conflict_detected').length}
          </div>
          <div className="text-[10px] text-slate-500 mt-1">Matches flagged for clearance</div>
        </div>

        <div className="bg-slate-900/90 border border-slate-800 p-4 rounded-xl">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-medium uppercase tracking-wider">KYC &amp; Retainer</span>
            <FileCheck className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-emerald-400">
            {intakes.filter((i) => i.disposition === 'conflict_cleared' || i.disposition === 'kyc_pending').length}
          </div>
          <div className="text-[10px] text-slate-500 mt-1">Warrant &amp; ID execution</div>
        </div>

        <div className="bg-slate-900/90 border border-slate-800 p-4 rounded-xl">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-medium uppercase tracking-wider">Ready to Open</span>
            <ShieldCheck className="w-4 h-4 text-purple-400" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-purple-400">
            {intakes.filter((i) => i.kycRetainer?.partnerApproval === 'approved' && i.disposition !== 'converted').length}
          </div>
          <div className="text-[10px] text-slate-500 mt-1">Approved for Matter Ref</div>
        </div>

        <div className="bg-slate-900/90 border border-slate-800 p-4 rounded-xl">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-medium uppercase tracking-wider">Converted</span>
            <CheckCircle2 className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-slate-300">
            {intakes.filter((i) => i.disposition === 'converted').length}
          </div>
          <div className="text-[10px] text-slate-500 mt-1">Active PI Matters running</div>
        </div>
      </div>

      {/* Control Bar */}
      <div className="flex flex-col md:flex-row items-center justify-between gap-4 bg-slate-900/60 p-4 border border-slate-800 rounded-xl">
        <div className="flex items-center gap-3 w-full md:w-auto flex-1 max-w-md">
          <div className="relative w-full">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by claimant, phone, ID, or incident..."
              className="w-full pl-9 pr-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-slate-100 placeholder-slate-500 focus:outline-none focus:border-amber-500 text-xs"
            />
          </div>
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto justify-between md:justify-end">
          <div className="flex items-center gap-1 bg-slate-950 border border-slate-800 p-1 rounded-lg">
            {['all', 'inquiry', 'conflict_cleared', 'converted', 'declined'].map((tab) => (
              <button
                key={tab}
                onClick={() => setFilterDisposition(tab)}
                className={`px-3 py-1.5 rounded-md capitalize font-medium transition ${
                  filterDisposition === tab
                    ? 'bg-amber-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab.replace('_', ' ')}
              </button>
            ))}
          </div>

          <button
            onClick={() => setShowNewIntakeModal(true)}
            className="px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white font-semibold rounded-lg flex items-center gap-1.5 shadow transition"
          >
            <Plus className="w-4 h-4" />
            <span>New Intake Interview</span>
          </button>
        </div>
      </div>

      {/* Intake Pipeline Master List */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-xl">
        <div className="p-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/50">
          <div className="flex items-center gap-2 font-semibold text-slate-200 text-sm">
            <Briefcase className="w-4 h-4 text-amber-500" />
            <span>Intake &amp; Conflict Clearance Pipeline ({filteredIntakes.length})</span>
          </div>
          <span className="text-[11px] text-slate-400">
            Click any row to inspect parties, run conflict scan, verify KYC, or execute Retainer
          </span>
        </div>

        <div className="divide-y divide-slate-800">
          {filteredIntakes.map((intake) => {
            const conflict = intake.conflictCheck;
            const kyc = intake.kycRetainer;
            const isConverted = intake.disposition === 'converted';

            return (
              <div
                key={intake.id}
                onClick={() => setSelectedIntake(intake)}
                className={`p-4 hover:bg-slate-800/60 transition cursor-pointer flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 ${
                  selectedIntake?.id === intake.id ? 'bg-slate-800/80 border-l-4 border-l-amber-500' : ''
                }`}
              >
                {/* Left: Lead Info */}
                <div className="flex items-start gap-3.5 max-w-xl">
                  <div className="w-10 h-10 rounded-xl bg-slate-800 flex items-center justify-center font-bold text-amber-400 border border-slate-700 flex-shrink-0">
                    {intake.clientName.slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-slate-100">{intake.clientName}</span>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-mono">
                        ID: {intake.nationalId || 'Pending'}
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-blue-950/60 text-blue-300 border border-blue-800/40">
                        {intake.practiceArea}
                      </span>
                    </div>

                    <p className="text-xs text-slate-400 mt-1 line-clamp-1">
                      {intake.briefDescription || 'No incident summary recorded.'}
                    </p>

                    <div className="flex items-center gap-4 mt-2 text-[11px] text-slate-500">
                      <span className="flex items-center gap-1">
                        <Phone className="w-3 h-3 text-slate-400" />
                        {intake.phone}
                      </span>
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3 h-3 text-slate-400" />
                        Incident: {intake.incidentDate}
                      </span>
                      <span>
                        Source: <strong className="text-slate-300">{intake.source}</strong>
                      </span>
                      <span>
                        Parties Captured: <strong className="text-amber-400 font-mono">{(intake.potentialParties?.length || 0) + 1}</strong>
                      </span>
                    </div>
                  </div>
                </div>

                {/* Right: Operational Status Badges & Quick Action */}
                <div className="flex items-center gap-3 w-full lg:w-auto justify-between lg:justify-end flex-wrap">
                  {/* Conflict Badge */}
                  <div className="flex flex-col items-start lg:items-end">
                    <span className="text-[10px] uppercase text-slate-500 font-medium">Conflict Scan</span>
                    {!conflict ? (
                      <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-400 text-[10px] font-mono">
                        Not Checked
                      </span>
                    ) : conflict.status === 'clear' ? (
                      <span className="px-2 py-0.5 rounded bg-emerald-950/80 text-emerald-300 border border-emerald-800/60 text-[10px] flex items-center gap-1 font-semibold">
                        <CheckCircle2 className="w-3 h-3" />
                        Cleared
                      </span>
                    ) : conflict.status === 'overridden_approved' ? (
                      <span className="px-2 py-0.5 rounded bg-purple-950/80 text-purple-300 border border-purple-800/60 text-[10px] flex items-center gap-1 font-semibold">
                        <ShieldCheck className="w-3 h-3" />
                        Partner Approved
                      </span>
                    ) : conflict.status === 'conflict_detected' ? (
                      <span className="px-2 py-0.5 rounded bg-rose-950/80 text-rose-300 border border-rose-800/60 text-[10px] flex items-center gap-1 font-semibold">
                        <AlertOctagon className="w-3 h-3" />
                        Adverse Match
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded bg-amber-950/80 text-amber-300 border border-amber-800/60 text-[10px] flex items-center gap-1 font-semibold">
                        <AlertTriangle className="w-3 h-3" />
                        {conflict.matchesFound.length} Match(es)
                      </span>
                    )}
                  </div>

                  {/* Retainer / Warrant Badge */}
                  <div className="flex flex-col items-start lg:items-end">
                    <span className="text-[10px] uppercase text-slate-500 font-medium">Retainer &amp; KYC</span>
                    {kyc?.warrantToActSigned && kyc?.retainerAgreementSigned ? (
                      <span className="px-2 py-0.5 rounded bg-emerald-950/80 text-emerald-300 border border-emerald-800/60 text-[10px] font-semibold flex items-center gap-1">
                        <FileCheck className="w-3 h-3" />
                        Executed
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-400 text-[10px] font-mono">
                        Pending Signing
                      </span>
                    )}
                  </div>

                  {/* Disposition Button */}
                  {isConverted ? (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        if (intake.convertedMatterId) {
                          setSelectedMatterId(intake.convertedMatterId);
                          setActiveWorkspace('matters');
                        }
                      }}
                      className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-amber-400 font-mono font-medium rounded-lg text-xs flex items-center gap-1 border border-slate-700 transition"
                    >
                      <span>View Matter</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  ) : intake.disposition === 'declined' ? (
                    <span className="px-2.5 py-1 rounded bg-rose-950/60 text-rose-300 border border-rose-800/40 text-[11px] font-semibold">
                      Declined
                    </span>
                  ) : (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedIntake(intake);
                        openConversion(intake);
                      }}
                      disabled={!isReadyForMatterConversion(intake)}
                      title={!isReadyForMatterConversion(intake) ? 'Complete conflict clearance, KYC, retainer and partner approval first.' : undefined}
                      className="px-3 py-1.5 bg-amber-600 hover:bg-amber-500 disabled:bg-slate-700 disabled:text-slate-400 disabled:cursor-not-allowed text-white font-semibold rounded-lg text-xs flex items-center gap-1 shadow transition"
                    >
                      <span>Open Matter</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}

          {filteredIntakes.length === 0 && (
            <div className="p-8 text-center text-slate-500">
              No intake records match your search query.
            </div>
          )}
        </div>
      </div>

      {/* Selected Intake Detail Drawer / Modal */}
      {selectedIntake && !showConflictModal && !showKycRetainerModal && !showConvertModal && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-2xl space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono uppercase text-amber-500 tracking-wider">
                  Intake Detail &amp; Assessment
                </span>
                <span className="text-xs px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-mono">
                  Ref: {selectedIntake.id}
                </span>
              </div>
              <h2 className="text-xl font-serif font-bold text-slate-100 mt-1">
                {selectedIntake.clientName}
              </h2>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={() => handleRunLiveConflict(selectedIntake)}
                className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-medium flex items-center gap-1.5 border border-slate-700 transition"
              >
                <Search className="w-3.5 h-3.5 text-amber-400" />
                <span>Conflict Search Engine</span>
              </button>

              <button
                onClick={() => openKycChecklist(selectedIntake)}
                className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-medium flex items-center gap-1.5 border border-slate-700 transition"
              >
                <FileCheck className="w-3.5 h-3.5 text-emerald-400" />
                <span>KYC &amp; Retainer Checklist</span>
              </button>

              {selectedIntake.disposition !== 'converted' && selectedIntake.disposition !== 'declined' && (
                <>
                  <button
                    onClick={() => { setActionError(''); setShowDeclineEditor(true); }}
                    className="px-3 py-1.5 bg-rose-950/80 hover:bg-rose-900 text-rose-200 rounded-lg text-xs font-medium border border-rose-800/60 transition"
                  >
                    Decline Lead
                  </button>
                  <button
                    onClick={() => openConversion(selectedIntake)}
                    disabled={!isReadyForMatterConversion(selectedIntake)}
                    title={!isReadyForMatterConversion(selectedIntake) ? 'Complete conflict clearance, KYC, retainer and partner approval first.' : undefined}
                    className="px-4 py-1.5 bg-amber-600 hover:bg-amber-500 disabled:bg-slate-700 disabled:text-slate-400 disabled:cursor-not-allowed text-white rounded-lg text-xs font-semibold shadow transition flex items-center gap-1"
                  >
                    <span>Proceed to Open Matter</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
            </div>
          </div>

          {showDeclineEditor && (
            <div className="space-y-2 rounded-lg border border-rose-900 bg-rose-950/30 p-4">
              <label className="block text-xs font-semibold text-rose-200">Reason for declining this intake
                <textarea rows={3} value={declineReason} onChange={(event) => setDeclineReason(event.target.value)} className="mt-1 w-full rounded-lg border border-rose-800 bg-slate-950 p-3 text-xs text-slate-100" placeholder="Record the reason for the firm’s decision." />
              </label>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowDeclineEditor(false)} className="rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-200">Cancel</button>
                <button type="button" disabled={pendingAction || declineReason.trim().length < 3} onClick={() => void handleDeclineIntake(selectedIntake.id, declineReason.trim())} className="rounded-lg bg-rose-800 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">{pendingAction ? 'Saving…' : 'Record decline'}</button>
              </div>
            </div>
          )}

          {/* Intake Detail Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Column 1: Client & Incident Information */}
            <div className="space-y-4 bg-slate-950/60 p-4 rounded-xl border border-slate-800/80">
              <h3 className="text-xs font-bold font-mono text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-blue-400" />
                <span>Claimant Information</span>
              </h3>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between py-1 border-b border-slate-800">
                  <span className="text-slate-500">Phone:</span>
                  <span className="text-slate-200 font-mono">{selectedIntake.phone}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-800">
                  <span className="text-slate-500">Email:</span>
                  <span className="text-slate-200">{selectedIntake.email || 'None'}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-800">
                  <span className="text-slate-500">National ID:</span>
                  <span className="text-slate-200 font-mono">{selectedIntake.nationalId || 'Not Captured'}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-800">
                  <span className="text-slate-500">Incident Date:</span>
                  <span className="text-slate-200">{selectedIntake.incidentDate}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-800">
                  <span className="text-slate-500">Location:</span>
                  <span className="text-slate-200">{selectedIntake.incidentLocation || 'N/A'}</span>
                </div>
                <div className="pt-2">
                  <span className="text-slate-500 block mb-1">Brief Description:</span>
                  <p className="text-slate-300 bg-slate-900 p-2.5 rounded-lg border border-slate-800 text-[11px] leading-relaxed">
                    {selectedIntake.briefDescription || 'No narrative recorded.'}
                  </p>
                </div>
              </div>
            </div>

            {/* Column 2: Captured Potential Parties (Adverse & Insurers) */}
            <div className="space-y-4 bg-slate-950/60 p-4 rounded-xl border border-slate-800/80">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold font-mono text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-amber-400" />
                  <span>Potential Parties ({selectedIntake.potentialParties?.length || 0})</span>
                </h3>
              </div>

              <div className="space-y-2">
                {/* Claimant himself */}
                <div className="p-2.5 bg-slate-900 border border-slate-800 rounded-lg text-xs flex items-center justify-between">
                  <div>
                    <span className="font-semibold text-slate-200">{selectedIntake.clientName}</span>
                    <span className="text-[10px] text-blue-400 block font-mono">Role: Claimant / Plaintiff</span>
                  </div>
                  <span className="px-2 py-0.5 bg-blue-950 text-blue-300 text-[10px] rounded">Claimant</span>
                </div>

                {selectedIntake.potentialParties?.map((p, idx) => (
                  <div
                    key={p.id || idx}
                    className="p-2.5 bg-slate-900 border border-slate-800 rounded-lg text-xs flex items-start justify-between gap-2"
                  >
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-slate-200">{p.name}</span>
                        {p.idOrRegNumber && (
                          <span className="text-[10px] font-mono text-amber-400">({p.idOrRegNumber})</span>
                        )}
                      </div>
                      <span className="text-[10px] text-slate-400 block font-mono capitalize">
                        Role: {p.role.replace('_', ' ')}
                      </span>
                      {p.insuranceCompany && (
                        <span className="text-[10px] text-slate-500 block">
                          Insurer: {p.insuranceCompany} {p.policyOrClaimNumber ? `(Pol: ${p.policyOrClaimNumber})` : ''}
                        </span>
                      )}
                    </div>
                    <span className={`px-2 py-0.5 text-[10px] rounded font-mono uppercase ${
                      p.role === 'defendant' ? 'bg-rose-950 text-rose-300' : p.role === 'insurer' ? 'bg-amber-950 text-amber-300' : 'bg-slate-800 text-slate-300'
                    }`}>
                      {p.role}
                    </span>
                  </div>
                ))}

                {(!selectedIntake.potentialParties || selectedIntake.potentialParties.length === 0) && (
                  <div className="text-[11px] text-slate-500 py-4 text-center">
                    No adverse parties or insurers added yet. Click &quot;Conflict Search Engine&quot; to scan and add defendants.
                  </div>
                )}
              </div>
            </div>

            {/* Column 3: Governance & Clearance Audit */}
            <div className="space-y-4 bg-slate-950/60 p-4 rounded-xl border border-slate-800/80">
              <h3 className="text-xs font-bold font-mono text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                <span>Clearance &amp; Warrant Status</span>
              </h3>

              <div className="space-y-3 text-xs">
                <div className="p-3 bg-slate-900 border border-slate-800 rounded-lg space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Conflict Check:</span>
                    <span className="font-semibold capitalize text-slate-200">
                      {selectedIntake.conflictCheck?.status.replace('_', ' ') || 'Pending'}
                    </span>
                  </div>
                  {selectedIntake.conflictCheck?.clearedAt && (
                    <div className="text-[10px] text-slate-500">
                      Cleared on {selectedIntake.conflictCheck.clearedAt.slice(0, 10)} by Partner
                    </div>
                  )}
                  {selectedIntake.conflictCheck?.clearanceNotes && (
                    <div className="text-[10px] text-slate-400 italic">
                      &quot;{selectedIntake.conflictCheck.clearanceNotes}&quot;
                    </div>
                  )}
                </div>

                <div className="p-3 bg-slate-900 border border-slate-800 rounded-lg space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Warrant to Act:</span>
                    <span className={`font-semibold ${selectedIntake.kycRetainer?.warrantToActSigned ? 'text-emerald-400' : 'text-slate-500'}`}>
                      {selectedIntake.kycRetainer?.warrantToActSigned ? 'Signed & Executed' : 'Not Signed'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Fee Retainer:</span>
                    <span className={`font-semibold ${selectedIntake.kycRetainer?.retainerAgreementSigned ? 'text-emerald-400' : 'text-slate-500'}`}>
                      {selectedIntake.kycRetainer?.retainerAgreementSigned
                        ? selectedIntake.kycRetainer.retainerAgreedAmount === undefined
                          ? 'Signed'
                          : `Signed (KES ${selectedIntake.kycRetainer.retainerAgreedAmount.toLocaleString()})`
                        : 'Pending'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Partner Approval:</span>
                    <span className="font-semibold text-amber-400 uppercase font-mono text-[10px]">
                      {selectedIntake.kycRetainer?.partnerApproval || 'Pending'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal 1: New Intake Interview Form */}
      {showNewIntakeModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto p-6 space-y-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
              <div>
                <span className="text-xs font-mono uppercase text-amber-700 dark:text-amber-500 font-bold">
                  Stage 1: Intake &amp; Inquiry
                </span>
                <h2 className="text-lg font-serif font-bold text-slate-900 dark:text-slate-100">
                  New Prospective Personal Injury Intake
                </h2>
              </div>
              <button
                onClick={() => setShowNewIntakeModal(false)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 text-sm font-mono p-1 transition"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateIntakeSubmit} className="space-y-6 text-xs">
              {actionError && <div role="alert" className="rounded-lg border border-rose-700 bg-rose-950/60 px-3 py-2 text-xs text-rose-100">{actionError}</div>}
              {/* Claimant Personal Details */}
              <div className="space-y-3">
                <h3 className="text-xs font-mono font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-amber-600 dark:text-amber-500" />
                  <span>1. Prospective Client Details</span>
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-700 dark:text-slate-400 font-medium mb-1">Full Legal Name *</label>
                    <input
                      type="text"
                      required
                      value={formData.clientName}
                      onChange={(e) => setFormData({ ...formData, clientName: e.target.value })}
                      placeholder="e.g. John Mwangi Kimani"
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 text-xs focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 dark:text-slate-400 font-medium mb-1">National ID / Passport *</label>
                    <input
                      type="text"
                      required
                      value={formData.nationalId}
                      onChange={(e) => setFormData({ ...formData, nationalId: e.target.value })}
                      placeholder="e.g. 29384712"
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 text-xs focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 dark:text-slate-400 font-medium mb-1">Phone Number (M-Pesa registered) *</label>
                    <input
                      type="text"
                      required
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 text-xs focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 dark:text-slate-400 font-medium mb-1">Email Address</label>
                    <input
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      placeholder="e.g. j.mwangi@example.com"
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 text-xs focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Incident Details */}
              <div className="space-y-3">
                <h3 className="text-xs font-mono font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-blue-500" />
                  <span>2. Incident &amp; Accident Facts</span>
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-700 dark:text-slate-400 font-medium mb-1">Accident / Incident Date *</label>
                    <input
                      type="date"
                      required
                      value={formData.incidentDate}
                      onChange={(e) => setFormData({ ...formData, incidentDate: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 text-xs focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 dark:text-slate-400 font-medium mb-1">Accident Location</label>
                    <input
                      type="text"
                      value={formData.incidentLocation}
                      onChange={(e) => setFormData({ ...formData, incidentLocation: e.target.value })}
                      placeholder="e.g. Mombasa Road near Sameer Park"
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 text-xs focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-slate-700 dark:text-slate-400 font-medium mb-1">Brief Description of Circumstances</label>
                  <textarea
                    rows={2}
                    required
                    minLength={3}
                    value={formData.briefDescription}
                    onChange={(e) => setFormData({ ...formData, briefDescription: e.target.value })}
                    placeholder="Pedestrian crossing near junction struck by motor vehicle KBZ 881L..."
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 text-xs focus:border-amber-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Potential Parties Capture */}
              <div className="space-y-3 border-t border-slate-200 dark:border-slate-800 pt-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-mono font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                    <Car className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-500" />
                    <span>3. Adverse Parties, Vehicles &amp; Insurers (For Conflict Scan)</span>
                  </h3>
                  <span className="text-[10px] text-slate-500">
                    Capturing these triggers automatic conflict check
                  </span>
                </div>

                {/* Sub-form to add party */}
                <div className="p-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[11px] text-slate-600 dark:text-slate-400 font-medium mb-0.5">Entity / Driver Name</label>
                      <input
                        type="text"
                        value={partyForm.name}
                        onChange={(e) => setPartyForm({ ...partyForm, name: e.target.value })}
                        placeholder="e.g. Swift Shuttle SACCO"
                        className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded text-slate-900 dark:text-slate-100 text-xs focus:border-amber-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-600 dark:text-slate-400 font-medium mb-0.5">Role</label>
                      <select
                        value={partyForm.role}
                        onChange={(e) => setPartyForm({ ...partyForm, role: e.target.value as IntakePartyInput['role'] })}
                        className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded text-slate-900 dark:text-slate-100 text-xs focus:border-amber-500 focus:outline-none"
                      >
                        <option value="defendant">Defendant (Registered Owner / Driver)</option>
                        <option value="insurer">Insurance Company</option>
                        <option value="witness">Eyewitness</option>
                        <option value="opposing_counsel">Opposing Advocate</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-600 dark:text-slate-400 font-medium mb-0.5">Vehicle Reg / Policy No</label>
                      <input
                        type="text"
                        value={partyForm.idOrRegNumber}
                        onChange={(e) => setPartyForm({ ...partyForm, idOrRegNumber: e.target.value })}
                        placeholder="e.g. KBZ 881L"
                        className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded text-slate-900 dark:text-slate-100 text-xs font-mono focus:border-amber-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] text-slate-600 dark:text-slate-400 font-medium mb-0.5">Insurer Name (if known)</label>
                      <input
                        type="text"
                        value={partyForm.insuranceCompany}
                        onChange={(e) => setPartyForm({ ...partyForm, insuranceCompany: e.target.value })}
                        placeholder="e.g. Directline Assurance"
                        className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded text-slate-900 dark:text-slate-100 text-xs focus:border-amber-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-600 dark:text-slate-400 font-medium mb-0.5">Contact Phone</label>
                      <input
                        type="text"
                        value={partyForm.phone}
                        onChange={(e) => setPartyForm({ ...partyForm, phone: e.target.value })}
                        placeholder="e.g. +254 700 000000"
                        className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded text-slate-900 dark:text-slate-100 text-xs focus:border-amber-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={handleAddPotentialParty}
                      className="px-3 py-1 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-amber-700 dark:text-amber-400 rounded text-xs font-medium border border-slate-200 dark:border-slate-700 transition"
                    >
                      + Add Party to Conflict Queue
                    </button>
                  </div>
                </div>

                {/* List of captured parties */}
                {formData.potentialParties.length > 0 && (
                  <div className="space-y-1.5">
                    {formData.potentialParties.map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between p-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-800 dark:text-slate-200">{p.name}</span>
                          <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">({p.role})</span>
                          {p.idOrRegNumber && (
                            <span className="text-[10px] font-mono text-amber-700 dark:text-amber-400">[{p.idOrRegNumber}]</span>
                          )}
                          {p.insuranceCompany && (
                            <span className="text-[10px] text-slate-500">Insurer: {p.insuranceCompany}</span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemovePotentialParty(p.id)}
                          className="text-rose-500 hover:text-rose-700 dark:text-rose-400 dark:hover:text-rose-300 p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Submit Buttons */}
              <div className="flex items-center justify-end gap-3 border-t border-slate-200 dark:border-slate-800 pt-4">
                <button
                  type="button"
                  onClick={() => setShowNewIntakeModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-lg transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={pendingAction}
                  className="px-5 py-2 bg-amber-600 hover:bg-amber-500 disabled:bg-slate-700 disabled:text-slate-400 text-white font-semibold rounded-lg shadow transition"
                >
                  {pendingAction ? 'Saving Intake…' : 'Save Intake'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 2: Conflict Search & Partner Clearance Modal */}
      {showConflictModal && selectedIntake && (
        <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto p-6 space-y-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
              <div>
                <span className="text-xs font-mono uppercase text-amber-700 dark:text-amber-500 font-bold">
                  Conflict of Interest Evaluation Engine
                </span>
                <h2 className="text-lg font-serif font-bold text-slate-900 dark:text-slate-100">
                  Search &amp; Audit Results for {selectedIntake.clientName}
                </h2>
              </div>
              <button
                onClick={() => setShowConflictModal(false)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 font-mono text-sm transition"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4 text-xs">
              {actionError && <div role="alert" className="rounded-lg border border-rose-700 bg-rose-950/60 px-3 py-2 text-xs text-rose-100">{actionError}</div>}
              {/* Summary Banner */}
              <div className={`p-4 rounded-xl border flex items-center gap-3.5 ${
                selectedIntake.conflictCheck?.status === 'clear'
                  ? 'bg-emerald-950/40 border-emerald-800 text-emerald-200'
                  : selectedIntake.conflictCheck?.status === 'conflict_detected'
                  ? 'bg-rose-950/50 border-rose-800 text-rose-200'
                  : 'bg-amber-950/40 border-amber-800 text-amber-200'
              }`}>
                {selectedIntake.conflictCheck?.status === 'clear' ? (
                  <CheckCircle2 className="w-6 h-6 text-emerald-400 flex-shrink-0" />
                ) : (
                  <AlertTriangle className="w-6 h-6 text-amber-400 flex-shrink-0" />
                )}
                <div>
                  <div className="font-bold text-sm">
                    {selectedIntake.conflictCheck?.status === 'clear'
                      ? 'No Conflicts of Interest Detected'
                      : selectedIntake.conflictCheck?.status === 'conflict_detected'
                      ? 'Critical Adverse Conflict Flagged'
                      : 'Possible Conflict Matches Identified'}
                  </div>
                  <div className="text-[11px] opacity-80 mt-0.5">
                    Searched {selectedIntake.conflictCheck?.partiesSearched.length || 1} candidate entities against firm clients, adverse defendants, vehicle registrations, and active litigation records.
                  </div>
                </div>
              </div>

              {/* Matched Entities Ledger */}
              <div className="space-y-2">
                <h4 className="font-mono font-bold uppercase text-slate-400 text-[11px]">
                  Scanned Entity Matches ({selectedIntake.conflictCheck?.matchesFound.length || 0})
                </h4>

                {selectedIntake.conflictCheck?.matchesFound && selectedIntake.conflictCheck.matchesFound.length > 0 ? (
                  <div className="space-y-2">
                    {selectedIntake.conflictCheck.matchesFound.map((m) => (
                      <div
                        key={m.id}
                        className={`p-3 rounded-lg border text-xs space-y-1.5 ${
                          m.severity === 'critical'
                            ? 'bg-rose-950/40 border-rose-800/80 text-rose-200'
                            : 'bg-amber-950/30 border-amber-800/60 text-amber-200'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-100">
                            Party Searched: &quot;{m.partyName}&quot;
                          </span>
                          <span className={`px-2 py-0.5 rounded text-[10px] uppercase font-mono font-semibold ${
                            m.severity === 'critical' ? 'bg-rose-900 text-rose-100' : 'bg-amber-900 text-amber-100'
                          }`}>
                            {m.matchType.replace('_', ' ')}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-300">
                          {m.details}
                        </div>
                        {m.matchedMatterRef && (
                          <div className="text-[10px] font-mono text-amber-400">
                            Matter Ref: {m.matchedMatterRef} &bull; {m.matchedMatterTitle}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-4 bg-slate-950 border border-slate-800 rounded-lg text-slate-400 text-center">
                    ✓ Clean search. No matching adverse parties or active client conflicts.
                  </div>
                )}
              </div>

              {/* Clearance Notes & Partner Decision */}
              <div className="space-y-3 border-t border-slate-200 dark:border-slate-800 pt-4">
                <h4 className="font-mono font-bold uppercase text-slate-700 dark:text-slate-300 text-[11px]">
                  Partner Conflict Clearance &amp; Override Audit
                </h4>

                <div>
                  <label className="block text-slate-700 dark:text-slate-400 font-medium mb-1">
                    Clearance Notes / Partner Written Justification
                  </label>
                  <textarea
                    rows={2}
                    value={clearanceNotes}
                    onChange={(e) => setClearanceNotes(e.target.value)}
                    placeholder="e.g. Checked matter KKC/PI/2026/00412; Directline is named as insurer but distinct policyholder and vehicle. No conflict."
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 text-xs focus:border-amber-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 dark:text-slate-400 font-medium mb-1">Decline reason, if the firm declines this intake</label>
                  <textarea rows={2} value={declineReason} onChange={(event) => setDeclineReason(event.target.value)} placeholder="Enter a concise reason before recording a decline." className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 text-xs" />
                </div>

                <div className="flex items-center justify-between pt-2">
                  <button
                    onClick={() => void handleDeclineIntake(selectedIntake.id, declineReason.trim())}
                    disabled={pendingAction || declineReason.trim().length < 3}
                    className="px-4 py-2 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950 dark:hover:bg-rose-900 text-rose-800 dark:text-rose-200 rounded-lg font-medium border border-rose-300 dark:border-rose-800 transition"
                  >
                    Decline Lead (Conflict Found)
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setShowConflictModal(false)}
                      className="px-3 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-lg transition"
                    >
                      Close
                    </button>
                    <button
                      onClick={handleClearConflict}
                      disabled={pendingAction || (selectedIntake.conflictCheck?.status !== 'clear' && !hasUserPermission('matter.intake_approve'))}
                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-700 disabled:text-slate-400 disabled:cursor-not-allowed text-white font-semibold rounded-lg shadow transition"
                    >
                      {selectedIntake.conflictCheck?.status === 'clear' ? 'Confirm Clear Result' : 'Partner Approve Possible Match'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal 3: KYC & Retainer Checklist Modal */}
      {showKycRetainerModal && selectedIntake && kycDraft && (
        <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 space-y-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
              <div>
                <span className="text-xs font-mono uppercase text-amber-700 dark:text-amber-500 font-bold">Eligibility, KYC &amp; Retainer</span>
                <h2 className="text-lg font-serif font-bold text-slate-900 dark:text-slate-100">Advocate-Client Retainer Checklist</h2>
              </div>
              <button type="button" onClick={() => setShowKycRetainerModal(false)} aria-label="Close KYC checklist" className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 font-mono text-sm">Close</button>
            </div>

            {actionError && <div role="alert" className="rounded-lg border border-rose-700 bg-rose-950/60 px-3 py-2 text-xs text-rose-100">{actionError}</div>}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="space-y-1 text-slate-700 dark:text-slate-300">
                <span>Identity document type</span>
                <select value={kycDraft.idDocumentType} onChange={(event) => setKycDraft((value) => value ? { ...value, idDocumentType: event.target.value } : value)} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg">
                  <option>National ID</option><option>Passport</option><option>Alien Card</option><option>Certificate of Incorporation</option>
                </select>
              </label>
              <label className="space-y-1 text-slate-700 dark:text-slate-300">
                <span>Identity number</span>
                <input value={kycDraft.idNumber} onChange={(event) => setKycDraft((value) => value ? { ...value, idNumber: event.target.value } : value)} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg" />
              </label>
            </div>

            <div className="space-y-3 text-xs">
              <label className="flex items-start gap-3 p-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl">
                <input type="checkbox" checked={kycDraft.idVerified} onChange={(event) => setKycDraft((value) => value ? { ...value, idVerified: event.target.checked } : value)} className="mt-0.5 w-4 h-4" />
                <span><strong className="block text-slate-900 dark:text-slate-200">Identity evidence inspected and verified</strong><span className="text-[11px] text-slate-500">Mark only after an authorized staff member has inspected the identity evidence.</span></span>
              </label>
              <label className="flex items-start gap-3 p-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl">
                <input type="checkbox" checked={kycDraft.warrantToActSigned} onChange={(event) => setKycDraft((value) => value ? { ...value, warrantToActSigned: event.target.checked } : value)} className="mt-0.5 w-4 h-4" />
                <span><strong className="block text-slate-900 dark:text-slate-200">Warrant to Act signed</strong><span className="text-[11px] text-slate-500">Confirm the executed authority to act is on file.</span></span>
              </label>
              <label className="flex items-start gap-3 p-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl">
                <input type="checkbox" checked={kycDraft.retainerAgreementSigned} onChange={(event) => setKycDraft((value) => value ? { ...value, retainerAgreementSigned: event.target.checked } : value)} className="mt-0.5 w-4 h-4" />
                <span><strong className="block text-slate-900 dark:text-slate-200">Retainer agreement signed</strong><span className="text-[11px] text-slate-500">Confirm the agreed client retainer document is executed.</span></span>
              </label>
              <label className="flex items-start gap-3 p-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl">
                <input type="checkbox" checked={kycDraft.termsAccepted} onChange={(event) => setKycDraft((value) => value ? { ...value, termsAccepted: event.target.checked } : value)} className="mt-0.5 w-4 h-4" />
                <span><strong className="block text-slate-900 dark:text-slate-200">Client terms acknowledged</strong><span className="text-[11px] text-slate-500">Record the client’s acceptance of applicable engagement terms.</span></span>
              </label>
              <label className="flex items-start gap-3 p-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl">
                <input type="checkbox" checked={kycDraft.retainerDepositPaid} onChange={(event) => setKycDraft((value) => value ? { ...value, retainerDepositPaid: event.target.checked } : value)} className="mt-0.5 w-4 h-4" />
                <span><strong className="block text-slate-900 dark:text-slate-200">Retainer deposit received</strong><span className="text-[11px] text-slate-500">Record this only when payment evidence has been confirmed.</span></span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="space-y-1 text-slate-700 dark:text-slate-300">
                <span>Agreed retainer amount (KES), if applicable</span>
                <input type="number" min="0" value={kycDraft.retainerAgreedAmount ?? ''} onChange={(event) => setKycDraft((value) => value ? { ...value, retainerAgreedAmount: event.target.value === '' ? undefined : Number(event.target.value) } : value)} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg" />
              </label>
              <label className="space-y-1 text-slate-700 dark:text-slate-300">
                <span>Deposit receipt reference, if recorded</span>
                <input value={kycDraft.depositReceiptRef ?? ''} onChange={(event) => setKycDraft((value) => value ? { ...value, depositReceiptRef: event.target.value || undefined } : value)} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg" />
              </label>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
              <div className="flex items-center justify-between gap-3 text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-300">Partner matter approval</span>
                <span className="font-mono uppercase text-amber-700 dark:text-amber-400">{selectedIntake.kycRetainer?.partnerApproval ?? 'pending'}</span>
              </div>
              {hasUserPermission('matter.intake_approve') ? (
                selectedIntake.kycRetainer ? (
                  <>
                    <textarea rows={2} value={partnerDecisionNotes} onChange={(event) => setPartnerDecisionNotes(event.target.value)} placeholder="Partner decision note (optional)" className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-xs" />
                    <div className="flex gap-2 justify-end">
                      <button type="button" disabled={pendingAction || partnerDecisionNotes.trim().length < 3} onClick={() => void handlePartnerKycDecision('declined')} className="px-3 py-2 rounded bg-rose-800 text-white disabled:opacity-50">Reject</button>
                      <button type="button" disabled={pendingAction} onClick={() => void handlePartnerKycDecision('approved')} className="px-3 py-2 rounded bg-emerald-700 text-white disabled:opacity-50">Approve for Matter</button>
                    </div>
                  </>
                ) : <p className="text-[11px] text-slate-500">Save the checklist before recording a partner decision.</p>
              ) : <p className="text-[11px] text-slate-500">Partner approval requires the matter approval permission.</p>}
            </div>

            <div className="flex justify-end gap-3 border-t border-slate-200 dark:border-slate-800 pt-4">
              <button type="button" onClick={() => setShowKycRetainerModal(false)} className="px-4 py-2 border rounded-lg">Cancel</button>
              <button type="button" disabled={pendingAction || !kycDraft.idNumber.trim()} onClick={() => void handleKycSave()} className="px-4 py-2 bg-amber-600 text-white font-semibold rounded-lg disabled:bg-slate-700 disabled:text-slate-400">
                {pendingAction ? 'Saving…' : 'Save Checklist'}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Modal 4: Server-backed matter conversion */}
      {showConvertModal && selectedIntake && (
        <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 space-y-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
              <div>
                <span className="text-xs font-mono uppercase text-amber-700 dark:text-amber-500 font-bold">Matter conversion</span>
                <h2 className="text-lg font-serif font-bold text-slate-900 dark:text-slate-100">Open a matter for {selectedIntake.clientName}</h2>
              </div>
              <button type="button" onClick={() => setShowConvertModal(false)} aria-label="Close matter conversion" className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 text-sm">Close</button>
            </div>

            {actionError && <div role="alert" className="rounded-lg border border-rose-700 bg-rose-950/60 px-3 py-2 text-xs text-rose-100">{actionError}</div>}

            <div className="p-4 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl space-y-2 text-xs">
              <div className="font-semibold text-slate-800 dark:text-slate-200">Conversion prerequisites</div>
              <ul className="space-y-1 text-[11px] text-slate-600 dark:text-slate-400 list-disc list-inside">
                <li className={['clear', 'overridden_approved'].includes(selectedIntake.conflictCheck?.status ?? '') ? 'text-emerald-600 dark:text-emerald-400' : ''}>Conflict search is clear or partner approved.</li>
                <li className={selectedIntake.kycRetainer?.idVerified ? 'text-emerald-600 dark:text-emerald-400' : ''}>Identity is verified.</li>
                <li className={selectedIntake.kycRetainer?.warrantToActSigned && selectedIntake.kycRetainer?.retainerAgreementSigned ? 'text-emerald-600 dark:text-emerald-400' : ''}>Warrant to Act and retainer are signed.</li>
                <li className={selectedIntake.kycRetainer?.partnerApproval === 'approved' ? 'text-emerald-600 dark:text-emerald-400' : ''}>Partner approval is recorded.</li>
              </ul>
              <p className="text-[11px] text-slate-500">The API validates these prerequisites and creates the client, canonical matter number, matter party records and private matter channel in its transaction.</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="block text-slate-700 dark:text-slate-300">Supervising partner *
                <select value={convertSupervisingId} onChange={(event) => setConvertSupervisingId(event.target.value)} className="mt-1 w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg">
                  <option value="">Select a partner</option>
                  {users.filter((user) => user.roles.includes('managing_partner') || user.roles.includes('senior_partner')).map((user) => <option key={user.id} value={user.id}>{user.fullName}</option>)}
                </select>
              </label>
              <label className="block text-slate-700 dark:text-slate-300">Current stage owner
                <select value={convertStageOwnerId} onChange={(event) => setConvertStageOwnerId(event.target.value)} className="mt-1 w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg">
                  <option value="">Use supervising partner</option>
                  {users.map((user) => <option key={user.id} value={user.id}>{user.fullName}</option>)}
                </select>
              </label>
              <label className="block text-slate-700 dark:text-slate-300">Court clerk
                <select value={convertClerkId} onChange={(event) => setConvertClerkId(event.target.value)} className="mt-1 w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg">
                  <option value="">Unassigned</option>
                  {users.filter((user) => user.roles.includes('court_clerk') || user.roles.includes('administrator')).map((user) => <option key={user.id} value={user.id}>{user.fullName}</option>)}
                </select>
              </label>
              <label className="block text-slate-700 dark:text-slate-300">Finance contact
                <select value={convertFinanceId} onChange={(event) => setConvertFinanceId(event.target.value)} className="mt-1 w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg">
                  <option value="">Unassigned</option>
                  {users.filter((user) => user.roles.includes('finance_officer') || user.roles.includes('managing_partner')).map((user) => <option key={user.id} value={user.id}>{user.fullName}</option>)}
                </select>
              </label>
              <label className="block text-slate-700 dark:text-slate-300">Originating branch *
                <select value={convertOriginatingBranchId} onChange={(event) => setConvertOriginatingBranchId(event.target.value)} className="mt-1 w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg">
                  <option value="">Select an active branch</option>
                  {branches.filter((branch) => branch.isActive).map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
                </select>
              </label>
              <label className="block text-slate-700 dark:text-slate-300">Responsible branch *
                <select value={convertResponsibleBranchId} onChange={(event) => setConvertResponsibleBranchId(event.target.value)} className="mt-1 w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg">
                  <option value="">Select an active branch</option>
                  {branches.filter((branch) => branch.isActive).map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
                </select>
              </label>
            </div>

            <label className="block text-xs text-slate-700 dark:text-slate-300">Initial next action
              <input type="text" value={convertInitialAction} onChange={(event) => setConvertInitialAction(event.target.value)} className="mt-1 w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg" />
            </label>

            <div className="flex items-center justify-end gap-3 border-t border-slate-200 dark:border-slate-800 pt-4">
              <button type="button" onClick={() => setShowConvertModal(false)} className="px-4 py-2 border border-slate-300 dark:border-slate-700 rounded-lg">Cancel</button>
              <button type="button" onClick={() => void handleConvertWithWorkflowAction()} disabled={pendingAction || !isReadyForMatterConversion(selectedIntake) || !convertSupervisingId || !convertOriginatingBranchId || !convertResponsibleBranchId} className="px-5 py-2 bg-amber-600 text-white font-semibold rounded-lg disabled:bg-slate-700 disabled:text-slate-400 disabled:cursor-not-allowed">
                {pendingAction ? 'Opening matter…' : 'Create Matter'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
