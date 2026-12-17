/* Mobile only: stop the page behind a full-screen overlay (the menu or the gathering panel) from scrolling. */
const pageScrollLock=(()=>{
  const mobile=window.matchMedia?window.matchMedia('(max-width:760px)'):null;
  let locked=false,savedY=0;
  return{
    lock(){
      if(locked||(mobile&&!mobile.matches))return;
      locked=true;
      savedY=window.scrollY||0;
      const body=document.body;
      body.style.position='fixed';
      body.style.top=-savedY+'px';
      body.style.left='0';
      body.style.right='0';
      body.style.width='100%';
      body.style.overflow='hidden';
    },
    unlock(){
      if(!locked)return;
      locked=false;
      const body=document.body;
      body.style.position='';
      body.style.top='';
      body.style.left='';
      body.style.right='';
      body.style.width='';
      body.style.overflow='';
      window.scrollTo(0,savedY);
    }
  };
})();
window.pageScrollLock=pageScrollLock;
const menuToggle=document.querySelector('#menuToggle');
const nav=document.querySelector('#nav');
function setMenuOpen(open){menuToggle.setAttribute('aria-expanded',String(open));menuToggle.setAttribute('aria-label',open?'Close menu':'Open menu');nav.classList.toggle('open',open);document.body.classList.toggle('menu-open',open);pageScrollLock[open?'lock':'unlock']();if(open)nav.querySelector('.nav-item')?.focus({preventScroll:true});else menuToggle.focus({preventScroll:true})}
menuToggle.addEventListener('click',()=>setMenuOpen(menuToggle.getAttribute('aria-expanded')!=='true'));
nav.querySelectorAll('a').forEach(link=>link.addEventListener('click',()=>setMenuOpen(false)));
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&menuToggle.getAttribute('aria-expanded')==='true')setMenuOpen(false)});
const dialog=document.querySelector('#joinDialog');
document.querySelectorAll('[data-open-signup]').forEach(button=>button.addEventListener('click',()=>dialog.showModal()));
dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close()});
const joinForm=document.querySelector('#joinForm');
const joinMessage=document.querySelector('#joinMessage');
let joinSubmissionId='';
joinForm.addEventListener('submit',async event=>{
  event.preventDefault();
  if(!joinForm.reportValidity())return;
  const submitButton=joinForm.querySelector('.submit-button');
  submitButton.disabled=true;
  joinMessage.textContent='Sending your details…';
  if(!joinSubmissionId)joinSubmissionId=globalThis.crypto?.randomUUID?.()||`${Date.now()}-${Math.random().toString(36).slice(2)}`;
  try{
    const response=await fetch('/api/reunion-interest',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({
      name:joinForm.elements.name.value.trim(),
      year:joinForm.elements.year.value.trim(),
      email:joinForm.elements.email.value.trim(),
      interest:joinForm.elements.interest.value,
      submissionId:joinSubmissionId
    })});
    const result=await response.json();
    if(!response.ok)throw new Error(result.error||'Your details could not be sent. Please try again.');
    joinMessage.textContent=result.confirmationSent?'Thanks for raising your hand. Your interest has been sent, and a confirmation is on its way to your email.':'Thanks for raising your hand. Your interest has reached the Lerato team.';
    joinForm.reset();
    joinSubmissionId='';
  }catch(error){
    joinMessage.textContent=error.message||'We could not send your details. Please try again or email infoleratoparty@gmail.com.';
  }finally{
    submitButton.disabled=false;
  }
});

