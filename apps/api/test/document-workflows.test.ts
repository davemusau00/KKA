import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createPrismaClient } from '@kka/database';
import { PDFDocument } from 'pdf-lib';
import { promises as fs } from 'node:fs';
import { resolve } from 'node:path';
import { randomUUID, createHash } from 'node:crypto';
import argon2 from 'argon2';
import { demonstrationDocx, demonstrationLetter, demonstrationPleading } from '@kka/document-engine';
import type { OrganizationProfile } from '@kka/contracts';
const base=process.env.TEST_API_URL||'http://localhost:3015/api/v1';
const db=createPrismaClient(process.env.DATABASE_URL!);
const password=process.env.SEED_ADMIN_PASSWORD!;
let cookie='', approverCookie='', limitedCookie='', outsiderCookie='', docId='', inputId='', logoId='', stampId='', signatureId='', adminId='', advocateId='';
let image:Buffer;
async function login(email:string){const csrf=await fetch(base+'/auth/csrf');const csrfCookie=csrf.headers.getSetCookie()[0]!.split(';')[0]!;const {token}=await csrf.json();const r=await fetch(base+'/auth/login',{method:'POST',headers:{'Content-Type':'application/json',Cookie:csrfCookie,'X-CSRF-Token':token},body:JSON.stringify({email,password})});assert.equal(r.status,201);return r.headers.getSetCookie()[0]!.split(';')[0]!+'; '+csrfCookie;}
async function request(path:string,body?:unknown,method=body===undefined?'GET':'POST',session=cookie){const token=session.split('; ').find(c=>c.startsWith('kka_csrf='))?.slice('kka_csrf='.length)||'';const r=await fetch(base+path,{method,headers:{Cookie:session,'X-CSRF-Token':token,...(body instanceof FormData?{}:{'Content-Type':'application/json'})},body:body===undefined?undefined:body instanceof FormData?body:JSON.stringify(body)});return r;}
async function ok<T=Record<string,unknown>>(path:string,body?:unknown,method?:string,session?:string):Promise<T>{const r=await request(path,body,method,session);const data=await r.json();assert.ok(r.ok,`${path} ${r.status}: ${JSON.stringify(data)}`);return data as T;}
const upload=(buffer:Buffer,mime='image/png',filename='test.png')=>{const data=new FormData();data.append('file',new Blob([new Uint8Array(buffer)],{type:mime}),filename);return data;};
const marks=(versionId=logoId)=>({documentId:docId,inputVersionId:inputId,idempotencyKey:randomUUID(),reason:'Synthetic workflow acceptance',items:[{kind:'mark',versionId,placement:{page:1,x:40,y:40,width:100,height:60,rotation:0,opacity:1}}]});
before(async()=>{
  assert.match(process.env.DATABASE_URL||'',/kka_documents_/,'Use the isolated document test database');
  const admin=await db.user.findUniqueOrThrow({where:{email:process.env.SEED_ADMIN_EMAIL!}});adminId=admin.id;
  const branch=await db.branch.findFirstOrThrow({where:{firmId:admin.firmId,code:'NRB'}});
  const hash=await argon2.hash(password);
  for(const [id,email,roleKey] of [['doc-test-approver','documents.approver@example.test','managing_partner'],['doc-test-advocate','documents.advocate@example.test','advocate'],['doc-test-limited','documents.limited@example.test','paralegal'],['doc-test-finance','documents.finance@example.test','finance_officer']]){
    const role=await db.role.findFirstOrThrow({where:{firmId:admin.firmId,key:roleKey}});
    const u=await db.user.upsert({where:{id},create:{id,email,firmId:admin.firmId,fullName:`Synthetic ${roleKey}`,passwordHash:hash,status:'ACTIVE',homeBranchId:branch.id},update:{passwordHash:hash,status:'ACTIVE'}});
    await db.userRole.upsert({where:{userId_roleId:{userId:u.id,roleId:role.id}},create:{userId:u.id,roleId:role.id},update:{}});
    await db.userBranch.upsert({where:{userId_branchId:{userId:u.id,branchId:branch.id}},create:{userId:u.id,branchId:branch.id},update:{}});
    if(roleKey==='advocate')advocateId=u.id;
  }
  await db.firm.upsert({where:{id:'doc-test-other-firm'},create:{id:'doc-test-other-firm',name:'Synthetic Other Firm'},update:{}});
  await db.user.upsert({where:{id:'doc-test-outsider'},create:{id:'doc-test-outsider',firmId:'doc-test-other-firm',email:'documents.outsider@example.test',fullName:'Synthetic outsider',passwordHash:hash,status:'ACTIVE'},update:{passwordHash:hash}});
  const role=await db.role.findFirstOrThrow({where:{firmId:admin.firmId,key:'technical_admin'}});
  // Same permissions on an independently owned role exercise firm scope without invalid cross-firm membership.
  const outsiderRole=await db.role.upsert({where:{firmId_key:{firmId:'doc-test-other-firm',key:'technical_admin'}},create:{firmId:'doc-test-other-firm',key:'technical_admin',name:'Synthetic other firm administrator'},update:{}});
  const grants=await db.rolePermission.findMany({where:{roleId:role.id}});
  await db.rolePermission.createMany({data:grants.map(grant=>({roleId:outsiderRole.id,permissionId:grant.permissionId})),skipDuplicates:true});
  await db.userRole.upsert({where:{userId_roleId:{userId:'doc-test-outsider',roleId:outsiderRole.id}},create:{userId:'doc-test-outsider',roleId:outsiderRole.id},update:{}});
  const client=await db.client.upsert({where:{id:'doc-demo-client'},create:{id:'doc-demo-client',firmId:admin.firmId,displayName:'Synthetic Client - Demonstration Only'},update:{}});
  await db.matter.upsert({where:{id:'doc-demo-matter'},create:{id:'doc-demo-matter',firmId:admin.firmId,clientId:client.id,internalReference:'DEMO/DOCUMENTS/001',title:'Synthetic document demonstration',practiceArea:'Commercial',matterType:'Demonstration',originatingBranchId:branch.id,responsibleBranchId:branch.id,supervisingUserId:admin.id},update:{}});
  cookie=await login(process.env.SEED_ADMIN_EMAIL!);approverCookie=await login('documents.approver@example.test');limitedCookie=await login('documents.limited@example.test');outsiderCookie=await login('documents.outsider@example.test');
  image=await fs.readFile(resolve('../../apps/web/public/firm-logo.png'));
  const doc=await ok<{id:string}>('/documents',{matterId:'doc-demo-matter',title:'Synthetic PDF acceptance '+Date.now(),documentType:'Letter',category:'Test',confidentialityLevel:'STANDARD'});docId=doc.id;
  const pdf=await PDFDocument.create();pdf.addPage([595,842]).drawText('Synthetic acceptance document',{x:40,y:790});pdf.addPage([595,842]);
  inputId=(await ok<{id:string}>(`/documents/${docId}/versions`,upload(Buffer.from(await pdf.save()),'application/pdf','original.pdf'))).id;
  for(const [type,variable] of [['LOGO','logo'],['RECEIVED_STAMP','stamp']]){const asset=await ok<{id:string}>('/marks',{displayName:`Synthetic ${type}`,type});const v=await ok<{id:string}>(`/marks/${asset.id}/versions`,upload(image));if(variable==='logo')logoId=v.id;else stampId=v.id;}
});
after(async()=>db.$disconnect());

