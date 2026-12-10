import React, { useState } from 'react';
import { X, Briefcase, CheckSquare, Calendar, DollarSign, AlertCircle } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { nairobiDate, parseNairobiDateTime } from '../../lib/nairobiDateTime';

export const QuickCreateModal: React.FC = () => {
  const {
    isQuickCreateOpen,
    setIsQuickCreateOpen,
    createTask,
    createCalendarEvent,
    createExpenseRequest,
    matters,
    users,
    currentUser,
    setActiveWorkspace,
  } = useApp();

  const [activeTab, setActiveTab] = useState<'intake' | 'task' | 'court' | 'expense'>('intake');
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isTaskSaving, setIsTaskSaving] = useState(false);

  // Form states
  // Task
  const [tTitle, setTTitle] = useState('');
  const [tMatterId, setTMatterId] = useState(matters[0]?.id || '');
  const [tAssignee, setTAssignee] = useState(currentUser.id);
  const [tDueAt, setTDueAt] = useState(new Date(Date.now() + 3 * 86400000).toISOString().split('T')[0]);
  const [tOfficialDeadline, setTOfficialDeadline] = useState('');
  const [tPriority, setTPriority] = useState<'low' | 'medium' | 'high' | 'critical'>('medium');
  const [tDescription, setTDescription] = useState('');

  // Court event
  const [cTitle, setCTitle] = useState('');
  const [cMatterId, setCMatterId] = useState(matters[0]?.id || '');
  const [cDate, setCDate] = useState(() => nairobiDate(new Date(Date.now() + 5 * 86_400_000)));
  const [cTime, setCTime] = useState('09:00');
  const [cLocation, setCLocation] = useState("Milimani Chief Magistrate's Commercial Court");
  const [cAssignee, setCAssignee] = useState(currentUser.id);
  const [cNotes, setCNotes] = useState('');
  const [isCourtEventSaving, setIsCourtEventSaving] = useState(false);

  // Expense
  const [eMatterId, setEMatterId] = useState(matters[0]?.id || '');
  const [eAmount, setEAmount] = useState('2500');
  const [eCategory, setECategory] = useState<any>('process_server');
  const [eDescription, setEDescription] = useState('Process server facilitation fee for personal service');
  const [ePaymentSource, setEPaymentSource] = useState<'Petty Cash' | 'Office Bank Account'>('Petty Cash');

  if (!isQuickCreateOpen) return null;

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tTitle.trim()) {
      setError('Task title is required.');
      return;
    }
    setIsTaskSaving(true);
    setError(null);
    const saved = await createTask({
      title: tTitle,
      matterId: tMatterId || undefined,
      assignedTo: tAssignee,
      createdBy: currentUser.id,
      priority: tPriority,
      status: 'todo',
      dueAt: `${tDueAt}T17:00:00Z`,
      officialDeadlineAt: tOfficialDeadline ? `${tOfficialDeadline}T17:00:00Z` : undefined,
      description: tDescription,
    });
    setIsTaskSaving(false);
    if (!saved) {
      setError('The task was not saved. Review the server notification and correct the task details before retrying.');
      return;
    }
    setSuccessMessage('Task successfully diarized!');
    setTimeout(() => {
      setIsQuickCreateOpen(false);
      setActiveWorkspace('tasks');
    }, 600);
  };

  const handleCreateCourtEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isCourtEventSaving) return;
    if (!cTitle.trim()) {
      setError('Event title is required.');
      return;
    }
    setError(null);
    let startAt: string;
    try {
      startAt = parseNairobiDateTime(`${cDate}T${cTime}`);
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Enter a valid court date and time.');
      return;
    }
    setIsCourtEventSaving(true);
    const saved = await createCalendarEvent({
      matterId: cMatterId || undefined,
      title: cTitle,
      eventType: 'court',
      startAt,
      endAt: new Date(Date.parse(startAt) + 10_800_000).toISOString(),
      location: cLocation,
      assignedUserId: cAssignee,
      organizerId: currentUser.id,
      courtStatus: 'scheduled',
      notes: cNotes,
    });
    setIsCourtEventSaving(false);
    if (!saved) {
      setError('The court date could not be saved. Check your access and try again.');
      return;
    }
    setSuccessMessage('Court date successfully diarized in calendar!');
    setTimeout(() => {
      setIsQuickCreateOpen(false);
      setActiveWorkspace('calendar');
    }, 600);
  };

  const handleCreateExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const amountVal = parseFloat(eAmount);
    if (isNaN(amountVal) || amountVal <= 0) {
      setError('Please provide a valid expense amount in KES.');
      return;
    }
    createExpenseRequest({
      matterId: eMatterId || undefined,
      branchId: currentUser.homeBranchId,
      categoryId: eCategory,
      amount: amountVal,
      currency: 'KES',
      spentAt: new Date().toISOString(),
      description: eDescription,
      paidByUserId: currentUser.id,
      paymentSource: ePaymentSource,
    });
    setSuccessMessage('Expense request submitted for partner approval!');
    setTimeout(() => {
      setIsQuickCreateOpen(false);
      setActiveWorkspace('finance');
    }, 600);
  };

  if (!isQuickCreateOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="w-full max-w-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/90">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <span>Quick Create</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">Add an operational record directly linked to the firm</p>
          </div>
          <button
            onClick={() => setIsQuickCreateOpen(false)}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Selection */}
        <div className="flex border-b border-slate-200 dark:border-slate-800 bg-slate-100/60 dark:bg-slate-950/50 px-3 overflow-x-auto text-xs font-medium">
          <button
            onClick={() => { setActiveTab('intake'); setError(null); }}
            className={`flex items-center gap-1.5 px-3 py-2.5 border-b-2 transition whitespace-nowrap ${
              activeTab === 'intake' ? 'border-amber-600 text-amber-700 dark:border-amber-500 dark:text-amber-400 font-semibold' : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <Briefcase className="w-3.5 h-3.5" /> New Intake
          </button>
          <button
            onClick={() => { setActiveTab('task'); setError(null); }}
            className={`flex items-center gap-1.5 px-3 py-2.5 border-b-2 transition whitespace-nowrap ${
              activeTab === 'task' ? 'border-amber-500 text-amber-400' : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <CheckSquare className="w-3.5 h-3.5" /> Task / Deadline
          </button>
          <button
            onClick={() => { setActiveTab('court'); setError(null); }}
            className={`flex items-center gap-1.5 px-3 py-2.5 border-b-2 transition whitespace-nowrap ${
              activeTab === 'court' ? 'border-amber-500 text-amber-400' : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" /> Court Date
          </button>
          <button
            onClick={() => { setActiveTab('expense'); setError(null); }}
            className={`flex items-center gap-1.5 px-3 py-2.5 border-b-2 transition whitespace-nowrap ${
              activeTab === 'expense' ? 'border-amber-500 text-amber-400' : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <DollarSign className="w-3.5 h-3.5" /> Expense
          </button>
        </div>

        {/* Form Body */}
        <div className="overflow-y-auto p-5">
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-950/70 border border-rose-800 text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {successMessage && (
            <div className="mb-4 p-3 rounded-lg bg-emerald-950/70 border border-emerald-800 text-emerald-300 text-xs flex items-center gap-2">
              <span>✓ {successMessage}</span>
            </div>
          )}

          {activeTab === 'intake' && (
            <div className="space-y-4 rounded-xl border border-amber-700/50 bg-amber-950/20 p-4 text-xs">
              <div className="font-semibold text-amber-200">New matters must pass the intake checks first.</div>
              <p className="text-slate-300">Create an enquiry, run the firm conflict search, complete client identity and retainer records, and obtain the required partner decision. The matter opens only after the server confirms those gates.</p>
              <div className="flex justify-end">
                <button type="button" onClick={() => { setIsQuickCreateOpen(false); setActiveWorkspace('clients'); }} className="rounded-lg bg-amber-600 px-4 py-2 font-semibold text-white hover:bg-amber-500">Open Intake workspace</button>
              </div>
            </div>
          )}
          {/* New Task Form */}
          {activeTab === 'task' && (
            <form onSubmit={handleCreateTask} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-300 font-medium mb-1">Task Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. File Affidavit of Service at Milimani Registry"
                  value={tTitle}
                  onChange={(e) => setTTitle(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-slate-100 placeholder-slate-500 focus:border-amber-500 outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-medium mb-1">Related Matter</label>
                  <select
                    value={tMatterId}
                    onChange={(e) => setTMatterId(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-slate-100 focus:border-amber-500 outline-none"
                  >
                    <option value="">-- General Firm Task --</option>
                    {matters.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.internalReference} - {m.title.substring(0, 32)}...
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-300 font-medium mb-1">Assigned Staff</label>
                  <select
                    value={tAssignee}
                    onChange={(e) => setTAssignee(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-slate-100 focus:border-amber-500 outline-none"
                  >
                    {users.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.fullName} ({u.jobTitle})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-medium mb-1">Internal Target Due Date</label>
                  <input
                    type="date"
                    value={tDueAt}
                    onChange={(e) => setTDueAt(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-slate-100 focus:border-amber-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-medium mb-1">
                    Official Statutory/Court Deadline <span className="text-slate-500">(Immutable)</span>
                  </label>
                  <input
                    type="date"
                    value={tOfficialDeadline}
                    onChange={(e) => setTOfficialDeadline(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-slate-100 focus:border-amber-500 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">Description & Instructions</label>
                <textarea
                  rows={3}
                  placeholder="Specific preparation or filing instructions..."
                  value={tDescription}
                  onChange={(e) => setTDescription(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-slate-100 placeholder-slate-500 focus:border-amber-500 outline-none resize-none"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsQuickCreateOpen(false)}
                  className="px-4 py-2 rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isTaskSaving}
                  className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-medium transition flex items-center gap-1.5"
                >
                  <CheckSquare className="w-3.5 h-3.5" /> {isTaskSaving ? 'Saving…' : 'Save Task'}
                </button>
              </div>
            </form>
          )}

          {/* New Court Hearing Form */}
          {activeTab === 'court' && (
            <form onSubmit={handleCreateCourtEvent} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-300 font-medium mb-1">Hearing Title / Nature *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Hearing of Formal Proof / Interlocutory Application"
                  value={cTitle}
                  onChange={(e) => setCTitle(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-slate-100 placeholder-slate-500 focus:border-amber-500 outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-medium mb-1">Related Matter</label>
                  <select
                    value={cMatterId}
                    onChange={(e) => setCMatterId(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-slate-100 focus:border-amber-500 outline-none"
                  >
                    {matters.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.internalReference} - {m.title.substring(0, 30)}...
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-300 font-medium mb-1">Lead Advocate</label>
                  <select
                    value={cAssignee}
                    onChange={(e) => setCAssignee(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-slate-100 focus:border-amber-500 outline-none"
                  >
                    {users.filter((u) => u.role === 'advocate' || u.role === 'senior_partner').map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.fullName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-medium mb-1">Court Date</label>
                  <input
                    type="date"
                    required
                    value={cDate}
                    onChange={(e) => setCDate(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-slate-100 focus:border-amber-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-medium mb-1">Court sitting time (Nairobi)</label>
                  <input
                    type="time"
                    required
                    aria-label="Start time (Nairobi)"
                    value={cTime}
                    onChange={(e) => setCTime(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-slate-100 focus:border-amber-500 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">Court Station & Room</label>
                <input
                  type="text"
                  placeholder="e.g. Milimani Commercial Court, Court 4 / Virtual Teams link"
                  value={cLocation}
                  onChange={(e) => setCLocation(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-slate-100 placeholder-slate-500 focus:border-amber-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">Advocate Briefing Notes</label>
                <textarea
                  rows={2}
                  placeholder="Exhibits to carry, witness attendance status, judge specific directions..."
                  value={cNotes}
                  onChange={(e) => setCNotes(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-slate-100 placeholder-slate-500 focus:border-amber-500 outline-none resize-none"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsQuickCreateOpen(false)}
                  className="px-4 py-2 rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCourtEventSaving}
                  className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-medium transition flex items-center gap-1.5"
                >
                  <Calendar className="w-3.5 h-3.5" /> {isCourtEventSaving ? "Saving..." : "Diarize Court Date"}
                </button>
              </div>
            </form>
          )}

          {/* New Expense Form */}
          {activeTab === 'expense' && (
            <form onSubmit={handleCreateExpense} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-medium mb-1">Amount (KES) *</label>
                  <input
                    type="number"
                    required
                    step="50"
                    placeholder="2500"
                    value={eAmount}
                    onChange={(e) => setEAmount(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-slate-100 font-mono text-sm focus:border-amber-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-medium mb-1">Expense Category</label>
                  <select
                    value={eCategory}
                    onChange={(e) => setECategory(e.target.value as any)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-slate-100 focus:border-amber-500 outline-none"
                  >
                    <option value="process_server">Process Server Service</option>
                    <option value="filing_fees">Judiciary E-Filing Fees</option>
                    <option value="court_fees">Court Assessment Fees</option>
                    <option value="medical_report_fees">Medical Report Specialist Fee</option>
                    <option value="police_abstract_fee">Police Abstract Stamp Fee</option>
                    <option value="transport_fare">Transport & Fare</option>
                    <option value="printing_copying">Printing & Trial Bundles</option>
                    <option value="witness_facilitation">Witness Facilitation</option>
                    <option value="office_supplies">Office Supplies</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-medium mb-1">Related Matter</label>
                  <select
                    value={eMatterId}
                    onChange={(e) => setEMatterId(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-slate-100 focus:border-amber-500 outline-none"
                  >
                    <option value="">-- General Firm Overhead --</option>
                    {matters.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.internalReference} - {m.title.substring(0, 30)}...
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-300 font-medium mb-1">Requisition Source</label>
                  <select
                    value={ePaymentSource}
                    onChange={(e) => setEPaymentSource(e.target.value as any)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-slate-100 focus:border-amber-500 outline-none"
                  >
                    <option value="Petty Cash">Branch Petty Cash</option>
                    <option value="Office Bank Account">Office Bank Account</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">Description & Justification</label>
                <textarea
                  rows={3}
                  required
                  placeholder="State the payee, purpose of expenditure, and expected return receipt..."
                  value={eDescription}
                  onChange={(e) => setEDescription(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-slate-100 placeholder-slate-500 focus:border-amber-500 outline-none resize-none"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsQuickCreateOpen(false)}
                  className="px-4 py-2 rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-medium transition flex items-center gap-1.5"
                >
                  <DollarSign className="w-3.5 h-3.5" /> Submit Requisition
                </button>
              </div>
            </form>
          )}

        </div>
      </div>
    </div>
  );
};
