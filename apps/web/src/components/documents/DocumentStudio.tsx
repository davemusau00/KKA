import React, { useEffect, useState } from 'react';
import { apiClient } from '../../lib/api/client';
import { apiUrl } from '../../config/runtime';
import { authApi, type CurrentAuthUser } from '../../lib/api/auth.api';
import { PdfPlacementEditor, type PlacedAsset } from './PdfPlacementEditor';
import { TemplateStudio } from './TemplateStudio';
import { DocumentVersionReview } from './DocumentVersionReview';
import type { DocumentReviewRecord } from '@contracts/document-workflows';
import { parseWorkspaceLocation } from '../../lib/routing/workspaceRoutes';
interface Version { id:string; versionNumber:number; originalFilename?:string; mimeType:string; status:string; checksumSha256:string; reviews?: DocumentReviewRecord[] }
interface DocumentRecord {id:string; title:string; matterId:string; versions:Version[]; currentVersionId?:string}
interface Asset { id:string; displayName:string; active:boolean; versions:Array<{id:string;version:number}> }
interface Operation {id:string;updatedAt:string;kind:string;status:string;error?:string;outputVersionId?:string;outputDocxVersionId?:string;suggestedMarks?:PlacedAsset[];previewUrl?:string}
function routedDocument() {
  const route = parseWorkspaceLocation(window.location.pathname, window.location.search);
  return route.resourceType === 'document' ? route : undefined;
}