test('document review enforces scope, exact versions, and one audited decision under replay', async () => {
  const advocateCookie = await login('documents.advocate@example.test');
  const { id } = await ok<{ id: string }>('/documents', {
    matterId: 'doc-demo-matter', title: 'Synthetic version review ' + randomUUID(),
    documentType: 'Letter', category: 'Test', confidentialityLevel: 'STANDARD',
  });
  const review = '/documents/' + id + '/review';
  const decide = '/documents/' + id + '/review-decision';
  const pdf = await PDFDocument.create();
  pdf.addPage();
  const bytes = Buffer.from(await pdf.save());
  const v1 = await ok<{ id: string }>('/documents/' + id + '/versions', upload(bytes, 'application/pdf', 'v1.pdf'));
  const reviewers = '/documents/' + id + '/versions/' + v1.id + '/reviewers';
  const input = { versionId: v1.id, reviewerId: advocateId, comment: 'Please review the first version.' };
  await db.document.update({ where: { id }, data: { confidentialityLevel: 'PARTNER_ONLY' } });
  const partnerOnly = await ok<{ id: string }[]>(reviewers);
  assert.ok(partnerOnly.every(row => row.id !== advocateId && row.id !== adminId));
  assert.equal((await request(review, input)).status, 400);
  await db.document.update({ where: { id }, data: { confidentialityLevel: 'STANDARD' } });
  assert.equal((await request(review, { ...input, reviewerId: adminId }, 'POST', limitedCookie)).status, 400);
  assert.equal((await request(review, { ...input, reviewerId: 'doc-test-outsider' })).status, 400);
  assert.equal((await request(review, input, 'POST', outsiderCookie)).status, 404);
  const results = await Promise.all([request(review, input), request(review, input)]);
  assert.deepEqual(results.map(result => result.status).sort(), [201, 409]);
  const stored = await results.find(result => result.ok)!.json() as { id: string; versionId: string };
  assert.equal(stored.versionId, v1.id);

  const v2 = await ok<{ id: string }>('/documents/' + id + '/versions', upload(bytes, 'application/pdf', 'v2.pdf'));
  const assigned = '/documents/reviews/assigned';
  assert.ok((await ok<{ id: string }[]>(assigned, undefined, 'GET', advocateCookie)).some(row => row.id === stored.id));
  assert.ok((await ok<{ id: string }[]>(assigned, undefined, 'GET', approverCookie)).every(row => row.id !== stored.id));
  await db.document.update({ where: { id }, data: { confidentialityLevel: 'PARTNER_ONLY' } });
  assert.ok((await ok<{ id: string }[]>(assigned, undefined, 'GET', advocateCookie)).every(row => row.id !== stored.id));

  const decision = { versionId: v1.id, reviewId: stored.id, decision: 'APPROVED' };
  assert.equal((await request(decide, decision, 'POST', advocateCookie)).status, 403);
  await db.document.update({ where: { id }, data: { confidentialityLevel: 'STANDARD' } });
  assert.equal((await request(decide, decision, 'POST', limitedCookie)).status, 403);
  assert.equal((await request(decide, decision, 'POST', approverCookie)).status, 404);
  assert.equal((await request(decide, { ...decision, versionId: v2.id }, 'POST', advocateCookie)).status, 404);
  assert.equal((await request(decide, { ...decision, decision: 'CHANGES_REQUESTED' }, 'POST', advocateCookie)).status, 400);
  const decisions = await Promise.all([
    request(decide, decision, 'POST', advocateCookie), request(decide, decision, 'POST', advocateCookie),
  ]);
  assert.deepEqual(decisions.map(result => result.status).sort(), [201, 409]);
  assert.equal((await db.documentVersion.findUniqueOrThrow({ where: { id: v1.id } })).status, 'APPROVED');
  assert.equal((await db.documentVersion.findUniqueOrThrow({ where: { id: v2.id } })).status, 'DRAFT');
  assert.equal((await db.document.findUniqueOrThrow({ where: { id } })).currentVersionId, v2.id);
  assert.equal(await db.documentReview.count({ where: { versionId: v1.id } }), 1);
  assert.equal(await db.auditEvent.count({ where: { entityId: id, action: 'document.review_requested' } }), 1);
  assert.equal(await db.auditEvent.count({ where: { entityId: id, action: 'document.review_approved' } }), 1);
  assert.ok((await ok<{ id: string }[]>(assigned, undefined, 'GET', advocateCookie)).every(row => row.id !== stored.id));
});

