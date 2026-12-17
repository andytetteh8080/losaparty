/* Mobile scroll reveal: fades and lifts sections into view as the user scrolls. */
(function(){
  var mobile=window.matchMedia&&window.matchMedia('(max-width:760px)');
  var reduced=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)');
  if(!mobile||!mobile.matches)return;
  if(!('IntersectionObserver' in window))return;
  if(reduced&&reduced.matches)return;
  var selector=[
    '.hero-content','.gathering-title','.album','.gathering-bottom',
    '.experience-head','.experience-card',
    '.join-heading','.join-side',
    '.giveback-content','.giveback-points span',
    '.callout-copy',
    '.contact-lead','.contact-rows',
    '.ticket-contact-inner h2','.ticket-contact-intro','.ticket-contact-list',
    '.footer-content > *',
    '.ticket-product-info','.ticket-event-details','.ticket-selection-form','.ticket-shop-help',
    '.checkout-heading','.checkout-order-summary','.checkout-contact-card','.ticket-confirmation'
  ].join(',');
  var nodes=[].slice.call(document.querySelectorAll(selector));
  if(!nodes.length)return;
  nodes.forEach(function(node){node.classList.add('reveal')});
  var observer=new IntersectionObserver(function(entries){
    entries.forEach(function(entry){
      if(entry.isIntersecting){entry.target.classList.add('is-revealed');observer.unobserve(entry.target)}
    });
  },{rootMargin:'0px 0px -6% 0px',threshold:0.08});
  nodes.forEach(function(node){
    var siblings=[].slice.call(node.parentNode.children).filter(function(child){return nodes.indexOf(child)>-1});
    var index=siblings.indexOf(node);
    if(index>0)node.style.transitionDelay=(Math.min(index,5)*70)+'ms';
    observer.observe(node);
  });
})();