export function DocumentStudio({ matterScope }: { matterScope?: { id: string; internalReference: string } }) {
  const [route, setRoute] = useState(() => matterScope ? undefined : routedDocument());
  const [documents,setDocuments]=useState<DocumentRecord[]>([]),[matters,setMatters]=useState<Array<{id:string;title:string;internalReference:string}>>([]);
  const [assets,setAssets]=useState<Asset[]>([]),[signatures,setSignatures]=useState<Array<{id:string;professionalDisplayName:string;approvalStatus:string;versions:Array<{id:string;version:number;active:boolean}>}>>([]);
  const [user,setUser]=useState<CurrentAuthUser|null>(null),[docId,setDocId]=useState(route?.resourceId ?? ''),[versionId,setVersionId]=useState(route?.documentVersionId ?? ''),[items,setItems]=useState<PlacedAsset[]>([]);
  const [message,setMessage]=useState(''),[busy,setBusy]=useState(false),[tab,setTab]=useState('documents'),[operations,setOperations]=useState<Operation[]>([]);
  const [matterId,setMatterId]=useState(matterScope?.id ?? ''),[title,setTitle]=useState(''),[docType,setDocType]=useState('Letter'),[file,setFile]=useState<File|null>(null);
  const [initialUploadDocumentId, setInitialUploadDocumentId] = useState('');
  const [fileInputKey, setFileInputKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [asset,setAsset]=useState(''),[password,setPassword]=useState(''),[reason,setReason]=useState('Apply firm artwork'),[preview,setPreview]=useState('');
  const [presets,setPresets]=useState<Array<{id:string;name:string;xPoints:number;yPoints:number;widthPoints:number;heightPoints:number;rotation:number;opacity:number}>>([]),[presetName,setPresetName]=useState('');
  const [approvals,setApprovals]=useState<Array<{id:string;reason:string;status:string}>>([]);
  const document=documents.find(d=>d.id===docId),version=document?.versions.find(v=>v.id===versionId);
  const permits=(p:string)=>!!user?.permissions.includes(p);
  const documentParams = { matterId: matterScope?.id, documentId: route?.resourceId };
  async function load() {
    const u=await authApi.me();setUser(u);
    if (!u.permissions.includes('document.view')) {
      setDocuments([]);
      return;
    }
    const signing = u.permissions.includes('document.sign');
    const [d,m,a,s,p]=await Promise.all([
      apiClient.get<DocumentRecord[]>('/documents', { params: documentParams }),
      matterScope ? Promise.resolve([]) : apiClient.get<typeof matters>('/matters'),
      signing ? apiClient.get<Asset[]>('/marks') : Promise.resolve([]),
      signing ? apiClient.get<typeof signatures>('/marks/signature-options') : Promise.resolve([]),
      signing ? apiClient.get<typeof presets>('/marks/placements') : Promise.resolve([]),
    ]);
    setDocuments(d);setMatters(m);setAssets(a);setSignatures(s);setPresets(p);
    if(docId)setOperations(await apiClient.get<Operation[]>('/document-operations',{params:{documentId:docId}}));
  }
  useEffect(() => {
    setLoading(true);
    setError('');
    load().catch(error => setError(error.message)).finally(() => setLoading(false));
  }, [matterScope?.id, route?.resourceId]);
  useEffect(() => {
    if (matterScope) return;
    function applyDetailRoute() {
      const next = routedDocument();
      setRoute(next);
      setDocId(next?.resourceId ?? '');
      setVersionId(next?.documentVersionId ?? '');
      setItems([]);
      setPreview('');
      if (next) setTab('documents');
    }
    window.addEventListener('popstate', applyDetailRoute);
    return () => window.removeEventListener('popstate', applyDetailRoute);
  }, [matterScope?.id]);
  useEffect(()=>{const selected=documents.find(d=>d.id===docId);if(selected&&!versionId)setVersionId(selected.currentVersionId||selected.versions[0]?.id||'');},[documents,docId,versionId]);
  useEffect(()=>{setItems([]);setPreview('');if(docId)apiClient.get<Operation[]>('/document-operations',{params:{documentId:docId}}).then(setOperations).catch(e=>setMessage(e.message));},[docId]);
  useEffect(()=>{if(!docId)return;const timer=window.setInterval(()=>{apiClient.get<Operation[]>('/document-operations',{params:{documentId:docId}}).then(rows=>{setOperations(rows);if(rows.some(r=>r.status==='COMPLETED'))apiClient.get<DocumentRecord[]>('/documents',{params:documentParams}).then(setDocuments).catch(()=>{});}).catch(()=>{});},4000);return()=>clearInterval(timer);},[docId, matterScope?.id, route?.resourceId]);
  useEffect(()=>()=>{if(preview.startsWith('blob:'))URL.revokeObjectURL(preview);},[preview]);
  async function run(fn:()=>Promise<unknown>, refresh = true) {
    setBusy(true); setMessage(''); setError('');
    try {
      await fn();
      if (refresh) await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Request failed.');
    } finally {
      setBusy(false); setPassword('');
    }
  }
  async function uploadVersion(id: string, sourceFile: File) {
    const multipart = new FormData();
    multipart.append('file', sourceFile);
    const saved = await apiClient.post<Version>(`/documents/${encodeURIComponent(id)}/versions`, multipart);
    setVersionId(saved.id);
    setItems([]);
    return saved;
  }
  async function createDocument() {
    const doc = await apiClient.post<Omit<DocumentRecord, 'versions'>>('/documents', {
      matterId, title: title.trim(), documentType: docType.trim(),
      category: 'Correspondence', confidentialityLevel: 'STANDARD',
    });
    setDocId(doc.id);
    setVersionId('');
    setTitle('');
    if (file) {
      setInitialUploadDocumentId(doc.id);
      try {
        await uploadVersion(doc.id, file);
      } catch (e) {
        setDocuments(previous => [{ ...doc, versions: [] }, ...previous.filter(row => row.id !== doc.id)]);
        throw new Error(`Document record created. Its file upload was not confirmed. Refresh and check its versions before retrying. ${e instanceof Error ? e.message : ''}`.trim());
      }
    }
    setInitialUploadDocumentId('');
    setFile(null);
    setFileInputKey(previous => previous + 1);
    setMessage(file ? 'Document and first version saved.' : 'Document record created. Upload a version to attach a file.');
  }
  async function resumeUpload() {
    if (!file || !initialUploadDocumentId) return;
    setDocId(initialUploadDocumentId);
    const rows = await apiClient.get<DocumentRecord[]>('/documents', { params: { matterId } });
    const target = rows.find(row => row.id === initialUploadDocumentId);
    if (!target) throw new Error('The saved document is unavailable. Refresh and check your access before retrying.');
    if (target.versions.length) {
      setVersionId(target.currentVersionId || target.versions[0].id);
      setMessage('A version is already stored. Check its contents before uploading another version.');
    } else {
      await uploadVersion(initialUploadDocumentId, file);
      setMessage('Document version saved.');
    }
    setInitialUploadDocumentId('');
    setFile(null);
    setFileInputKey(previous => previous + 1);
  }
  async function downloadVersion(selected: Version) {
    const file = await apiClient.get<Blob>(`/documents/versions/${encodeURIComponent(selected.id)}/download`, {
      responseType: 'blob',
      cache: 'no-store',
      params: { transfer: 'fetch' },
    });
    const url = URL.createObjectURL(file);
    const link = window.document.createElement('a');
    link.href = url;
    link.download = selected.originalFilename || `document-v${selected.versionNumber}`;
    window.document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
  }
  function payload(){return {documentId:docId,inputVersionId:versionId,idempotencyKey:crypto.randomUUID(),items,reason};}
  async function confirmMarks(){let elevationToken:string|undefined;if(password)elevationToken=(await authApi.elevate(password)).elevationToken;const result=await apiClient.post<Operation>('/document-operations/apply',{...payload(),elevationToken});setMessage(`Application ${result.status.toLowerCase().replaceAll('_',' ')}${result.error?`: ${result.error}`:''}`);if(result.outputVersionId){setVersionId(result.outputVersionId);setItems([]);}}
  async function previewMarks(){const blob=await apiClient.post<Blob>('/document-operations/preview',payload(),{responseType:'blob'});setPreview(URL.createObjectURL(blob));}
  return <div className="p-3 sm:p-6 space-y-5 max-w-7xl mx-auto"><h1 className="text-2xl font-serif font-bold">{matterScope ? 'Matter documents' : 'Documents & firm execution'}</h1><p>{matterScope ? `Private files and version history for ${matterScope.internalReference}.` : 'Stored matter documents, controlled artwork, and versioned templates.'}</p>
    <div className="flex flex-wrap gap-2">{route && <a className="admin-btn-secondary" href="/documents">All documents</a>}{!matterScope && !route && <><button className="admin-btn-secondary" onClick={()=>setTab('documents')}>Documents</button><button className="admin-btn-secondary" onClick={()=>setTab('templates')}>Templates</button></>}<button className="admin-btn-secondary" disabled={loading || busy} onClick={()=>void run(load,false)}>Refresh</button></div>
    <p role="status" className="text-sm">{busy?'Working…':message}</p>
    {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
    {loading ? <p role="status">Loading stored documents…</p> : user && !permits('document.view') ? <p>Your role cannot view these documents.</p> :
    tab==='templates'?<TemplateStudio documentId={docId} canManage={permits('admin.settings_manage')} canGenerate={permits('document.upload')} onMessage={setMessage} />:<>
    <div className="grid lg:grid-cols-[minmax(230px,1fr)_minmax(0,3fr)] gap-5"><aside className="space-y-4"><label className="block">Stored document<select className="admin-input" value={docId} onChange={e=>{const d=documents.find(d=>d.id===e.target.value);setDocId(e.target.value);setVersionId(d?.currentVersionId||d?.versions[0]?.id||'');}}><option value="">Choose document</option>{documents.map(d=><option key={d.id} value={d.id}>{d.title}</option>)}</select></label>
      {docId&&!document&&<p className="rounded-xl border border-slate-700 bg-slate-950/45 p-3 text-sm text-slate-400">This document is unavailable or no longer exists.</p>}{!documents.length&&!error&&<p>No accessible stored documents.</p>}
      {!route && permits('document.upload') && (initialUploadDocumentId ? (
        <section aria-label="Pending initial file" className="admin-card space-y-3">
          <p>The document record exists. Check its version list before uploading the file again.</p>
          <button type="button" className="admin-btn-primary" disabled={busy || !file} onClick={() => void run(resumeUpload)}>Retry file upload</button>
          <button type="button" className="admin-btn-secondary" disabled={busy} onClick={() => {
            setInitialUploadDocumentId(''); setFile(null); setFileInputKey(previous => previous + 1);
          }}>Clear file selection</button>
        </section>
      ) : (
        <form className="admin-card space-y-3" aria-label="New document" onSubmit={e=>{e.preventDefault();void run(createDocument);}}>
          <h2 className="font-semibold">New document</h2>
          {!matterScope && <label>Matter<select className="admin-input" value={matterId} onChange={e=>setMatterId(e.target.value)}><option value="">Choose matter</option>{matters.map(m=><option key={m.id} value={m.id}>{m.internalReference} · {m.title}</option>)}</select></label>}
          <label>Title<input className="admin-input" required minLength={2} maxLength={300} value={title} onChange={e=>setTitle(e.target.value)} /></label>
          <label>Document type<input className="admin-input" required minLength={2} maxLength={180} value={docType} onChange={e=>setDocType(e.target.value)} /></label>
          <label>Initial file (optional)<input key={fileInputKey} className="w-full" type="file" onChange={e=>setFile(e.target.files?.[0]??null)} /></label>
          <button className="admin-btn-primary" disabled={busy||!matterId||title.trim().length<2}>Create document</button>
        </form>
      ))}
    </aside><section aria-label="Selected document" className="space-y-4 min-w-0">{document&&<>
      <h2 className="text-xl font-semibold">{document.title}</h2><label>Version<select className="admin-input" value={versionId} onChange={e=>{setVersionId(e.target.value);setItems([]);setPreview('');}}><option value="">Choose version</option>{document.versions.map(v=><option key={v.id} value={v.id}>v{v.versionNumber} · {v.originalFilename || v.mimeType} · {v.status}</option>)}</select></label>
      {versionId && !version && <p role="alert">The requested version is unavailable. Select one of the stored versions to continue.</p>}
      {version&&<><button type="button" className="admin-btn-secondary" disabled={busy} onClick={() => void run(() => downloadVersion(version), false)}>Download selected version</button><p className="text-xs break-all">SHA-256: {version.checksumSha256}</p></>}
      {permits('document.upload')&&<label className="block">Upload a new version<input type="file" className="block max-w-full" disabled={busy || docId === initialUploadDocumentId} onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)void run(async()=>{await uploadVersion(docId,f);setMessage('Document version saved.');});}} /></label>}
      {version && user && <DocumentVersionReview key={version.id} documentId={document.id} version={version} user={user}
        disabled={busy} onSave={(save, success) => run(async () => { await save(); setMessage(success); })} />}
      {version?.mimeType==='application/pdf'&&<>
        {permits('document.sign')&&<div className="admin-card space-y-3"><label>Artwork / signature<select className="admin-input" value={asset} onChange={e=>setAsset(e.target.value)}><option value="">Choose an asset version</option>{assets.filter(a=>a.active).flatMap(a=>a.versions.map(v=><option key={v.id} value={`mark:${v.id}`}>{a.displayName} · v{v.version}</option>))}{signatures.filter(s=>s.approvalStatus==='APPROVED').flatMap(s=>s.versions.filter(v=>v.active).map(v=><option key={v.id} value={`signature:${v.id}`}>{s.professionalDisplayName} · signature v{v.version}</option>))}</select></label><button className="admin-btn-secondary" disabled={!asset} onClick={()=>{const[kind,versionId]=asset.split(':');setItems([...items,{kind:kind as 'mark'|'signature',versionId,placement:{page:1,x:40,y:40,width:100,height:60,rotation:0,opacity:1}}]);}}>Add placement</button>
        <label>Saved placement preset<select className="admin-input" defaultValue="" onChange={e=>{const p=presets.find(p=>p.id===e.target.value);if(p&&items.length)setItems(items.map((a,i)=>i===items.length-1?{...a,placement:{...a.placement,x:p.xPoints,y:p.yPoints,width:p.widthPoints,height:p.heightPoints,rotation:p.rotation,opacity:p.opacity}}:a));}}><option value="">Select for last placement</option>{presets.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        {permits('admin.settings_manage')&&<div><input aria-label="Placement preset name" className="admin-input" value={presetName} onChange={e=>setPresetName(e.target.value)} placeholder="Preset name" /><button className="admin-btn-secondary" disabled={!items.length||presetName.length<2||busy} onClick={()=>run(()=>{const p=items[items.length-1].placement;return apiClient.post('/marks/placements',{name:presetName,pageSelection:'EXPLICIT',constraints:{pages:[p.page]},xPoints:p.x,yPoints:p.y,widthPoints:p.width,heightPoints:p.height,rotation:p.rotation,opacity:p.opacity});})}>Save last placement as preset</button></div>}
        </div>}
        <PdfPlacementEditor url={apiUrl(`/documents/versions/${versionId}/download`)} items={items} onChange={setItems} />
        {items.length>0&&<section className="admin-card space-y-3"><label>Reason<input className="admin-input" value={reason} onChange={e=>setReason(e.target.value)} /></label><label>Confirm password for stamps/signatures<input className="admin-input" type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} /></label><div className="flex gap-2 flex-wrap"><button className="admin-btn-secondary" disabled={busy} onClick={()=>run(previewMarks)}>Preview rendered PDF</button><button className="admin-btn-primary" disabled={busy||reason.trim().length<2} onClick={()=>run(confirmMarks)}>Apply to new draft</button></div></section>}
        {preview&&<><a href={preview} target="_blank" rel="noreferrer" className="admin-btn-secondary inline-flex">Open rendered preview</a><iframe title="Rendered PDF preview" className="w-full h-96" src={preview} /></>}
      </>}
      <section className="admin-card space-y-2"><h3 className="font-semibold">Generation & application history</h3>{!operations.length&&<p>No operations yet.</p>}{operations.map(o=><div key={o.id} className="border-b border-slate-500/20 py-2"><p>{o.kind} · {o.status}</p>{o.error&&<p role="alert">{o.error}</p>}{o.previewUrl&&<a href={o.previewUrl} target="_blank" rel="noreferrer">Open template preview</a>}{o.outputVersionId&&<button className="admin-btn-secondary" onClick={()=>{setVersionId(o.outputVersionId!);setItems(o.suggestedMarks??[]);}}>Open output{o.suggestedMarks?.length?' and review template marks':''}</button>}{(o.status==='FAILED'||(['PROCESSING','QUEUED'].includes(o.status)&&Date.now()-new Date(o.updatedAt).getTime()>300000))&&<button className="admin-btn-secondary" disabled={busy} onClick={()=>run(async()=>{const elevationToken=password?(await authApi.elevate(password)).elevationToken:undefined;return apiClient.post(o.kind==='GENERATE'?`/document-templates/generations/${o.id}/retry`:`/document-operations/${o.id}/retry`,{elevationToken});})}>Retry</button>}</div>)}</section>
      {permits('approval.decide')&&<section className="admin-card"><button className="admin-btn-secondary" onClick={()=>run(async()=>setApprovals(await apiClient.get<typeof approvals>('/approvals')))}>Load pending approvals</button>{approvals.map(a=><div key={a.id}><p>{a.reason}</p><button className="admin-btn-secondary" onClick={()=>run(()=>apiClient.post(`/approvals/${a.id}/decision`,{decision:'APPROVED'}))}>Approve</button><button className="admin-btn-secondary" onClick={()=>run(()=>apiClient.post(`/approvals/${a.id}/decision`,{decision:'REJECTED'}))}>Reject</button></div>)}</section>}
    </>}</section></div></>}
  </div>;
}