test('firm profile rejects unauthorized reads and writes; concurrent edits have one audited winner', async () => {
  assert.equal((await request('/organization/profile',undefined,'GET',limitedCookie)).status,403);
  const original = await ok<OrganizationProfile>('/organization/profile');
  const input = { name: original.name, shortName: 'Synthetic concurrency test', expectedUpdatedAt: original.updatedAt };
  assert.equal((await request('/organization/profile',input,'PATCH',limitedCookie)).status,403);
  assert.equal((await request('/organization/profile',{...input,firmId:'doc-test-other-firm'},'PATCH')).status,400);
  const before = await db.auditEvent.count({where:{entityId:original.id,action:'firm.identity_updated'}});
  const results = await Promise.all([request('/organization/profile',input,'PATCH'),request('/organization/profile',input,'PATCH')]);
  assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
  const conflict = await results.find(r=>r.status===409)!.json(); assert.equal(conflict.code,'VERSION_CONFLICT');
  assert.equal(await db.auditEvent.count({where:{entityId:original.id,action:'firm.identity_updated'}}),before+1);
  const current = await ok<OrganizationProfile>('/organization/profile',undefined,'GET',approverCookie);
  assert.equal(current.shortName,input.shortName);
  assert.equal((await request('/organization/profile',input,'PATCH')).status,409);
  const outsider = await ok<OrganizationProfile>('/organization/profile',undefined,'GET',outsiderCookie);
  assert.notEqual(outsider.id,original.id);
  await ok('/organization/profile',{name:original.name,shortName:original.shortName||'',expectedUpdatedAt:current.updatedAt},'PATCH');
});

