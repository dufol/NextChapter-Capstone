	(async()=>{
		let authModule,applicationFilterOptions,applicationStatuses,careerGoalStatuses,getApplicationFilterResult,getCareerDashboardSummary;
		try{
			const [loadedAuthModule, applicationFilterModule]=await Promise.all([
				import('./auth.js'),
				import('./application-filters.mjs'),
			]);
			authModule=loadedAuthModule;
			applicationFilterOptions=applicationFilterModule.applicationFilterOptions;
			applicationStatuses=applicationFilterModule.applicationStatuses;
			careerGoalStatuses=applicationFilterModule.careerGoalStatuses;
			getApplicationFilterResult=applicationFilterModule.getApplicationFilterResult;
			getCareerDashboardSummary=applicationFilterModule.getCareerDashboardSummary;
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
			let communityState=createCommunityState(),communityGeneration=0;
			let careerTracker={records:[],loaded:false,loading:false,pending:false,error:'',notice:'',editingId:null,draft:null,statusFilter:'all'};
			let careerGoalsState=createCareerGoalsState();
			let careerRecordStates={resumes:createCareerRecordState(),skills:createCareerRecordState()};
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
				return `<section class="career-tracker panel page-panel" id="career-applications" tabindex="-1" aria-labelledby="careerTrackerHeading"><div class="career-tracker-intro"><div><div class="eyebrow">YOUR PRIVATE TRACKER</div><h2 id="careerTrackerHeading">Job &amp; internship applications</h2><p class="page-sub">Keep your opportunities organized. Only you can access these records.</p></div></div><div class="tracker-summary" aria-label="Application summary"><div class="tracker-stat"><strong>${filterResult.summary.total}</strong><span>Total applications</span></div><div class="tracker-stat"><strong>${filterResult.summary.interviewing}</strong><span>Interviewing</span></div><div class="tracker-stat"><strong>${filterResult.summary.offers}</strong><span>Offers</span></div></div>${careerTracker.notice?`<p class="tracker-message tracker-success" role="status">${esc(careerTracker.notice)}</p>`:''}${careerTracker.error?`<p class="tracker-message tracker-error" role="alert">${esc(careerTracker.error)}</p>`:''}<h3 class="tracker-form-heading">${careerTracker.editingId?'Edit application':'Add an application'}</h3><form id="careerApplicationForm" data-career-form><div class="form-grid"><div class="field"><label for="careerCompany">Company name</label><input id="careerCompany" name="company" required maxlength="120" value="${esc(draft.company)}"></div><div class="field"><label for="careerPosition">Position</label><input id="careerPosition" name="position" required maxlength="120" value="${esc(draft.position)}"></div><div class="field"><label for="careerDeadline">Application deadline</label><input id="careerDeadline" name="deadline" type="date" value="${esc(draft.deadline||'')}"></div><div class="field"><label for="careerStatus">Status</label><select id="careerStatus" name="status">${statusOptions}</select></div><div class="field"><label for="careerLocation">Location (optional)</label><input id="careerLocation" name="location" maxlength="120" value="${esc(draft.location)}"></div><div class="field"><label for="careerJobUrl">Job URL (optional)</label><input id="careerJobUrl" name="jobUrl" type="url" maxlength="2048" value="${esc(draft.jobUrl)}"></div><div class="field"><label for="careerAppliedAt">Application date (optional)</label><input id="careerAppliedAt" name="appliedAt" type="date" value="${esc(draft.appliedAt||'')}"></div><div class="field full"><label for="careerNotes">Notes (optional)</label><textarea id="careerNotes" name="notes" maxlength="4000">${esc(draft.notes)}</textarea></div></div><div class="form-actions"><button class="primary-btn" type="submit" ${careerTracker.pending||careerTracker.loading?'disabled':''}>${careerTracker.pending?'Saving…':careerTracker.editingId?'Save changes':'Add application'}</button>${careerTracker.editingId?'<button class="secondary-btn" type="button" data-career-action="cancel-edit" '+(careerTracker.pending?'disabled':'')+'>Cancel</button>':''}</div></form><div class="tracker-list-heading"><h3>My applications</h3><div class="application-filter-controls"><label for="applicationStatusFilter">Status</label><select id="applicationStatusFilter" class="filter-select">${filterOptions}</select>${careerTracker.statusFilter!=='all'?'<button class="secondary-btn application-filter-clear" type="button" data-career-action="clear-filter">Clear filter</button>':''}</div></div><p class="application-result-count" role="status">Showing ${filterResult.matchingCount} of ${filterResult.totalCount} applications</p>${careerTracker.loading?'<span class="tracker-loading" role="status">Loading…</span>':''}${emptyState}<div class="tracker-records">${filteredRecords.map(careerApplicationCard).join('')}</div></section>`;
			}
			function categoryClass(cat){return ({'Career':'career','Academic':'academic','Achievement':'achievement','Advice':'advice','College Life':'life'})[cat]||''}
			function createCommunityState(){
				return {
					posts:[],postsLoaded:false,loading:false,hasMore:false,nextCursor:null,error:'',
					feedRequestGeneration:0,feedMutationVersion:0,locallyCreatedPosts:[],deletedPostIds:new Set(),refreshNeeded:false,
					postPending:false,postDraft:{text:'',category:'College Life'},postError:'',
					comments:{},commentLoading:{},commentErrors:{},commentPending:{},commentCursors:{},
					deleting:{},deleteErrors:{},deletionRetries:[],deletionRetriesLoading:false,
					deletionRetriesError:'',deletionRetriesHasMore:false,deletionRetriesCursor:null,
				};
			}
			function isCurrentCommunityRequest(uid,generation){
				return Boolean(uid&&currentUser?.uid===uid&&authenticatedUid===uid&&communityGeneration===generation);
			}
			function rememberCreatedCommunityPost(post){
				communityState.feedMutationVersion++;
				communityState.deletedPostIds.delete(post.id);
				communityState.locallyCreatedPosts=[
					post,
					...communityState.locallyCreatedPosts.filter(existing=>existing.id!==post.id),
				];
				communityState.posts=[post,...communityState.posts.filter(existing=>existing.id!==post.id)];
			}
			function rememberDeletedCommunityPost(postId){
				communityState.feedMutationVersion++;
				communityState.deletedPostIds.add(postId);
				communityState.locallyCreatedPosts=communityState.locallyCreatedPosts.filter(post=>post.id!==postId);
				communityState.posts=communityState.posts.filter(post=>post.id!==postId);
				delete communityState.comments[postId];
				delete communityState.commentCursors[postId];
			}
			function applyCommunityPostPage(incomingPosts,append){
				const deleted=communityState.deletedPostIds;
				const page=incomingPosts.filter(post=>!deleted.has(post.id));
				const pageIds=new Set(page.map(post=>post.id));
				const localPosts=communityState.locallyCreatedPosts.filter(post=>!deleted.has(post.id)&&!pageIds.has(post.id));
				communityState.locallyCreatedPosts=communityState.locallyCreatedPosts.filter(post=>!deleted.has(post.id)&&!pageIds.has(post.id));
				const existing=append?communityState.posts.filter(post=>!deleted.has(post.id)):[];
				const seen=new Set();
				communityState.posts=[...localPosts,...existing,...page].filter(post=>{
					if(seen.has(post.id))return false;
					seen.add(post.id);
					return true;
				});
			}
			function communityRequestError(status,action){
				if(status===401)return 'Your session may have expired. Sign in again to continue.';
				if(status===404)return 'This community post is no longer available.';
				if(status===503)return 'The community service is temporarily unavailable. Please try again shortly.';
				return `We could not ${action}. Please try again.`;
			}
			function communityDate(value){
				const date=new Date(value);
				return Number.isNaN(date.getTime())?'Date unavailable':date.toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'});
			}
			function nameInitials(value){
				return String(value||'NextChapter member').trim().split(/\s+/).slice(0,2).map(part=>part[0]||'').join('').toUpperCase()||'NC';
			}
			function sharedPostCard(post){
				const expanded=Boolean(commentsOpen[`shared:${post.id}`]);
				const comments=communityState.comments[post.id]||[];
				const commentLoading=communityState.commentLoading[post.id];
				const commentError=communityState.commentErrors[post.id];
				const commentPending=communityState.commentPending[post.id];
				const deleting=communityState.deleting[post.id];
				const deleteError=communityState.deleteErrors[post.id];
				const commentMarkup=expanded?`<div class="comments community-comments">${commentError?`<p class="community-message community-error" role="alert">${esc(commentError)} <button class="secondary-btn" type="button" data-community-action="retry-comments" data-post-id="${esc(post.id)}">Try again</button></p>`:''}${commentLoading?'<p class="community-message" role="status">Loading comments…</p>':''}${comments.map(comment=>`<div class="comment"><span class="avatar small">${esc(nameInitials(comment.authorName))}</span><div><strong>${esc(comment.authorName)}</strong>${esc(comment.text)}<div class="community-comment-date">${esc(communityDate(comment.createdAt))}</div></div></div>`).join('')}${!commentLoading&&!commentError&&comments.length===0?'<p class="community-message">No comments yet. Start a thoughtful conversation.</p>':''}${communityState.commentCursors[post.id]?`<button class="secondary-btn community-more-comments" type="button" data-community-action="more-comments" data-post-id="${esc(post.id)}">Load more comments</button>`:''}<form class="comment-form" data-community-comment="${esc(post.id)}"><input name="comment" required maxlength="400" placeholder="Add a thoughtful comment..." aria-label="Add a comment" ${commentPending?'disabled':''}><button type="submit" ${commentPending?'disabled':''}>${commentPending?'Sending…':'Send'}</button></form></div>`:'';
				return `<article class="post-card shared-post-card" id="shared-post-${esc(post.id)}"><div class="post-top"><span class="avatar">${esc(nameInitials(post.authorName))}</span><div class="author-meta"><div class="author-name">${esc(post.authorName)}</div><div class="author-detail">Shared community post · ${esc(communityDate(post.createdAt))}</div></div><span class="post-origin shared-origin">SHARED</span></div><span class="category-pill cat-${categoryClass(post.category)}">${esc(post.category)}</span><p class="post-text">${esc(post.text)}</p><div class="post-footer"><button class="post-action" type="button" data-community-action="toggle-comments" data-post-id="${esc(post.id)}" aria-expanded="${expanded}">${icon('comment')}<span>${Number(post.commentCount)||0} ${Number(post.commentCount)===1?'comment':'comments'}</span></button>${post.isOwner?`<button class="post-action push community-delete" type="button" data-community-action="delete-post" data-post-id="${esc(post.id)}" ${deleting?'disabled':''}>${deleting?'Deleting…':deleteError?'Retry deletion':'Delete post'}</button>`:''}</div>${deleteError?`<p class="community-message community-error" role="alert">${esc(deleteError)}</p>`:''}${commentMarkup}</article>`;
			}
			function filteredCommunityPosts(category='All posts'){
				return communityState.posts.filter(post=>{
					const categoryMatch=category==='All posts'||post.category===category;
					const searchable=`${post.authorName} ${post.category} ${post.text}`.toLowerCase();
					return categoryMatch&&(!searchTerm||searchable.includes(searchTerm.toLowerCase()));
				});
			}
			function communityRetryMarkup(){
				const items=communityState.deletionRetries;
				if(!communityState.deletionRetriesLoading&&!communityState.deletionRetriesError&&!items.length)return '';
				return `<section class="community-retry-panel" aria-label="Pending community deletions">${communityState.deletionRetriesError?`<p class="community-message community-error" role="alert">${esc(communityState.deletionRetriesError)} <button class="secondary-btn" type="button" data-community-action="retry-deletion-list">Try again</button></p>`:''}${items.map(item=>`<div class="community-retry-row"><span>A post is hidden while its comments are cleaned up.</span><button class="secondary-btn" type="button" data-community-action="retry-delete" data-post-id="${esc(item.id)}" ${communityState.deleting[item.id]?'disabled':''}>${communityState.deleting[item.id]?'Retrying…':'Retry deletion'}</button></div>`).join('')}${communityState.deletionRetriesLoading?'<p class="community-message" role="status">Checking pending deletions…</p>':''}${communityState.deletionRetriesHasMore?'<button class="secondary-btn" type="button" data-community-action="more-deletion-retries">Load more pending deletions</button>':''}</section>`;
			}
			function sharedCommunityFeed(category='All posts',limit=null){
				const matching=filteredCommunityPosts(category);
				const visible=limit?matching.slice(0,limit):matching;
				const filtered=category!=='All posts'||Boolean(searchTerm);
				const canClear=filtered&&(activeView==='home'||activeView==='explore');
				const emptyState=!communityState.error&&communityState.postsLoaded&&!communityState.loading&&!matching.length
					?`<div class="empty-state community-empty"><div class="empty-icon">✳</div><h3>${communityState.hasMore?(filtered?'No matching posts in the loaded results':'No active posts in the loaded results'):filtered?'No shared posts match this view':'No shared posts yet'}</h3><p>${communityState.hasMore?'More posts are available; load more to continue.':filtered?'Try another category or search.':'Be the first to share a chapter with the community.'}</p>${canClear?'<button class="secondary-btn" type="button" data-action="clear-search">Clear filters</button>':''}</div>`
					:'';
				return `${communityRetryMarkup()}${communityState.error?`<div class="empty-state community-empty"><h3>Shared posts are unavailable</h3><p>${esc(communityState.error)}</p><button class="secondary-btn" type="button" data-community-action="retry-posts">Try again</button></div>`:''}${communityState.loading?'<p class="community-message" role="status">Loading shared community posts…</p>':''}${communityState.refreshNeeded?'<p class="community-message" role="status">The feed changed while loading. Refresh to see the latest posts. <button class="secondary-btn" type="button" data-community-action="retry-posts" '+(communityState.loading?'disabled':'')+'>Refresh feed</button></p>':''}${emptyState}${visible.map(sharedPostCard).join('')}${limit&&matching.length>limit?'<p class="community-message">More shared posts are available in the Home feed.</p>':''}${communityState.hasMore&&!limit?`<button class="secondary-btn community-load-more" type="button" data-community-action="more-posts" ${communityState.loading?'disabled':''}>${communityState.loading?'Loading…':'Load more posts'}</button>`:''}`;
			}
			async function loadCommunityPosts(append=false){
				const uid=currentUser?.uid,generation=communityGeneration;
				if(!uid||communityState.loading||(append&&!communityState.hasMore))return;
				const requestGeneration=++communityState.feedRequestGeneration;
				const mutationVersion=communityState.feedMutationVersion;
				const isCurrentFeedRequest=()=>isCurrentCommunityRequest(uid,generation)
					&&communityState.feedRequestGeneration===requestGeneration;
				communityState.loading=true;
				communityState.error='';
				communityState.refreshNeeded=false;
				if(activeView==='home'||activeView==='explore'||activeView==='career'||activeView==='profile')render();
				const query=new URLSearchParams({limit:'20'});
				if(append&&communityState.nextCursor)query.set('cursor',communityState.nextCursor);
				try{
					const response=await authenticatedApiRequest(`/api/community/posts?${query}`);
					if(!isCurrentFeedRequest())return;
					if(mutationVersion!==communityState.feedMutationVersion){
						communityState.refreshNeeded=true;
						return;
					}
					if(response.status!==200){
						communityState.error=communityRequestError(response.status,'load shared posts');
						communityState.postsLoaded=true;
						return;
					}
					const payload=await response.json();
					if(!isCurrentFeedRequest())return;
					if(mutationVersion!==communityState.feedMutationVersion){
						communityState.refreshNeeded=true;
						return;
					}
					if(!Array.isArray(payload?.posts))throw new Error('Invalid shared posts response.');
					applyCommunityPostPage(payload.posts,append);
					communityState.nextCursor=typeof payload.nextCursor==='string'?payload.nextCursor:null;
					communityState.hasMore=Boolean(payload.hasMore);
					communityState.postsLoaded=true;
				}catch{
					if(isCurrentFeedRequest()&&mutationVersion===communityState.feedMutationVersion){
						communityState.error='Could not load shared posts. Check your connection and try again.';
						communityState.postsLoaded=true;
					}else if(isCurrentFeedRequest()){
						communityState.refreshNeeded=true;
					}
				}finally{
					if(isCurrentFeedRequest()){
						communityState.loading=false;
						render();
					}
				}
			}
			async function loadDeletionRetries(append=false){
				const uid=currentUser?.uid,generation=communityGeneration;
				if(!uid||communityState.deletionRetriesLoading||(append&&!communityState.deletionRetriesHasMore))return;
				communityState.deletionRetriesLoading=true;
				communityState.deletionRetriesError='';
				const query=new URLSearchParams({limit:'20'});
				if(append&&communityState.deletionRetriesCursor)query.set('cursor',communityState.deletionRetriesCursor);
				try{
					const response=await authenticatedApiRequest(`/api/community/deletion-retries?${query}`);
					if(!isCurrentCommunityRequest(uid,generation))return;
					if(response.status!==200){
						communityState.deletionRetriesError=communityRequestError(response.status,'check pending deletions');
						return;
					}
					const payload=await response.json();
					if(!isCurrentCommunityRequest(uid,generation))return;
					if(!Array.isArray(payload?.deletions))throw new Error('Invalid deletion retry response.');
					const next=payload.deletions.filter(item=>typeof item?.id==='string');
					communityState.deletionRetries=append?[...communityState.deletionRetries,...next.filter(item=>!communityState.deletionRetries.some(existing=>existing.id===item.id))]:next;
					communityState.deletionRetriesCursor=typeof payload.nextCursor==='string'?payload.nextCursor:null;
					communityState.deletionRetriesHasMore=Boolean(payload.hasMore);
				}catch{
					if(isCurrentCommunityRequest(uid,generation))communityState.deletionRetriesError='Could not check for pending post deletions.';
				}finally{
					if(isCurrentCommunityRequest(uid,generation)){
						communityState.deletionRetriesLoading=false;
						render();
					}
				}
			}
			async function loadCommunityComments(postId,append=false){
				const uid=currentUser?.uid,generation=communityGeneration;
				if(!uid||communityState.commentLoading[postId])return;
				communityState.commentLoading[postId]=true;
				communityState.commentErrors[postId]='';
				render();
				const query=new URLSearchParams({limit:'20'});
				const cursor=communityState.commentCursors[postId];
				if(append&&cursor)query.set('cursor',cursor);
				try{
					const response=await authenticatedApiRequest(`/api/community/posts/${encodeURIComponent(postId)}/comments?${query}`);
					if(!isCurrentCommunityRequest(uid,generation))return;
					if(response.status!==200){
						communityState.commentErrors[postId]=communityRequestError(response.status,'load comments');
						return;
					}
					const payload=await response.json();
					if(!isCurrentCommunityRequest(uid,generation))return;
					if(!Array.isArray(payload?.comments))throw new Error('Invalid comments response.');
					const existing=communityState.comments[postId]||[];
					communityState.comments[postId]=append?[...existing,...payload.comments]:payload.comments;
					communityState.commentCursors[postId]=payload.hasMore&&typeof payload.nextCursor==='string'?payload.nextCursor:null;
					const post=communityState.posts.find(item=>item.id===postId);
					if(post&&Number.isSafeInteger(payload.commentCount))post.commentCount=payload.commentCount;
				}catch{
					if(isCurrentCommunityRequest(uid,generation))communityState.commentErrors[postId]='Could not load comments. Check your connection and try again.';
				}finally{
					if(isCurrentCommunityRequest(uid,generation)){
						communityState.commentLoading[postId]=false;
						render();
					}
				}
			}
			async function submitCommunityPost(form){
				if(communityState.postPending||!currentUser?.uid)return;
				const values=new FormData(form);
				const text=String(values.get('text')||'').trim();
				const category=String(values.get('category')||'');
				if(text.length<5||text.length>1200){
					communityState.postError='Post text must contain 5 to 1200 non-whitespace characters.';
					render();
					return;
				}
				const uid=currentUser.uid,generation=communityGeneration;
				communityState.postDraft={text,category};
				communityState.postPending=true;
				communityState.postError='';
				render();
				try{
					const response=await authenticatedApiRequest('/api/community/posts',{
						method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text,category}),
					});
					if(!isCurrentCommunityRequest(uid,generation))return;
					if(response.status!==201){
						communityState.postError=communityRequestError(response.status,'publish your post');
						if(response.status===503){
							communityState.feedMutationVersion++;
							communityState.refreshNeeded=true;
						}
						return;
					}
					const payload=await response.json();
					if(!isCurrentCommunityRequest(uid,generation))return;
					if(!payload?.post||typeof payload.post.id!=='string')throw new Error('Invalid post response.');
					rememberCreatedCommunityPost(payload.post);
					communityState.postsLoaded=true;
					communityState.postDraft={text:'',category:'College Life'};
					activeCategory='All posts';
					searchTerm='';
					go('home');
					showToast('Your post was shared with the community.');
				}catch{
					if(isCurrentCommunityRequest(uid,generation)){
						communityState.feedMutationVersion++;
						communityState.refreshNeeded=true;
						communityState.postError='Could not confirm your post. Check the community feed before submitting again.';
					}
				}finally{
					if(isCurrentCommunityRequest(uid,generation)){
						communityState.postPending=false;
						render();
					}
				}
			}
			async function submitCommunityComment(form){
				const postId=form.dataset.communityComment;
				if(!postId||communityState.commentPending[postId]||!currentUser?.uid)return;
				const text=String(new FormData(form).get('comment')||'').trim();
				if(!text||text.length>400){
					communityState.commentErrors[postId]='Comment text must contain 1 to 400 non-whitespace characters.';
					render();
					return;
				}
				const uid=currentUser.uid,generation=communityGeneration;
				communityState.commentPending[postId]=true;
				communityState.commentErrors[postId]='';
				render();
				try{
					const response=await authenticatedApiRequest(`/api/community/posts/${encodeURIComponent(postId)}/comments`,{
						method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text}),
					});
					if(!isCurrentCommunityRequest(uid,generation))return;
					if(response.status!==201){
						communityState.commentErrors[postId]=communityRequestError(response.status,'add your comment');
						return;
					}
					const payload=await response.json();
					if(!isCurrentCommunityRequest(uid,generation))return;
					if(!payload?.comment||typeof payload.comment.id!=='string')throw new Error('Invalid comment response.');
					communityState.comments[postId]=[...(communityState.comments[postId]||[]),payload.comment];
					const post=communityState.posts.find(item=>item.id===postId);
					if(post)post.commentCount=(Number(post.commentCount)||0)+1;
					showToast('Your comment was added.');
				}catch{
					if(isCurrentCommunityRequest(uid,generation))communityState.commentErrors[postId]='Could not confirm your comment. Please try again.';
				}finally{
					if(isCurrentCommunityRequest(uid,generation)){
						communityState.commentPending[postId]=false;
						render();
					}
				}
			}
			async function deleteCommunityPost(postId){
				if(communityState.deleting[postId]||!currentUser?.uid)return;
				if(!window.confirm('Delete this post and its comments? This cannot be undone.'))return;
				const uid=currentUser.uid,generation=communityGeneration;
				communityState.deleting[postId]=true;
				communityState.deleteErrors[postId]='';
				render();
				try{
					const response=await authenticatedApiRequest(`/api/community/posts/${encodeURIComponent(postId)}`,{method:'DELETE'});
					if(!isCurrentCommunityRequest(uid,generation))return;
					if(response.status===404){
						rememberDeletedCommunityPost(postId);
						communityState.deletionRetries=communityState.deletionRetries.filter(item=>item.id!==postId);
						delete communityState.deleteErrors[postId];
						return;
					}
					if(response.status!==204){
						if(response.status===503){
							communityState.feedMutationVersion++;
							communityState.refreshNeeded=true;
						}
						communityState.deleteErrors[postId]=response.status===503
							?'Deletion could not be confirmed. If cleanup began, the post remains hidden while you retry.'
							:communityRequestError(response.status,'delete this post');
						if(response.status===503)void loadDeletionRetries();
						return;
					}
					rememberDeletedCommunityPost(postId);
					communityState.deletionRetries=communityState.deletionRetries.filter(item=>item.id!==postId);
					delete communityState.deleteErrors[postId];
					showToast('Post and comments deleted.');
				}catch{
					if(isCurrentCommunityRequest(uid,generation)){
						communityState.feedMutationVersion++;
						communityState.refreshNeeded=true;
						communityState.deleteErrors[postId]='Deletion could not be confirmed. Retry to finish cleanup.';
						void loadDeletionRetries();
					}
				}finally{
					if(isCurrentCommunityRequest(uid,generation)){
						communityState.deleting[postId]=false;
						render();
					}
				}
			}
			function resetCareerTracker(){
				careerRequestGeneration++;
				careerTracker={records:[],loaded:false,loading:false,pending:false,error:'',notice:'',editingId:null,draft:null,statusFilter:'all'};
			}
			function createCareerGoalsState(){
				return {
					records:[],loaded:false,loading:false,pending:false,error:'',notice:'',
					draft:null,requestGeneration:0,
				};
			}
			function createCareerRecordState(){
				return {
					records:[],loaded:false,loading:false,pending:false,error:'',notice:'',
					editingId:null,draft:null,requestGeneration:0,
				};
			}
			function resetCareerGoals(){
				careerGoalsState.requestGeneration++;
				careerGoalsState=createCareerGoalsState();
			}
			function resetCareerRecords(){
				careerRecordStates.resumes.requestGeneration++;
				careerRecordStates.skills.requestGeneration++;
				careerRecordStates={resumes:createCareerRecordState(),skills:createCareerRecordState()};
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
					careerTracker.loaded=true;
				}catch{
					if(isCurrent())careerTracker.error='Could not load your applications. Check your connection and try again.';
				}finally{
					if(isCurrent()){
						careerTracker.loading=false;
						render();
					}
				}
			}
			function careerGoalApiError(status,action){
				if(status===400)return 'Please check the goal details and try again.';
				if(status===401)return 'Your session may have expired. Sign in again to manage goals.';
				if(status===403)return 'This account cannot access these career goals.';
				if(status===404)return 'This career goal is no longer available.';
				if(status===503)return 'Career goals are temporarily unavailable. Try again shortly.';
				return `We could not ${action} your career goal. Please try again.`;
			}
			function readCareerGoalForm(form){
				const values=new FormData(form);
				return {
					title:String(values.get('title')||'').trim(),
					description:String(values.get('description')||'').trim(),
					targetDate:String(values.get('targetDate')||'')||null,
				};
			}
			async function loadCareerGoals(pageGeneration){
				const uid=currentUser?.uid;
				if(!uid||!isCurrentCareerRequest(uid,pageGeneration))return;
				const requestGeneration=++careerGoalsState.requestGeneration;
				const isCurrent=()=>careerGoalsState.requestGeneration===requestGeneration
					&&isCurrentCareerRequest(uid,pageGeneration);
				careerGoalsState.loading=true;
				careerGoalsState.error='';
				careerGoalsState.notice='';
				render();
				try{
					const response=await authenticatedApiRequest('/api/career-goals');
					if(!isCurrent())return;
					if(response.status!==200){
						careerGoalsState.error=careerGoalApiError(response.status,'load');
						return;
					}
					const payload=await response.json();
					if(!isCurrent())return;
					if(!Array.isArray(payload?.goals))throw new Error('Invalid career goals response.');
					careerGoalsState.records=payload.goals;
					careerGoalsState.loaded=true;
				}catch{
					if(isCurrent())careerGoalsState.error='Could not load your career goals. Check your connection and try again.';
				}finally{
					if(isCurrent()){
						careerGoalsState.loading=false;
						render();
					}
				}
			}
			async function submitCareerGoal(form){
				if(careerGoalsState.pending||careerGoalsState.loading||!currentUser?.uid)return;
				const fields=readCareerGoalForm(form);
				if(!fields.title||!fields.description||fields.title.length>120||fields.description.length>2000){
					careerGoalsState.error='Enter a title (up to 120 characters) and description (up to 2,000 characters).';
					render();
					return;
				}
				const uid=currentUser.uid;
				const pageGeneration=careerPageGeneration;
				const hadLoadedList=careerGoalsState.loaded;
				careerGoalsState.draft=fields;
				careerGoalsState.pending=true;
				careerGoalsState.error='';
				careerGoalsState.notice='';
				careerGoalsState.requestGeneration++;
				render();
				const isCurrent=()=>isCurrentCareerRequest(uid,pageGeneration);
				try{
					const response=await authenticatedApiRequest('/api/career-goals',{
						method:'POST',
						headers:{'Content-Type':'application/json'},
						body:JSON.stringify(fields),
					});
					if(!isCurrent())return;
					if(response.status!==201){
						careerGoalsState.error=careerGoalApiError(response.status,'save');
						return;
					}
					const payload=await response.json();
					if(!isCurrent())return;
					if(typeof payload?.goal?.id!=='string')throw new Error('Invalid career goal create response.');
					if(hadLoadedList){
						careerGoalsState.records=[payload.goal,...careerGoalsState.records];
					}else{
						await loadCareerGoals(pageGeneration);
						if(!isCurrent())return;
					}
					careerGoalsState.draft=null;
					careerGoalsState.notice='Career goal added privately.';
				}catch{
					if(isCurrent())careerGoalsState.error='We could not confirm the save. Refresh your career goals before trying again.';
				}finally{
					if(isCurrent()){
						careerGoalsState.pending=false;
						render();
					}
				}
			}
			async function updateCareerGoalStatus(goalId,status){
				if(careerGoalsState.pending||careerGoalsState.loading||!careerGoalStatuses.includes(status))return;
				const uid=currentUser?.uid;
				if(!uid)return;
				const pageGeneration=careerPageGeneration;
				careerGoalsState.pending=true;
				careerGoalsState.error='';
				careerGoalsState.notice='';
				careerGoalsState.requestGeneration++;
				render();
				const isCurrent=()=>isCurrentCareerRequest(uid,pageGeneration);
				try{
					const response=await authenticatedApiRequest(`/api/career-goals/${encodeURIComponent(goalId)}`,{
						method:'PATCH',
						headers:{'Content-Type':'application/json'},
						body:JSON.stringify({status}),
					});
					if(!isCurrent())return;
					if(response.status===404){
						careerGoalsState.records=careerGoalsState.records.filter(goal=>goal.id!==goalId);
						careerGoalsState.error=careerGoalApiError(response.status,'update');
						return;
					}
					if(response.status!==200){
						careerGoalsState.error=careerGoalApiError(response.status,'update');
						return;
					}
					const payload=await response.json();
					if(!isCurrent())return;
					if(payload?.goal?.id!==goalId||!careerGoalStatuses.includes(payload.goal.status)){
						throw new Error('Invalid career goal update response.');
					}
					careerGoalsState.records=careerGoalsState.records.map(goal=>goal.id===goalId?payload.goal:goal);
					careerGoalsState.notice='Career goal status updated.';
				}catch{
					if(isCurrent())careerGoalsState.error='We could not confirm the status update. Refresh your career goals before trying again.';
				}finally{
					if(isCurrent()){
						careerGoalsState.pending=false;
						render();
					}
				}
			}
			async function deleteCareerGoal(goalId){
				if(careerGoalsState.pending||careerGoalsState.loading||!currentUser?.uid)return;
				if(!window.confirm('Delete this career goal? This cannot be undone.'))return;
				const uid=currentUser.uid;
				const pageGeneration=careerPageGeneration;
				careerGoalsState.pending=true;
				careerGoalsState.error='';
				careerGoalsState.notice='';
				careerGoalsState.requestGeneration++;
				render();
				const isCurrent=()=>isCurrentCareerRequest(uid,pageGeneration);
				try{
					const response=await authenticatedApiRequest(`/api/career-goals/${encodeURIComponent(goalId)}`,{method:'DELETE'});
					if(!isCurrent())return;
					if(response.status===204||response.status===404){
						careerGoalsState.records=careerGoalsState.records.filter(goal=>goal.id!==goalId);
						careerGoalsState.notice=response.status===204?'Career goal deleted.':'Career goal was already removed.';
					}else{
						careerGoalsState.error=careerGoalApiError(response.status,'delete');
					}
				}catch{
					if(isCurrent())careerGoalsState.error='We could not confirm deletion. Refresh your career goals before trying again.';
				}finally{
					if(isCurrent()){
						careerGoalsState.pending=false;
						render();
					}
				}
			}
			function careerRecordConfig(kind){
				return kind==='resume'
					?{key:'resumes',endpoint:'/api/resumes',label:'resume'}
					:{key:'skills',endpoint:'/api/skills',label:'skill'};
			}
			function careerRecordApiError(status,kind,action){
				const label=kind==='resume'?'resume':'skill';
				if(status===400)return `Please check the ${label} details and try again.`;
				if(status===401)return 'Your session may have expired. Sign in again to manage private career records.';
				if(status===403)return 'This account cannot access these private career records.';
				if(status===404)return `This ${label} is no longer available.`;
				if(status===503)return `Your ${kind==='resume'?'resumes':'skills'} are temporarily unavailable. Try again shortly.`;
				return `We could not ${action} your ${label}. Please try again.`;
			}
			function readCareerRecordForm(kind,form){
				const values=new FormData(form);
				const text=name=>String(values.get(name)||'').trim();
				if(kind==='resume'){
					return {
						name:text('name'),
						version:text('version'),
						updatedDate:text('updatedDate'),
					};
				}
				return {
					name:text('name'),
					category:text('category'),
					proficiency:text('proficiency'),
					improvementPriority:form.elements.improvementPriority.checked,
				};
			}
			function validCareerCalendarDate(value){
				if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
				const parsed=new Date(`${value}T00:00:00.000Z`);
				return !Number.isNaN(parsed.getTime())&&parsed.toISOString().slice(0,10)===value;
			}
			async function loadCareerRecords(kind,pageGeneration){
				const config=careerRecordConfig(kind);
				const state=careerRecordStates[config.key];
				const uid=currentUser?.uid;
				if(!uid||!isCurrentCareerRequest(uid,pageGeneration))return;
				const requestGeneration=++state.requestGeneration;
				const isCurrent=()=>careerRecordStates[config.key]===state
					&&state.requestGeneration===requestGeneration
					&&isCurrentCareerRequest(uid,pageGeneration);
				state.loading=true;
				state.error='';
				state.notice='';
				render();
				try{
					const response=await authenticatedApiRequest(config.endpoint);
					if(!isCurrent())return;
					if(response.status!==200){
						state.error=careerRecordApiError(response.status,kind,'load');
						return;
					}
					const payload=await response.json();
					if(!isCurrent())return;
					if(!Array.isArray(payload?.[config.key]))throw new Error(`Invalid ${config.key} response.`);
					state.records=payload[config.key];
					state.loaded=true;
				}catch{
					if(isCurrent())state.error=`Could not load your ${config.key}. Check your connection and try again.`;
				}finally{
					if(isCurrent()){
						state.loading=false;
						render();
					}
				}
			}
			async function submitCareerRecord(kind,form){
				const config=careerRecordConfig(kind);
				const state=careerRecordStates[config.key];
				if(state.pending||state.loading||!currentUser?.uid)return;
				const fields=readCareerRecordForm(kind,form);
				const valid=kind==='resume'
					?Boolean(fields.name&&fields.name.length<=120&&fields.version&&fields.version.length<=40&&validCareerCalendarDate(fields.updatedDate))
					:Boolean(fields.name&&fields.name.length<=100&&['Professional','Technical'].includes(fields.category)
						&&['Beginner','Intermediate','Advanced'].includes(fields.proficiency)
						&&typeof fields.improvementPriority==='boolean');
				if(!valid){
					state.error=kind==='resume'
						?'Enter a name, version, and valid update date for this resume.'
						:'Enter a skill name, category, proficiency, and improvement priority.';
					render();
					return;
				}
				const uid=currentUser.uid;
				const pageGeneration=careerPageGeneration;
				const editingId=state.editingId;
				const hadLoadedList=state.loaded;
				state.draft=fields;
				state.pending=true;
				state.error='';
				state.notice='';
				state.requestGeneration++;
				render();
				const isCurrent=()=>careerRecordStates[config.key]===state
					&&isCurrentCareerRequest(uid,pageGeneration);
				try{
					const response=await authenticatedApiRequest(
						editingId?`${config.endpoint}/${encodeURIComponent(editingId)}`:config.endpoint,
						{
							method:editingId?'PATCH':'POST',
							headers:{'Content-Type':'application/json'},
							body:JSON.stringify(fields),
						},
					);
					if(!isCurrent())return;
					const expectedStatus=editingId?200:201;
					if(response.status!==expectedStatus){
						if(response.status===404&&editingId){
							state.records=state.records.filter(record=>record.id!==editingId);
							state.editingId=null;
							state.draft=null;
						}
						state.error=careerRecordApiError(response.status,kind,editingId?'update':'save');
						return;
					}
					const payload=await response.json();
					if(!isCurrent())return;
					if(typeof payload?.record?.id!=='string')throw new Error(`Invalid ${config.label} response.`);
					if(editingId){
						state.records=state.records.map(record=>record.id===editingId?payload.record:record);
					}else if(hadLoadedList){
						state.records=[payload.record,...state.records];
					}else{
						await loadCareerRecords(kind,pageGeneration);
						if(!isCurrent())return;
					}
					state.editingId=null;
					state.draft=null;
					state.notice=`${kind==='resume'?'Resume':'Skill'} ${editingId?'updated':'added'}.`;
				}catch{
					if(isCurrent())state.error=`We could not confirm the save. Refresh your ${config.key} before trying again.`;
				}finally{
					if(isCurrent()){
						state.pending=false;
						render();
					}
				}
			}
			async function deleteCareerRecord(kind,recordId){
				const config=careerRecordConfig(kind);
				const state=careerRecordStates[config.key];
				if(state.pending||state.loading||!currentUser?.uid)return;
				if(!window.confirm(`Delete this ${config.label}? This cannot be undone.`))return;
				const uid=currentUser.uid;
				const pageGeneration=careerPageGeneration;
				state.pending=true;
				state.error='';
				state.notice='';
				state.requestGeneration++;
				render();
				const isCurrent=()=>careerRecordStates[config.key]===state
					&&isCurrentCareerRequest(uid,pageGeneration);
				try{
					const response=await authenticatedApiRequest(
						`${config.endpoint}/${encodeURIComponent(recordId)}`,
						{method:'DELETE'},
					);
					if(!isCurrent())return;
					if(response.status===204||response.status===404){
						state.records=state.records.filter(record=>record.id!==recordId);
						state.editingId=state.editingId===recordId?null:state.editingId;
						state.draft=state.editingId?state.draft:null;
						state.notice=response.status===204
							?`${kind==='resume'?'Resume':'Skill'} deleted.`
							:`${kind==='resume'?'Resume':'Skill'} was already removed.`;
					}else{
						state.error=careerRecordApiError(response.status,kind,'delete');
					}
				}catch{
					if(isCurrent())state.error=`We could not confirm deletion. Refresh your ${config.key} before trying again.`;
				}finally{
					if(isCurrent()){
						state.pending=false;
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
				const hadLoadedList=careerTracker.loaded;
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
						if(hadLoadedList){
							careerTracker.records=[payload.record,...careerTracker.records];
						}else{
							await loadCareerApplications(pageGeneration);
							if(!isCurrent())return;
						}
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
			function postCard(p){const comments=p.comments||[];return `<article class="post-card demo-post-card" id="post-${esc(p.id)}"><div class="post-top"><span class="avatar">${esc(p.initials||'NC')}</span><div class="author-meta"><div class="author-name" data-person="${esc(p.name)}">${esc(p.name)}</div><div class="author-detail">${esc(p.university||'NextChapter member')} · ${esc(p.major||'Student')}</div></div><span class="post-origin demo-origin">DEMO · LOCAL</span><span class="post-time">${esc(p.time||'Just now')}</span></div><span class="category-pill cat-${categoryClass(p.category)}">${esc(p.category||'College Life')}</span><p class="post-text">${esc(p.text)}</p>${p.image?`<img class="post-image" src="${esc(p.image)}" alt="Post attachment">`:''}<div class="post-footer"><button class="post-action ${p.liked?'liked':''}" data-action="like" data-id="${esc(p.id)}" aria-label="${p.liked?'Unlike':'Like'} post">${icon('heart')}<span>${Number(p.likes)||0}</span></button><button class="post-action" data-action="comments" data-id="${esc(p.id)}">${icon('comment')}<span>${comments.length} ${comments.length===1?'comment':'comments'}</span></button><button class="post-action push ${p.saved?'saved':''}" data-action="save" data-id="${esc(p.id)}" aria-label="${p.saved?'Unsave':'Save'} post">${icon('bookmark')}<span>${p.saved?'Saved':'Save'}</span></button></div>${commentsOpen[p.id]?`<div class="comments">${comments.map(c=>`<div class="comment"><span class="avatar small">${esc((c.name||'').split(' ').map(x=>x[0]).join('').slice(0,2))}</span><div><strong>${esc(c.name)}</strong>${esc(c.text)}</div></div>`).join('')}<form class="comment-form" data-comment="${esc(p.id)}"><input name="comment" required maxlength="400" placeholder="Add a thoughtful comment..." aria-label="Add a comment"><button type="submit">Send</button></form></div>`:''}</article>`}
			function filteredPosts(category='All posts'){return posts.filter(p=>{const categoryMatch=category==='All posts'||p.category===category;const text=[p.name,p.university,p.major,p.category,p.text].join(' ').toLowerCase();return categoryMatch&&(!searchTerm||text.includes(searchTerm.toLowerCase()))})}
			function feedView(){const cats=['All posts','College Life','Career','Academic','Achievement','Advice'];const filtered=filteredPosts(activeCategory);return `${header('Your feed','Stories, milestones, and ideas from students finding their way.','YOUR NEXT CHAPTER')} ${composer()}<div class="feed-tools"><span class="feed-title">Your community</span><select class="filter-select" id="categoryFilter" aria-label="Filter posts">${cats.map(c=>`<option ${activeCategory===c?'selected':''}>${c}</option>`).join('')}</select></div><section class="shared-feed"><h2 class="section-title">Shared community posts</h2>${sharedCommunityFeed(activeCategory)}</section><section class="demo-feed"><h2 class="section-title">Sample stories</h2><p class="community-message">Demonstration and legacy browser-local posts. Likes, comments, and saves here are not shared.</p>${filtered.length?filtered.map(postCard).join(''):`<div class="empty-state"><div class="empty-icon">⌕</div><h3>No sample stories match</h3><p>Try another search or category.</p><button class="secondary-btn" data-action="clear-search">Clear filters</button></div>`}</section>`}
			function createView(){const draft=communityState.postDraft;const categories=['College Life','Career','Academic','Achievement','Advice'];return `${header('Share your chapter','Your experience could be exactly what someone else needs to hear.','CREATE SOMETHING MEANINGFUL')}<section class="panel page-panel"><p class="community-message">This post will be shared with authenticated NextChapter members and stored separately from your private career records.</p>${communityState.postError?`<p class="community-message community-error" role="alert">${esc(communityState.postError)}</p>`:''}<form id="postForm"><div class="form-grid"><div class="field"><label for="postCategory">Category</label><select id="postCategory" name="category">${categories.map(category=>`<option ${draft.category===category?'selected':''}>${category}</option>`).join('')}</select></div><div class="field"><label for="postAs">Posting as</label><input id="postAs" value="${esc(currentUser.communityName)}" disabled></div><div class="field full"><label for="postText">What would you like to share?</label><textarea id="postText" name="text" minlength="5" maxlength="1200" required placeholder="Share a moment, a lesson, a question, or a win..." ${communityState.postPending?'disabled':''}>${esc(draft.text)}</textarea></div></div><div class="form-actions"><button type="button" class="secondary-btn" data-view="home">Cancel</button><button type="submit" class="primary-btn" ${communityState.postPending?'disabled':''}>${communityState.postPending?'Publishing…':'Publish post&nbsp; ↗'}</button></div></form></section><div class="panel page-panel"><div class="panel-heading">A few ideas to get started</div><div class="skill-tags"><span class="tag">A lesson I learned this week</span><span class="tag">Something I’m proud of</span><span class="tag">Advice I wish I’d heard</span><span class="tag">A goal I’m working toward</span></div></div>`}
			function journeyView(){return `${header('My Journey','A personal growth timeline is planned for a future release.','YOUR STORY, IN PROGRESS')}<section class="journey-banner"><div><div class="eyebrow">EXAMPLE CHAPTER · FINDING MY FOOTING</div><h2>Growth isn’t always a straight line.</h2><p>Keep showing up at your own pace.</p></div><div class="journey-progress" aria-label="Example progress">68%</div></section><p class="community-message">The milestones below are demonstrations, not your personal records. Your private career goals are managed on the Career page and are not connected to this sample timeline.</p><div class="section-title">Example milestones · demonstration only</div><div class="timeline"><div class="journey-card"><span class="timeline-mark">✦</span><div><h3>Joined the campus sustainability lab</h3><p>Started supporting community-led urban tree mapping and learned how to turn research into local action.</p><div class="journey-date">APRIL 2025 · EXPERIENCE</div></div></div><div class="journey-card"><span class="timeline-mark">↗</span><div><h3>Research assistant · Green Futures Project</h3><p>Collaborating with a team studying equitable access to green spaces in the Pacific Northwest.</p><div class="journey-date">JANUARY 2025 · WORK EXPERIENCE</div></div></div><div class="journey-card"><span class="timeline-mark">✓</span><div><h3>Presented first research poster</h3><p>Overcame the nerves and shared a semester of work at the undergraduate research showcase.</p><div class="journey-date">NOVEMBER 2024 · ACHIEVEMENT</div></div></div><div class="journey-card"><span class="timeline-mark">♡</span><div><h3>Found my way back after a tough quarter</h3><p>Asked for help, made a realistic plan, and learned that a setback is not the same as stopping.</p><div class="journey-date">JUNE 2024 · CHALLENGE OVERCOME</div></div></div></div><div class="section-title">Skills I’m growing</div><section class="panel page-panel">${currentUser.skills.length?`<div class="skill-tags">${currentUser.skills.map(s=>`<span class="tag">${esc(s)}</span>`).join('')}</div>`:'<p class="page-sub">Skill tracking is planned and not available yet.</p>'}</section><div class="section-title">Looking ahead</div><section class="panel page-panel journey-outlook">Career goals are private and available on the Career page. Connecting goals to this demonstration timeline is not implemented.</section>`}
			function careerView(){return `${header('Career, your way','Real stories and practical support for wherever you are in your career journey.','GROW WITH PURPOSE')}<section class="career-feature"><div class="eyebrow career-eyebrow">CAREER CORNER</div><h2>Progress over perfect.</h2><p>Explore honest advice from students navigating internships, first jobs, interviews, and everything in between.</p><button data-view="explore">Meet your community&nbsp; →</button></section><div class="section-title">Shared career posts</div>${sharedCommunityFeed('Career')}<div class="section-title">Career notes worth keeping</div><article class="career-card"><div class="career-label">INTERVIEW PREP · 4 MIN READ</div><h3>Make the most of an informational conversation</h3><p>Come curious, do a little homework, and ask what the person wishes they’d known at your stage. A good conversation is about learning—not asking someone to hand you a job.</p><div class="career-meta"><span>Networking</span><span>Student guide</span></div></article><article class="career-card"><div class="career-label">APPLICATIONS · COMMUNITY TIP</div><h3>Build a small, sustainable application routine</h3><p>Set aside focused time, tailor a few strong applications, and keep a simple tracker. Protect time for your classes and rest, too. There’s no single correct pace.</p><div class="career-meta"><span>Internships</span><span>Wellbeing</span></div></article><div class="section-title">Sample career stories · local demo</div>${posts.filter(p=>p.category==='Career').map(postCard).join('')}<div class="page-sub career-disclaimer">Community experiences and guidance—not live job listings. Sample stories, likes, and follows are browser-local demos.</div>`}
			function personCard(p){return `<article class="person-card"><span class="avatar">${esc(p.initials)}</span><h3>${esc(p.name)}</h3><p>${esc(p.major)} · ${esc(p.university)}</p><button class="follow-btn" data-action="follow" data-name="${esc(p.name)}">${load('following',[]).includes(p.name)?'Following':'＋ Connect'}</button></article>`}
			function exploreView(){const topics=[['#FirstGenStories','2.4k stories'],['#InternshipSeason','1.8k stories'],['#CampusLife','1.2k stories'],['#StudyWins','876 stories']];let discover=people.filter(p=>!searchTerm||[p.name,p.major,p.university].join(' ').toLowerCase().includes(searchTerm.toLowerCase()));return `${header('Find your people','Discover perspectives, paths, and communities from across campus.','EXPLORE')}<div class="section-title section-title-compact">Trending conversations · demo counts</div><section class="panel">${topics.map((t,i)=>`<div class="trend"><span class="trend-num">0${i+1}</span><div><strong>${t[0]}</strong><span>${t[1]} · sample trend</span></div></div>`).join('')}</section><div class="section-title">Students to know · sample profiles</div><div class="person-grid">${discover.length?discover.map(personCard).join(''):'<div class="empty-state search-empty">No students match your search.</div>'}</div><div class="section-title">Shared community posts</div>${sharedCommunityFeed()}<div class="section-title">Sample stories · browser-local demo</div>${filteredPosts().slice(0,3).map(postCard).join('')}`}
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
				const userSharedPosts=own?communityState.posts.filter(post=>post.isOwner):[];
				const skills=info.skills||[];
				return `${header(own?'Your profile':`${esc(info.name)}’s profile`,own?'A snapshot of who you are and what you’re working toward.':'Every journey has something worth sharing.','STUDENT PROFILE')}<section class="panel profile-card"><div class="profile-cover"></div><div class="profile-info"><div class="profile-topline"><span class="avatar large">${esc(info.initials||'NC')}</span>${own?'<button class="secondary-btn" data-action="edit-profile">Edit profile</button>':`<button class="follow-btn" data-action="follow" data-name="${esc(info.name)}">${load('following',[]).includes(info.name)?'Following':'＋ Connect'}</button>`}</div><h2>${esc(info.name)}</h2><div class="location">${esc(info.major)} · ${esc(info.university)}</div><p class="bio">${esc(info.bio||'A student on their own path, learning and growing one step at a time.')}</p><div class="interest-tags">${(info.interests||[]).map(interest=>`<span class="tag">${esc(interest)}</span>`).join('')}</div><div class="stats"><div><strong>${userSharedPosts.length}</strong><span>Shared posts loaded</span></div><div><strong>${userPosts.length}</strong><span>Local demo posts</span></div></div></div></section>${own?'<div class="section-title">Your shared community posts</div>':''}${own?userSharedPosts.map(sharedPostCard).join(''):''}<div class="section-title">${own?'Skills I’m building':'Sample posts · local demo'}</div>${own?`<section class="panel page-panel">${skills.length?`<div class="skill-tags">${skills.map(skill=>`<span class="tag">${esc(skill)}</span>`).join('')}</div>`:'<p class="page-sub">Skill tracking is planned and not available yet.</p>'}</section>`:''}${userPosts.length?userPosts.map(postCard).join(''):`<div class="empty-state"><div class="empty-icon">✳</div><h3>${own?'No local demo posts':'No sample posts to show'}</h3><p>${own?'Shared community posts are stored separately and shown above when loaded.':'Community member profiles are sample-only in this prototype.'}</p>${own?'<button class="primary-btn" data-view="create">Write a shared post</button>':''}</div>`}`;
			}
			// AI-assisted: native section links keep Career navigation accessible without adding SPA routes.
			function careerSectionNavigation(){
				return `<nav class="career-section-nav" aria-label="Career page sections"><a href="#career-overview">Overview</a><a href="#career-applications">Applications</a><a href="#career-goals">Goals</a><a href="#career-resumes">Resumes</a><a href="#career-skills">Skills</a></nav>`;
			}
			function dashboardMetric(label,value,detail='',primary=false){
				return `<div class="career-dashboard-metric${primary?' is-primary':''}"><span>${esc(label)}</span><strong>${esc(value)}</strong>${detail?`<small>${esc(detail)}</small>`:''}</div>`;
			}
			function careerDashboardView(){
				const applicationSummary=careerTracker.loaded
					?getCareerDashboardSummary(careerTracker.records,[]).applications
					:null;
				const goalSummary=careerGoalsState.loaded
					?getCareerDashboardSummary([],careerGoalsState.records).goals
					:null;
				const applicationMetrics=applicationSummary
					?[
						dashboardMetric('Total applications',applicationSummary.total,'',true),
						...applicationStatuses.map(([status,label])=>dashboardMetric(label,applicationSummary.byStatus[status])),
					].join('')
					:`<p class="career-dashboard-message ${careerTracker.error?'tracker-error':''}" ${careerTracker.error?'role="alert"':'role="status"'}>${careerTracker.loading?'Loading application summary…':careerTracker.error?'Application summary unavailable. Use the tracker retry control to try again.':'Application summary unavailable.'}</p>`;
				const goalMetrics=goalSummary
					?[
						dashboardMetric('Total goals',goalSummary.total,'',true),
						dashboardMetric('Completed',goalSummary.completed),
						dashboardMetric('Incomplete',goalSummary.incomplete),
						dashboardMetric('Completion',`${goalSummary.completionPercentage}%`),
					].join('')
					:`<p class="career-dashboard-message ${careerGoalsState.error?'tracker-error':''}" ${careerGoalsState.error?'role="alert"':'role="status"'}>${careerGoalsState.loading?'Loading goal summary…':careerGoalsState.error?'Goal summary unavailable. Use the goals retry control to try again.':'Goal summary unavailable.'}</p>`;
				// AI-assisted: progress is derived only from the loaded summary, not from an unavailable request.
				const goalProgress=goalSummary
					?`<div class="career-goal-progress"><div class="career-goal-progress-label"><span id="careerGoalProgressLabel">Goal completion progress</span><strong>${esc(goalSummary.completionPercentage)}%</strong></div><progress max="100" value="${esc(goalSummary.completionPercentage)}" aria-labelledby="careerGoalProgressLabel" aria-describedby="careerGoalProgressDescription"></progress><p id="careerGoalProgressDescription">${goalSummary.total?`${esc(goalSummary.completed)} of ${esc(goalSummary.total)} goals completed.`:'No goals yet. Add a goal to track progress.'}</p></div>`
					:'';
				return `<section class="career-dashboard panel page-panel" id="career-overview" tabindex="-1" aria-labelledby="careerDashboardHeading"><div class="career-dashboard-heading"><div><div class="eyebrow">YOUR PROGRESS</div><h2 id="careerDashboardHeading">Career Dashboard</h2><p class="page-sub">A private overview of your applications and goals.</p></div></div><h3 class="career-dashboard-subheading">Applications</h3><div class="career-dashboard-grid">${applicationMetrics}</div><h3 class="career-dashboard-subheading">Career goals</h3><div class="career-dashboard-grid career-goal-summary-grid">${goalMetrics}</div>${goalProgress}</section>`;
			}
			function careerGoalsView(){
				const draft=careerGoalsState.draft||{title:'',description:'',targetDate:''};
				const statusOptions=careerGoalStatuses.map(status=>`<option value="${esc(status)}">${esc(status)}</option>`).join('');
				const goals=careerGoalsState.records;
				const content=careerGoalsState.loading&&!careerGoalsState.loaded
					?'<p class="tracker-loading" role="status">Loading your private career goals…</p>'
					:!careerGoalsState.loaded
					?''
					:goals.length
					?`<div class="career-goal-list">${goals.map(goal=>`<article class="career-goal-card"><div class="career-goal-copy"><h3>${esc(goal.title)}</h3><p>${esc(goal.description)}</p><span class="career-goal-date">${goal.targetDate?`Target date: ${esc(goal.targetDate)}`:'No target date'}</span></div><div class="career-goal-controls"><label for="careerGoalStatus-${esc(goal.id)}">Status</label><select id="careerGoalStatus-${esc(goal.id)}" data-career-goal-status data-goal-id="${esc(goal.id)}" ${careerGoalsState.pending?'disabled':''}>${statusOptions.replace(`value="${esc(goal.status)}"`,`value="${esc(goal.status)}" selected`)}</select><button class="secondary-btn application-delete" type="button" data-career-goal-action="delete" data-goal-id="${esc(goal.id)}" ${careerGoalsState.pending?'disabled':''}>Delete</button></div></article>`).join('')}</div>`
					:'<div class="empty-state tracker-empty"><div class="empty-icon">↗</div><h3>No career goals yet</h3><p>Add a private goal to define a next step that matters to you.</p></div>';
				return `<section class="career-goals panel page-panel" id="career-goals" tabindex="-1" aria-labelledby="careerGoalsHeading"><div class="career-goals-intro"><div class="eyebrow">PRIVATE TO YOU</div><h2 id="careerGoalsHeading">Career Goals</h2><p class="page-sub">Set a direction, track your progress, and adjust as you grow. Goals are never shared with the community.</p></div>${careerGoalsState.notice?`<p class="tracker-message tracker-success" role="status">${esc(careerGoalsState.notice)}</p>`:''}${careerGoalsState.error?`<p class="tracker-message tracker-error" role="alert">${esc(careerGoalsState.error)} <button class="secondary-btn" type="button" data-career-goal-action="retry" ${careerGoalsState.loading?'disabled':''}>Try again</button></p>`:''}<h3 class="tracker-form-heading">Add a career goal</h3><form id="careerGoalForm"><div class="form-grid"><div class="field"><label for="careerGoalTitle">Goal title</label><input id="careerGoalTitle" name="title" required maxlength="120" value="${esc(draft.title)}" ${careerGoalsState.pending||careerGoalsState.loading?'disabled':''}></div><div class="field"><label for="careerGoalDate">Optional target date</label><input id="careerGoalDate" name="targetDate" type="date" value="${esc(draft.targetDate||'')}" ${careerGoalsState.pending||careerGoalsState.loading?'disabled':''}></div><div class="field full"><label for="careerGoalDescription">Description</label><textarea id="careerGoalDescription" name="description" required maxlength="2000" ${careerGoalsState.pending||careerGoalsState.loading?'disabled':''}>${esc(draft.description)}</textarea></div></div><div class="form-actions"><button class="primary-btn" type="submit" ${careerGoalsState.pending||careerGoalsState.loading?'disabled':''}>${careerGoalsState.pending?'Saving…':'Add goal'}</button></div></form><div class="career-goals-list-heading"><h3>Your goals</h3>${careerGoalsState.loading&&careerGoalsState.loaded?'<span class="tracker-loading" role="status">Refreshing…</span>':''}</div>${content}</section>`;
			}
			function careerResourceView(kind){
				const config=careerRecordConfig(kind);
				const state=careerRecordStates[config.key];
				const resume=kind==='resume';
				const heading=resume?'Resume metadata':'Professional and technical skills';
				const idPrefix=resume?'resume':'skill';
				const draft=state.draft||(resume
					?{name:'',version:'',updatedDate:''}
					:{name:'',category:'Professional',proficiency:'Beginner',improvementPriority:false});
				const disabled=state.pending||state.loading?'disabled':'';
				const records=state.records;
				const recordRows=records.map(record=>resume
					?`<article class="career-record-card"><div class="career-record-copy"><h3>${esc(record.name)}</h3><p>Version ${esc(record.version)} · Updated ${esc(record.updatedDate)}</p></div><div class="career-record-actions"><button class="secondary-btn" type="button" data-career-record-action="edit" data-resource="${kind}" data-record-id="${esc(record.id)}" ${disabled}>Edit</button><button class="secondary-btn application-delete" type="button" data-career-record-action="delete" data-resource="${kind}" data-record-id="${esc(record.id)}" ${disabled}>Delete</button></div></article>`
					:`<article class="career-record-card"><div class="career-record-copy"><h3>${esc(record.name)}</h3><p>${esc(record.category)} · ${esc(record.proficiency)}</p><span class="career-priority ${record.improvementPriority?'is-priority':''}">${record.improvementPriority?'Priority to improve':'No improvement priority set'}</span></div><div class="career-record-actions"><button class="secondary-btn" type="button" data-career-record-action="edit" data-resource="${kind}" data-record-id="${esc(record.id)}" ${disabled}>Edit</button><button class="secondary-btn application-delete" type="button" data-career-record-action="delete" data-resource="${kind}" data-record-id="${esc(record.id)}" ${disabled}>Delete</button></div></article>`
				).join('');
				const formFields=resume
					?`<div class="field"><label for="resumeName">Resume name</label><input id="resumeName" name="name" required maxlength="120" value="${esc(draft.name)}" ${disabled}></div><div class="field"><label for="resumeVersion">Version</label><input id="resumeVersion" name="version" required maxlength="40" value="${esc(draft.version)}" ${disabled}></div><div class="field"><label for="resumeUpdatedDate">Resume update date</label><input id="resumeUpdatedDate" name="updatedDate" type="date" required value="${esc(draft.updatedDate||'')}" ${disabled}></div>`
					:`<div class="field"><label for="skillName">Skill name</label><input id="skillName" name="name" required maxlength="100" value="${esc(draft.name)}" ${disabled}></div><div class="field"><label for="skillCategory">Category</label><select id="skillCategory" name="category" ${disabled}><option ${draft.category==='Professional'?'selected':''}>Professional</option><option ${draft.category==='Technical'?'selected':''}>Technical</option></select></div><div class="field"><label for="skillProficiency">Proficiency</label><select id="skillProficiency" name="proficiency" ${disabled}><option ${draft.proficiency==='Beginner'?'selected':''}>Beginner</option><option ${draft.proficiency==='Intermediate'?'selected':''}>Intermediate</option><option ${draft.proficiency==='Advanced'?'selected':''}>Advanced</option></select></div><div class="field career-priority-field"><label for="skillImprovementPriority">Improvement priority</label><input id="skillImprovementPriority" name="improvementPriority" type="checkbox" ${draft.improvementPriority?'checked':''} ${disabled}><span class="page-sub">I want to improve this skill</span></div>`;
				const emptyMessage=resume?'No resume metadata yet. Add a name, version, and update date.':'No skills yet. Add professional or technical skills and track your development.';
				const listContent=state.loading&&!state.loaded
					?`<p class="tracker-loading" role="status">Loading your private ${config.key}…</p>`
					:!state.loaded
					?''
					:records.length
					?`<div class="career-record-list">${recordRows}</div>`
					:`<div class="empty-state tracker-empty"><div class="empty-icon">${resume?'▤':'✦'}</div><h3>${resume?'No resumes recorded':'No skills recorded'}</h3><p>${emptyMessage}</p></div>`;
				return `<section class="career-resource panel page-panel" id="${resume?'career-resumes':'career-skills'}" tabindex="-1" aria-labelledby="${idPrefix}SectionHeading"><div class="career-resource-heading"><div class="eyebrow">PRIVATE TO YOU</div><h2 id="${idPrefix}SectionHeading">${heading}</h2><p class="page-sub">${resume?'Track resume names and versions only; file uploads are not supported.':'Track proficiency and mark skills you want to improve.'}</p></div>${state.notice?`<p class="tracker-message tracker-success" role="status">${esc(state.notice)}</p>`:''}${state.error?`<p class="tracker-message tracker-error" role="alert">${esc(state.error)} <button class="secondary-btn" type="button" data-career-record-action="retry" data-resource="${kind}" ${state.loading?'disabled':''}>Try again</button></p>`:''}<h3 class="tracker-form-heading">${state.editingId?'Edit':'Add'} ${config.label}</h3><form data-career-resource-form="${kind}"><div class="form-grid">${formFields}</div><div class="form-actions"><button class="primary-btn" type="submit" ${disabled}>${state.pending?'Saving…':state.editingId?'Save changes':`Add ${config.label}`}</button>${state.editingId?`<button class="secondary-btn" type="button" data-career-record-action="cancel" data-resource="${kind}" ${disabled}>Cancel</button>`:''}</div></form><div class="career-resource-list-heading"><h3>Your ${config.key}</h3>${state.loading&&state.loaded?'<span class="tracker-loading" role="status">Refreshing…</span>':''}</div>${listContent}</section>`;
			}
			function rightbar(){return `<section class="panel welcome-card"><div class="hello">A NOTE FOR YOU</div><h3>Small steps are still steps.</h3><p>Your story is unfolding at its own pace.</p><button data-view="journey">See your journey&nbsp; →</button></section><section class="panel"><h3 class="panel-heading">People you may know</h3>${people.slice(0,3).map(p=>`<div class="person-row"><span class="avatar small">${esc(p.initials)}</span><div class="person-info"><strong>${esc(p.name)}</strong><span>${esc(p.major)}</span></div><button class="follow-btn ${load('following',[]).includes(p.name)?'following':''}" data-action="follow" data-name="${esc(p.name)}">${load('following',[]).includes(p.name)?'✓':'+'}</button></div>`).join('')}<button class="panel-link" data-view="explore">Discover more students →</button></section><section class="panel"><h3 class="panel-heading">Trending with students</h3><div class="trend"><span class="trend-num">01</span><div><strong>#FirstGenStories</strong><span>2.4k students sharing</span></div></div><div class="trend"><span class="trend-num">02</span><div><strong>#InternshipSeason</strong><span>1.8k students sharing</span></div></div><button class="panel-link" data-view="explore">Explore conversations →</button></section><div class="footer-meta">About · Community guidelines · Privacy<br>© 2025 NextChapter</div>`}
			function render(){
				buildNav();
				const main=document.getElementById('mainContent');
				main.innerHTML=({home:feedView,create:createView,journey:journeyView,career:careerView,explore:exploreView,saved:savedView,profile:()=>profileView()})[activeView]();
				if(activeView==='career'){
					main.querySelector('.career-feature')?.insertAdjacentHTML(
						'afterend',
						careerSectionNavigation()+careerDashboardView()+careerGoalsView()
							+careerResourceView('resume')+careerResourceView('skill')
							+careerTrackerView(),
					);
					if(careerTracker.error){
						main.querySelector('.career-tracker .tracker-empty')?.remove();
						const retry=document.createElement('button');
						retry.className='secondary-btn tracker-retry';
						retry.type='button';
						retry.dataset.careerAction='retry';
						retry.textContent='Try again';
						main.querySelector('.career-tracker .tracker-error')?.insertAdjacentElement('afterend',retry);
					}
					if(careerTracker.loading||careerTracker.pending){
						main.querySelectorAll('[data-career-action="edit"],[data-career-action="delete"]').forEach(button=>{button.disabled=true});
					}
					if(careerGoalsState.loading||careerGoalsState.pending){
						main.querySelectorAll('[data-career-goal-action="delete"],[data-career-goal-status]').forEach(control=>{control.disabled=true});
					}
					for(const kind of ['resume','skill']){
						const state=careerRecordStates[careerRecordConfig(kind).key];
						if(state.loading||state.pending){
							main.querySelectorAll(`[data-career-record-action][data-resource="${kind}"]`).forEach(control=>{control.disabled=true});
						}
					}
				}
				document.getElementById('rightbar').innerHTML=rightbar();
				const interactionNote=document.createElement('p');
				interactionNote.className='community-message local-interaction-note';
				interactionNote.textContent='Likes, saves, follows, sample profiles, and trends are prototype features stored only in this browser.';
				document.getElementById('rightbar').prepend(interactionNote);
				document.getElementById('searchInput').value=searchTerm;
				document.getElementById('userName').textContent=currentUser.name;
				document.getElementById('userAvatar').textContent=currentUser.initials;
				const postAs=main.querySelector('#postAs');
				if(postAs)postAs.value=currentUser.communityName;
				const composerAvatar=main.querySelector('.composer .avatar');
				if(composerAvatar)composerAvatar.textContent=currentUser.initials;
				if(activeView==='home'){
					main.querySelector('.page-head .eyebrow').textContent=`WELCOME, ${currentUser.name.split(' ')[0].toUpperCase()}`;
				}
				const previewNotes={
					home:'Shared posts below are stored in Firestore. Sample posts and their likes, comments, and saves are browser-local demos and are not migrated.',
					create:'New posts and comments are shared through the authenticated community API; private career records remain separate.',
					journey:'The timeline below contains demonstration milestones only. Your private career goals are managed separately on the Career page and are not published here.',
					career:'Applications, goals, resume metadata, and skills are private records loaded through authenticated APIs. They are never published to the community; local sample interactions do not sync.',
					explore:'Shared posts are real community records. Student profiles, trend counts, and follows remain sample or browser-local demonstrations.',
					saved:'Saved posts and likes are browser-local prototype interactions; saving does not affect shared Firestore posts.',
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
				if(view==='career'&&activeView==='career'){
					window.scrollTo({top:0,behavior:'smooth'});
					return;
				}
				if(activeView==='career'&&view!=='career'){
					resetCareerTracker();
					resetCareerGoals();
					resetCareerRecords();
				}
				careerPageGeneration++;
				activeView=view;
				commentsOpen={};
				render();
				window.scrollTo({top:0,behavior:'smooth'});
				if(view==='career'){
					void loadCareerApplications(careerPageGeneration);
					void loadCareerGoals(careerPageGeneration);
					void loadCareerRecords('resume',careerPageGeneration);
					void loadCareerRecords('skill',careerPageGeneration);
				}
			}
			document.addEventListener('click',event=>{
				const action=event.target.closest('[data-community-action]');
				if(!action)return;
				event.preventDefault();
				const postId=action.dataset.postId;
				switch(action.dataset.communityAction){
					case'toggle-comments':{
						const key=`shared:${postId}`;
						commentsOpen[key]=!commentsOpen[key];
						render();
						if(commentsOpen[key]&&!Array.isArray(communityState.comments[postId]))void loadCommunityComments(postId);
						break;
					}
					case'retry-comments':void loadCommunityComments(postId);break;
					case'more-comments':void loadCommunityComments(postId,true);break;
					case'delete-post':
					case'retry-delete':void deleteCommunityPost(postId);break;
					case'retry-posts':void loadCommunityPosts();break;
					case'more-posts':void loadCommunityPosts(true);break;
					case'retry-deletion-list':void loadDeletionRetries();break;
					case'more-deletion-retries':void loadDeletionRetries(true);break;
				}
			});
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
			document.addEventListener('click',event=>{
				const action=event.target.closest('[data-career-goal-action]');
				if(!action)return;
				event.preventDefault();
				if(action.dataset.careerGoalAction==='retry'){
					void loadCareerGoals(careerPageGeneration);
				}else if(action.dataset.careerGoalAction==='delete'){
					void deleteCareerGoal(action.dataset.goalId);
				}
			});
			document.addEventListener('click',event=>{
				const action=event.target.closest('[data-career-record-action]');
				if(!action)return;
				event.preventDefault();
				const kind=action.dataset.resource;
				const config=careerRecordConfig(kind);
				const state=careerRecordStates[config.key];
				if(state.pending||state.loading)return;
				if(action.dataset.careerRecordAction==='retry'){
					void loadCareerRecords(kind,careerPageGeneration);
				}else if(state.pending||state.loading){
					return;
				}else if(action.dataset.careerRecordAction==='edit'){
					const record=state.records.find(item=>item.id===action.dataset.recordId);
					if(!record)return;
					state.editingId=record.id;
					state.draft=kind==='resume'
						?{name:record.name,version:record.version,updatedDate:record.updatedDate}
						:{name:record.name,category:record.category,proficiency:record.proficiency,improvementPriority:record.improvementPriority};
					state.error='';
					state.notice='';
					render();
					document.getElementById(kind==='resume'?'resumeName':'skillName')?.focus();
				}else if(action.dataset.careerRecordAction==='cancel'){
					state.editingId=null;
					state.draft=null;
					state.error='';
					render();
				}else if(action.dataset.careerRecordAction==='delete'){
					void deleteCareerRecord(kind,action.dataset.recordId);
				}
			});
			document.addEventListener('input',event=>{
				const form=event.target.closest('[data-career-form]');
				if(form)careerTracker.draft=readCareerForm(form);
				const goalForm=event.target.closest('#careerGoalForm');
				if(goalForm)careerGoalsState.draft=readCareerGoalForm(goalForm);
				const resourceForm=event.target.closest('[data-career-resource-form]');
				if(resourceForm){
					const kind=resourceForm.dataset.careerResourceForm;
					careerRecordStates[careerRecordConfig(kind).key].draft=readCareerRecordForm(kind,resourceForm);
				}
				if(event.target.form?.id==='postForm'&&event.target.name==='text')communityState.postDraft.text=event.target.value;
			});
			document.addEventListener('change',event=>{
				const form=event.target.closest('[data-career-form]');
				if(form)careerTracker.draft=readCareerForm(form);
				const goalForm=event.target.closest('#careerGoalForm');
				if(goalForm)careerGoalsState.draft=readCareerGoalForm(goalForm);
				const resourceForm=event.target.closest('[data-career-resource-form]');
				if(resourceForm){
					const kind=resourceForm.dataset.careerResourceForm;
					careerRecordStates[careerRecordConfig(kind).key].draft=readCareerRecordForm(kind,resourceForm);
				}
				if(event.target.form?.id==='postForm'&&event.target.name==='category')communityState.postDraft.category=event.target.value;
				if(event.target.matches('[data-career-goal-status]')){
					void updateCareerGoalStatus(event.target.dataset.goalId,event.target.value);
				}
			});
			document.addEventListener('submit',event=>{
				const form=event.target.closest('[data-career-form]');
				if(form){
					event.preventDefault();
					void submitCareerApplication(form);
					return;
				}
				const goalForm=event.target.closest('#careerGoalForm');
				if(goalForm){
					event.preventDefault();
					void submitCareerGoal(goalForm);
					return;
				}
				const resourceForm=event.target.closest('[data-career-resource-form]');
				if(resourceForm){
					event.preventDefault();
					void submitCareerRecord(resourceForm.dataset.careerResourceForm,resourceForm);
				}
			});
			document.addEventListener('change',e=>{
				if(e.target.id==='categoryFilter'){activeCategory=e.target.value;render()}
				if(e.target.id==='applicationStatusFilter'){
					careerTracker.statusFilter=e.target.value;
					render();
				}
			});
			document.addEventListener('input',e=>{if(e.target.id==='searchInput'){searchTerm=e.target.value.trim();if(activeView==='home'||activeView==='explore'||activeView==='saved'){const y=window.scrollY;render();window.scrollTo(0,y)}}});
			document.addEventListener('submit',e=>{
				if(e.target.id==='postForm'){e.preventDefault();void submitCommunityPost(e.target);return}
				const sharedForm=e.target.closest('[data-community-comment]');
				if(sharedForm){e.preventDefault();void submitCommunityComment(sharedForm);return}
				const form=e.target.closest('[data-comment]');
				if(form){e.preventDefault();const post=posts.find(p=>p.id===form.dataset.comment),input=form.elements.comment,text=input.value.trim();if(post&&text){post.comments=post.comments||[];post.comments.push({name:currentUser.name,text});save();commentsOpen[post.id]=true;render();showToast('Demo comment added locally')}}
			});
			document.getElementById('notificationsBtn').addEventListener('click',()=>showToast('You’re all caught up!'));document.getElementById('messagesBtn').addEventListener('click',()=>showToast('No new messages right now.'));
			function clearAccountContent(){
				resetCareerTracker();
				resetCareerGoals();
				resetCareerRecords();
				careerPageGeneration++;
				communityGeneration++;
				communityState=createCommunityState();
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
					resetCareerGoals();
					resetCareerRecords();
					careerPageGeneration++;
				}
				authenticatedUid=user.uid;
				const name=user.displayName?.trim()||user.email?.split('@')[0]||'NextChapter student';
				currentUser={
					uid:user.uid,
					name,
					communityName:user.displayName?.trim()||'NextChapter member',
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
				void loadCommunityPosts();
				void loadDeletionRetries();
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