const heroImageSwitch=document.querySelector('#heroImageSwitch');
const heroPhotos={
  great:'https://i.pinimg.com/1200x/23/74/c3/2374c3acf31188f6316595f45c0ec7f7.jpg',
  back:'https://i.pinimg.com/1200x/0c/34/62/0c346206b303f552657d2b8d31344e2a.jpg',
  together:'https://images.unsplash.com/photo-1761585501103-94949ce68281?auto=format&fit=crop&w=2200&q=88'
};
Object.values(heroPhotos).forEach(src=>{const image=new Image();image.src=src});
const heroTriggers=[...document.querySelectorAll('[data-hero-image]')];
const heroOrder=['great','back','together'];
const heroMobileQuery=window.matchMedia?.('(max-width:760px)');
let heroRotationTimer=null;
let heroRotationIndex=0;
function showHeroPhoto(key){if(!heroImageSwitch||!heroPhotos[key])return;heroImageSwitch.style.backgroundImage=`url("${heroPhotos[key]}")`;document.querySelector('.hero')?.setAttribute('data-photo-active','true');heroTriggers.forEach(button=>button.classList.toggle('is-active',button.dataset.heroImage===key))}
function resetHeroPhoto(){document.querySelector('.hero')?.removeAttribute('data-photo-active');heroTriggers.forEach(button=>button.classList.remove('is-active'))}
function stopHeroRotation(){if(heroRotationTimer!==null){clearInterval(heroRotationTimer);heroRotationTimer=null}}
function startHeroRotation(){stopHeroRotation();heroRotationTimer=setInterval(()=>{showHeroPhoto(heroOrder[heroRotationIndex]);heroRotationIndex=(heroRotationIndex+1)%heroOrder.length},10000)}
function syncHeroRotation(){if(heroMobileQuery?.matches&&heroImageSwitch)startHeroRotation();else stopHeroRotation()}
heroTriggers.forEach(trigger=>{
  const activate=()=>{
    const index=heroOrder.indexOf(trigger.dataset.heroImage);
    if(index>-1)heroRotationIndex=(index+1)%heroOrder.length;
    showHeroPhoto(trigger.dataset.heroImage);
    if(heroMobileQuery?.matches)startHeroRotation();
  };
  trigger.addEventListener('pointerenter',activate);
  trigger.addEventListener('focus',activate);
  trigger.addEventListener('click',activate);
  trigger.addEventListener('pointerleave',event=>{if(heroMobileQuery?.matches)return;if(!event.relatedTarget?.closest?.('[data-hero-image]'))resetHeroPhoto()});
  trigger.addEventListener('blur',event=>{if(heroMobileQuery?.matches)return;if(!event.relatedTarget?.closest?.('[data-hero-image]'))resetHeroPhoto()});
});
if(heroImageSwitch&&heroMobileQuery){
  heroMobileQuery.addEventListener?.('change',syncHeroRotation);
  syncHeroRotation();
}





const eventCountdowns = [...document.querySelectorAll("[data-event-countdown]")];
if (eventCountdowns.length) {
  const updateCountdowns = () => {
    const now = Date.now();
    eventCountdowns.forEach(eventCountdown => {
      const targetTime = new Date(eventCountdown.dataset.target).getTime();
      let remaining = Math.max(0, targetTime - now);
      const fields = {
        days:eventCountdown.querySelector("[data-countdown-days]"),
        hours:eventCountdown.querySelector("[data-countdown-hours]"),
        minutes:eventCountdown.querySelector("[data-countdown-minutes]"),
        seconds:eventCountdown.querySelector("[data-countdown-seconds]")
      };
      const days = Math.floor(remaining / 86400000);
      remaining %= 86400000;
      const hours = Math.floor(remaining / 3600000);
      remaining %= 3600000;
      const minutes = Math.floor(remaining / 60000);
      const seconds = Math.floor((remaining % 60000) / 1000);
      fields.days.textContent = String(days);
      fields.hours.textContent = String(hours).padStart(2, "0");
      fields.minutes.textContent = String(minutes).padStart(2, "0");
      fields.seconds.textContent = String(seconds).padStart(2, "0");
      const message = eventCountdown.querySelector("[data-countdown-message]");
      if (targetTime <= now && message) message.textContent = "The party is here. Let the celebration begin.";
    });
  };
  updateCountdowns();
  setInterval(updateCountdowns, 1000);
}