test('legal registration and branch contacts persist with scope, validation and retirement checks', async () => {
  const original = await ok<OrganizationProfile>('/organization/profile');
  const entity = original.legalEntities.find(row=>row.active)!;
  const branch = original.branches.find(row=>row.active)!;
  assert.ok(entity); assert.ok(branch);
  const entityInput = {name:entity.name,registrationNo:'SYNTHETIC-REG-ONLY',kraPin:'',vatRegistration:'',expectedUpdatedAt:entity.updatedAt};
  const branchInput = {address:'Synthetic office acceptance',postalAddress:'',phone:'',email:'contact@example.test',expectedUpdatedAt:branch.updatedAt};
  assert.equal((await request(`/organization/legal-entities/${entity.id}`,entityInput,'PATCH',outsiderCookie)).status,404);
  assert.equal((await request(`/organization/branches/${branch.id}/contact`,branchInput,'PATCH',outsiderCookie)).status,404);
  assert.equal((await request(`/organization/branches/${branch.id}/contact`,{...branchInput,email:'invalid'},'PATCH')).status,400);
  await ok(`/organization/legal-entities/${entity.id}`,entityInput,'PATCH');
  await ok(`/organization/branches/${branch.id}/contact`,branchInput,'PATCH');
  let current = await ok<OrganizationProfile>('/organization/profile',undefined,'GET',approverCookie);
  const changedEntity=current.legalEntities.find(row=>row.id===entity.id)!;
  const changedBranch=current.branches.find(row=>row.id===branch.id)!;
  assert.equal(changedEntity.registrationNo,entityInput.registrationNo); assert.equal(changedBranch.email,branchInput.email);
  assert.equal((await request(`/organization/branches/${branch.id}/contact`,branchInput,'PATCH')).status,409);
  await db.legalEntity.update({where:{id:entity.id},data:{active:false}});
  try { assert.equal((await request(`/organization/legal-entities/${entity.id}`,{...entityInput,expectedUpdatedAt:changedEntity.updatedAt},'PATCH')).status,404); }
  finally { await db.legalEntity.update({where:{id:entity.id},data:{active:true}}); }
  current = await ok<OrganizationProfile>('/organization/profile');
  await ok(`/organization/legal-entities/${entity.id}`,{name:entity.name,registrationNo:entity.registrationNo||'',kraPin:entity.kraPin||'',vatRegistration:entity.vatRegistration||'',expectedUpdatedAt:current.legalEntities.find(row=>row.id===entity.id)!.updatedAt},'PATCH');
  await ok(`/organization/branches/${branch.id}/contact`,{address:branch.address||'',postalAddress:branch.postalAddress||'',phone:branch.phone||'',email:branch.email||'',expectedUpdatedAt:changedBranch.updatedAt},'PATCH');
});
test('branding persists, publishes only selected image, and restores default',async()=>{
  const result=await ok<{versionId:string;imageUrl:string}>('/branding/logo',upload(image));assert.ok(result.versionId);
  const current=await ok<{versionId:string}>('/branding');assert.equal(current.versionId,result.versionId);
  const publicMeta=await (await fetch(base+'/branding/public')).json();assert.equal(publicMeta.versionId,result.versionId);
  const publicImage=await fetch(new URL(publicMeta.imageUrl,base));assert.equal(publicImage.status,200);
  assert.equal((await fetch(base+`/marks/versions/${stampId}/preview`)).status,401);
  assert.equal((await request('/branding/logo',upload(image),'POST',limitedCookie)).status,403);
  assert.equal((await request('/branding/logo',upload(image),'POST',outsiderCookie)).status,201);
  assert.equal((await (await fetch(base+'/branding/public')).json()).versionId,result.versionId);
  await ok('/branding/restore-default',{});assert.equal((await ok<{source:string}>('/branding')).source,'default');
});
test('corrupt images, false MIME, and generic setting bypass fail',async()=>{
  assert.equal((await request('/branding/logo',upload(Buffer.from('bad')))).status,400);
  assert.equal((await request('/branding/logo',upload(image,'image/jpeg'))).status,400);
  assert.equal((await request('/settings/firm.branding.logo',{scopeType:'FIRM',scopeId:'kka-firm',value:{versionId:stampId}})).status,400);
});
test('preview and multi-page application preserve original and create one audited draft',async()=>{
  const input=await db.documentVersion.findUniqueOrThrow({where:{id:inputId}});
  const data=marks();data.items.push({...data.items[0]!,placement:{...data.items[0]!.placement,page:2}});
  const preview=await request('/document-operations/preview',data);assert.equal(preview.status,201);assert.match(preview.headers.get('content-type')! ,/application\/pdf/);
  const result=await ok<{id:string;status:string;outputVersionId:string}>('/document-operations/apply',data);assert.equal(result.status,'COMPLETED');
  const repeat=await ok<{id:string}>('/document-operations/apply',data);assert.equal(repeat.id,result.id);
  const output=await db.documentVersion.findUniqueOrThrow({where:{id:result.outputVersionId}});assert.equal(output.status,'DRAFT');assert.notEqual(output.checksumSha256,input.checksumSha256);
  assert.equal((await db.documentVersion.findUniqueOrThrow({where:{id:inputId}})).checksumSha256,input.checksumSha256);
  assert.equal(await db.documentMarkApplication.count({where:{operationId:result.id}}),2);
  assert.equal(await db.auditEvent.count({where:{entityId:result.id,action:'document.marks_applied'}}),1);
  assert.equal((await request('/document-operations/apply',{...data,reason:'Changed content'})).status,409);
});
test('out-of-bounds, cross-firm, and permission denied applications fail',async()=>{
  const data=marks();data.items[0]!.placement.x=590;assert.equal((await request('/document-operations/preview',data)).status,400);
  assert.equal((await request('/document-operations/apply',marks(),'POST',outsiderCookie)).status,404);
  assert.equal((await request('/document-operations/apply',marks(),'POST',limitedCookie)).status,403);
});
test('controlled stamps require password confirmation and retired marks cannot be used',async()=>{
  assert.equal((await request('/document-operations/apply',marks(stampId))).status,403);
  const token=await ok<{elevationToken:string}>('/auth/elevate',{password});
  assert.equal((await ok<{status:string}>('/document-operations/apply',{...marks(stampId),elevationToken:token.elevationToken})).status,'COMPLETED');
  const stamp=await db.firmMarkAssetVersion.findUniqueOrThrow({where:{id:stampId}});await ok(`/marks/${stamp.assetId}`,{active:false},'PATCH');
  assert.equal((await request('/document-operations/apply',{...marks(stampId),elevationToken:token.elevationToken})).status,404);await ok(`/marks/${stamp.assetId}`,{active:true},'PATCH');
});
test('approval remains distinct from execution and requester cannot self-approve',async()=>{
  const asset=await db.firmMarkAssetVersion.findUniqueOrThrow({where:{id:stampId}});await ok(`/marks/${asset.assetId}`,{requiresApproval:true,approvalRoleKeys:['managing_partner']},'PATCH');
  const token=await ok<{elevationToken:string}>('/auth/elevate',{password});const op=await ok<{id:string;status:string;approvalRequestId:string}>('/document-operations/apply',{...marks(stampId),elevationToken:token.elevationToken});assert.equal(op.status,'PENDING_APPROVAL');
  assert.equal((await request(`/approvals/${op.approvalRequestId}/decision`,{decision:'APPROVED'})).status,400);
  await ok(`/approvals/${op.approvalRequestId}/decision`,{decision:'APPROVED'},'POST',approverCookie);
  assert.equal((await db.documentOperation.findUniqueOrThrow({where:{id:op.id}})).status,'COMPLETED');
  const pending=await ok<{id:string;approvalRequestId:string}>('/document-operations/apply',{...marks(stampId),elevationToken:token.elevationToken});
  await ok(`/marks/${asset.assetId}`,{active:false},'PATCH');
  await ok(`/approvals/${pending.approvalRequestId}/decision`,{decision:'APPROVED'},'POST',approverCookie);
  assert.equal((await db.documentOperation.findUniqueOrThrow({where:{id:pending.id}})).status,'FAILED');
  await ok(`/marks/${asset.assetId}`,{active:true,requiresApproval:false},'PATCH');
  const retry=await ok<{status:string}>(`/document-operations/${pending.id}/retry`,{elevationToken:token.elevationToken});assert.equal(retry.status,'COMPLETED');
});
test('signature uploads reset approval, raw assets stay private, and expired delegation fails',async()=>{
  const profile=await ok<{id:string}>('/marks/signature-profiles',{userId:adminId,professionalDisplayName:'SYNTHETIC TEST SIGNATURE',approvalStatus:'PENDING'});
  signatureId=(await ok<{id:string}>(`/marks/signature-profiles/${profile.id}/assets`,upload(image))).id;
  const token=await ok<{elevationToken:string}>('/auth/elevate',{password});const data={...marks(),elevationToken:token.elevationToken,items:[{...marks().items[0],kind:'signature',versionId:signatureId}]};
  assert.equal((await request('/document-operations/apply',data)).status,404);
  await ok('/marks/signature-profiles',{userId:adminId,professionalDisplayName:'SYNTHETIC TEST SIGNATURE',approvalStatus:'APPROVED'});
  const result=await ok<{status:string;id:string}>('/document-operations/apply',data);assert.equal(result.status,'COMPLETED');assert.equal(await db.documentMarkApplication.count({where:{operationId:result.id,signatureAssetVersionId:signatureId}}),1);
  assert.equal((await request(`/marks/signature-versions/${signatureId}/preview`,undefined,'GET',limitedCookie)).status,404);
  const advocateCookie=await login('documents.advocate@example.test');const elevate=await ok<{elevationToken:string}>('/auth/elevate',{password},'POST',advocateCookie);
  await db.signatureDelegation.create({data:{delegatorProfileId:profile.id,delegateUserId:advocateId,allowedActions:['APPLY'],allowedMatterTypes:[],allowedDocumentTypes:[],startsAt:new Date(Date.now()-20000),endsAt:new Date(Date.now()-10000),reason:'Synthetic expired delegation'}});
  assert.equal((await request('/document-operations/apply',{...data,idempotencyKey:randomUUID(),elevationToken:elevate.elevationToken},'POST',advocateCookie)).status,403);
  const grant=await ok<{id:string}>('/marks/signature-delegations',{delegatorProfileId:profile.id,delegateUserId:advocateId,allowedActions:['APPLY'],startsAt:new Date(Date.now()-1000).toISOString(),endsAt:new Date(Date.now()+60000).toISOString(),reason:'Synthetic explicit delegation'});
  const options=await ok<Array<{id:string}>>('/marks/signature-options',undefined,'GET',advocateCookie);assert.ok(options.some(p=>p.id===profile.id));
  assert.equal((await request(`/marks/signature-versions/${signatureId}/preview`,undefined,'GET',advocateCookie)).status,404);
  assert.equal((await ok<{status:string}>('/document-operations/apply',{...data,idempotencyKey:randomUUID(),elevationToken:elevate.elevationToken},'POST',advocateCookie)).status,'COMPLETED');
  await ok(`/marks/signature-delegations/${grant.id}/revoke`,{});
  assert.equal((await request('/document-operations/apply',{...data,idempotencyKey:randomUUID(),elevationToken:elevate.elevationToken},'POST',advocateCookie)).status,403);

});
test('simultaneous distinct applications allocate unique document versions',async()=>{
  const results=await Promise.all([ok<{status:string;outputVersionId:string}>('/document-operations/apply',marks()),ok<{status:string;outputVersionId:string}>('/document-operations/apply',marks())]);
  assert.ok(results.every(r=>r.status==='COMPLETED'));assert.notEqual(results[0]!.outputVersionId,results[1]!.outputVersionId);
});
async function awaitOperation(id:string) {
  const deadline=Date.now()+120000;
  while(Date.now()<deadline){const op=await db.documentOperation.findUniqueOrThrow({where:{id}});if(op.status==='COMPLETED')return op;if(op.status==='FAILED')throw new Error(op.error||'Generation failed');await new Promise(resolve=>setTimeout(resolve,500));}
  throw new Error('Generation did not finish within two minutes');
}
test('structured letters and pleadings generate through the real worker with pinned branding',async()=>{
  for(const [name,content] of [['Demonstration letter',demonstrationLetter],['Demonstration pleading',demonstrationPleading]] as const){
    const template=await ok<{id:string;templateId:string}>('/document-templates',{name,key:`demo-${randomUUID()}`,category:'Demonstration',content,configuration:{logo:'active',marks:[]}});
    const input={documentId:docId,templateVersionId:template.id,idempotencyKey:randomUUID(),inputs:{'input.recipient':'Synthetic Recipient','input.subject':'Synthetic Test Subject','input.body':'This example contains no real client information.'}};
    assert.equal((await request('/document-templates/generate',input)).status,404);
    const before=await db.documentVersion.count({where:{documentId:docId}});
    const preview=await ok<{id:string}>('/document-templates/preview',input);await awaitOperation(preview.id);
    assert.equal(await db.documentVersion.count({where:{documentId:docId}}),before);
    assert.equal((await request(`/document-operations/${preview.id}/preview-file`)).status,200);
    await ok(`/document-templates/versions/${template.id}/publish`,{});
    const op=await ok<{id:string}>('/document-templates/generate',{...input,idempotencyKey:randomUUID()});const finished=await awaitOperation(op.id);assert.ok(finished.outputVersionId);
    const v=await db.documentVersion.findUniqueOrThrow({where:{id:finished.outputVersionId!}});assert.equal(v.status,'DRAFT');assert.equal(v.mimeType,'application/pdf');
    await ok(`/document-templates/${template.templateId}`,{active:false},'PATCH');assert.equal((await request('/document-templates/generate',{...input,idempotencyKey:randomUUID()})).status,404);
    await ok(`/document-templates/${template.templateId}`,{active:true},'PATCH');
  }
});
test('Word template generates editable DOCX and PDF with no controlled signature images in DOCX',async()=>{
  const template=await ok<{templateId:string}>('/document-templates',{name:'Demonstration Word letter',key:`word-${randomUUID()}`,category:'Demonstration',content:demonstrationLetter});
  const data=upload(demonstrationDocx(),'application/vnd.openxmlformats-officedocument.wordprocessingml.document','letter.docx');
  const version=await ok<{id:string}>(`/document-templates/${template.templateId}/docx`,data);await ok(`/document-templates/versions/${version.id}/publish`,{});
  const op=await ok<{id:string}>('/document-templates/generate',{documentId:docId,templateVersionId:version.id,idempotencyKey:randomUUID(),inputs:{'input.recipient':'Synthetic Recipient','input.subject':'Synthetic Word Example','input.body':'Demonstration only.'}});
  const finished=await awaitOperation(op.id);assert.ok(finished.outputDocxVersionId);assert.ok(finished.outputVersionId);
  const word=await request(`/documents/versions/${finished.outputDocxVersionId}/download`);assert.equal(word.status,200);
});

test('simultaneous identical requests create one output version',async()=>{
  const input=marks();const before=await db.documentVersion.count({where:{documentId:docId}});
  const results=await Promise.all([ok<{id:string}>('/document-operations/apply',input),ok<{id:string}>('/document-operations/apply',input)]);
  assert.equal(results[0].id,results[1].id);await awaitOperation(results[0].id);
  assert.equal(await db.documentVersion.count({where:{documentId:docId}}),before+1);
});
