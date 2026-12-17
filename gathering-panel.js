(() => {
  const section=document.querySelector('#gathering');
  const shell=section?.querySelector('.section-shell');
  const cards=[...(shell?.querySelectorAll('.album')||[])];
  if(!section||!shell||cards.length!==3)return;
  const experiences={
    reconnect:{theme:'red',number:'01 / FIND YOUR PEOPLE',title:'Old friends. New memories.',description:'Come back to Lerato, reconnect across every class and pick up the stories as if no time passed. The Gathering is for familiar faces, new introductions and one more photo together.',points:['Reconnect with classmates and friends','Share the stories that still make you laugh','Welcome the next generation of Leraticans'],action:'COUNT ME IN',href:'#join',images:[['/hero-party.png','Great Leraticans celebrating together','Old friends, back together'],['https://i.pinimg.com/1200x/23/74/c3/2374c3acf31188f6316595f45c0ec7f7.jpg','Friends sharing a joyful moment','A new memory in the making'],['https://i.pinimg.com/1200x/0c/34/62/0c346206b303f552657d2b8d31344e2a.jpg','Friends enjoying the reunion together','One Lerato family']]},
    giveback:{theme:'green',number:'02 / GIVE BACK TO LERATO',title:'Our roots. Our future.',description:'The school brought us together. Now we can come together for Lerato and encourage the students following in our footsteps. Every Leratican has something meaningful to add.',points:['Support the next generation at Lerato','Share your time, ideas or contribution','Keep our school community growing'],action:'SEE HOW TO HELP',href:'#giveback',images:[['https://images.unsplash.com/photo-1509062522246-3755977927d7?auto=format&fit=crop&w=1200&q=85','Students learning together in a classroom','Invest in what comes next'],['https://i.pinimg.com/736x/70/5d/59/705d59571187ff5eff16a452682d09a9.jpg','A shared school legacy at Lerato','A shared school legacy'],['https://images.unsplash.com/photo-1580582932707-520aed937b7b?auto=format&fit=crop&w=1000&q=85','School building and campus','Help Lerato keep growing']]},
    celebrate:{theme:'gold',number:'03 / THE LERATO PARTY',title:'Eat, laugh and celebrate.',description:'One lively day for every class and every era. Expect good food, music that takes you back, friendly games and a dance floor full of familiar faces.',points:['Music and dancing across generations','Food, fun and friendly games','Make a full day of coming home'],action:'GET PARTY TICKETS',href:'/tickets.html',images:[['https://i.pinimg.com/1200x/23/74/c3/2374c3acf31188f6316595f45c0ec7f7.jpg','Friends sharing a joyful moment','Music for every era'],['https://i.pinimg.com/736x/30/48/ec/3048ec3ea2d1c5f03f4425bae41731d2.jpg','Friends enjoying a party together','The Lerato dance floor'],['https://i.pinimg.com/736x/fb/8a/f1/fb8af1f1773d5d205a7ed4bc4041bb26.jpg','Friends celebrating together','Good food and good company']]}
  };
  const panel=document.createElement('aside');
  panel.id='gatheringPanel'; panel.className='gathering-panel';
  panel.setAttribute('role','region'); panel.setAttribute('aria-hidden','true'); panel.setAttribute('aria-labelledby','gatheringPanelTitle'); panel.inert=true;
  panel.innerHTML='<button class="gathering-panel-scrim" type="button" aria-label="Close gathering details"></button>'+ 
    '<div class="gathering-panel-inner" tabindex="-1">'+
    '<button class="gathering-panel-close" type="button" aria-label="Close gathering details"><span>CLOSE</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg></button>'+ 
    '<div class="gathering-panel-layout"><div class="gathering-panel-copy"><p class="gathering-panel-kicker" id="gatheringPanelKicker"></p><h3 id="gatheringPanelTitle"></h3><p class="gathering-panel-description" id="gatheringPanelDescription"></p><ul class="gathering-panel-points" id="gatheringPanelPoints"></ul><a class="gathering-panel-action" id="gatheringPanelAction" href="#join"></a></div>'+ 
    '<div class="gathering-panel-gallery" aria-label="Photo gallery"><figure class="gathering-gallery-main"><img id="gatheringPhoto1" alt="" decoding="async"><figcaption></figcaption></figure><figure class="gathering-gallery-side gathering-gallery-top"><img id="gatheringPhoto2" alt="" decoding="async"><figcaption></figcaption></figure><figure class="gathering-gallery-side gathering-gallery-bottom"><img id="gatheringPhoto3" alt="" decoding="async"><figcaption></figcaption></figure></div></div></div>';
  section.append(panel);
  const closeButton=panel.querySelector('.gathering-panel-close');
  const title=panel.querySelector('#gatheringPanelTitle');
  const kicker=panel.querySelector('#gatheringPanelKicker');
  const description=panel.querySelector('#gatheringPanelDescription');
  const points=panel.querySelector('#gatheringPanelPoints');
  const action=panel.querySelector('#gatheringPanelAction');
  const topicButtons=[...panel.querySelectorAll('[data-panel-topic]')];
  let activeCard=null,openFromKeyboard=false,scrollDismissed=false,rearmHoverTimer=0;
  function openPanel(card,shouldFocus=false){
    const data=experiences[card.dataset.gathering]; if(!data)return;
    activeCard=card; openFromKeyboard=shouldFocus; panel.dataset.theme=data.theme;
    kicker.textContent=data.number; title.textContent=data.title; description.textContent=data.description;
    points.replaceChildren(...data.points.map(text=>{const li=document.createElement('li');li.textContent=text;return li}));
    action.replaceChildren(document.createTextNode(data.action)); action.href=data.href;
    const arrow=document.createElementNS('http://www.w3.org/2000/svg','svg'); arrow.setAttribute('viewBox','0 0 24 24'); arrow.setAttribute('aria-hidden','true');
    const arrowPath=document.createElementNS('http://www.w3.org/2000/svg','path'); arrowPath.setAttribute('d','M5 19 19 5M7 5h12v12'); arrowPath.setAttribute('fill','none'); arrowPath.setAttribute('stroke','currentColor'); arrowPath.setAttribute('stroke-width','2'); arrowPath.setAttribute('stroke-linecap','round'); arrowPath.setAttribute('stroke-linejoin','round'); arrow.append(arrowPath); action.append(arrow);
    data.images.forEach((item,index)=>{const img=panel.querySelector('#gatheringPhoto'+(index+1));img.src=item[0];img.alt=item[1];img.parentElement.querySelector('figcaption').textContent=item[2]});
    cards.forEach(item=>{item.setAttribute('aria-expanded',String(item===card));item.classList.toggle('is-selected',item===card)});
    topicButtons.forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.panelTopic===card.dataset.gathering)));
    section.classList.add('gathering-panel-open'); panel.inert=false; panel.setAttribute('aria-hidden','false');
    if(shouldFocus)closeButton.focus({preventScroll:true});
  }
  function closePanel(restoreFocus=false){
    if(!activeCard)return; const previous=activeCard; activeCard=null;
    cards.forEach(card=>{card.setAttribute('aria-expanded','false');card.classList.remove('is-selected')});
    panel.setAttribute('aria-hidden','true');panel.inert=true;section.classList.remove('gathering-panel-open');
    if(restoreFocus||openFromKeyboard)previous.focus({preventScroll:true});openFromKeyboard=false;
  }
  cards.forEach((card,index)=>{
    card.dataset.gathering=['reconnect','giveback','celebrate'][index];card.tabIndex=0;card.setAttribute('aria-controls',panel.id);card.setAttribute('aria-haspopup','dialog');card.setAttribute('aria-expanded','false');
    card.setAttribute('aria-label',(card.querySelector('h3')?.innerText||'Gathering card').replace(/\s+/g,' ').trim()+' ? open details');
    card.addEventListener('pointerenter',event=>{if(event.pointerType==='mouse'&&matchMedia('(hover:hover) and (pointer:fine)').matches&&!activeCard&&!scrollDismissed)openPanel(card,false)});
    card.addEventListener('click',event=>{if(event.target.closest('a,button'))return;event.preventDefault();openPanel(card,true)});
    card.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();openPanel(card,true)}});
  });
  document.addEventListener('wheel',()=>{if(activeCard){scrollDismissed=true;closePanel(false)}clearTimeout(rearmHoverTimer);rearmHoverTimer=setTimeout(()=>{scrollDismissed=false},450)},{passive:true,capture:true});
  window.addEventListener('scroll',()=>{if(activeCard){scrollDismissed=true;closePanel(false)}if(scrollDismissed){clearTimeout(rearmHoverTimer);rearmHoverTimer=setTimeout(()=>{scrollDismissed=false},450)}},{passive:true});
  closeButton.addEventListener('click',()=>closePanel(true));
  panel.querySelector('.gathering-panel-scrim').addEventListener('click',()=>closePanel(openFromKeyboard));
  section.addEventListener('pointerleave',event=>{if(event.pointerType==='mouse'){if(activeCard&&!panel.contains(event.relatedTarget)&&!shell.contains(event.relatedTarget))closePanel(false);scrollDismissed=false}});
  panel.addEventListener('keydown',event=>{
    if(event.key==='Escape'){event.preventDefault();closePanel(openFromKeyboard);return}
    if(event.key==='Tab'){const focusable=[closeButton,action];if(event.shiftKey&&document.activeElement===focusable[0]){event.preventDefault();focusable[1].focus()}else if(!event.shiftKey&&document.activeElement===focusable[1]){event.preventDefault();focusable[0].focus()}}
  });
})();









