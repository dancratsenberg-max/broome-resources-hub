/*h1 HEAP walkthrough: one step on screen at a time; every step stays on the page without JavaScript.*/
(function(){var root=document.getElementById('hw');if(!root)return;
 var steps=[].slice.call(root.querySelectorAll('.hw-step')),order=steps.map(function(s){return s.getAttribute('data-step')}),prog=document.getElementById('hw-prog');
 function go(name,focus){var i=order.indexOf(name);if(i<0)i=0;steps.forEach(function(s,k){s.hidden=k!==i});
  [].slice.call(root.querySelectorAll('.hw-answer')).forEach(function(a){a.hidden=true});
  prog.textContent=i===0?'':'Step '+i+' of '+(order.length-1);
  if(focus){var h=steps[i].querySelector('h2');if(h){h.setAttribute('tabindex','-1');h.focus()}}}
 root.addEventListener('click',function(e){var b=e.target.closest('button');if(!b||!root.contains(b))return;
  if(b.hasAttribute('data-next')){go(b.getAttribute('data-next'),true);return}
  if(b.hasAttribute('data-show')){var a=document.getElementById(b.getAttribute('data-show'));if(a){a.hidden=false;var f=a.querySelector('a,button');if(f)f.focus()}return}
  if(b.hasAttribute('data-save')){var id=b.getAttribute('data-save'),msg=root.querySelector('.hw-saved');
   try{if(window.BRHMyList&&window.BRHMyList.add){window.BRHMyList.add(id);msg.textContent='Saved to My List.'}else msg.textContent='My List is not available on this device.'}catch(err){msg.textContent='Could not save on this device.'}}});
 go('start',false)})();
