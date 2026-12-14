var MAP={bigText:'big',smallText:'small',hiContrast:'plain',nightView:'night',calmMotion:'calm'},acc=store('brh-acc')||{};
Object.keys(MAP).forEach(function(id){var c=document.getElementById(id),k=MAP[id];document.documentElement.classList.toggle('a-'+k,!!acc[k]);if(!c)return;c.checked=!!acc[k];
  c.addEventListener('change',function(){if(c.checked&&(k==='big'||k==='small')){var o=k==='big'?'small':'big';acc[o]=false;document.documentElement.classList.remove('a-'+o);var oc=document.getElementById(o==='big'?'bigText':'smallText');if(oc)oc.checked=false}
    acc[k]=c.checked;store('brh-acc',acc);document.documentElement.classList.toggle('a-'+k,c.checked)})});
