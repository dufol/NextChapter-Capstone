	(async()=>{
		let authModule,applicationFilterOptions,applicationStatuses,getApplicationFilterResult;
		try{
			const [loadedAuthModule, applicationFilterModule]=await Promise.all([
				import('./auth.js'),
				import('./application-filters.mjs'),
			]);
			authModule=loadedAuthModule;
			applicationFilterOptions=applicationFilterModule.applicationFilterOptions;
			applicationStatuses=applicationFilterModule.applicationStatuses;
			getApplicationFilterResult=applicationFilterModule.getApplicationFilterResult;
		}catch(error){
			console.error('Unable to load the authentication module.',error);
			document.getElementById('authScreen').innerHTML='<section class="auth-card" role="alert"><h1 class="auth-heading">Sign-in is temporarily unavailable.</h1><p class="auth-copy">Check your connection and reload the page to try again.</p></section>';
			return;
		}
		const {authenticatedApiRequest,listenForAuthState,logoutAccount,mountAuthScreen,showAuthError,showLoginScreen}=authModule;
			let currentUser=null;
			const starterPosts=[
				{id:'p1',name:'Maya Chen',initials:'MC',university:'UCLA',major:'Computer Science',category:'Career',time:'2 hours ago',text:'I got the internship! After 37 applications, a lot of learning, and one very kind professor who looked over my resume, I’ll be joining a small accessibility team this summer. If you’re still applying: keep going, and ask for feedback whenever you can. The rejection emails don’t get to tell your whole story.',likes:28,comments:[{name:'NextChapter member',text:'Huge congratulations, Maya! What an exciting opportunity.'},{name:'Amir Patel',text:'Needed this reminder today. Congrats!'}],liked:false,saved:false},
				{id:'p2',name:'Amir Patel',initials:'AP',university:'University of Michigan',major:'Public Health',category:'College Life',time:'5 hours ago',text:'A little reminder from someone working 20 hours a week while taking 16 credits: a slower semester is still a semester of progress. I dropped one club, started meal prepping on Sundays, and finally gave myself permission to rest. My grades—and my brain—are better for it.',likes:42,comments:[{name:'Sofia Reyes',text:'The permission to rest part. Thank you for saying this.'}],liked:false,saved:false},
				{id:'p3',name:'Sofia Reyes',initials:'SR',university:'Howard University',major:'Journalism',category:'Academic',time:'Yesterday',text:'My first big reporting assignment came back covered in edits. At first I felt embarrassed; then my editor sat with me and explained every note. Turns out feedback isn’t a verdict on your potential—it’s a map for your next draft. Sharing in case someone else needed to hear it.',likes:36,comments:[],liked:false,saved:false},
				{id:'p4',name:'Ethan Brooks',initials:'EB',university:'Georgia Tech',major:'Mechanical Engineering',category:'Achievement',time:'Yesterday',text:'Our capstone team’s low-cost water sensor made it to the final showcase today. Two semesters of late nights, prototypes that absolutely did not work, and a lot of teamwork led here. Proud of what we built—and even prouder of the people I built it with.',likes:61,comments:[{name:'Maya Chen',text:'This is so cool, congrats to the whole team!'}],liked:false,saved:false},
				{id:'p5',name:'Nia Williams',initials:'NW',university:'Spelman College',major:'Psychology',category:'Advice',time:'2 days ago',text:'First-gen students: you do not have to know every hidden rule on day one. Ask the question, go to office hours, find your people, and let someone celebrate your wins with you. You belong in every room you worked to enter.',likes:94,comments:[],liked:false,saved:false},
				{id:'p6',name:'Leo Martinez',initials:'LM',university:'UC Berkeley',major:'Architecture',category:'College Life',time:'3 days ago',text:'A small campus moment: my studio neighbor and I traded snacks and encouragement during an all-nighter, and suddenly the impossible model felt manageable. Community doesn’t always look like a big event. Sometimes it’s just showing up with an extra granola bar.',likes:19,comments:[],liked:false,saved:false},
				{id:'p7',name:'Ava Thompson',initials:'AT',university:'Boston University',major:'Business Administration',category:'Career',time:'4 days ago',text:'Three things that helped me feel less lost at my first career fair: write down two questions for each organization, practice a 20-second intro with a friend, and remember you’re there to learn about them too. Networking can be a conversation, not a performance.',likes:53,comments:[],liked:false,saved:false}
			];
			const navItems=[['home','⌂','Home'],['explore','⌕','Explore'],['create','＋','Create Post'],['journey','↗','My Journey'],['career','▣','Career'],['saved','◇','Saved Posts'],['profile','◉','Profile']];
			const people=[{name:'Maya Chen',initials:'MC',university:'UCLA',major:'Computer Science'},{name:'Amir Patel',initials:'AP',university:'University of Michigan',major:'Public Health'},{name:'Sofia Reyes',initials:'SR',university:'Howard University',major:'Journalism'},{name:'Ethan Brooks',initials:'EB',university:'Georgia Tech',major:'Mechanical Engineering'},{name:'Nia Williams',initials:'NW',university:'Spelman College',major:'Psychology'},{name:'Leo Martinez',initials:'LM',university:'UC Berkeley',major:'Architecture'}];
			const storageKey=(key)=>`nextchapter-${currentUser.uid}-${key}`;
			const load=(key,fallback)=>{if(!currentUser?.uid)return fallback;try{const v=JSON.parse(localStorage.getItem(storageKey(key)));return v===null?fallback:v}catch{return fallback}};
			let posts=[],authenticatedUid=null,activeView='home',activeCategory='All posts',searchTerm='',commentsOpen={},toastTimer;
			let careerTracker={records:[],loading:false,pending:false,error:'',notice:'',editingId:null,draft:null,statusFilter:'all'};
			let careerPageGeneration=0,careerRequestGeneration=0;
			const save=(key='posts',value=posts)=>localStorage.setItem(storageKey(key),JSON.stringify(value));
			const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
			const icon=(name)=>({heart:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M20.8 8.7c0 4.1-8.8 10-8.8 10s-8.8-5.9-8.8-10a4.7 4.7 0 0 1 8.8-2.1 4.7 4.7 0 0 1 8.8 2.1Z"/></svg>',comment:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H5l1.5-3.5A7.5 7.5 0 1 1 20 11.5Z"/></svg>',bookmark:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M6 4.8A1.8 1.8 0 0 1 7.8 3h8.4A1.8 1.8 0 0 1 18 4.8V21l-6-4-6 4V4.8Z"/></svg>'}[name]||'');
			function showToast(message){const el=document.getElementById('toast');el.textContent=message;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),2300)}
			function safeApplicationUrl(value){
				if(typeof value!=='string'||!value)return null;
				try{
					const url=new URL(value);
					return ['http:','https:'].includes(url.protocol)&&!url.username&&!url.password?url.href:null;
				}catch{return null}
			}
			function applicationStatusLabel(status){return applicationStatuses.find(([value])=>value===status)?.[1]||'Saved'}
			function careerApplicationCard(record){
				const jobUrl=safeApplicationUrl(record.jobUrl);
				return `<article class="career-card application-card"><div class="application-card-heading"><div><div class="career-label">APPLICATION</div><h3>${esc(record.company)}</h3><p>${esc(record.position)}</p></div><span class="application-status status-${esc(record.status)}">${esc(applicationStatusLabel(record.status))}</span></div><dl class="application-details"><div><dt>Deadline</dt><dd>${record.deadline?esc(record.deadline):'No deadline set'}</dd></div>${record.location?`<div><dt>Location</dt><dd>${esc(record.location)}</dd></div>`:''}${record.appliedAt?`<div><dt>Applied</dt><dd>${esc(record.appliedAt)}</dd></div>`:''}</dl>${record.notes?`<p class="application-notes">${esc(record.notes)}</p>`:''}${jobUrl?`<a class="application-link" href="${esc(jobUrl)}" target="_blank" rel="noopener noreferrer">View job posting ↗</a>`:''}<div class="application-actions"><button class="secondary-btn" type="button" data-career-action="edit" data-record-id="${esc(record.id)}" ${careerTracker.pending?'disabled':''}>Edit</button><button class="secondary-btn application-delete" type="button" data-career-action="delete" data-record-id="${esc(record.id)}" ${careerTracker.pending?'disabled':''}>Delete</button></div></article>`;
			}
			function careerTrackerView(){
				const records=careerTracker.records;
				const filterResult=getApplicationFilterResult(records,careerTracker.statusFilter);
				const filteredRecords=filterResult.matchingRecords;
				const editing=careerTracker.editingId?records.find(record=>record.id===careerTracker.editingId):null;
				const defaults=editing||{company:'',position:'',status:'saved',deadline:'',location:'',jobUrl:'',notes:'',appliedAt:''};
				const draft=careerTracker.draft||defaults;
				const statusOptions=applicationStatuses.map(([value,label])=>`<option value="${value}" ${draft.status===value?'selected':''}>${label}</option>`).join('');
				const filterOptions=applicationFilterOptions.map(([value,label])=>`<option value="${value}" ${careerTracker.statusFilter===value?'selected':''}>${label}</option>`).join('');
				const noMatchState='<div class="empty-state tracker-empty tracker-filter-empty"><div class="empty-icon">⌕</div><h3>No applications match this filter</h3><p>Choose another status or clear the selected filter.</p><button class="secondary-btn" type="button" data-career-action="clear-filter">Clear filter</button></div>';
				const emptyState=careerTracker.loading
					? ''
					: careerTracker.statusFilter!=='all'&&filteredRecords.length===0
					? noMatchState
					: records.length===0
					? '<div class="empty-state tracker-empty"><div class="empty-icon">↗</div><h3>No applications yet</h3><p>Add an opportunity above to start your private tracker.</p></div>'
					: '';
				return `<section class="career-tracker panel page-panel" aria-labelledby="careerTrackerHeading"><div class="career-tracker-intro"><div><div class="eyebrow">YOUR PRIVATE TRACKER</div><h2 id="careerTrackerHeading">Job &amp; internship applications</h2><p class="page-sub">Keep your opportunities organized. Only you can access these records.</p></div></div><div class="tracker-summary" aria-label="Application summary"><div class="tracker-stat"><strong>${filterResult.summary.total}</strong><span>Total applications</span></div><div class="tracker-stat"><strong>${filterResult.summary.interviewing}</strong><span>Interviewing</span></div><div class="tracker-stat"><strong>${filterResult.summary.offers}</strong><span>Offers</span></div></div>${careerTracker.notice?`<p class="tracker-message tracker-success" role="status">${esc(careerTracker.notice)}</p>`:''}${careerTracker.error?`<p class="tracker-message tracker-error" role="alert">${esc(careerTracker.error)}</p>`:''}<h3 class="tracker-form-heading">${careerTracker.editingId?'Edit application':'Add an application'}</h3><form id="careerApplicationForm" data-career-form><div class="form-grid"><div class="field"><label for="careerCompany">Company name</label><input id="careerCompany" name="company" required maxlength="120" value="${esc(draft.company)}"></div><div class="field"><label for="careerPosition">Position</label><input id="careerPosition" name="position" required maxlength="120" value="${esc(draft.position)}"></div><div class="field"><label for="careerDeadline">Application deadline</label><input id="careerDeadline" name="deadline" type="date" value="${esc(draft.deadline||'')}"></div><div class="field"><label for="careerStatus">Status</label><select id="careerStatus" name="status">${statusOptions}</select></div><div class="field"><label for="careerLocation">Location (optional)</label><input id="careerLocation" name="location" maxlength="120" value="${esc(draft.location)}"></div><div class="field"><label for="careerJobUrl">Job URL (optional)</label><input id="careerJobUrl" name="jobUrl" type="url" maxlength="2048" value="${esc(draft.jobUrl)}"></div><div class="field"><label for="careerAppliedAt">Application date (optional)</label><input id="careerAppliedAt" name="appliedAt" type="date" value="${esc(draft.appliedAt||'')}"></div><div class="field full"><label for="careerNotes">Notes (optional)</label><textarea id="careerNotes" name="notes" maxlength="4000">${esc(draft.notes)}</textarea></div></div><div class="form-actions"><button class="primary-btn" type="submit" ${careerTracker.pending||careerTracker.loading?'disabled':''}>${careerTracker.pending?'Saving…':careerTracker.editingId?'Save changes':'Add application'}</button>${careerTracker.editingId?'<button class="secondary-btn" type="button" data-career-action="cancel-edit" '+(careerTracker.pending?'disabled':'')+'>Cancel</button>':''}</div></form><div class="tracker-list-heading"><h3>My applications</h3><div class="application-filter-controls"><label for="applicationStatusFilter">Status</label><select id="applicationStatusFilter" class="filter-select">${filterOptions}</select>${careerTracker.statusFilter!=='all'?'<button class="secondary-btn application-filter-clear" type="button" data-career-action="clear-filter">Clear filter</button>':''}</div></div><p class="application-result-count" role="status">Showing ${filterResult.matchingCount} of ${filterResult.totalCount} applications</p>${careerTracker.loading?'<span class="tracker-loading" role="status">Loading…</span>':''}${emptyState}<div class="tracker-records">${filteredRecords.map(careerApplicationCard).join('')}</div></section>`;
			}
			function categoryClass(cat){return ({'Career':'career','Academic':'academic','Achievement':'achievement','Advice':'advice','College Life':'life'})[cat]||''}
			function resetCareerTracker(){
				careerRequestGeneration++;
				careerTracker={records:[],loading:false,pending:false,error:'',notice:'',editingId:null,draft:null,statusFilter:'all'};
			}
			function isCurrentCareerRequest(uid,pageGeneration){
				return currentUser?.uid===uid&&authenticatedUid===uid&&activeView==='career'&&careerPageGeneration===pageGeneration;
			}
			function careerApiError(status,action){
				if(status===400)return 'Please check the application details and try again.';
				if(status===401)return 'Your session may have expired. Sign in again to manage applications.';
				if(status===403)return 'This account cannot access these career records.';
				if(status===404)return 'This application is no longer available. Your list has been updated.';
				if(status===503)return 'Career records are temporarily unavailable. Try again shortly.';
				return `We could not ${action} your applications. Please try again.`;
			}
			function readCareerForm(form){
				const values=new FormData(form);
				const text=name=>String(values.get(name)||'').trim();
				return {
					company:text('company'),
					position:text('position'),
					status:text('status'),
					deadline:text('deadline')||null,
					location:text('location'),
					jobUrl:text('jobUrl'),
					notes:text('notes'),
					appliedAt:text('appliedAt')||null,
				};
			}
			// AI-assisted integration: ignore responses that outlive their account or Career-page visit.
			async function loadCareerApplications(pageGeneration){
				const uid=currentUser?.uid;
				if(!uid||!isCurrentCareerRequest(uid,pageGeneration))return;
				const requestGeneration=++careerRequestGeneration;
				const isCurrent=()=>requestGeneration===careerRequestGeneration&&isCurrentCareerRequest(uid,pageGeneration);
				careerTracker.loading=true;
				careerTracker.error='';
				careerTracker.notice='';
				render();
				try{
					const response=await authenticatedApiRequest('/api/job-applications');
					if(!isCurrent())return;
					if(response.status!==200){
						careerTracker.error=careerApiError(response.status,'load');
						return;
					}
					const payload=await response.json();
					if(!isCurrent())return;
					if(!Array.isArray(payload?.records))throw new Error('Invalid application list response.');
					careerTracker.records=payload.records;
				}catch{
					if(isCurrent())careerTracker.error='Could not load your applications. Check your connection and try again.';
				}finally{
					if(isCurrent()){
						careerTracker.loading=false;
						render();
					}
				}
			}
			async function submitCareerApplication(form){
				if(careerTracker.pending||careerTracker.loading||!currentUser?.uid)return;
				const fields=readCareerForm(form);
				const editingId=careerTracker.editingId;
				const uid=currentUser.uid;
				const pageGeneration=careerPageGeneration;
				careerTracker.draft=fields;
				careerTracker.pending=true;
				careerTracker.error='';
				careerTracker.notice='';
				careerRequestGeneration++;
				render();
				const isCurrent=()=>isCurrentCareerRequest(uid,pageGeneration);
				try{
					const response=await authenticatedApiRequest(
						editingId?`/api/job-applications/${encodeURIComponent(editingId)}`:'/api/job-applications',
						{
							method:editingId?'PATCH':'POST',
							headers:{'Content-Type':'application/json'},
							body:JSON.stringify(fields),
						},
					);
					if(!isCurrent())return;
					if(editingId&&response.status===204){
						careerTracker.records=careerTracker.records.map(record=>record.id===editingId?{...record,...fields}:record);
						careerTracker.editingId=null;
						careerTracker.draft=null;
						careerTracker.notice='Application updated.';
					}else if(!editingId&&response.status===201){
						const payload=await response.json();
						if(!isCurrent())return;
						if(typeof payload?.record?.id!=='string')throw new Error('Invalid application create response.');
						careerTracker.records=[payload.record,...careerTracker.records];
						careerTracker.draft=null;
						careerTracker.notice='Application added.';
					}else{
						if(response.status===404&&editingId){
							careerTracker.records=careerTracker.records.filter(record=>record.id!==editingId);
							careerTracker.editingId=null;
							careerTracker.draft=null;
						}
						careerTracker.error=careerApiError(response.status,editingId?'update':'save');
					}
				}catch{
					if(isCurrent())careerTracker.error='We could not confirm the save. Refresh your applications before trying again.';
				}finally{
					if(isCurrent()){
						careerTracker.pending=false;
						render();
					}
				}
			}
			async function deleteCareerApplication(recordId){
				if(careerTracker.pending||careerTracker.loading||!currentUser?.uid)return;
				if(!window.confirm('Delete this application? This cannot be undone.'))return;
				const uid=currentUser.uid;
				const pageGeneration=careerPageGeneration;
				careerTracker.pending=true;
				careerTracker.error='';
				careerTracker.notice='';
				careerRequestGeneration++;
				render();
				const isCurrent=()=>isCurrentCareerRequest(uid,pageGeneration);
				try{
					const response=await authenticatedApiRequest(`/api/job-applications/${encodeURIComponent(recordId)}`,{method:'DELETE'});
					if(!isCurrent())return;
					if(response.status===204){
						careerTracker.records=careerTracker.records.filter(record=>record.id!==recordId);
						if(careerTracker.editingId===recordId){
							careerTracker.editingId=null;
							careerTracker.draft=null;
						}
						careerTracker.notice='Application deleted.';
					}else{
						if(response.status===404){
							careerTracker.records=careerTracker.records.filter(record=>record.id!==recordId);
							if(careerTracker.editingId===recordId){
								careerTracker.editingId=null;
								careerTracker.draft=null;
							}
						}
						careerTracker.error=careerApiError(response.status,'delete');
					}
				}catch{
					if(isCurrent())careerTracker.error='We could not confirm deletion. Refresh your applications before trying again.';
				}finally{
					if(isCurrent()){
						careerTracker.pending=false;
						render();
					}
				}
			}
			function navMarkup(mobile=false){return navItems.map(([id,sym,label])=>`<button class="nav-item ${activeView===id?'active':''} ${id==='create'?'create-nav':''}" data-view="${id}"><span aria-hidden="true">${sym}</span>${mobile?'':label}</button>`).join('')}
			function buildNav(){document.getElementById('sideNav').innerHTML=navMarkup();document.getElementById('mobileNav').innerHTML=navItems.filter(x=>['home','explore','create','journey','career','profile'].includes(x[0])).map(([id,sym,label])=>`<button class="${activeView===id?'active':''}" data-view="${id}"><span class="mobile-nav-icon">${sym}</span>${label==='Create Post'?'Create':label==='My Journey'?'Journey':label}</button>`).join('')}
			function header(title,sub,eyebrow='YOUR COMMUNITY'){return `<div class="page-head"><div><div class="eyebrow">${eyebrow}</div><h1>${title}</h1><div class="page-sub">${sub}</div></div>${activeView==='home'?'<span class="date-chip">✳ &nbsp; A good day to grow</span>':''}</div>`}
			function composer(){return `<section class="composer"><div class="compose-row"><span class="avatar">${esc(currentUser.initials)}</span><button class="fake-input" data-view="create">What’s your next chapter looking like?</button></div><div class="compose-bottom"><button class="compose-action" data-view="create"><i class="dot"></i>Share a moment</button><button class="compose-action" data-view="create"><i class="dot"></i>Celebrate a win</button><button class="compose-action" data-view="create"><i class="dot"></i>Ask for advice</button></div></section>`}
			function postCard(p){const comments=p.comments||[];return `<article class="post-card" id="post-${esc(p.id)}"><div class="post-top"><span class="avatar">${esc(p.initials||'NC')}</span><div class="author-meta"><div class="author-name" data-person="${esc(p.name)}">${esc(p.name)}</div><div class="author-detail">${esc(p.university||'NextChapter member')} · ${esc(p.major||'Student')}</div></div><span class="post-time">${esc(p.time||'Just now')}</span></div><span class="category-pill cat-${categoryClass(p.category)}">${esc(p.category||'College Life')}</span><p class="post-text">${esc(p.text)}</p>${p.image?`<img class="post-image" src="${esc(p.image)}" alt="Post attachment">`:''}<div class="post-footer"><button class="post-action ${p.liked?'liked':''}" data-action="like" data-id="${esc(p.id)}" aria-label="${p.liked?'Unlike':'Like'} post">${icon('heart')}<span>${Number(p.likes)||0}</span></button><button class="post-action" data-action="comments" data-id="${esc(p.id)}">${icon('comment')}<span>${comments.length} ${comments.length===1?'comment':'comments'}</span></button><button class="post-action push ${p.saved?'saved':''}" data-action="save" data-id="${esc(p.id)}" aria-label="${p.saved?'Unsave':'Save'} post">${icon('bookmark')}<span>${p.saved?'Saved':'Save'}</span></button></div>${commentsOpen[p.id]?`<div class="comments">${comments.map(c=>`<div class="comment"><span class="avatar small">${esc((c.name||'').split(' ').map(x=>x[0]).join('').slice(0,2))}</span><div><strong>${esc(c.name)}</strong>${esc(c.text)}</div></div>`).join('')}<form class="comment-form" data-comment="${esc(p.id)}"><input name="comment" required maxlength="400" placeholder="Add a thoughtful comment..." aria-label="Add a comment"><button type="submit">Send</button></form></div>`:''}</article>`}
			function filteredPosts(category='All posts'){return posts.filter(p=>{const categoryMatch=category==='All posts'||p.category===category;const text=[p.name,p.university,p.major,p.category,p.text].join(' ').toLowerCase();return categoryMatch&&(!searchTerm||text.includes(searchTerm.toLowerCase()))})}
			function feedView(){const cats=['All posts','College Life','Career','Academic','Achievement','Advice'];const filtered=filteredPosts(activeCategory);return `${header('Your feed','Stories, milestones, and ideas from students finding their way.','YOUR NEXT CHAPTER')} ${composer()}<div class="feed-tools"><span class="feed-title">Your community</span><select class="filter-select" id="categoryFilter" aria-label="Filter posts">${cats.map(c=>`<option ${activeCategory===c?'selected':''}>${c}</option>`).join('')}</select></div>${filtered.length?filtered.map(postCard).join(''):`<div class="empty-state"><div class="empty-icon">⌕</div><h3>No stories found</h3><p>Try another search or category.</p><button class="secondary-btn" data-action="clear-search">Clear filters</button></div>`}`}
			function createView(){return `${header('Share your chapter','Your experience could be exactly what someone else needs to hear.','CREATE SOMETHING MEANINGFUL')}<section class="panel page-panel"><form id="postForm"><div class="form-grid"><div class="field"><label for="postCategory">Category</label><select id="postCategory" name="category"><option>College Life</option><option>Career</option><option>Academic</option><option>Achievement</option><option>Advice</option></select></div><div class="field"><label for="postAs">Posting as</label><input id="postAs" value="${esc(currentUser.name)}" disabled></div><div class="field full"><label for="postText">What would you like to share?</label><textarea id="postText" name="text" minlength="5" maxlength="1200" required placeholder="Share a moment, a lesson, a question, or a win..."></textarea></div></div><div class="form-actions"><button type="button" class="secondary-btn" data-view="home">Cancel</button><button type="submit" class="primary-btn">Publish post&nbsp; ↗</button></div></form></section><div class="panel page-panel"><div class="panel-heading">A few ideas to get started</div><div class="skill-tags"><span class="tag">A lesson I learned this week</span><span class="tag">Something I’m proud of</span><span class="tag">Advice I wish I’d heard</span><span class="tag">A goal I’m working toward</span></div></div>`}
			function journeyView(){return `${header('My Journey','A personal growth timeline is planned for a future release.','YOUR STORY, IN PROGRESS')}<section class="journey-banner"><div><div class="eyebrow">EXAMPLE CHAPTER · FINDING MY FOOTING</div><h2>Growth isn’t always a straight line.</h2><p>Keep showing up at your own pace.</p></div><div class="journey-progress" aria-label="Example progress">68%</div></section><div class="section-title">Example milestones</div><div class="timeline"><div class="journey-card"><span class="timeline-mark">✦</span><div><h3>Joined the campus sustainability lab</h3><p>Started supporting community-led urban tree mapping and learned how to turn research into local action.</p><div class="journey-date">APRIL 2025 · EXPERIENCE</div></div></div><div class="journey-card"><span class="timeline-mark">↗</span><div><h3>Research assistant · Green Futures Project</h3><p>Collaborating with a team studying equitable access to green spaces in the Pacific Northwest.</p><div class="journey-date">JANUARY 2025 · WORK EXPERIENCE</div></div></div><div class="journey-card"><span class="timeline-mark">✓</span><div><h3>Presented first research poster</h3><p>Overcame the nerves and shared a semester of work at the undergraduate research showcase.</p><div class="journey-date">NOVEMBER 2024 · ACHIEVEMENT</div></div></div><div class="journey-card"><span class="timeline-mark">♡</span><div><h3>Found my way back after a tough quarter</h3><p>Asked for help, made a realistic plan, and learned that a setback is not the same as stopping.</p><div class="journey-date">JUNE 2024 · CHALLENGE OVERCOME</div></div></div></div><div class="section-title">Skills I’m growing</div><section class="panel page-panel">${currentUser.skills.length?`<div class="skill-tags">${currentUser.skills.map(s=>`<span class="tag">${esc(s)}</span>`).join('')}</div>`:'<p class="page-sub">Skill tracking is planned and not available yet.</p>'}</section><div class="section-title">Looking ahead</div><section class="panel page-panel journey-outlook">Goal tracking is planned and not available yet.</section>`}
			function careerView(){return `${header('Career, your way','Real stories and practical support for wherever you are in your career journey.','GROW WITH PURPOSE')}<section class="career-feature"><div class="eyebrow career-eyebrow">CAREER CORNER</div><h2>Progress over perfect.</h2><p>Explore honest advice from students navigating internships, first jobs, interviews, and everything in between.</p><button data-view="explore">Meet your community&nbsp; →</button></section><div class="section-title">From the community</div>${posts.filter(p=>p.category==='Career').map(postCard).join('')}<div class="section-title">Career notes worth keeping</div><article class="career-card"><div class="career-label">INTERVIEW PREP · 4 MIN READ</div><h3>Make the most of an informational conversation</h3><p>Come curious, do a little homework, and ask what the person wishes they’d known at your stage. A good conversation is about learning—not asking someone to hand you a job.</p><div class="career-meta"><span>Networking</span><span>Student guide</span></div></article><article class="career-card"><div class="career-label">APPLICATIONS · COMMUNITY TIP</div><h3>Build a small, sustainable application routine</h3><p>Set aside focused time, tailor a few strong applications, and keep a simple tracker. Protect time for your classes and rest, too. There’s no single correct pace.</p><div class="career-meta"><span>Internships</span><span>Wellbeing</span></div></article><div class="page-sub career-disclaimer">Community experiences and guidance—not live job listings.</div>`}
			function personCard(p){return `<article class="person-card"><span class="avatar">${esc(p.initials)}</span><h3>${esc(p.name)}</h3><p>${esc(p.major)} · ${esc(p.university)}</p><button class="follow-btn" data-action="follow" data-name="${esc(p.name)}">${load('following',[]).includes(p.name)?'Following':'＋ Connect'}</button></article>`}
			function exploreView(){const topics=[['#FirstGenStories','2.4k stories'],['#InternshipSeason','1.8k stories'],['#CampusLife','1.2k stories'],['#StudyWins','876 stories']];let discover=people.filter(p=>!searchTerm||[p.name,p.major,p.university].join(' ').toLowerCase().includes(searchTerm.toLowerCase()));return `${header('Find your people','Discover perspectives, paths, and communities from across campus.','EXPLORE')}<div class="section-title section-title-compact">Trending conversations</div><section class="panel">${topics.map((t,i)=>`<div class="trend"><span class="trend-num">0${i+1}</span><div><strong>${t[0]}</strong><span>${t[1]} · students sharing</span></div></div>`).join('')}</section><div class="section-title">Students to know</div><div class="person-grid">${discover.length?discover.map(personCard).join(''):'<div class="empty-state search-empty">No students match your search.</div>'}</div><div class="section-title">Stories from around the community</div>${filteredPosts().slice(0,3).map(postCard).join('')}`}
			function savedView(){const saved=posts.filter(p=>p.saved);return `${header('Saved posts','A little collection of ideas and stories to come back to.','YOUR BOOKMARKS')}${saved.length?saved.map(postCard).join(''):`<div class="empty-state"><div class="empty-icon">◇</div><h3>Your saved stories will live here</h3><p>Save a post that inspires you, and it’ll be easy to find again.</p><button class="primary-btn" data-view="home">Explore the feed</button></div>`}`}
			function profileView(name=currentUser.name){
				const own=name===currentUser.name;
				const info=own?currentUser:people.find(person=>person.name===name)||{
					name,
					initials:name.split(' ').map(part=>part[0]).join(''),
					university:'NextChapter community',
					major:'Student',
					bio:'Sharing the experiences and lessons that shape the journey.',
					interests:['Learning','Community','Growth'],
				};
				const userPosts=posts.filter(post=>post.name===info.name);
				const skills=info.skills||[];
				return `${header(own?'Your profile':`${esc(info.name)}’s profile`,own?'A snapshot of who you are and what you’re working toward.':'Every journey has something worth sharing.','STUDENT PROFILE')}<section class="panel profile-card"><div class="profile-cover"></div><div class="profile-info"><div class="profile-topline"><span class="avatar large">${esc(info.initials||'NC')}</span>${own?'<button class="secondary-btn" data-action="edit-profile">Edit profile</button>':`<button class="follow-btn" data-action="follow" data-name="${esc(info.name)}">${load('following',[]).includes(info.name)?'Following':'＋ Connect'}</button>`}</div><h2>${esc(info.name)}</h2><div class="location">${esc(info.major)} · ${esc(info.university)}</div><p class="bio">${esc(info.bio||'A student on their own path, learning and growing one step at a time.')}</p><div class="interest-tags">${(info.interests||[]).map(interest=>`<span class="tag">${esc(interest)}</span>`).join('')}</div><div class="stats"><div><strong>${userPosts.length}</strong><span>Posts · local preview</span></div></div></div></section><div class="section-title">${own?'Skills I’m building':'Recent posts'}</div>${own?`<section class="panel page-panel">${skills.length?`<div class="skill-tags">${skills.map(skill=>`<span class="tag">${esc(skill)}</span>`).join('')}</div>`:'<p class="page-sub">Skill tracking is planned and not available yet.</p>'}</section>`:''}${userPosts.length?userPosts.map(postCard).join(''):`<div class="empty-state"><div class="empty-icon">✳</div><h3>${own?'Your story starts here':'No posts to show yet'}</h3><p>${own?'Share a moment or milestone with your community.':'Check back as this student adds to their journey.'}</p>${own?'<button class="primary-btn" data-view="create">Write your first post</button>':''}</div>`}`;
			}
			function rightbar(){return `<section class="panel welcome-card"><div class="hello">A NOTE FOR YOU</div><h3>Small steps are still steps.</h3><p>Your story is unfolding at its own pace.</p><button data-view="journey">See your journey&nbsp; →</button></section><section class="panel"><h3 class="panel-heading">People you may know</h3>${people.slice(0,3).map(p=>`<div class="person-row"><span class="avatar small">${esc(p.initials)}</span><div class="person-info"><strong>${esc(p.name)}</strong><span>${esc(p.major)}</span></div><button class="follow-btn ${load('following',[]).includes(p.name)?'following':''}" data-action="follow" data-name="${esc(p.name)}">${load('following',[]).includes(p.name)?'✓':'+'}</button></div>`).join('')}<button class="panel-link" data-view="explore">Discover more students →</button></section><section class="panel"><h3 class="panel-heading">Trending with students</h3><div class="trend"><span class="trend-num">01</span><div><strong>#FirstGenStories</strong><span>2.4k students sharing</span></div></div><div class="trend"><span class="trend-num">02</span><div><strong>#InternshipSeason</strong><span>1.8k students sharing</span></div></div><button class="panel-link" data-view="explore">Explore conversations →</button></section><div class="footer-meta">About · Community guidelines · Privacy<br>© 2025 NextChapter</div>`}
			function render(){
				buildNav();
				const main=document.getElementById('mainContent');
				main.innerHTML=({home:feedView,create:createView,journey:journeyView,career:careerView,explore:exploreView,saved:savedView,profile:()=>profileView()})[activeView]();
				if(activeView==='career'){
					main.querySelector('.career-feature')?.insertAdjacentHTML('afterend',careerTrackerView());
					if(careerTracker.error){
						main.querySelector('.tracker-empty')?.remove();
						const retry=document.createElement('button');
						retry.className='secondary-btn tracker-retry';
						retry.type='button';
						retry.dataset.careerAction='retry';
						retry.textContent='Try again';
						main.querySelector('.tracker-error')?.insertAdjacentElement('afterend',retry);
					}
					if(careerTracker.loading||careerTracker.pending){
						main.querySelectorAll('[data-career-action="edit"],[data-career-action="delete"]').forEach(button=>{button.disabled=true});
					}
				}
				document.getElementById('rightbar').innerHTML=rightbar();
				document.getElementById('searchInput').value=searchTerm;
				document.getElementById('userName').textContent=currentUser.name;
				document.getElementById('userAvatar').textContent=currentUser.initials;
				const postAs=main.querySelector('#postAs');
				if(postAs)postAs.value=`${currentUser.name} · Student`;
				const composerAvatar=main.querySelector('.composer .avatar');
				if(composerAvatar)composerAvatar.textContent=currentUser.initials;
				if(activeView==='home'){
					main.querySelector('.page-head .eyebrow').textContent=`WELCOME, ${currentUser.name.split(' ')[0].toUpperCase()}`;
				}
				const previewNotes={
					home:'Sample community stories; posts, likes, and follows are temporary browser data for this account, not shared with other students.',
					create:'Posts created here stay in this browser under your account UID; they are not published to a shared community.',
					journey:'Example milestones only. Personal timeline entries and privacy controls are planned, not saved yet.',
					career:'Career guidance includes sample community content; application records in the tracker are private to your account.',
					explore:'Sample student profiles and trend counts; real community discovery is not connected yet.',
					saved:'Saved posts are temporary browser data for this account and do not sync across devices.',
				};
				if(previewNotes[activeView]){
					const note=document.createElement('p');
					note.className='demo-notice';
					note.textContent=previewNotes[activeView];
					const anchor={home:'.composer',journey:'.journey-banner',career:'.career-feature',explore:'.section-title'}[activeView];
					if(anchor)main.querySelector(anchor)?.before(note);
					else main.querySelector('.page-head')?.after(note);
				}
				main.focus({preventScroll:true});
			}
			function go(view){
				if(activeView==='career'&&view!=='career')resetCareerTracker();
				careerPageGeneration++;
				activeView=view;
				commentsOpen={};
				render();
				window.scrollTo({top:0,behavior:'smooth'});
				if(view==='career')void loadCareerApplications(careerPageGeneration);
			}
			document.addEventListener('click',e=>{const view=e.target.closest('[data-view]');if(view){e.preventDefault();go(view.dataset.view);return}const person=e.target.closest('[data-person]');if(person){activeView='profile';buildNav();document.getElementById('mainContent').innerHTML=profileView(person.dataset.person);document.getElementById('rightbar').innerHTML=rightbar();window.scrollTo({top:0,behavior:'smooth'});return}const action=e.target.closest('[data-action]');if(!action)return;const id=action.dataset.id,p=posts.find(x=>x.id===id);switch(action.dataset.action){case'like':if(p){p.liked=!p.liked;p.likes=Math.max(0,(Number(p.likes)||0)+(p.liked?1:-1));save();render()}break;case'save':if(p){p.saved=!p.saved;save();render();showToast(p.saved?'Post saved for later':'Removed from saved posts')}break;case'comments':commentsOpen[id]=!commentsOpen[id];render();if(commentsOpen[id])document.querySelector(`[data-comment="${CSS.escape(id)}"] input`)?.focus();break;case'clear-search':searchTerm='';activeCategory='All posts';render();break;case'follow':{const list=load('following',[]),i=list.indexOf(action.dataset.name);if(i<0){list.push(action.dataset.name);showToast(`You’re now connected with ${action.dataset.name}`)}else{list.splice(i,1);showToast(`You’re no longer following ${action.dataset.name}`)}save('following',list);render();break}case'edit-profile':showToast('Profile editing is coming soon.');break}});
			document.addEventListener('click',event=>{
				const action=event.target.closest('[data-career-action]');
				if(!action)return;
				event.preventDefault();
				if(careerTracker.pending||careerTracker.loading)return;
				if(action.dataset.careerAction==='retry'){
					void loadCareerApplications(careerPageGeneration);
				}else if(action.dataset.careerAction==='edit'){
					const record=careerTracker.records.find(item=>item.id===action.dataset.recordId);
					if(!record)return;
					careerTracker.editingId=record.id;
					careerTracker.draft=null;
					careerTracker.error='';
					careerTracker.notice='';
					render();
					document.getElementById('careerCompany')?.focus();
				}else if(action.dataset.careerAction==='cancel-edit'){
					careerTracker.editingId=null;
					careerTracker.draft=null;
					careerTracker.error='';
					render();
				}else if(action.dataset.careerAction==='clear-filter'){
					careerTracker.statusFilter='all';
					render();
				}else if(action.dataset.careerAction==='delete'){
					void deleteCareerApplication(action.dataset.recordId);
				}
			});
			document.addEventListener('input',event=>{
				const form=event.target.closest('[data-career-form]');
				if(form)careerTracker.draft=readCareerForm(form);
			});
			document.addEventListener('change',event=>{
				const form=event.target.closest('[data-career-form]');
				if(form)careerTracker.draft=readCareerForm(form);
			});
			document.addEventListener('submit',event=>{
				const form=event.target.closest('[data-career-form]');
				if(!form)return;
				event.preventDefault();
				void submitCareerApplication(form);
			});
			document.addEventListener('change',e=>{
				if(e.target.id==='categoryFilter'){activeCategory=e.target.value;render()}
				if(e.target.id==='applicationStatusFilter'){
					careerTracker.statusFilter=e.target.value;
					render();
				}
			});
			document.addEventListener('input',e=>{if(e.target.id==='searchInput'){searchTerm=e.target.value.trim();if(activeView==='home'||activeView==='explore'||activeView==='saved'){const y=window.scrollY;render();window.scrollTo(0,y)}}});
			document.addEventListener('submit',e=>{if(e.target.id==='postForm'){e.preventDefault();const data=new FormData(e.target),text=String(data.get('text')||'').trim();if(text.length<5)return;posts.unshift({id:'p'+Date.now(),name:currentUser.name,initials:currentUser.initials,university:currentUser.university,major:currentUser.major,category:data.get('category'),time:'Just now',text,likes:0,comments:[],liked:false,saved:false});save();activeCategory='All posts';searchTerm='';go('home');showToast('Your story has been shared with the community!')}const form=e.target.closest('[data-comment]');if(form){e.preventDefault();const post=posts.find(p=>p.id===form.dataset.comment),input=form.elements.comment,text=input.value.trim();if(post&&text){post.comments=post.comments||[];post.comments.push({name:currentUser.name,text});save();commentsOpen[post.id]=true;render();showToast('Comment added')}}});
			document.getElementById('notificationsBtn').addEventListener('click',()=>showToast('You’re all caught up!'));document.getElementById('messagesBtn').addEventListener('click',()=>showToast('No new messages right now.'));
			function clearAccountContent(){
				resetCareerTracker();
				careerPageGeneration++;
				currentUser=null;
				posts=[];
				authenticatedUid=null;
				activeView='home';
				activeCategory='All posts';
				searchTerm='';
				commentsOpen={};
				document.getElementById('app').hidden=true;
				for(const id of ['mainContent','rightbar','sideNav','mobileNav']){
					document.getElementById(id).replaceChildren();
				}
				document.getElementById('userName').textContent='';
				document.getElementById('userAvatar').textContent='';
				document.getElementById('searchInput').value='';
				document.getElementById('toast').textContent='';
				document.getElementById('toast').classList.remove('show');
				clearTimeout(toastTimer);
			}
			function handleAuthenticatedUser(user){
				if(!user){
					clearAccountContent();
					showLoginScreen(document.getElementById('authScreen'));
					document.getElementById('authScreen').hidden=false;
					return;
				}
				if(authenticatedUid!==user.uid)clearAccountContent();
				else if(activeView==='career'){
					resetCareerTracker();
					careerPageGeneration++;
				}
				authenticatedUid=user.uid;
				const name=user.displayName?.trim()||user.email?.split('@')[0]||'NextChapter student';
				currentUser={
					uid:user.uid,
					name,
					initials:name.split(/\s+/).slice(0,2).map(part=>part[0]).join('').toUpperCase(),
					email:user.email||'',
					university:'College student',
					major:'Student',
					bio:'',
					interests:[],
					skills:[],
				};
				posts=load('posts',JSON.parse(JSON.stringify(starterPosts)));
				activeView='home';
				activeCategory='All posts';
				searchTerm='';
				commentsOpen={};
				document.getElementById('authScreen').hidden=true;
				document.getElementById('app').hidden=false;
				render();
			}
			mountAuthScreen(document.getElementById('authScreen'));
			listenForAuthState(handleAuthenticatedUser,()=>{
				clearAccountContent();
				document.getElementById('authScreen').hidden=false;
				showAuthError(document.getElementById('authScreen'),'We could not confirm your session. Check your connection and reload the page.');
			});
			window.addEventListener('nextchapter:profile-updated',event=>handleAuthenticatedUser(event.detail));
			document.getElementById('logoutBtn').addEventListener('click',async()=>{
				try{
					await logoutAccount();
				}catch{
					showToast('Sign out did not complete. Please try again.');
				}
			});
			window.addEventListener('hashchange',()=>{const v=location.hash.slice(1);if(navItems.some(n=>n[0]===v))go(v)});
		})();
